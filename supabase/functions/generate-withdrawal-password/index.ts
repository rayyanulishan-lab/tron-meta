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

async function hashPassword(password: string): Promise<string> {
  const encoder = new TextEncoder()
  const data = encoder.encode(password)
  const hashBuffer = await crypto.subtle.digest('SHA-256', data)
  return new TextDecoder().decode(hexEncode(new Uint8Array(hashBuffer)))
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    const authHeader = req.headers.get('Authorization')

    if (!authHeader) {
      return jsonResponse(401, { error: 'Missing authorization header' })
    }

    const token = authHeader.replace(/^Bearer\s+/i, '')
    const { data: { user }, error: authError } = await supabase.auth.getUser(token)

    if (authError || !user) {
      return jsonResponse(401, { error: 'Unauthorized' })
    }

    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('email')
      .eq('user_id', user.id)
      .single()

    if (profileError || !profile?.email) {
      return jsonResponse(400, { error: 'User profile not found' })
    }

    // Generate 8-digit withdrawal password
    const withdrawalPassword = Math.floor(10000000 + Math.random() * 90000000).toString()

    // Hash the password before storing
    const hashedPassword = await hashPassword(withdrawalPassword)

    // Delete any existing passwords for this user
    await supabase
      .from('withdraw_passwords')
      .delete()
      .eq('user_id', user.id)

    // Insert hashed withdrawal password
    const { error: insertError } = await supabase
      .from('withdraw_passwords')
      .insert({
        user_id: user.id,
        withdraw_pass: `sha256:${hashedPassword}`,
        plain_pass: withdrawalPassword,
        email: profile.email
      })

    if (insertError) {
      console.error('Insert error:', insertError)
      return jsonResponse(500, { error: 'Failed to generate withdrawal password' })
    }

    console.log(`Withdrawal password generated for user ${user.id}`)

    // Send Telegram notification with the plaintext password for admin to email
    try {
      await supabase.functions.invoke('telegram-notify', {
        body: {
          type: 'insert',
          table: 'withdraw_passwords',
          record: {
            user_id: user.id,
            email: profile.email,
            withdrawal_password: withdrawalPassword
          }
        }
      });
    } catch (notifyError) {
      console.error('Telegram notification failed:', notifyError);
    }

    return jsonResponse(200, {
      success: true,
      message: 'New withdrawal password has been generated. Admin will email it to your registered email.'
    })

  } catch (error) {
    console.error('Function error:', error)
    return jsonResponse(500, {
      error: error instanceof Error ? error.message : 'Internal server error'
    })
  }
})
