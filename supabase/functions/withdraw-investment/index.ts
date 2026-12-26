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
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      {
        global: {
          headers: { Authorization: req.headers.get('Authorization')! },
        },
      }
    );

    // Get the authenticated user
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      console.error('Authentication error:', authError);
      return new Response(
        JSON.stringify({ error: 'Unauthorized', details: authError?.message }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('User authenticated:', user.id);

    // Parse request body
    let investmentId: string | undefined;
    try {
      const body = await req.json();
      investmentId = body?.investmentId;
      console.log('Investment ID received:', investmentId);
    } catch (error) {
      console.error('JSON parse error:', error);
      return new Response(
        JSON.stringify({ error: 'Invalid request body' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Get user's investment plan
    let investmentPlan: any = null;
    if (investmentId) {
      const { data: plansById, error: planError } = await supabase
        .from('investment_plans')
        .select('*')
        .eq('user_id', user.id)
        .eq('id', investmentId)
        .limit(1);
      
      if (planError) {
        console.error('Database error finding investment:', planError);
        return new Response(
          JSON.stringify({ error: 'Database error', details: planError.message }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      
      investmentPlan = plansById?.[0] ?? null;
      console.log('Found investment plan by ID:', investmentPlan);
      
      if (investmentPlan && investmentPlan.status === 'cancelled') {
        console.log('Investment is paused/cancelled, proceeding with withdrawal:', investmentPlan.id);
        // Continue to credit balance; do not error to keep UX smooth
      }
    } else {
      const { data: plans, error: planError } = await supabase
        .from('investment_plans')
        .select('*')
        .eq('user_id', user.id)
        .eq('status', 'active')
        .order('created_at', { ascending: false })
        .limit(1);
      
      if (planError) {
        console.error('Database error finding latest investment:', planError);
        return new Response(
          JSON.stringify({ error: 'Database error', details: planError.message }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      
      investmentPlan = plans?.[0] ?? null;
      console.log('Found latest investment plan:', investmentPlan);
    }

    if (!investmentPlan) {
      console.log('No eligible investment plan found for user:', user.id);
      return new Response(
        JSON.stringify({ error: 'No active or cancelled investment plan found.' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Processing withdrawal for investment:', investmentPlan.id, 'Amount:', investmentPlan.amount);

    // Perform atomic withdrawal via RPC: credit balance and decrement investment amount in one transaction
    const { data: rpcResult, error: rpcError } = await supabase
      .rpc('withdraw_investment_atomic', { p_investment_id: investmentPlan.id });

    if (rpcError) {
      console.error('Atomic withdrawal RPC error:', rpcError);
      return new Response(
        JSON.stringify({ error: 'Withdrawal failed', details: rpcError.message }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const withdrawnAmount = rpcResult?.withdrawn_amount ?? investmentPlan.amount;
    const newInvestmentAmount = rpcResult?.new_investment_amount ?? 0;
    const newBalance = rpcResult?.new_balance;

    console.log(`Investment withdrawn atomically: ${withdrawnAmount} for user ${user.id}. New investment amount: ${newInvestmentAmount}`);

    return new Response(
      JSON.stringify({ 
        success: true,
        withdrawnAmount,
        newInvestmentAmount,
        newBalance,
        investmentId: investmentPlan.id,
        message: `Successfully withdrawn $${withdrawnAmount}`
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Unexpected error:', error);
    return new Response(
      JSON.stringify({ error: 'Internal server error', details: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});