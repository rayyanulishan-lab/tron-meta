import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Find all pending trades older than 12 hours
    const twelveHoursAgo = new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString();

    const { data: expiredTrades, error: fetchError } = await supabaseClient
      .from('bot_trades')
      .select('*')
      .eq('status', 'pending')
      .lt('trade_time', twelveHoursAgo);

    if (fetchError) throw fetchError;

    if (!expiredTrades || expiredTrades.length === 0) {
      return new Response(JSON.stringify({ success: true, message: 'No expired trades found', completed: 0 }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Group trades by coin to give similar profit % to users trading same coin
    const coinGroups: Record<string, typeof expiredTrades> = {};
    for (const trade of expiredTrades) {
      const key = trade.coin_symbol || trade.coin_id;
      if (!coinGroups[key]) coinGroups[key] = [];
      coinGroups[key].push(trade);
    }

    let completedCount = 0;

    // Pull configurable bounds from admin_settings (fallback to 4%–20%)
    const { data: settings } = await supabaseClient
      .from('admin_settings')
      .select('roi_range_bot_min,roi_range_bot_max')
      .limit(1)
      .maybeSingle();
    const PCT_MIN = Math.max(0.04, Number(settings?.roi_range_bot_min ?? 0.04));
    const PCT_MAX = Math.min(0.20, Number(settings?.roi_range_bot_max ?? 0.20));
    const safeMin = Math.min(PCT_MIN, PCT_MAX);
    const safeMax = Math.max(PCT_MIN, PCT_MAX);

    for (const [coinKey, trades] of Object.entries(coinGroups)) {
      // Base profit % for this coin group within configured bounds
      const baseProfitPct = safeMin + Math.random() * (safeMax - safeMin);

      for (const trade of trades) {
        // Small variation per user (±0.5%)
        const variation = (Math.random() - 0.5) * 0.01;
        const finalPct = Math.max(safeMin, Math.min(safeMax, baseProfitPct + variation));
        const profitAmount = parseFloat((Number(trade.amount) * finalPct).toFixed(2));

        const { error: updateError } = await supabaseClient
          .from('bot_trades')
          .update({
            profit_amount: profitAmount,
            profit_percentage: parseFloat((finalPct * 100).toFixed(2)),
            status: 'completed',
            resolved_at: new Date().toISOString()
          })
          .eq('id', trade.id)
          .eq('status', 'pending');

        if (updateError) {
          console.error(`Failed to complete trade ${trade.id}:`, updateError);
        } else {
          completedCount++;
          console.log(`Auto-completed trade ${trade.id}: ${coinKey} +${(finalPct * 100).toFixed(1)}% = $${profitAmount}`);
        }
      }
    }

    return new Response(JSON.stringify({
      success: true,
      message: `Auto-completed ${completedCount} trades`,
      completed: completedCount
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });

  } catch (error) {
    console.error('Auto-complete error:', error);
    return new Response(JSON.stringify({ error: error.message, success: false }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});
