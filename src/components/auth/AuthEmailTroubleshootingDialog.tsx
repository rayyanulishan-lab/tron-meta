import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface AuthEmailTroubleshootingDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const projectRef = import.meta.env.VITE_SUPABASE_PROJECT_ID || "ebpmqkrredevjzwughbp";
const smtpSettingsUrl = `https://supabase.com/dashboard/project/${projectRef}/auth/smtp`;
const authUsersUrl = `https://supabase.com/dashboard/project/${projectRef}/auth/users`;
const urlConfigUrl = `https://supabase.com/dashboard/project/${projectRef}/auth/url-configuration`;
const supabaseDashboardUrl = `https://supabase.com/dashboard/project/${projectRef}`;
const zohoVerificationUrl = "https://www.zoho.com/mail/help/adminconsole/domain-verification.html";

const AuthEmailTroubleshootingDialog = ({
  open,
  onOpenChange,
}: AuthEmailTroubleshootingDialogProps) => {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl border-border bg-card text-card-foreground shadow-glow sm:max-h-[90vh]">
        <DialogHeader>
          <DialogTitle className="text-2xl text-primary">TRON Meta auth email troubleshooting</DialogTitle>
          <DialogDescription className="text-base text-muted-foreground">
            If reset or signup emails stopped sending after enabling custom SMTP, verify Zoho SMTP,
            domain DNS, Supabase auth logs, and the password reset redirect below.
          </DialogDescription>
        </DialogHeader>

        <div className="max-h-[68vh] space-y-6 overflow-y-auto pr-2">
          <div className="rounded-lg border border-border bg-muted/40 p-4">
            <p className="font-semibold text-foreground">Important</p>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Supabase Auth emails use your SMTP provider directly. If custom SMTP is enabled but the
              Zoho mailbox, password, sender email, or DNS records are wrong, password reset and signup
              emails can stop sending completely.
            </p>
          </div>

          <section className="space-y-3">
            <h3 className="text-lg font-semibold text-primary">1. Verify Supabase SMTP settings</h3>
            <ol className="list-decimal space-y-2 pl-5 text-sm leading-6 text-muted-foreground">
              <li>Go to Supabase → Authentication → SMTP Settings.</li>
              <li>Confirm <span className="font-medium text-foreground">Enable Custom SMTP</span> is turned on.</li>
              <li>Use Zoho values exactly:</li>
            </ol>
            <div className="rounded-lg border border-border bg-background/60 p-4 text-sm text-muted-foreground">
              <ul className="space-y-1">
                <li><span className="font-medium text-foreground">Host:</span> smtp.zoho.com or smtppro.zoho.com</li>
                <li><span className="font-medium text-foreground">Port:</span> 587 (STARTTLS) or 465 (SSL/TLS)</li>
                <li><span className="font-medium text-foreground">Username:</span> no-reply@tronmeta.site</li>
                <li><span className="font-medium text-foreground">Password:</span> Zoho App-specific password from My Account → Security → App Passwords → Mail</li>
                <li><span className="font-medium text-foreground">Sender Name:</span> TRON Meta</li>
                <li><span className="font-medium text-foreground">Sender Email:</span> no-reply@tronmeta.site</li>
              </ul>
            </div>
            <p className="text-sm leading-6 text-muted-foreground">
              Save the settings, then test delivery from Supabase Users by sending an invite and checking
              whether the email arrives.
            </p>
          </section>

          <section className="space-y-3">
            <h3 className="text-lg font-semibold text-primary">2. Verify Zoho domain + DNS</h3>
            <ul className="list-disc space-y-2 pl-5 text-sm leading-6 text-muted-foreground">
              <li>In Zoho Mail Admin → Domains, fully verify <span className="font-medium text-foreground">tronmeta.site</span> with the required TXT/CNAME records.</li>
              <li><span className="font-medium text-foreground">SPF:</span> v=spf1 include:zoho.com ~all</li>
              <li><span className="font-medium text-foreground">DKIM:</span> Generate in Zoho and add the TXT record they provide.</li>
              <li><span className="font-medium text-foreground">DMARC:</span> v=DMARC1; p=none</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h3 className="text-lg font-semibold text-primary">3. Check Supabase Auth logs after a reset attempt</h3>
            <p className="text-sm leading-6 text-muted-foreground">
              After trying forgot password, check Supabase Reports → Auth Logs for errors like
              <span className="font-medium text-foreground"> gomail: could not send</span>,
              <span className="font-medium text-foreground"> 554 rejected</span>,
              <span className="font-medium text-foreground"> authentication failed</span>, or
              <span className="font-medium text-foreground"> unexpected_failure</span>.
            </p>
          </section>

          <section className="space-y-3">
            <h3 className="text-lg font-semibold text-primary">4. Confirm password reset redirect configuration</h3>
            <ul className="list-disc space-y-2 pl-5 text-sm leading-6 text-muted-foreground">
              <li>Reset emails should redirect to <span className="font-medium text-foreground">https://tronmeta.site/update-password</span>.</li>
              <li>Supabase Auth → URL Configuration should include <span className="font-medium text-foreground">Site URL = https://tronmeta.site</span>.</li>
              <li>Add <span className="font-medium text-foreground">https://tronmeta.site/update-password</span> to Redirect URLs.</li>
              <li>If you customized the password reset email, make sure the button uses Supabase&apos;s recovery link so the session can be restored before the password form loads.</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h3 className="text-lg font-semibold text-primary">5. Expected result after fixes</h3>
            <p className="text-sm leading-6 text-muted-foreground">
              Once SMTP is valid and redirect URLs are correct, the flow should be: forgot password →
              email sent from no-reply@tronmeta.site → user clicks the email button → TRON Meta opens
              the neon password update page directly → new password saves successfully.
            </p>
          </section>
        </div>

        <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:flex-wrap">
          <Button asChild className="btn-neon sm:flex-1">
            <a href={smtpSettingsUrl} target="_blank" rel="noreferrer">Open Supabase SMTP Settings</a>
          </Button>
          <Button asChild variant="outline" className="sm:flex-1">
            <a href={urlConfigUrl} target="_blank" rel="noreferrer">Open Auth URL Configuration</a>
          </Button>
          <Button asChild variant="outline" className="sm:flex-1">
            <a href={authUsersUrl} target="_blank" rel="noreferrer">Open Supabase Users</a>
          </Button>
          <Button asChild variant="outline" className="sm:flex-1">
            <a href={supabaseDashboardUrl} target="_blank" rel="noreferrer">Open Supabase Dashboard</a>
          </Button>
          <Button asChild variant="outline" className="sm:flex-1">
            <a href={zohoVerificationUrl} target="_blank" rel="noreferrer">Zoho Domain Verification Guide</a>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default AuthEmailTroubleshootingDialog;
