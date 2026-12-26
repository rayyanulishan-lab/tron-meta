import { createClient } from "npm:@supabase/supabase-js@2";
import {
  sendMail,
  sendMailWith,
  loadMailConfig,
  depositApprovedEmail,
  withdrawalPasswordEmail,
  type MailConfig,
} from "../_shared/zoho-mailer.ts";

const SMTP_PRESETS: Record<string, { host: string; port: number }> = {
  hostinger: { host: "smtp.hostinger.com", port: 465 },
  zoho: { host: "smtppro.zoho.com", port: 465 },
  zoho_free: { host: "smtp.zoho.com", port: 465 },
  gmail: { host: "smtp.gmail.com", port: 465 },
};

function testEmailHtml(host: string) {
  return `<div style="font-family:Arial,sans-serif;background:#0f1117;color:#fff;padding:28px;border-radius:12px;">
  <h2 style="color:#e60023;margin:0 0 10px;">TRON META</h2>
  <p style="margin:0 0 8px;">Your email system is connected and working correctly.</p>
  <p style="margin:0;color:#9aa3b2;font-size:13px;">Server: ${host} &middot; ${new Date().toUTCString()}</p>
</div>`;
}


const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-admin-token, x-admin-sec",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ADMIN_PASSWORD = Deno.env.get("ADMIN_PANEL_PASSWORD") ?? "";
const TOKEN_SECRET = Deno.env.get("ADMIN_TOKEN_SECRET") ?? "";

const db = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });

async function notifyTelegram(table: string, record: Record<string, unknown>) {
  try {
    await fetch(`${SUPABASE_URL}/functions/v1/telegram-notify`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${SERVICE_KEY}`, apikey: SERVICE_KEY },
      body: JSON.stringify({ type: "update", table, record }),
    });
  } catch (e) {
    console.error("telegram notify failed", e);
  }
}

const enc = new TextEncoder();
const TOKEN_TTL_MS = 1000 * 60 * 60 * 8;

function b64url(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function hmac(data: string) {
  const key = await crypto.subtle.importKey("raw", enc.encode(TOKEN_SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64url(new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(data))));
}

async function issueToken(sec = false) {
  const payload = b64url(enc.encode(JSON.stringify({ exp: Date.now() + TOKEN_TTL_MS, sec })));
  return `${payload}.${await hmac(payload)}`;
}

async function readToken(token: string | null): Promise<{ exp: number; sec?: boolean } | null> {
  if (!token || !token.includes(".")) return null;
  const [payload, sig] = token.split(".");
  if (sig !== (await hmac(payload))) return null;
  try {
    const data = JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/")));
    return typeof data.exp === "number" && data.exp > Date.now() ? data : null;
  } catch {
    return null;
  }
}

async function verifyToken(token: string | null) {
  return Boolean(await readToken(token));
}

async function loadSecurity() {
  const { data } = await db.from("admin_security").select("*").eq("id", true).maybeSingle();
  return data as
    | { slug: string; password_1: string | null; password_2: string | null; security_password: string | null; updated_at: string }
    | null;
}


function timingSafeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// naive in-memory rate limit per instance
const attempts = new Map<string, { n: number; until: number }>();
function rateLimited(ip: string) {
  const rec = attempts.get(ip);
  return !!rec && rec.n >= 6 && Date.now() < rec.until;
}
function recordFail(ip: string) {
  const rec = attempts.get(ip) ?? { n: 0, until: 0 };
  rec.n += 1;
  rec.until = Date.now() + 5 * 60 * 1000;
  attempts.set(ip, rec);
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid request" }, 400);
  }
  const action = String(body.action ?? "");
  const ip = req.headers.get("x-forwarded-for") ?? "unknown";

  if (action === "check_slug") {
    const slug = String(body.slug ?? "").replace(/^\/+|\/+$/g, "");
    const sec = await loadSecurity();
    const current = (sec?.slug ?? "tm-control-9f3ax27q").replace(/^\/+|\/+$/g, "");
    return json({ ok: slug.length > 0 && slug === current });
  }

  if (action === "login") {
    if (rateLimited(ip)) return json({ error: "Too many attempts. Try again in a few minutes." }, 429);
    const password = String(body.password ?? "");
    const sec = await loadSecurity();
    const allowed = [sec?.password_1, sec?.password_2, ADMIN_PASSWORD].filter(
      (p): p is string => typeof p === "string" && p.length > 0,
    );
    if (!allowed.some((p) => timingSafeEqual(password, p))) {
      recordFail(ip);
      return json({ error: "Wrong password" }, 401);
    }
    attempts.delete(ip);
    return json({ token: await issueToken() });
  }

  const token = req.headers.get("x-admin-token");
  if (!(await verifyToken(token))) return json({ error: "Unauthorized" }, 401);

  const secToken = req.headers.get("x-admin-sec");
  const requireSecurity = async () => {
    const t = await readToken(secToken);
    return Boolean(t?.sec);
  };

  try {
    switch (action) {
      case "session":
        return json({ ok: true });

      case "security_unlock": {
        if (rateLimited(`sec:${ip}`)) return json({ error: "Too many attempts. Try again in a few minutes." }, 429);
        const pw = String(body.password ?? "");
        const sec = await loadSecurity();
        const expected = sec?.security_password ?? "";
        if (!expected || !timingSafeEqual(pw, expected)) {
          recordFail(`sec:${ip}`);
          return json({ error: "Wrong security password" }, 401);
        }
        attempts.delete(`sec:${ip}`);
        return json({ token: await issueToken(true) });
      }

      case "get_admin_security": {
        if (!(await requireSecurity())) return json({ error: "Security center locked" }, 403);
        const sec = await loadSecurity();
        return json({
          slug: sec?.slug ?? "tm-control-9f3ax27q",
          password_1: sec?.password_1 ?? "",
          password_2: sec?.password_2 ?? "",
          has_security_password: Boolean(sec?.security_password),
          updated_at: sec?.updated_at ?? null,
        });
      }

      case "save_admin_security": {
        if (!(await requireSecurity())) return json({ error: "Security center locked" }, 403);
        if (typeof body.slug === "string" && body.slug.trim()) {
          const { error } = await db.rpc("set_admin_slug", { p_slug: String(body.slug).trim() });
          if (error) return json({ error: error.message }, 400);
        }
        if (typeof body.password_1 === "string" && body.password_1.trim()) {
          const { error } = await db.rpc("set_admin_passwords", {
            p_password_1: String(body.password_1).trim(),
            p_password_2: typeof body.password_2 === "string" && body.password_2.trim() ? String(body.password_2).trim() : null,
          });
          if (error) return json({ error: error.message }, 400);
        }
        if (typeof body.security_password === "string" && body.security_password.trim()) {
          const { error } = await db.rpc("set_security_center_password", { p_password: String(body.security_password).trim() });
          if (error) return json({ error: error.message }, 400);
        }
        return json({ ok: true });
      }



      case "get_smtp_settings": {
        const { data } = await db.from("smtp_settings").select("*").eq("id", true).maybeSingle();
        const cfg = await loadMailConfig();
        return json({
          settings: data
            ? {
                host: data.host,
                port: data.port,
                username: data.username,
                sender_name: data.sender_name,
                from_email: data.from_email,
                enabled: data.enabled,
                updated_at: data.updated_at,
                has_password: Boolean(data.password),
              }
            : null,
          active_sender: cfg ? cfg.from_email : null,
          active_host: cfg ? cfg.host : null,
          presets: SMTP_PRESETS,
        });
      }

      case "save_smtp_settings": {
        const preset = String(body.preset ?? "custom");
        const base = SMTP_PRESETS[preset];
        const host = String(body.host ?? base?.host ?? "").trim();
        const port = Number(body.port ?? base?.port ?? 465);
        const username = String(body.username ?? "").trim();
        const senderName = String(body.sender_name ?? "TRON Meta").trim() || "TRON Meta";
        const fromEmail = String(body.from_email ?? "").trim() || username;
        let password = String(body.password ?? "");

        if (!host) return json({ error: "SMTP host is required" }, 400);
        if (!username || !username.includes("@")) return json({ error: "A valid email address is required" }, 400);
        if (!Number.isFinite(port) || port <= 0) return json({ error: "Invalid port" }, 400);

        if (!password) {
          const { data: cur } = await db.from("smtp_settings").select("password").eq("id", true).maybeSingle();
          password = String(cur?.password ?? "");
          if (!password) return json({ error: "Password is required" }, 400);
        }

        const cfg: MailConfig = { host, port, username, password, sender_name: senderName, from_email: fromEmail };

        if (body.test_to) {
          try {
            await sendMailWith(cfg, String(body.test_to), "TRON Meta – Email connection test", testEmailHtml(host));
          } catch (e) {
            return json({ error: `Connection failed: ${(e as Error).message}` }, 400);
          }
        }

        const { error } = await db.from("smtp_settings").upsert({
          id: true,
          host,
          port,
          username,
          password,
          sender_name: senderName,
          from_email: fromEmail,
          enabled: body.enabled === false ? false : true,
          updated_at: new Date().toISOString(),
        });
        if (error) return json({ error: error.message }, 400);
        return json({ ok: true, tested: Boolean(body.test_to) });
      }

      case "test_smtp": {
        const to = String(body.to ?? "").trim();
        if (!to || !to.includes("@")) return json({ error: "Enter a valid test email address" }, 400);
        const cfg = await loadMailConfig();
        if (!cfg) return json({ error: "No email settings saved yet" }, 400);
        try {
          await sendMailWith(cfg, to, "TRON Meta – Email connection test", testEmailHtml(cfg.host));
        } catch (e) {
          return json({ error: `Send failed: ${(e as Error).message}` }, 400);
        }
        return json({ ok: true, from: cfg.from_email });
      }


      case "stats": {
        const [users, dep, wdr, trades] = await Promise.all([
          db.from("profiles").select("id", { count: "exact", head: true }),
          db.from("deposits").select("id", { count: "exact", head: true }).eq("status", "pending"),
          db.from("withdrawals").select("id", { count: "exact", head: true }).eq("status", "pending"),
          db.from("bot_trades").select("id", { count: "exact", head: true }).eq("status", "pending"),
        ]);
        const { data: balances } = await db.from("profiles").select("balance");
        const total = (balances ?? []).reduce((s: number, r: { balance: number }) => s + Number(r.balance ?? 0), 0);
        return json({
          users: users.count ?? 0,
          pendingDeposits: dep.count ?? 0,
          pendingWithdrawals: wdr.count ?? 0,
          pendingTrades: trades.count ?? 0,
          totalBalance: total,
        });
      }

      case "dashboard": {
        const todayStart = new Date();
        todayStart.setUTCHours(0, 0, 0, 0);
        const sevenDaysAgo = new Date(Date.now() - 6 * 86400000);
        sevenDaysAgo.setUTCHours(0, 0, 0, 0);

        const [usersCount, newToday, depPending, wdrPending, kycPending, botPending, binPending] = await Promise.all([
          db.from("profiles").select("id", { count: "exact", head: true }),
          db.from("profiles").select("id", { count: "exact", head: true }).gte("created_at", todayStart.toISOString()),
          db.from("deposits").select("id", { count: "exact", head: true }).eq("status", "pending"),
          db.from("withdrawals").select("id", { count: "exact", head: true }).eq("status", "pending"),
          db.from("kyc_submissions").select("id", { count: "exact", head: true }).eq("status", "pending"),
          db.from("bot_trades").select("id", { count: "exact", head: true }).eq("status", "pending"),
          db.from("binary_trades").select("id", { count: "exact", head: true }).eq("status", "pending").eq("is_demo", false),
        ]);

        const [{ data: balances }, { data: deps }, { data: wdrs }, { data: bins }, { data: spots }] = await Promise.all([
          db.from("profiles").select("balance"),
          db.from("deposits").select("amount,status,created_at").eq("status", "approved").limit(5000),
          db.from("withdrawals").select("amount,status,created_at").eq("status", "approved").limit(5000),
          db.from("binary_trades").select("amount,payout_amount,status,created_at").eq("is_demo", false).limit(5000),
          db.from("spot_trades").select("fee_amount,created_at").limit(5000),
        ]);

        const totalBalance = (balances ?? []).reduce((s: number, r: any) => s + Number(r.balance ?? 0), 0);
        const totalDeposited = (deps ?? []).reduce((s: number, r: any) => s + Number(r.amount ?? 0), 0);
        const totalWithdrawn = (wdrs ?? []).reduce((s: number, r: any) => s + Number(r.amount ?? 0), 0);
        let binaryHouse = 0;
        for (const t of bins ?? []) {
          if (t.status === "win") binaryHouse -= Number(t.payout_amount ?? 0) - Number(t.amount ?? 0);
          else if (t.status === "loss") binaryHouse += Number(t.amount ?? 0);
        }
        const spotFees = (spots ?? []).reduce((s: number, r: any) => s + Number(r.fee_amount ?? 0), 0);

        const dayKey = (d: string) => new Date(d).toISOString().slice(0, 10);
        const flow: Record<string, { day: string; deposits: number; withdrawals: number; house: number }> = {};
        for (let i = 0; i < 7; i++) {
          const d = new Date(sevenDaysAgo.getTime() + i * 86400000).toISOString().slice(0, 10);
          flow[d] = { day: d, deposits: 0, withdrawals: 0, house: 0 };
        }
        for (const r of deps ?? []) { const k = dayKey(r.created_at); if (flow[k]) flow[k].deposits += Number(r.amount ?? 0); }
        for (const r of wdrs ?? []) { const k = dayKey(r.created_at); if (flow[k]) flow[k].withdrawals += Number(r.amount ?? 0); }
        for (const t of bins ?? []) {
          const k = dayKey(t.created_at);
          if (!flow[k]) continue;
          if (t.status === "win") flow[k].house -= Number(t.payout_amount ?? 0) - Number(t.amount ?? 0);
          else if (t.status === "loss") flow[k].house += Number(t.amount ?? 0);
        }

        const { data: feed } = await db
          .from("user_activity_logs")
          .select("id,user_id,activity_type,description,amount,created_at")
          .order("created_at", { ascending: false })
          .limit(25);
        const feedIds = [...new Set((feed ?? []).map((r: any) => r.user_id))];
        const { data: feedProfs } = await db.from("profiles").select("user_id,username,email,uid").in("user_id", feedIds);
        const fmap = new Map((feedProfs ?? []).map((p: any) => [p.user_id, p]));

        return json({
          users: usersCount.count ?? 0,
          newToday: newToday.count ?? 0,
          pendingDeposits: depPending.count ?? 0,
          pendingWithdrawals: wdrPending.count ?? 0,
          pendingKyc: kycPending.count ?? 0,
          pendingTrades: (botPending.count ?? 0) + (binPending.count ?? 0),
          totalBalance,
          totalDeposited,
          totalWithdrawn,
          binaryHouse,
          spotFees,
          netRevenue: binaryHouse + spotFees,
          cashFlow: totalDeposited - totalWithdrawn,
          flow: Object.values(flow),
          feed: (feed ?? []).map((r: any) => ({ ...r, profile: fmap.get(r.user_id) ?? null })),
        });
      }

      case "users": {
        const { data, error } = await db
          .from("profiles")
          .select("id,user_id,email,username,full_name,phone,balance,ref_code,referred_by,total_referrals,created_at,kyc_status,uid,country,is_banned,ban_reason,banned_until,withdrawals_locked,trading_locked,leaderboard_hidden")
          .order("created_at", { ascending: false })
          .limit(1000);
        if (error) throw error;
        return json({ rows: data });
      }

      case "user_detail": {
        const userId = String(body.user_id ?? "");
        if (!userId) return json({ error: "User is required" }, 400);
        const { data: profile, error: pe } = await db
          .from("profiles")
          .select("*")
          .eq("user_id", userId)
          .maybeSingle();
        if (pe) throw pe;
        if (!profile) return json({ error: "User not found" }, 404);

        const [dep, wdr, bin, bot, spot, assets, logs] = await Promise.all([
          db.from("deposits").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(200),
          db.from("withdrawals").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(200),
          db.from("binary_trades").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(300),
          db.from("bot_trades").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(200),
          db.from("spot_trades").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(200),
          db.from("user_crypto_assets").select("*").eq("user_id", userId),
          db.from("user_activity_logs").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(200),
        ]);

        const sum = (rows: any[] | null, key: string, filter?: (r: any) => boolean) =>
          (rows ?? []).filter((r) => (filter ? filter(r) : true)).reduce((s, r) => s + Number(r[key] ?? 0), 0);

        const realBin = (bin.data ?? []).filter((t: any) => !t.is_demo);
        const binStaked = sum(realBin, "amount", (t) => t.status !== "pending");
        const binReturned = sum(realBin, "payout_amount", (t) => t.status !== "pending");

        return json({
          profile,
          stats: {
            balance: Number(profile.balance ?? 0),
            totalDeposited: sum(dep.data, "amount", (r) => r.status === "approved"),
            totalWithdrawn: sum(wdr.data, "amount", (r) => r.status === "approved"),
            pendingDeposits: (dep.data ?? []).filter((r: any) => r.status === "pending").length,
            pendingWithdrawals: (wdr.data ?? []).filter((r: any) => r.status === "pending").length,
            trades: realBin.length,
            wins: realBin.filter((t: any) => t.status === "win").length,
            losses: realBin.filter((t: any) => t.status === "loss").length,
            tradeVolume: binStaked,
            tradeNet: binReturned - binStaked,
            spotFees: sum(spot.data, "fee_amount"),
          },
          deposits: dep.data ?? [],
          withdrawals: wdr.data ?? [],
          binary_trades: bin.data ?? [],
          bot_trades: bot.data ?? [],
          spot_trades: spot.data ?? [],
          assets: assets.data ?? [],
          logs: logs.data ?? [],
        });
      }

      case "get_pnl_override": {
        const userId = String(body.user_id ?? "");
        const { data } = await db.from("dashboard_overrides").select("*").eq("user_id", userId).maybeSingle();
        return json({ row: data ?? null });
      }

      case "set_pnl_override": {
        const userId = String(body.user_id ?? "");
        if (!userId) return json({ error: "User is required" }, 400);
        const row = {
          user_id: userId,
          use_today_override: !!body.enabled,
          today_profit_override: Number(body.value ?? 0) || 0,
          updated_at: new Date().toISOString(),
        };
        const { data: existing } = await db.from("dashboard_overrides").select("id").eq("user_id", userId).maybeSingle();
        const { error } = existing
          ? await db.from("dashboard_overrides").update(row).eq("user_id", userId)
          : await db.from("dashboard_overrides").insert(row);
        if (error) return json({ error: error.message }, 400);
        return json({ ok: true });
      }

      case "set_user_flags": {
        const userId = String(body.user_id ?? "");
        if (!userId) return json({ error: "User is required" }, 400);
        const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
        if (typeof body.is_banned === "boolean") patch.is_banned = body.is_banned;
        if (typeof body.withdrawals_locked === "boolean") patch.withdrawals_locked = body.withdrawals_locked;
        if (typeof body.trading_locked === "boolean") patch.trading_locked = body.trading_locked;
        if (typeof body.leaderboard_hidden === "boolean") patch.leaderboard_hidden = body.leaderboard_hidden;
        if ("ban_reason" in body) patch.ban_reason = String(body.ban_reason ?? "").trim() || null;
        if ("banned_until" in body) {
          const raw = String(body.banned_until ?? "").trim();
          patch.banned_until = raw ? new Date(raw).toISOString() : null;
        }
        const { error } = await db.from("profiles").update(patch).eq("user_id", userId);
        if (error) throw error;
        await db.from("user_activity_logs").insert({
          user_id: userId,
          activity_type: "admin_account_control",
          description: `Account controls updated by admin (${Object.keys(patch).filter((k) => k !== "updated_at").join(", ")})`,
        });
        return json({ ok: true });
      }

      case "delete_user": {
        const userId = String(body.user_id ?? "");
        if (!userId) return json({ error: "User is required" }, 400);
        const tables = [
          "user_activity_logs", "binary_trades", "bot_trades", "bot_trades_pending",
          "spot_trades", "spot_orders", "user_crypto_assets", "deposits", "withdrawals",
          "withdraw_passwords", "kyc_submissions", "investments", "investment_plans",
          "daily_profits", "user_event_progress", "binary_demo_accounts", "dashboard_overrides",
        ];
        for (const t of tables) {
          await db.from(t).delete().eq("user_id", userId);
        }
        await db.from("profiles").delete().eq("user_id", userId);
        const { error } = await db.auth.admin.deleteUser(userId);
        if (error) return json({ error: error.message }, 400);
        return json({ ok: true });
      }

      case "overwrite_record": {
        const entity = String(body.entity ?? "");
        if (!OVERWRITE_TABLES.includes(entity)) return json({ error: "Unknown record type" }, 400);
        const id = String(body.id ?? "");
        const patch = body.patch as Record<string, unknown>;
        if (!id || !patch || typeof patch !== "object") return json({ error: "Invalid data" }, 400);
        const allowed = OVERWRITE_FIELDS[entity] ?? [];
        const clean: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(patch)) {
          if (allowed.includes(k)) clean[k] = v === "" ? null : v;
        }
        if (!Object.keys(clean).length) return json({ error: "Nothing to change" }, 400);
        const { error } = await db.from(entity).update(clean).eq("id", id);
        if (error) return json({ error: error.message }, 400);
        return json({ ok: true });
      }

      case "delete_record": {
        const entity = String(body.entity ?? "");
        if (!OVERWRITE_TABLES.includes(entity)) return json({ error: "Unknown record type" }, 400);
        const id = String(body.id ?? "");
        if (!id) return json({ error: "Missing id" }, 400);
        const { error } = await db.from(entity).delete().eq("id", id);
        if (error) return json({ error: error.message }, 400);
        return json({ ok: true });
      }

      case "clear_user_records": {
        const entity = String(body.entity ?? "");
        if (!OVERWRITE_TABLES.includes(entity)) return json({ error: "Unknown record type" }, 400);
        const userId = String(body.user_id ?? "");
        if (!userId) return json({ error: "User is required" }, 400);
        const { error } = await db.from(entity).delete().eq("user_id", userId);
        if (error) return json({ error: error.message }, 400);
        return json({ ok: true });
      }



      case "withdraw_passwords": {
        const search = String(body.search ?? "").trim().toLowerCase();
        const { data, error } = await db
          .from("withdraw_passwords")
          .select("id,user_id,email,plain_pass,withdraw_pass,created_at,used_at")
          .order("created_at", { ascending: false })
          .limit(500);
        if (error) throw error;
        const ids = [...new Set((data ?? []).map((r: { user_id: string }) => r.user_id))];
        const { data: profs } = await db
          .from("profiles")
          .select("user_id,uid,email,username,full_name,balance")
          .in("user_id", ids);
        const map = new Map((profs ?? []).map((p: { user_id: string }) => [p.user_id, p]));
        let rows = (data ?? []).map((r: any) => ({
          id: r.id,
          user_id: r.user_id,
          email: r.email,
          created_at: r.created_at,
          used_at: r.used_at,
          password: r.plain_pass ?? null,
          hidden: !r.plain_pass,
          profile: map.get(r.user_id) ?? null,
        }));
        if (search) {
          rows = rows.filter((r: any) =>
            String(r.email ?? "").toLowerCase().includes(search) ||
            String(r.profile?.uid ?? "").includes(search) ||
            String(r.profile?.username ?? "").toLowerCase().includes(search) ||
            String(r.profile?.full_name ?? "").toLowerCase().includes(search)
          );
        }
        return json({ rows });
      }

      case "set_withdraw_password": {
        const userId = String(body.user_id ?? "");
        let password = String(body.password ?? "").trim();
        if (!userId) return json({ error: "User is required" }, 400);
        if (!password) password = String(Math.floor(10000000 + Math.random() * 90000000));
        if (password.length < 4 || password.length > 32) {
          return json({ error: "Password must be 4-32 characters" }, 400);
        }
        const { data: prof } = await db.from("profiles").select("email").eq("user_id", userId).maybeSingle();
        const digest = await crypto.subtle.digest("SHA-256", enc.encode(password));
        const hashed = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
        await db.from("withdraw_passwords").delete().eq("user_id", userId);
        const { error } = await db.from("withdraw_passwords").insert({
          user_id: userId,
          withdraw_pass: `sha256:${hashed}`,
          plain_pass: password,
          email: prof?.email ?? "",
        });
        if (error) throw error;
        await db.from("user_activity_logs").insert({
          user_id: userId,
          activity_type: "withdraw_password_set",
          description: "Withdrawal password issued by admin",
        });
        return json({ ok: true, password });
      }

      case "email_withdraw_password": {
        const userId = String(body.user_id ?? "");
        if (!userId) return json({ error: "User is required" }, 400);
        const { data: rec } = await db
          .from("withdraw_passwords")
          .select("plain_pass,email")
          .eq("user_id", userId)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        if (!rec?.plain_pass) return json({ error: "No visible password for this user — issue a new one first" }, 400);
        const { data: prof } = await db
          .from("profiles")
          .select("email,username,full_name")
          .eq("user_id", userId)
          .maybeSingle();
        const to = prof?.email || rec.email;
        if (!to) return json({ error: "This user has no email address" }, 400);
        await sendMail(
          to,
          "Your Withdrawal Password – TRON Meta",
          withdrawalPasswordEmail({
            username: prof?.full_name || prof?.username || to,
            password: String(rec.plain_pass),
            date: new Date().toUTCString(),
          }),
        );
        await db.from("user_activity_logs").insert({
          user_id: userId,
          activity_type: "withdraw_password_emailed",
          description: "Withdrawal password emailed by admin",
        });
        return json({ ok: true, email: to });
      }


      case "set_user_kyc": {
        const userId = String(body.user_id ?? "");
        const status = String(body.status ?? "");
        if (!userId || !["verified", "unverified", "pending", "rejected"].includes(status)) {
          return json({ error: "Invalid request" }, 400);
        }
        const { error } = await db
          .from("profiles")
          .update({ kyc_status: status, updated_at: new Date().toISOString() })
          .eq("user_id", userId);
        if (error) throw error;
        await db.from("user_activity_logs").insert({
          user_id: userId,
          activity_type: "kyc_admin_update",
          description: status === "verified"
            ? "Identity verified by admin — all features unlocked"
            : `Identity status set to ${status} by admin`,
        });
        return json({ ok: true, kyc_status: status });
      }


      case "adjust_balance": {
        const userId = String(body.user_id ?? "");
        const delta = Number(body.delta ?? 0);
        if (!userId || !Number.isFinite(delta) || delta === 0) return json({ error: "Invalid amount" }, 400);
        const { data: prof, error: e1 } = await db.from("profiles").select("balance").eq("user_id", userId).single();
        if (e1) throw e1;
        const next = Number(prof.balance ?? 0) + delta;
        if (next < 0) return json({ error: "Balance cannot go below zero" }, 400);
        const { error: e2 } = await db.from("profiles").update({ balance: next, updated_at: new Date().toISOString() }).eq("user_id", userId);
        if (e2) throw e2;
        await db.from("user_activity_logs").insert({
          user_id: userId,
          activity_type: "admin_adjustment",
          description: String(body.reason ?? "Balance adjusted by admin"),
          amount: delta,
        });
        return json({ ok: true, balance: next });
      }

      case "deposits":
      case "withdrawals": {
        const table = action;
        const { data, error } = await db.from(table).select("*").order("created_at", { ascending: false }).limit(500);
        if (error) throw error;
        const ids = [...new Set((data ?? []).map((r: { user_id: string }) => r.user_id))];
        const { data: profs } = await db.from("profiles").select("user_id,email,username,full_name,balance").in("user_id", ids);
        const map = new Map((profs ?? []).map((p: { user_id: string }) => [p.user_id, p]));
        return json({ rows: (data ?? []).map((r: { user_id: string }) => ({ ...r, profile: map.get(r.user_id) ?? null })) });
      }

      case "set_deposit_status":
      case "set_withdrawal_status": {
        const table = action === "set_deposit_status" ? "deposits" : "withdrawals";
        const id = String(body.id ?? "");
        const status = String(body.status ?? "");
        if (!id || !["approved", "rejected", "pending"].includes(status)) return json({ error: "Invalid status" }, 400);
        const { data: row, error: e0 } = await db.from(table).select("*").eq("id", id).single();
        if (e0) throw e0;
        if (row.status === status) return json({ ok: true });

        // Balance credit/deduct + activity log are handled by database triggers.
        if (table === "withdrawals" && status === "approved" && !row.balance_deducted) {
          const { data: p } = await db.from("profiles").select("balance").eq("user_id", row.user_id).single();
          if (Number(p?.balance ?? 0) < Number(row.amount)) return json({ error: "User balance is too low" }, 400);
        }

        const patch: Record<string, unknown> = { status };
        if (table === "withdrawals") patch.processed_at = new Date().toISOString();
        if (table === "deposits" && status === "approved") patch.approved_at = new Date().toISOString();
        const { error } = await db.from(table).update(patch).eq("id", id);
        if (error) throw error;
        if (status !== "pending") await notifyTelegram(table === "deposits" ? "deposit_decision" : "withdrawal_decision", { ...row, ...patch });
        if (table === "deposits" && status === "approved") {
          try {
            const { data: prof } = await db
              .from("profiles")
              .select("email,username,full_name,balance")
              .eq("user_id", row.user_id)
              .maybeSingle();
            if (prof?.email) {
              await sendMail(
                prof.email,
                "Deposit Confirmed – TRON Meta",
                depositApprovedEmail({
                  username: prof.full_name || prof.username || "Valued User",
                  amount: Number(row.amount ?? 0).toFixed(2),
                  method: row.wallet_method ?? row.method ?? "Crypto",
                  txid: row.transaction_hash ?? row.txid ?? null,
                  date: new Date().toUTCString(),
                  balance: prof.balance != null ? Number(prof.balance).toFixed(2) as unknown as number : null,
                }),
              );
            }
          } catch (mailErr) {
            console.error("deposit email failed", mailErr);
          }
        }
        return json({ ok: true });

      }

      case "spot_trades": {
        const type = String(body.trade_type ?? "");
        const search = String(body.search ?? "").trim();
        let query = db.from("spot_trades").select("*").order("created_at", { ascending: false }).limit(500);
        if (type === "BUY" || type === "SELL") query = query.eq("trade_type", type);
        const { data, error } = await query;
        if (error) throw error;
        const ids = [...new Set((data ?? []).map((r: { user_id: string }) => r.user_id))];
        const { data: profs } = await db.from("profiles").select("user_id,uid,email,username,full_name").in("user_id", ids);
        const map = new Map((profs ?? []).map((p: { user_id: string }) => [p.user_id, p]));
        let rows = (data ?? []).map((r: { user_id: string }) => ({ ...r, profile: map.get(r.user_id) ?? null }));
        if (search) {
          const q = search.toLowerCase();
          rows = rows.filter((r: any) =>
            String(r.profile?.uid ?? "").includes(q) ||
            String(r.profile?.email ?? "").toLowerCase().includes(q) ||
            String(r.profile?.username ?? "").toLowerCase().includes(q) ||
            String(r.coin_symbol ?? "").toLowerCase().includes(q)
          );
        }
        const totals = rows.reduce(
          (acc: any, r: any) => {
            acc.fees += Number(r.fee_amount ?? 0);
            acc.volume += Number(r.total_usdt ?? 0);
            if (r.trade_type === "BUY") acc.buys += 1; else acc.sells += 1;
            return acc;
          },
          { fees: 0, volume: 0, buys: 0, sells: 0 },
        );
        return json({ rows, totals });
      }

      case "binary_trades": {
        const status = String(body.status ?? "");
        const search = String(body.search ?? "").trim().toLowerCase();
        const scopeRaw = String(body.scope ?? "real");
        const scope = ["real", "demo", "all"].includes(scopeRaw) ? scopeRaw : "real";
        let query = db.from("binary_trades").select("*").order("created_at", { ascending: false }).limit(500);
        if (["pending", "win", "loss", "tie"].includes(status)) query = query.eq("status", status);
        if (scope === "real") query = query.eq("is_demo", false);
        else if (scope === "demo") query = query.eq("is_demo", true);
        const { data, error } = await query;
        if (error) throw error;
        const ids = [...new Set((data ?? []).map((r: { user_id: string }) => r.user_id))];
        const { data: profs } = await db.from("profiles").select("user_id,uid,email,username,full_name").in("user_id", ids);
        const map = new Map((profs ?? []).map((p: { user_id: string }) => [p.user_id, p]));
        let rows = (data ?? []).map((r: { user_id: string }) => ({ ...r, profile: map.get(r.user_id) ?? null }));
        if (search) {
          rows = rows.filter((r: any) =>
            String(r.profile?.uid ?? "").includes(search) ||
            String(r.profile?.email ?? "").toLowerCase().includes(search) ||
            String(r.profile?.username ?? "").toLowerCase().includes(search) ||
            String(r.coin_symbol ?? "").toLowerCase().includes(search)
          );
        }
        // Money figures (staked volume + platform net) only ever count real-balance
        // trades. Demo play never touches revenue.
        const totals = rows.reduce(
          (acc: any, r: any) => {
            const real = !r.is_demo;
            if (real) acc.volume += Number(r.amount ?? 0);
            if (r.status === "win") {
              acc.wins += 1;
              if (real) acc.house -= Number(r.payout_amount ?? 0) - Number(r.amount ?? 0);
            } else if (r.status === "loss") {
              acc.losses += 1;
              if (real) acc.house += Number(r.amount ?? 0);
            } else if (r.status === "pending") acc.pending += 1;
            return acc;
          },
          { volume: 0, wins: 0, losses: 0, pending: 0, house: 0 },
        );
        const { data: settingRows } = await db
          .from("admin_settings")
          .select("key, value")
          .in("key", [
            "binary_payout_rate",
            "binary_otc_mode",
            "binary_win_ratio_profit",
            "binary_win_ratio_loss",
          ]);
        const sMap = new Map<string, string>();
        for (const r of settingRows ?? []) sMap.set(String(r.key), String(r.value ?? ""));
        const clampRatio = (v: string | undefined, fallback: number) => {
          const n = Number(v);
          return Number.isFinite(n) && n >= 1 && n <= 10 ? n : fallback;
        };
        return json({
          rows,
          totals,
          scope,
          payout_rate: Number(sMap.get("binary_payout_rate") ?? 85),
          otc_mode: String(sMap.get("binary_otc_mode") ?? "unpredictable"),
          win_ratio_profit: clampRatio(sMap.get("binary_win_ratio_profit"), 8),
          win_ratio_loss: clampRatio(sMap.get("binary_win_ratio_loss"), 3),
        });
      }

      case "set_binary_otc_mode": {
        const mode = String(body.mode ?? "");
        if (!["high_profit", "high_loss", "unpredictable"].includes(mode)) {
          return json({ error: "Invalid mode" }, 400);
        }
        const { data: existing } = await db.from("admin_settings").select("id").eq("key", "binary_otc_mode").maybeSingle();
        if (existing) {
          const { error } = await db.from("admin_settings").update({ value: mode }).eq("id", existing.id);
          if (error) throw error;
        } else {
          const { error } = await db.from("admin_settings").insert({ key: "binary_otc_mode", value: mode });
          if (error) throw error;
        }
        return json({ ok: true, mode });
      }

      case "set_binary_win_ratio": {
        const mode = String(body.mode ?? "");
        const wins = Number(body.wins);
        const key = mode === "high_profit"
          ? "binary_win_ratio_profit"
          : mode === "high_loss"
          ? "binary_win_ratio_loss"
          : "";
        if (!key) return json({ error: "Invalid mode" }, 400);
        if (!Number.isInteger(wins) || wins < 1 || wins > 10) {
          return json({ error: "Wins per 10 trades must be between 1 and 10" }, 400);
        }
        const { data: existing } = await db.from("admin_settings").select("id").eq("key", key).maybeSingle();
        if (existing) {
          const { error } = await db.from("admin_settings").update({ value: String(wins) }).eq("id", existing.id);
          if (error) throw error;
        } else {
          const { error } = await db.from("admin_settings").insert({ key, value: String(wins) });
          if (error) throw error;
        }
        return json({ ok: true, mode, wins });
      }

      case "set_binary_payout": {
        const rate = Number(body.rate);
        if (!Number.isFinite(rate) || rate < 1 || rate > 500) return json({ error: "Payout must be between 1 and 500" }, 400);
        const { data: existing } = await db.from("admin_settings").select("id").eq("key", "binary_payout_rate").maybeSingle();
        if (existing) {
          const { error } = await db.from("admin_settings").update({ value: String(rate) }).eq("id", existing.id);
          if (error) throw error;
        } else {
          const { error } = await db.from("admin_settings").insert({ key: "binary_payout_rate", value: String(rate) });
          if (error) throw error;
        }
        return json({ ok: true, rate });
      }



      case "trades": {
        const { data, error } = await db.from("bot_trades").select("*").order("created_at", { ascending: false }).limit(500);
        if (error) throw error;
        const ids = [...new Set((data ?? []).map((r: { user_id: string }) => r.user_id))];
        const { data: profs } = await db.from("profiles").select("user_id,email,username,full_name").in("user_id", ids);
        const map = new Map((profs ?? []).map((p: { user_id: string }) => [p.user_id, p]));
        return json({ rows: (data ?? []).map((r: { user_id: string }) => ({ ...r, profile: map.get(r.user_id) ?? null })) });
      }

      case "settle_trade": {
        const id = String(body.id ?? "");
        const profit = Number(body.profit_amount ?? 0);
        if (!id || !Number.isFinite(profit)) return json({ error: "Invalid profit amount" }, 400);
        const { data: t, error: e0 } = await db.from("bot_trades").select("*").eq("id", id).single();
        if (e0) throw e0;
        if (t.balance_settled) return json({ error: "Trade already settled" }, 400);
        // Fee, net profit and the balance payout are applied by a database trigger.
        const { error } = await db.from("bot_trades").update({
          status: "completed",
          profit_amount: profit,
          resolved_at: new Date().toISOString(),
        }).eq("id", id);
        if (error) throw error;
        await db.from("user_activity_logs").insert({ user_id: t.user_id, activity_type: "trade_settled", description: "AI trade settled by admin", amount: profit });
        return json({ ok: true });
      }

      case "cancel_trade": {
        const id = String(body.id ?? "");
        if (!id) return json({ error: "Missing id" }, 400);
        const { data: t, error: e0 } = await db.from("bot_trades").select("*").eq("id", id).single();
        if (e0) throw e0;
        if (t.balance_settled || t.status !== "pending") return json({ error: "Only pending trades can be cancelled" }, 400);
        const { data: upd, error } = await db.from("bot_trades").update({ status: "cancelled", resolved_at: new Date().toISOString(), profit_amount: 0 }).eq("id", id).eq("status", "pending").select("id");
        if (error) throw error;
        if (!upd?.length) return json({ error: "Trade already processed" }, 409);
        const refund = Number(t.trade_amount ?? t.amount ?? 0);
        if (refund > 0) await db.rpc("increment_profile_balance", { p_user_id: t.user_id, p_delta: refund });
        await db.from("user_activity_logs").insert({ user_id: t.user_id, activity_type: "trade_cancelled", description: "AI trade cancelled and refunded by admin", amount: refund });
        return json({ ok: true });
      }

      case "delete_trade": {
        const id = String(body.id ?? "");
        if (!id) return json({ error: "Missing id" }, 400);
        const { error } = await db.from("bot_trades").delete().eq("id", id);
        if (error) throw error;
        return json({ ok: true });
      }

      case "investments": {
        const { data, error } = await db.from("investment_plans").select("*").order("created_at", { ascending: false }).limit(500);
        if (error) throw error;
        const ids = [...new Set((data ?? []).map((r: { user_id: string }) => r.user_id))];
        const { data: profs } = await db.from("profiles").select("user_id,email,username,full_name,uid,balance").in("user_id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]);
        const map = new Map((profs ?? []).map((p: { user_id: string }) => [p.user_id, p]));
        return json({ rows: (data ?? []).map((r: { user_id: string }) => ({ ...r, profile: map.get(r.user_id) ?? null })) });
      }

      case "investment_update": {
        const id = String(body.id ?? "");
        if (!id) return json({ error: "Missing id" }, 400);
        const patch: Record<string, unknown> = {};
        for (const k of ["amount", "daily_profit", "total_earned"]) {
          if (k in body) {
            const n = Number(body[k]);
            if (!Number.isFinite(n) || n < 0) return json({ error: `Invalid ${k}` }, 400);
            patch[k] = n;
          }
        }
        if ("tier_name" in body) patch.tier_name = String(body.tier_name ?? "").slice(0, 60) || null;
        if ("status" in body) {
          const st = String(body.status);
          if (!["active", "paused", "completed", "cancelled"].includes(st)) return json({ error: "Invalid status" }, 400);
          patch.status = st;
        }
        if (!Object.keys(patch).length) return json({ error: "Nothing to update" }, 400);
        const { error } = await db.from("investment_plans").update(patch).eq("id", id);
        if (error) throw error;
        return json({ ok: true });
      }

      case "investment_credit_profit": {
        const id = String(body.id ?? "");
        const amt = Number(body.amount);
        if (!id || !Number.isFinite(amt) || amt <= 0) return json({ error: "Invalid amount" }, 400);
        const { data: inv, error: e0 } = await db.from("investment_plans").select("*").eq("id", id).single();
        if (e0) throw e0;
        const { error } = await db.from("investment_plans").update({ total_earned: Number(inv.total_earned ?? 0) + amt, last_profit_date: new Date().toISOString().slice(0, 10) }).eq("id", id);
        if (error) throw error;
        await db.rpc("increment_profile_balance", { p_user_id: inv.user_id, p_delta: amt });
        await db.from("daily_profits").insert({ user_id: inv.user_id, amount: amt, date: new Date().toISOString().slice(0, 10), source: "investment_admin" });
        await db.from("user_activity_logs").insert({ user_id: inv.user_id, activity_type: "investment_profit", description: "Investment profit credited by admin", amount: amt });
        return json({ ok: true });
      }

      case "investment_close": {
        const id = String(body.id ?? "");
        const refund = body.refund === true;
        if (!id) return json({ error: "Missing id" }, 400);
        const { data: inv, error: e0 } = await db.from("investment_plans").select("*").eq("id", id).single();
        if (e0) throw e0;
        if (!["active", "paused"].includes(inv.status)) return json({ error: "Investment is not running" }, 400);
        const { data: upd, error } = await db.from("investment_plans").update({ status: refund ? "cancelled" : "completed" }).eq("id", id).in("status", ["active", "paused"]).select("id");
        if (error) throw error;
        if (!upd?.length) return json({ error: "Investment already closed" }, 409);
        const amt = Number(inv.amount ?? 0);
        if (refund && amt > 0) await db.rpc("increment_profile_balance", { p_user_id: inv.user_id, p_delta: amt });
        await db.from("user_activity_logs").insert({ user_id: inv.user_id, activity_type: "investment_closed", description: refund ? "Investment cancelled and principal refunded by admin" : "Investment stopped by admin", amount: refund ? amt : null });
        return json({ ok: true });
      }

      case "investment_delete": {
        const id = String(body.id ?? "");
        if (!id) return json({ error: "Missing id" }, 400);
        const { error } = await db.from("investment_plans").delete().eq("id", id);
        if (error) throw error;
        return json({ ok: true });
      }

      // ---- KYC ----
      case "kyc_list": {
        const status = String(body.status ?? "pending");
        let query = db.from("kyc_submissions").select("*").order("created_at", { ascending: false }).limit(300);
        if (["pending", "verified", "rejected", "info_requested"].includes(status)) query = query.eq("status", status);
        const { data, error } = await query;
        if (error) throw error;
        const ids = [...new Set((data ?? []).map((r: { user_id: string }) => r.user_id))];
        const { data: profs } = await db.from("profiles").select("user_id,uid,email,username,full_name").in("user_id", ids);
        const map = new Map((profs ?? []).map((p: { user_id: string }) => [p.user_id, p]));
        return json({ rows: (data ?? []).map((r: { user_id: string }) => ({ ...r, profile: map.get(r.user_id) ?? null })) });
      }

      case "kyc_detail": {
        const id = String(body.id ?? "");
        if (!id) return json({ error: "Missing id" }, 400);
        const { data: row, error } = await db.from("kyc_submissions").select("*").eq("id", id).single();
        if (error) throw error;
        const sign = async (path: string | null) => {
          if (!path) return null;
          const { data } = await db.storage.from("kyc-documents").createSignedUrl(path, 60 * 30);
          return data?.signedUrl ?? null;
        };
        return json({
          row,
          images: {
            front: await sign(row.front_path),
            back: await sign(row.back_path),
            selfie: await sign(row.selfie_path),
          },
        });
      }

      case "kyc_decide": {
        const id = String(body.id ?? "");
        const decision = String(body.decision ?? "");
        const reason = String(body.reason ?? "").trim();
        if (!id || !["verified", "rejected", "info_requested"].includes(decision)) return json({ error: "Invalid decision" }, 400);
        if (["rejected", "info_requested"].includes(decision) && !reason) return json({ error: "A review note is required" }, 400);
        const { data: updated, error } = await db
          .from("kyc_submissions")
          .update({
            status: decision,
            rejection_reason: decision === "rejected" ? reason : null,
            info_request_note: decision === "info_requested" ? reason : null,
            info_requested_at: decision === "info_requested" ? new Date().toISOString() : null,
            reviewed_at: decision === "info_requested" ? null : new Date().toISOString(),
          })
          .eq("id", id)
          .eq("status", "pending")
          .select("*")
          .maybeSingle();
        if (error) throw error;
        if (!updated) return json({ error: "This submission has already been reviewed" }, 409);
        await notifyTelegram("kyc_decision", updated);
        return json({ ok: true });
      }

      // ---- event banner upload ----
      case "upload_banner": {
        const dataUrl = String(body.data ?? "");
        const match = /^data:(image\/(png|jpeg|jpg|webp|gif));base64,(.+)$/i.exec(dataUrl);
        if (!match) return json({ error: "Upload a PNG, JPG, WEBP or GIF image" }, 400);
        const contentType = match[1].toLowerCase();
        const binary = atob(match[3]);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
        if (bytes.length > 5 * 1024 * 1024) return json({ error: "Image must be 5 MB or smaller" }, 400);
        const ext = contentType.split("/")[1].replace("jpeg", "jpg");
        const path = `banners/${crypto.randomUUID()}.${ext}`;
        const up = await db.storage.from("event-banners").upload(path, bytes, { contentType, upsert: false });
        if (up.error) return json({ error: up.error.message }, 500);
        const signed = await db.storage.from("event-banners").createSignedUrl(path, 60 * 60 * 24 * 365 * 10);
        if (signed.error || !signed.data) return json({ error: signed.error?.message ?? "Could not create image link" }, 500);
        return json({ url: signed.data.signedUrl, path });
      }


      // ---- generic settings tables ----
      case "list": {
        const table = String(body.table ?? "");
        if (!ALLOWED_TABLES.includes(table)) return json({ error: "Unknown section" }, 400);
        const { data, error } = await db.from(table).select("*").limit(500);
        if (error) throw error;
        return json({ rows: data });
      }
      case "upsert": {
        const table = String(body.table ?? "");
        if (!ALLOWED_TABLES.includes(table)) return json({ error: "Unknown section" }, 400);
        const row = body.row as Record<string, unknown>;
        if (!row || typeof row !== "object") return json({ error: "Invalid data" }, 400);
        const { error } = await db.from(table).upsert(row);
        if (error) throw error;
        return json({ ok: true });
      }
      case "remove": {
        const table = String(body.table ?? "");
        if (!ALLOWED_TABLES.includes(table)) return json({ error: "Unknown section" }, 400);
        const id = String(body.id ?? "");
        if (!id) return json({ error: "Missing id" }, 400);
        const { error } = await db.from(table).delete().eq("id", id);
        if (error) throw error;
        return json({ ok: true });
      }

      default:
        return json({ error: "Unknown action" }, 400);
    }
  } catch (err) {
    return json({ error: (err as Error).message ?? "Something went wrong" }, 500);
  }
});

const ALLOWED_TABLES = [
  "admin_wallet",
  "binance_direct_options",
  "coins",
  "contact_info",
  "social_media_links",
  "leaderboard",
  "events",
  "investment_plans",
];

const OVERWRITE_TABLES = [
  "deposits",
  "withdrawals",
  "binary_trades",
  "bot_trades",
  "spot_trades",
  "user_activity_logs",
  "user_crypto_assets",
];

const OVERWRITE_FIELDS: Record<string, string[]> = {
  deposits: ["amount", "status", "transaction_hash", "wallet_method", "platform", "created_at", "approved_at"],
  withdrawals: ["amount", "status", "wallet_address", "platform", "transaction_hash", "created_at", "processed_at"],
  binary_trades: ["status", "amount", "direction", "entry_price", "exit_price", "payout_amount", "placed_at", "expire_at", "settled_at", "created_at"],
  bot_trades: ["status", "amount", "trade_amount", "profit_amount", "net_profit", "direction", "created_at", "resolved_at", "trade_time"],
  spot_trades: ["trade_type", "price", "quantity", "total_usdt", "fee_amount", "net_usdt", "created_at"],
  user_activity_logs: ["activity_type", "description", "amount", "timestamp", "created_at"],
  user_crypto_assets: ["quantity", "total_spent_usdt", "created_at"],
};
