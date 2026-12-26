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

    // Find all pending trades that are older than 12 hours
    const twelveHoursAgo = new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString();
    
    const { data: expiredTrades, error: fetchError } = await supabaseClient
      .from('bot_trades')
      .select('*')
      .eq('status', 'pending')
      .lt('trade_time', twelveHoursAgo);

    if (fetchError) throw fetchError;

    if (expiredTrades && expiredTrades.length > 0) {
      console.log(`Found ${expiredTrades.length} expired trades to process`);

      // Update all expired trades
      const { error: updateError } = await supabaseClient
        .from('bot_trades')
        .update({
          status: 'expired',
          profit_amount: 0,
          resolved_at: new Date().toISOString()
        })
        .eq('status', 'pending')
        .lt('trade_time', twelveHoursAgo);

      if (updateError) throw updateError;

      console.log(`Successfully expired ${expiredTrades.length} trades`);
    } else {
      console.log('No expired trades found');
    }

    return new Response(JSON.stringify({
      success: true,
      expiredCount: expiredTrades?.length || 0,
      message: `Processed ${expiredTrades?.length || 0} expired trades`
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });

  } catch (error) {
    console.error('Expire trades error:', error);
    return new Response(JSON.stringify({ 
      error: error.message,
      success: false 
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});