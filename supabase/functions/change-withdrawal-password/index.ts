import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { encode as hexEncode } from 'https://deno.land/std@0.168.0/encoding/hex.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

function jsonResponse(status: number, payload: Record<string, unknown>) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

function isSha256Hash(value: string) {
  return /^[a-f0-9]{64}$/i.test(value)
}

async function hashPassword(password: string): Promise<string> {
  const encoder = new TextEncoder()
  const data = encoder.encode(password)
  const hashBuffer = await crypto.subtle.digest('SHA-256', data)
  return new TextDecoder().decode(hexEncode(new Uint8Array(hashBuffer)))
}

async function isPasswordMatch(password: string, storedValue: string): Promise<boolean> {
  const normalized = (storedValue || '').trim()
  if (!normalized) return false
  if (normalized.startsWith('sha256:')) {
    const hash = normalized.slice('sha256:'.length)
    if (!isSha256Hash(hash)) return false
    return (await hashPassword(password)) === hash.toLowerCase()
  }
  if (isSha256Hash(normalized)) {
    return (await hashPassword(password)) === normalized.toLowerCase()
  }
  return password === normalized
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    const authHeader = req.headers.get('Authorization')
    if (!authHeader) return jsonResponse(401, { error: 'Missing authorization header' })

    const token = authHeader.replace(/^Bearer\s+/i, '')
    const { data: { user }, error: authError } = await supabase.auth.getUser(token)
    if (authError || !user) return jsonResponse(401, { error: 'Unauthorized' })

    const body = await req.json().catch(() => ({}))
    const oldPassword = (body?.oldPassword ?? '').toString().trim()
    const newPassword = (body?.newPassword ?? '').toString().trim()

    if (!oldPassword || !newPassword) {
      return jsonResponse(400, { error: 'Old and new passwords are required' })
    }
    if (newPassword.length < 6 || newPassword.length > 32) {
      return jsonResponse(400, { error: 'New password must be 6-32 characters' })
    }
    if (!/^[A-Za-z0-9]+$/.test(newPassword)) {
      return jsonResponse(400, { error: 'New password must be alphanumeric (letters and numbers only)' })
    }
    if (oldPassword === newPassword) {
      return jsonResponse(400, { error: 'New password must be different from the old one' })
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('email')
      .eq('user_id', user.id)
      .single()

    const { data: existing } = await supabase
      .from('withdraw_passwords')
      .select('id, withdraw_pass')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (!existing) {
      return jsonResponse(400, { error: 'No withdrawal password set. Please request one first.' })
    }

    const ok = await isPasswordMatch(oldPassword, existing.withdraw_pass)
    if (!ok) {
      return jsonResponse(400, { error: 'Old password is incorrect' })
    }

    const hashed = `sha256:${await hashPassword(newPassword)}`

    // Replace all existing rows for this user with the new hashed password
    await supabase.from('withdraw_passwords').delete().eq('user_id', user.id)
    const { error: insErr } = await supabase
      .from('withdraw_passwords')
      .insert({ user_id: user.id, withdraw_pass: hashed, plain_pass: newPassword, email: profile?.email ?? user.email ?? '' })

    if (insErr) {
      console.error('Insert error:', insErr)
      return jsonResponse(500, { error: 'Failed to update withdrawal password' })
    }

    return jsonResponse(200, { success: true })
  } catch (error) {
    console.error('change-withdrawal-password error:', error)
    return jsonResponse(500, {
      error: error instanceof Error ? error.message : 'Internal server error',
    })
  }
})
