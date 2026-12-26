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

    console.log('Daily profit cron job started');

    // Get all active auto investments
    const { data: investments, error: investmentsError } = await supabaseClient
      .from('investments')
      .select('*')
      .eq('type', 'auto')
      .eq('is_active', true);

    if (investmentsError) {
      throw investmentsError;
    }

    // Get admin settings for ROI rate
    const { data: settings } = await supabaseClient
      .from('admin_settings')
      .select('roi_rate_auto')
      .single();

    const roiRate = settings?.roi_rate_auto || 0.015; // Default 1.5%

    // Process daily profits for each investment
    for (const investment of investments || []) {
      const dailyProfit = investment.amount * roiRate;
      
      // Check if profit already exists for today
      const today = new Date().toISOString().split('T')[0];
      const { data: existingProfit } = await supabaseClient
        .from('daily_profits')
        .select('id')
        .eq('user_id', investment.user_id)
        .eq('investment_id', investment.id)
        .eq('date', today)
        .single();

      if (!existingProfit) {
        // Insert daily profit
        await supabaseClient
          .from('daily_profits')
          .insert({
            user_id: investment.user_id,
            amount: dailyProfit,
            date: today,
            source: 'auto_investment',
            investment_id: investment.id
          });

        // Update user balance
        await supabaseClient
          .from('profiles')
          .update({ 
            balance: supabaseClient.raw(`balance + ${dailyProfit}`)
          })
          .eq('user_id', investment.user_id);

        // Log user activity
        await supabaseClient.rpc('log_user_activity', {
          p_user_id: investment.user_id,
          p_activity_type: 'daily_profit',
          p_description: `Daily profit earned from auto investment`,
          p_amount: dailyProfit
        });

        console.log(`Added daily profit of $${dailyProfit} for user ${investment.user_id}`);
      }
    }

    return new Response(JSON.stringify({
      success: true,
      message: `Processed daily profits for ${investments?.length || 0} investments`
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });

  } catch (error) {
    console.error('Daily profit error:', error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});