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

    // This function is triggered when a bot trade status changes to 'completed'
    // It automatically adds the trade amount + profit back to user balance

    console.log('Bot trade completion handler triggered');

    // Get all recently completed trades that haven't had their balance settled
    const { data: completedTrades, error: tradesError } = await supabaseClient
      .from('bot_trades')
      .select('*')
      .eq('status', 'completed')
      .is('balance_settled', null);

    if (tradesError) throw tradesError;

    for (const trade of completedTrades || []) {
      try {
        // Calculate total return (original amount + profit/loss)
        const totalReturn = trade.amount + (trade.profit_amount || 0);

        // Add total return to user balance
        const { error: balanceError } = await supabaseClient
          .from('profiles')
          .update({
            balance: supabaseClient.sql`balance + ${totalReturn}`
          })
          .eq('user_id', trade.user_id);

        if (balanceError) throw balanceError;

        // Mark trade as balance settled
        const { error: markError } = await supabaseClient
          .from('bot_trades')
          .update({ balance_settled: true })
          .eq('id', trade.id);

        if (markError) throw markError;

        console.log(`Balance settled for trade ${trade.id}: User ${trade.user_id} received $${totalReturn}`);
      } catch (error) {
        console.error(`Error settling balance for trade ${trade.id}:`, error);
      }
    }

    return new Response(JSON.stringify({
      success: true,
      processedTrades: completedTrades?.length || 0,
      message: `Processed ${completedTrades?.length || 0} trade balance settlements`
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });

  } catch (error) {
    console.error('Complete bot trade balance error:', error);
    return new Response(JSON.stringify({ 
      error: error.message,
      success: false 
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});