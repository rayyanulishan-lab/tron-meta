import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

interface Profile {
  id: string;
  user_id: string;
  balance: number;
  ref_code: string;
  role: string;
  full_name?: string | null;
  phone?: string | null;
  address?: string | null;
  avatar_url?: string | null;
}

interface ProfilePanelProps {
  user: any;
  profile: Profile | null;
  onProfileUpdated?: () => void;
  kycVerified?: boolean;
}

const ProfilePanel = ({ user, profile, onProfileUpdated, kycVerified }: ProfilePanelProps) => {
  const [editing, setEditing] = useState(false);
  const [fullName, setFullName] = useState(profile?.full_name ?? "");
  const [phone, setPhone] = useState(profile?.phone ?? "");
  const email = user?.email ?? "";

  const handleSave = async () => {
    if (!user) return;
    const updates: Partial<Profile> = {
      full_name: fullName || null,
      phone: phone || null,
    };

    const { error } = await (supabase as any)
      .from('profiles')
      .update(updates)
      .eq('user_id', user.id);

    if (error) {
      toast({ title: "Update failed", description: "Unable to save profile.", variant: "destructive" });
    } else {
      toast({ title: "Profile updated", description: "Your information has been saved." });
      setEditing(false);
      onProfileUpdated?.();
    }
  };

  return (
    <section>
      <Card className="card-neon mb-8">
        <CardContent className="space-y-4">
          {/* Email + verification */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <div className="text-sm text-muted-foreground">Email</div>
              <div className="font-medium">{email}</div>
              {kycVerified && (
                <span className="inline-flex items-center rounded-full border border-green-500/20 bg-green-500/15 px-2 py-0.5 text-xs text-green-400">Verified</span>
              )}
            </div>
            <div className="flex gap-2">
              {!editing ? (
                <>
                  <Button variant="secondary" onClick={() => setEditing(true)}>Edit</Button>
                  <Button variant="secondary" onClick={() => (window.location.href = '/user-activity-history')}>History</Button>
                </>
              ) : (
                <>
                  <Button onClick={handleSave}>Save</Button>
                  <Button variant="ghost" onClick={() => {
                    setEditing(false);
                    setFullName(profile?.full_name ?? "");
                    setPhone(profile?.phone ?? "");
                  }}>Cancel</Button>
                </>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {(editing || (profile?.full_name && profile.full_name.trim() !== "")) && (
              <div>
                <div className="text-sm text-muted-foreground">Name</div>
                {!editing ? (
                  <div className="font-medium">{profile?.full_name}</div>
                ) : (
                  <div className="space-y-2">
                    <Label htmlFor="fullName">Name</Label>
                    <Input id="fullName" value={fullName} onChange={(e) => setFullName(e.target.value)} />
                  </div>
                )}
              </div>
            )}

            {(editing || (profile?.phone && profile.phone.trim() !== "")) && (
              <div>
                <div className="text-sm text-muted-foreground">Phone</div>
                {!editing ? (
                  <div className="font-medium">{profile?.phone}</div>
                ) : (
                  <div className="space-y-2">
                    <Label htmlFor="phone">Phone</Label>
                    <Input id="phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
                  </div>
                )}
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </section>
  );
};

export default ProfilePanel;
