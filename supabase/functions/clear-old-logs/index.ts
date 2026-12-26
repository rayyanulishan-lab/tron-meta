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

    // Delete logs older than 7 days
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const { data, error } = await supabaseClient
      .from('user_activity_logs')
      .delete()
      .lt('timestamp', sevenDaysAgo.toISOString());

    if (error) throw error;

    console.log(`Cleaned up old activity logs older than ${sevenDaysAgo.toISOString()}`);

    return new Response(JSON.stringify({
      success: true,
      message: 'Old activity logs cleaned up successfully',
      cleanupDate: sevenDaysAgo.toISOString()
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });

  } catch (error: any) {
    console.error('Clear old logs error:', error);
    return new Response(JSON.stringify({ 
      error: error?.message ?? 'Internal error',
      success: false 
    }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});