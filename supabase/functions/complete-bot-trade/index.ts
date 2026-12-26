import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.53.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Get user from Authorization header
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Authorization header required' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Create anon client to verify user
    const anonSupabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      {
        global: {
          headers: { Authorization: authHeader },
        },
      }
    );

    const { data: { user }, error: authError } = await anonSupabase.auth.getUser();
    if (authError || !user) {
      console.error('Authentication error:', authError);
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check if user is admin using anon client
    const { data: profile } = await anonSupabase
      .from('profiles')
      .select('role')
      .eq('user_id', user.id)
      .single();

    if (!profile || profile.role !== 'admin') {
      return new Response(
        JSON.stringify({ error: 'Admin access required' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { tradeId, roiPercent } = await req.json();

    if (!tradeId || roiPercent === undefined) {
      return new Response(
        JSON.stringify({ error: 'Trade ID and ROI percent are required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Get pending trade
    const { data: pendingTrade, error: tradeError } = await supabase
      .from('bot_trades_pending')
      .select('*')
      .eq('id', tradeId)
      .eq('status', 'pending')
      .single();

    if (tradeError || !pendingTrade) {
      return new Response(
        JSON.stringify({ error: 'Pending trade not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Calculate profit amount
    const profitAmount = pendingTrade.trade_amount * (roiPercent / 100);
    const totalReturn = pendingTrade.trade_amount + profitAmount;

    // Get trader's current balance
    const { data: traderProfile, error: traderError } = await supabase
      .from('profiles')
      .select('balance')
      .eq('user_id', pendingTrade.user_id)
      .single();

    if (traderError || !traderProfile) {
      return new Response(
        JSON.stringify({ error: 'Trader profile not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Add profit to trader's balance
    const newBalance = traderProfile.balance + totalReturn;
    const { error: balanceError } = await supabase
      .from('profiles')
      .update({ balance: newBalance })
      .eq('user_id', pendingTrade.user_id);

    if (balanceError) {
      console.error('Balance update error:', balanceError);
      return new Response(
        JSON.stringify({ error: 'Failed to update trader balance' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Move trade to completed bot_trades table
    const { error: completedTradeError } = await supabase
      .from('bot_trades')
      .insert({
        user_id: pendingTrade.user_id,
        coin_symbol: pendingTrade.coin_symbol,
        amount: pendingTrade.trade_amount,
        profit_percentage: roiPercent,
        profit_amount: profitAmount,
        status: 'completed'
      });

    if (completedTradeError) {
      console.error('Completed trade creation error:', completedTradeError);
      // Rollback balance update
      await supabase
        .from('profiles')
        .update({ balance: traderProfile.balance })
        .eq('user_id', pendingTrade.user_id);
      
      return new Response(
        JSON.stringify({ error: 'Failed to create completed trade record' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Update pending trade status
    const { error: statusError } = await supabase
      .from('bot_trades_pending')
      .update({ status: 'completed' })
      .eq('id', tradeId);

    if (statusError) {
      console.error('Status update error:', statusError);
    }

    // Log the bot trade completion activity using service role
    const { error: logError } = await supabase.rpc('log_user_activity', {
      p_user_id: pendingTrade.user_id,
      p_activity_type: 'bot_trade_completed',
      p_description: `Bot trade completed for ${pendingTrade.coin_symbol} with ${roiPercent > 0 ? 'profit' : 'loss'} of $${Math.abs(profitAmount).toFixed(2)}`,
      p_amount: Math.abs(profitAmount)
    });

    if (logError) {
      console.error('Failed to log activity:', logError);
    }

    console.log(`Bot trade completed: ${roiPercent}% ROI for trade ${tradeId}`);

    return new Response(
      JSON.stringify({ 
        success: true, 
        profitAmount,
        totalReturn,
        newBalance
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Unexpected error:', error);
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});