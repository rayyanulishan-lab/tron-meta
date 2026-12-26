import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Server-side trade limits
const MIN_TRADE = 1;          // min $1 per trade
const MAX_TRADE = 1_000_000;  // hard cap $1M per trade
const MAX_PENDING_PER_COIN = 3;
const VALID_DIRECTIONS = ['long', 'short', 'both'] as const;
type Direction = typeof VALID_DIRECTIONS[number];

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

    // ---- Auth ----
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) return json({ success: false, error: 'Unauthorized' }, 401);
    const { data: { user } } = await supabaseClient.auth.getUser(authHeader.replace('Bearer ', ''));
    if (!user) return json({ success: false, error: 'Unauthorized' }, 401);

    // ---- Parse & validate body ----
    let payload: any;
    try { payload = await req.json(); } catch { return json({ success: false, error: 'Invalid JSON body' }, 400); }

    const { coin_id, amount, direction, coin_symbol, coin_name } = payload || {};

    const numAmount = Number(amount);
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      return json({ success: false, error: 'Invalid amount' }, 400);
    }
    if (numAmount < MIN_TRADE) {
      return json({ success: false, error: `Minimum trade amount is $${MIN_TRADE}` }, 400);
    }
    if (numAmount > MAX_TRADE) {
      return json({ success: false, error: `Maximum trade amount is $${MAX_TRADE.toLocaleString()}` }, 400);
    }
    // Round to cents to avoid floating-point drift
    const tradeAmount = Math.round(numAmount * 100) / 100;

    const tradeDirection: Direction =
      VALID_DIRECTIONS.includes(direction) ? direction : 'long';
    const feeRate = tradeDirection === 'both' ? 0.16 : 0.10;

    // Coin identity validation
    const symbolStr = typeof coin_symbol === 'string' ? coin_symbol.trim() : '';
    const nameStr = typeof coin_name === 'string' ? coin_name.trim() : '';
    if (!coin_id && !symbolStr) {
      return json({ success: false, error: 'A coin must be selected' }, 400);
    }
    if (symbolStr && !/^[A-Za-z0-9]{1,15}$/.test(symbolStr)) {
      return json({ success: false, error: 'Invalid coin symbol' }, 400);
    }

    // ---- User profile checks ----
    const { data: profile, error: profileErr } = await supabaseClient
      .from('profiles')
      .select('balance, kyc_status')
      .eq('user_id', user.id)
      .single();

    if (profileErr || !profile) return json({ success: false, error: 'User profile not found' }, 404);
    const { data: restr } = await supabaseClient.rpc('account_restrictions', { _user_id: user.id });
    const r0 = Array.isArray(restr) ? restr[0] : restr;
    if (r0?.banned) return json({ success: false, error: 'Your account is suspended' }, 403);
    if (r0?.trading_locked) return json({ success: false, error: 'Trading is locked on your account. Contact support.' }, 403);
    if (profile.kyc_status !== 'verified') {
      return json({ success: false, error: 'Identity verification (KYC) is required before trading' }, 403);
    }
    if (Number(profile.balance) < tradeAmount) {
      return json({ success: false, error: 'Insufficient balance' }, 400);
    }

    // Require at least one approved deposit before user can trade
    const { count: approvedDeposits, error: depErr } = await supabaseClient
      .from('deposits')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .eq('status', 'approved');
    if (depErr) throw depErr;
    if (!approvedDeposits || approvedDeposits === 0) {
      return json({ success: false, error: 'You must have at least one approved deposit before trading' }, 403);
    }

    // ---- Resolve coin (must already exist OR get registered) ----
    let resolvedCoinId: string | null = null;
    let resolvedSymbol = symbolStr.toUpperCase();
    let resolvedName = nameStr || resolvedSymbol;

    if (coin_id && typeof coin_id === 'string') {
      const { data: coin } = await supabaseClient
        .from('coins')
        .select('id,symbol,name')
        .eq('id', coin_id)
        .maybeSingle();
      if (coin) {
        resolvedCoinId = coin.id;
        resolvedSymbol = coin.symbol;
        resolvedName = coin.name;
      }
    }

    if (!resolvedCoinId && resolvedSymbol) {
      const { data: bySymbol } = await supabaseClient
        .from('coins')
        .select('id,symbol,name')
        .eq('symbol', resolvedSymbol)
        .limit(1)
        .maybeSingle();
      if (bySymbol) {
        resolvedCoinId = bySymbol.id;
        resolvedSymbol = bySymbol.symbol;
        resolvedName = bySymbol.name;
      } else {
        // Auto-register the coin so users can trade newly-listed pairs
        const { data: newCoin, error: insertError } = await supabaseClient
          .from('coins')
          .insert({ name: resolvedName, symbol: resolvedSymbol, fake_price: 0 })
          .select('id')
          .single();
        if (insertError) {
          // race: re-fetch
          const { data: retry } = await supabaseClient
            .from('coins').select('id').eq('symbol', resolvedSymbol).limit(1).maybeSingle();
          if (retry) resolvedCoinId = retry.id;
          else return json({ success: false, error: 'Coin is not allowed' }, 400);
        } else {
          resolvedCoinId = newCoin.id;
        }
      }
    }

    if (!resolvedCoinId) {
      return json({ success: false, error: 'Coin is not allowed' }, 400);
    }

    // ---- Pending trade limit ----
    const { data: existingPending, error: pendingErr } = await supabaseClient
      .from('bot_trades')
      .select('id')
      .eq('user_id', user.id)
      .eq('coin_symbol', resolvedSymbol)
      .eq('status', 'pending');
    if (pendingErr) throw pendingErr;
    if (existingPending && existingPending.length >= MAX_PENDING_PER_COIN) {
      return json({
        success: false,
        error: `Maximum ${MAX_PENDING_PER_COIN} pending trades per coin. Wait for results.`,
      }, 409);
    }

    // ---- Atomic balance debit ----
    // Conditional update: only succeeds if the row is STILL funded at this moment.
    // `.select()` lets us detect the "0 rows matched" case (concurrent debit / race).
    const { data: debited, error: balErr } = await supabaseClient
      .from('profiles')
      .update({ balance: Number(profile.balance) - tradeAmount })
      .eq('user_id', user.id)
      .gte('balance', tradeAmount)
      .select('balance');
    if (balErr) throw balErr;
    if (!debited || debited.length === 0) {
      return json({ success: false, error: 'Balance changed, please retry the trade' }, 409);
    }
    const newBalance = Number(debited[0].balance);


    // ---- Insert trade ----
    const { data: tradeData, error: tradeError } = await supabaseClient
      .from('bot_trades')
      .insert({
        user_id: user.id,
        coin_symbol: resolvedSymbol,
        coin_name: resolvedName,
        amount: tradeAmount,
        trade_amount: tradeAmount,
        direction: tradeDirection,
        fee_rate: feeRate,
        status: 'pending',
        profit_amount: null,
      })
      .select()
      .single();


    if (tradeError) {
      // Rollback the deduction
      await supabaseClient.rpc('increment_profile_balance', { p_user_id: user.id, p_delta: tradeAmount });
      throw tradeError;
    }

    console.log(`Bot trade placed: User ${user.id} | $${tradeAmount} ${tradeDirection} ${resolvedSymbol} | Trade ${tradeData.id}`);

    return json({
      success: true,
      tradeId: tradeData.id,
      coinSymbol: resolvedSymbol,
      coinName: resolvedName,
      tradeAmount,
      direction: tradeDirection,
      feeRate,
      newBalance: newBalance.toFixed(2),
      status: 'pending',
      message: 'Trade placed successfully. Result within 12 hours.',
    });
  } catch (error: any) {
    console.error('Bot trade error:', error);
    return json({ success: false, error: error.message || 'Internal error' }, 400);
  }
});
