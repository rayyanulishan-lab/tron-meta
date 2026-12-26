import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SMTPClient } from "https://deno.land/x/denomailer@1.6.0/mod.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface DepositEmailPayload {
  deposit_id: string;
  user_id: string;
  amount: number;
  transaction_hash?: string;
  wallet_method?: string;
  created_at: string;
}

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const payload: DepositEmailPayload = await req.json();
    console.log('Received deposit email payload:', JSON.stringify(payload));

    const { deposit_id, user_id, amount, transaction_hash, wallet_method, created_at } = payload;

    // Initialize Supabase client
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Fetch user profile
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('email, username, full_name')
      .eq('user_id', user_id)
      .single();

    if (profileError || !profile) {
      console.error('Failed to fetch user profile:', profileError);
      return new Response(
        JSON.stringify({ success: false, error: 'User profile not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const userEmail = profile.email;
    const username = profile.username || profile.full_name || 'Valued User';

    if (!userEmail) {
      console.error('User has no email address');
      return new Response(
        JSON.stringify({ success: false, error: 'User has no email address' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Format date
    const depositDate = new Date(created_at).toLocaleString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZoneName: 'short'
    });

    // Create email HTML content
    const emailHtml = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Deposit Confirmation</title>
</head>
<body style="margin: 0; padding: 0; font-family: Arial, sans-serif; background-color: #0a0a0a;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #0a0a0a; padding: 40px 20px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="background-color: #1a1a2e; border-radius: 12px; overflow: hidden;">
          <!-- Header -->
          <tr>
            <td style="background: linear-gradient(135deg, #00d4ff 0%, #0099cc 100%); padding: 30px; text-align: center;">
              <h1 style="margin: 0; color: #ffffff; font-size: 28px; font-weight: bold;">TRON Meta</h1>
              <p style="margin: 10px 0 0 0; color: rgba(255,255,255,0.9); font-size: 14px;">Deposit Confirmation</p>
            </td>
          </tr>
          
          <!-- Body -->
          <tr>
            <td style="padding: 40px 30px;">
              <p style="color: #ffffff; font-size: 18px; margin: 0 0 20px 0;">
                Hello <strong>${username}</strong>,
              </p>
              
              <p style="color: #b0b0b0; font-size: 16px; line-height: 1.6; margin: 0 0 25px 0;">
                We have successfully received your deposit of <strong style="color: #00d4ff;">${amount.toFixed(2)} USDT</strong> to your TRON Meta account. 🎉
              </p>
              
              <!-- Transaction Details Card -->
              <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #252542; border-radius: 8px; margin-bottom: 25px;">
                <tr>
                  <td style="padding: 25px;">
                    <h3 style="margin: 0 0 20px 0; color: #00d4ff; font-size: 16px; border-bottom: 1px solid #3a3a5a; padding-bottom: 10px;">
                      Transaction Details
                    </h3>
                    
                    <table width="100%" cellpadding="0" cellspacing="0">
                      <tr>
                        <td style="padding: 8px 0; color: #888888; font-size: 14px;">Method:</td>
                        <td style="padding: 8px 0; color: #ffffff; font-size: 14px; text-align: right;">${wallet_method || 'USDT TRC20'}</td>
                      </tr>
                      <tr>
                        <td style="padding: 8px 0; color: #888888; font-size: 14px;">Transaction ID:</td>
                        <td style="padding: 8px 0; color: #ffffff; font-size: 14px; text-align: right; word-break: break-all;">${transaction_hash || deposit_id}</td>
                      </tr>
                      <tr>
                        <td style="padding: 8px 0; color: #888888; font-size: 14px;">Amount:</td>
                        <td style="padding: 8px 0; color: #00d4ff; font-size: 14px; font-weight: bold; text-align: right;">${amount.toFixed(2)} USDT</td>
                      </tr>
                      <tr>
                        <td style="padding: 8px 0; color: #888888; font-size: 14px;">Date & Time:</td>
                        <td style="padding: 8px 0; color: #ffffff; font-size: 14px; text-align: right;">${depositDate}</td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
              
              <p style="color: #b0b0b0; font-size: 16px; line-height: 1.6; margin: 0 0 25px 0;">
                Your funds have been added to your account balance and are now available for investment.
              </p>
              
              <p style="color: #b0b0b0; font-size: 16px; line-height: 1.6; margin: 0;">
                Thank you for trusting TRON Meta.<br>
                If you have any questions, feel free to contact our support team.
              </p>
            </td>
          </tr>
          
          <!-- Footer -->
          <tr>
            <td style="background-color: #151528; padding: 25px 30px; text-align: center; border-top: 1px solid #252542;">
              <p style="margin: 0 0 10px 0; color: #888888; font-size: 14px;">
                Best regards,<br>
                <strong style="color: #00d4ff;">TRON Meta Team</strong>
              </p>
              <p style="margin: 0; color: #666666; font-size: 12px;">
                © ${new Date().getFullYear()} TRON Meta. All rights reserved.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
    `;

    // Get SMTP credentials
    const smtpHost = Deno.env.get('SMTP_HOST');
    const smtpPort = parseInt(Deno.env.get('SMTP_PORT') || '465');
    const smtpUser = Deno.env.get('SMTP_USER');
    const smtpPass = Deno.env.get('SMTP_PASS');

    if (!smtpHost || !smtpUser || !smtpPass) {
      console.error('Missing SMTP credentials');
      return new Response(
        JSON.stringify({ success: false, error: 'SMTP not configured' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`Sending email to ${userEmail} via ${smtpHost}:${smtpPort}`);

    // Create SMTP client and send email
    const client = new SMTPClient({
      connection: {
        hostname: smtpHost,
        port: smtpPort,
        tls: true,
        auth: {
          username: smtpUser,
          password: smtpPass,
        },
      },
    });

    await client.send({
      from: "TRON Meta <no-reply@tronmeta.site>",
      to: userEmail,
      subject: "Deposit Confirmation – TRON Meta",
      html: emailHtml,
    });

    await client.close();

    console.log(`Deposit confirmation email sent successfully to ${userEmail}`);

    return new Response(
      JSON.stringify({ success: true, message: 'Email sent successfully' }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: any) {
    console.error('Error in send-deposit-approval-email function:', error);
    return new Response(
      JSON.stringify({ success: false, error: error?.message ?? 'Internal error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
