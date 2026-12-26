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

    const authHeader = req.headers.get('Authorization')!;
    const { data: { user } } = await supabaseClient.auth.getUser(authHeader.replace('Bearer ', ''));
    
    if (!user) {
      throw new Error('Unauthorized');
    }

    const { investmentId } = await req.json();

    if (!investmentId) {
      throw new Error('Investment ID is required');
    }

    // Get the investment (must be inactive/cancelled before reactivation)
    const { data: investment, error: investmentError } = await supabaseClient
      .from('investment_plans')
      .select('*')
      .eq('id', investmentId)
      .eq('user_id', user.id)
      .eq('status', 'cancelled')
      .single();

    if (investmentError || !investment) {
      throw new Error('Investment not found or not inactive');
    }

    // Reset the start time to current time for another 24-hour cycle and mark active
    const { error: updateError } = await supabaseClient
      .from('investment_plans')
      .update({
        start_time: new Date().toISOString(),
        last_profit_date: null, // Reset profit claim date
        status: 'active'
      })
      .eq('id', investmentId);

    if (updateError) throw updateError;

    console.log(`Investment reactivated: ${investmentId} by user ${user.id}`);

    return new Response(JSON.stringify({
      success: true,
      message: 'Investment reactivated for another 24-hour cycle'
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });

  } catch (error) {
    console.error('Reactivate investment error:', error);
    return new Response(JSON.stringify({ 
      error: error.message,
      success: false 
    }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});