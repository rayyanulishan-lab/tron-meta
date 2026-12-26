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

  // Hashed format
  if (normalized.startsWith('sha256:')) {
    const hash = normalized.slice('sha256:'.length)
    if (!isSha256Hash(hash)) return false
    return (await hashPassword(password)) === hash.toLowerCase()
  }

  // Bare 64-char hex hash
  if (isSha256Hash(normalized)) {
    return (await hashPassword(password)) === normalized.toLowerCase()
  }

  // Plaintext stored (legacy or admin-set)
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
    const password = (body?.password ?? '').toString().trim()

    if (!password) {
      return jsonResponse(400, { error: 'Withdrawal password is required' })
    }

    const { data: passwordRecord, error: verifyError } = await supabase
      .from('withdraw_passwords')
      .select('withdraw_pass, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (verifyError) {
      console.error('Password lookup error:', verifyError)
      return jsonResponse(500, { error: 'Failed to verify password. Please try again.' })
    }
    if (!passwordRecord) {
      return jsonResponse(400, { error: 'No withdrawal password found. Please request one first.' })
    }

    const isValid = await isPasswordMatch(password, passwordRecord.withdraw_pass)
    if (!isValid) {
      return jsonResponse(400, { error: 'Incorrect withdrawal password' })
    }

    return jsonResponse(200, { success: true })
  } catch (error) {
    console.error('verify-withdrawal-password error:', error)
    return jsonResponse(500, {
      error: error instanceof Error ? error.message : 'Internal server error',
    })
  }
})
