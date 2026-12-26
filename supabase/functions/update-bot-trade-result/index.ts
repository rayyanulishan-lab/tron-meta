import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Hard server-side bounds: profit must be within ±20% of trade amount,
// and minimum profit (when positive) is 4% per platform rules.
const MIN_PROFIT_PCT = 0.04;
const MAX_PROFIT_PCT = 0.20;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) return json({ success: false, error: 'Unauthorized' }, 401);
    const { data: { user } } = await supabaseClient.auth.getUser(authHeader.replace('Bearer ', ''));
    if (!user) return json({ success: false, error: 'Unauthorized' }, 401);

    // Admin check
    const { data: profile } = await supabaseClient
      .from('profiles')
      .select('role')
      .eq('user_id', user.id)
      .single();
    if (!profile || profile.role !== 'admin') {
      return json({ success: false, error: 'Admin access required' }, 403);
    }

    let payload: any;
    try { payload = await req.json(); } catch { return json({ success: false, error: 'Invalid JSON body' }, 400); }
    const { tradeId, profitAmount, status } = payload || {};

    if (!tradeId || typeof tradeId !== 'string') {
      return json({ success: false, error: 'Invalid trade ID' }, 400);
    }
    if (status !== 'completed') {
      return json({ success: false, error: 'Status must be "completed"' }, 400);
    }
    const profit = Number(profitAmount);
    if (!Number.isFinite(profit)) {
      return json({ success: false, error: 'Invalid profit amount' }, 400);
    }

    // Get pending trade
    const { data: trade } = await supabaseClient
      .from('bot_trades')
      .select('*')
      .eq('id', tradeId)
      .eq('status', 'pending')
      .single();
    if (!trade) {
      return json({ success: false, error: 'Trade not found or already processed' }, 404);
    }

    // Validate profit is within allowed range
    const tradeAmount = Number(trade.amount);
    const pct = tradeAmount > 0 ? Math.abs(profit) / tradeAmount : 0;
    if (pct > MAX_PROFIT_PCT) {
      return json({
        success: false,
        error: `Profit/loss cannot exceed ${(MAX_PROFIT_PCT * 100).toFixed(0)}% of trade amount ($${(tradeAmount * MAX_PROFIT_PCT).toFixed(2)})`,
      }, 400);
    }
    if (profit > 0 && pct < MIN_PROFIT_PCT) {
      return json({
        success: false,
        error: `Positive profit must be at least ${(MIN_PROFIT_PCT * 100).toFixed(0)}% ($${(tradeAmount * MIN_PROFIT_PCT).toFixed(2)})`,
      }, 400);
    }

    const roundedProfit = Math.round(profit * 100) / 100;
    const profitPct = parseFloat(((profit / tradeAmount) * 100).toFixed(2));

    // Update — DB trigger handle_bot_trade_completion will settle the balance.
    const { error: tradeError } = await supabaseClient
      .from('bot_trades')
      .update({
        profit_amount: roundedProfit,
        profit_percentage: profitPct,
        status: 'completed',
        resolved_at: new Date().toISOString(),
      })
      .eq('id', tradeId)
      .eq('status', 'pending');

    if (tradeError) throw tradeError;

    console.log(`Trade ${tradeId} completed by admin ${user.id}. Profit: ${roundedProfit} (${profitPct}%)`);

    return json({
      success: true,
      tradeId,
      profitAmount: roundedProfit,
      profitPercentage: profitPct,
      message: 'Trade result updated successfully',
    });
  } catch (error: any) {
    console.error('Update bot trade error:', error);
    return json({ success: false, error: error?.message ?? 'Internal error' }, 400);
  }
});
