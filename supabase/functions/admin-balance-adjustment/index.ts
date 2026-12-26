import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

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

    // ---- Authenticate the CALLER from the JWT (never trust an id in the body) ----
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) return json({ success: false, error: 'Unauthorized' }, 401);

    const { data: { user }, error: authError } = await supabaseClient.auth.getUser(
      authHeader.replace('Bearer ', '')
    );
    if (authError || !user) return json({ success: false, error: 'Unauthorized' }, 401);

    const { data: adminProfile } = await supabaseClient
      .from('profiles')
      .select('role')
      .eq('user_id', user.id)
      .maybeSingle();

    if (adminProfile?.role !== 'admin') {
      return json({ success: false, error: 'Forbidden: admin access required' }, 403);
    }

    // ---- Validate input ----
    let payload: any;
    try { payload = await req.json(); } catch { return json({ success: false, error: 'Invalid JSON body' }, 400); }

    const { userId, reason } = payload || {};
    const amount = Number(payload?.amount);

    if (!userId || typeof userId !== 'string') {
      return json({ success: false, error: 'userId is required' }, 400);
    }
    if (!Number.isFinite(amount) || amount === 0) {
      return json({ success: false, error: 'amount must be a non-zero number' }, 400);
    }
    if (Math.abs(amount) > 1_000_000) {
      return json({ success: false, error: 'amount exceeds the allowed limit' }, 400);
    }
    if (typeof reason !== 'string' || !reason.trim()) {
      return json({ success: false, error: 'reason is required' }, 400);
    }

    const delta = Math.round(amount * 100) / 100;

    // Update user balance via RPC (atomic increment)
    const { error: balanceError } = await supabaseClient.rpc('increment_profile_balance', {
      p_user_id: userId,
      p_delta: delta,
    });

    if (balanceError) throw balanceError;

    // Log the activity
    const activityType = delta > 0 ? 'balance_added' : 'balance_deducted';
    const description = delta > 0
      ? `Admin added balance: ${reason.trim()}`
      : `Admin deducted balance: ${reason.trim()}`;

    await supabaseClient.rpc('log_user_activity', {
      p_user_id: userId,
      p_activity_type: activityType,
      p_description: description,
      p_amount: Math.abs(delta),
    });

    console.log(`Admin ${user.id} adjusted balance for user ${userId} by $${delta}. Reason: ${reason.trim()}`);

    return json({ success: true, message: 'Balance adjusted successfully' });
  } catch (error: any) {
    console.error('Admin balance adjustment error:', error);
    return json({ error: error?.message ?? 'Internal error', success: false }, 400);
  }
});
