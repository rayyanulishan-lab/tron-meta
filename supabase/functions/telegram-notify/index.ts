import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const ADMIN_URL = 'https://tronmeta.site/tm-control-9f3ax27q';

function esc(v: unknown): string {
  return String(v ?? 'N/A').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });

  try {
    const BOT_TOKEN = Deno.env.get('BOT_TOKEN') ?? Deno.env.get('TELEGRAM_BOT_TOKEN');
    const CHAT_ID = Deno.env.get('CHAT_ID') ?? Deno.env.get('TELEGRAM_CHAT_ID');
    if (!BOT_TOKEN || !CHAT_ID) return json(500, { error: 'Missing Telegram credentials' });

    const { type, table, record = {}, old_record } = await req.json();
    if (typeof table !== 'string' || typeof record !== 'object') return json(400, { error: 'Invalid payload' });

    // Enrich with profile details
    let profile: any = null;
    if (record.user_id) {
      try {
        const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
        const { data } = await sb.from('profiles').select('*').eq('user_id', record.user_id).maybeSingle();
        profile = data;
      } catch (_) { /* ignore */ }
    }

    const time = new Date().toLocaleString('en-GB', { timeZone: 'UTC', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true }) + ' UTC';
    const flag = (c: unknown) => {
      const s = String(c ?? '').trim();
      if (/^[A-Za-z]{2}$/.test(s)) return String.fromCodePoint(...[...s.toUpperCase()].map((ch) => 127397 + ch.charCodeAt(0)));
      return '';
    };
    const amount = record.amount != null ? `$${Number(record.amount).toFixed(2)}` : 'N/A';
    const userLines =
      `👤 Username: ${esc(profile?.username ?? record.username)}\n` +
      `📧 Email: ${esc(profile?.email ?? record.email)}\n` +
      `🆔 UID: <code>${esc(profile?.uid ?? profile?.short_id ?? record.user_id)}</code>\n`;

    let msg = '';
    if (table === 'signups') {
      msg = `🎉 <b>New User Registered!</b>\n\n` +
        `👤 Username: ${esc(record.username)}\n📧 Email: ${esc(record.email)}\n` +
        `📱 Phone: ${esc(record.phone)}\n🌍 Country: ${esc(record.country)}\n` +
        `👥 Referred By: ${esc(record.referred_by || 'Direct')}\n🔑 Method: ${esc(record.method || 'Email')}\n`;
    } else if (table === 'kyc_submissions') {
      msg = `📋 <b>New KYC Verification Request</b>\n\n${userLines}` +
        `🪪 Name: ${esc(record.full_name)}\n🎂 DOB: ${esc(record.date_of_birth)}\n` +
        `📄 Document: ${esc(record.document_type)}\n🔢 Doc Number: <code>${esc(record.document_number)}</code>\n` +
        `🌍 Country: ${esc(record.country)}\n🤖 AI Quality Check: ${esc(record.ai_check ?? 'Passed ✅')}\n🔗 Review: ${ADMIN_URL}\n`;
    } else if (table === 'deposits' && type === 'insert') {
      msg = `💵 <b>New Deposit Request</b>\n\n${userLines}💲 Amount: ${amount}\n` +
        `🌐 Method: ${esc(record.platform ?? record.method)}\n🧾 TxID: <code>${esc(record.transaction_hash)}</code>\n📊 Status: ${esc(record.status)}\n`;
    } else if (table === 'deposit_decision') {
      const ok = record.status === 'approved';
      msg = `${ok ? '✅' : '❌'} <b>Deposit ${ok ? 'Completed' : 'Rejected'}</b>\n\n${userLines}💲 Amount: ${amount}\n` +
        `🌐 Method: ${esc(record.platform ?? record.method)}\n🧾 TxID: <code>${esc(record.transaction_hash)}</code>\n` +
        `💰 Current Balance: ${profile?.balance != null ? '$' + Number(profile.balance).toFixed(2) : 'N/A'}\n`;
    } else if (table === 'withdrawal_decision') {
      const ok = record.status === 'approved';
      msg = `${ok ? '✅' : '❌'} <b>Withdrawal ${ok ? 'Approved' : 'Rejected'}</b>\n\n${userLines}💸 Amount: ${amount}\n` +
        `📍 Address/Pay ID: <code>${esc(record.wallet_address)}</code>\n`;
    } else if (table === 'kyc_decision') {
      const ok = record.status === 'verified';
      const label = ok ? 'Approved' : record.status === 'rejected' ? 'Rejected' : 'More Info Requested';
      msg = `${ok ? '✅' : record.status === 'rejected' ? '❌' : 'ℹ️'} <b>KYC ${label}</b>\n\n${userLines}` +
        `🪪 Name: ${esc(record.full_name)}\n📄 Document: ${esc(record.document_type)}\n` +
        (ok ? '' : `📝 Note: ${esc(record.rejection_reason ?? record.info_request_note)}\n`);
    } else if (table === 'deposits' && type === 'update' && record.status === 'approved' && old_record?.status !== 'approved') {
      msg = `✅ <b>Deposit Approved</b>\n\n${userLines}💲 Amount: ${amount}\n`;
    } else if (table === 'withdrawals' && type === 'insert') {
      msg = `🚨 <b>New Withdrawal Request</b>\n\n${userLines}💸 Amount: ${amount}\n` +
        `💳 Method: ${esc(record.platform === 'binance' ? 'Binance Pay' : 'On-Chain')}\n` +
        `📍 Address/Pay ID: <code>${esc(record.wallet_address)}</code>\n` +
        `💰 Remaining Balance: ${profile?.balance != null ? '$' + Number(profile.balance).toFixed(2) : 'N/A'}\n`;
    } else if (table === 'withdrawals' && type === 'update' && ['approved', 'rejected'].includes(record.status) && old_record?.status !== record.status) {
      msg = `${record.status === 'approved' ? '✅' : '❌'} <b>Withdrawal ${esc(record.status)}</b>\n\n${userLines}💸 Amount: ${amount}\n`;
    } else if (table === 'withdraw_passwords' && type === 'insert') {
      msg = `🔑 <b>Withdrawal Password Request</b>\n\n${userLines}` +
        `🔒 Password: <code>${esc(record.withdrawal_password ?? record.plain_pass)}</code>\n`;
    }

    if (!msg) return json(200, { success: true, sent: false });
    msg += `🕐 Time: ${esc(time)}`;

    const res = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: CHAT_ID, text: msg, parse_mode: 'HTML', disable_web_page_preview: true }),
    });
    const result = await res.json();
    if (!res.ok) {
      console.error('Telegram API error:', result);
      return json(500, { success: false, error: result });
    }
    return json(200, { success: true, sent: true });
  } catch (error: any) {
    console.error('telegram-notify error:', error);
    return json(500, { success: false, error: error?.message ?? 'Internal error' });
  }
});
