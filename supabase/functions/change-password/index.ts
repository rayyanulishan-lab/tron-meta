// Verifies the user's old password using their email, then updates to the new password.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const authHeader = req.headers.get("Authorization") || "";
    const jwt = authHeader.replace("Bearer ", "");
    if (!jwt) {
      return json({ error: "Missing authorization" }, 401);
    }

    // Auth client to identify the caller
    const authClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: `Bearer ${jwt}` } },
    });

    const { data: userData, error: userErr } = await authClient.auth.getUser();
    if (userErr || !userData?.user) {
      return json({ error: "Not authenticated" }, 401);
    }
    const user = userData.user;
    if (!user.email) {
      return json({ error: "No email on account" }, 400);
    }

    const body = await req.json().catch(() => ({}));
    const oldPassword = (body.oldPassword || "").toString();
    const newPassword = (body.newPassword || "").toString();

    if (!oldPassword || !newPassword) {
      return json({ error: "Old and new passwords are required" }, 400);
    }
    if (newPassword.length < 6) {
      return json({ error: "New password must be at least 6 characters" }, 400);
    }
    if (oldPassword === newPassword) {
      return json({ error: "New password must be different from old password" }, 400);
    }

    // Verify old password by attempting a password sign-in via a fresh client
    const verifier = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    const { error: signInErr } = await verifier.auth.signInWithPassword({
      email: user.email,
      password: oldPassword,
    });
    if (signInErr) {
      return json({ error: "Old password is incorrect" }, 400);
    }
    // Sign out the verifier session immediately
    try { await verifier.auth.signOut(); } catch (_e) { /* best-effort cleanup */ }

    // Update password using service role
    const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const { error: updErr } = await admin.auth.admin.updateUserById(user.id, {
      password: newPassword,
    });
    if (updErr) {
      return json({ error: updErr.message || "Failed to update password" }, 500);
    }

    return json({ success: true });
  } catch (e) {
    console.error("change-password error", e);
    return json({ error: (e as Error).message || "Unexpected error" }, 500);
  }
});

function json(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
