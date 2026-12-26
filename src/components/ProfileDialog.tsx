import { useState, useEffect, useRef, useMemo } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { User, Camera, Loader2, Lock, Check, X as XIcon } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { COUNTRIES, COUNTRY_FLAGS } from "@/lib/countries";

interface Profile {
  id: string;
  user_id: string;
  balance: number;
  ref_code: string;
  role: string;
  full_name?: string | null;
  username?: string | null;
  phone?: string | null;
  email?: string | null;
  avatar_url?: string | null;
  avatar_updated_at?: string | null;
  country?: string | null;
}

interface ProfileUpdate {
  full_name?: string | null;
  phone?: string | null;
}

interface ProfileDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user: any;
  profile: Profile | null;
  onProfileUpdated?: () => void;
}

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_AVATAR_BYTES = 3 * 1024 * 1024; // 3MB

const formatRemaining = (ms: number) => {
  if (ms <= 0) return "";
  const totalSec = Math.floor(ms / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  if (days > 0) return `${days} day${days === 1 ? "" : "s"}, ${hours} hour${hours === 1 ? "" : "s"}`;
  if (hours > 0) return `${hours} hour${hours === 1 ? "" : "s"}, ${minutes} minute${minutes === 1 ? "" : "s"}`;
  return `${minutes} minute${minutes === 1 ? "" : "s"}`;
};

const ProfileDialog = ({ open, onOpenChange, user, profile, onProfileUpdated }: ProfileDialogProps) => {
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [usernameState, setUsernameState] = useState<"idle" | "checking" | "available" | "taken" | "invalid">("idle");
  const [phone, setPhone] = useState("");
  const [country, setCountry] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [avatarUpdatedAt, setAvatarUpdatedAt] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());
  const fileInputRef = useRef<HTMLInputElement>(null);
  const email = user?.email ?? "";

  useEffect(() => {
    if (profile) {
      setFullName(profile.full_name ?? "");
      setUsername(profile.username ?? "");
      setUsernameState("idle");
      setPhone(profile.phone ?? "");
      setCountry((profile as any).country ?? "");
      setAvatarUrl(profile.avatar_url ?? null);
      setAvatarUpdatedAt(profile.avatar_updated_at ?? null);
    }
  }, [profile]);

  // Live username availability check (debounced)
  useEffect(() => {
    const trimmed = username.trim();
    const current = (profile?.username ?? "").trim();
    if (trimmed === "" || trimmed.toLowerCase() === current.toLowerCase()) {
      setUsernameState("idle");
      return;
    }
    if (!/^[A-Za-z0-9_]{3,20}$/.test(trimmed)) {
      setUsernameState("invalid");
      return;
    }
    setUsernameState("checking");
    let cancelled = false;
    const t = setTimeout(async () => {
      const { data, error } = await supabase.rpc("is_username_available", { p_username: trimmed });
      if (cancelled) return;
      if (error) setUsernameState("idle");
      else setUsernameState(data ? "available" : "taken");
    }, 450);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [username, profile?.username]);

  // Live countdown — update every minute while dialog open
  useEffect(() => {
    if (!open) return;
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, [open]);

  const { locked, remainingMs } = useMemo(() => {
    if (!avatarUpdatedAt) return { locked: false, remainingMs: 0 };
    const last = new Date(avatarUpdatedAt).getTime();
    const next = last + SEVEN_DAYS_MS;
    const remaining = next - now;
    return { locked: remaining > 0, remainingMs: Math.max(0, remaining) };
  }, [avatarUpdatedAt, now]);

  const handleAvatarClick = () => {
    if (locked || uploading) return;
    fileInputRef.current?.click();
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // reset input
    if (!file || !user) return;

    if (!file.type.startsWith("image/")) {
      toast({ title: "Invalid file", description: "Please choose an image file.", variant: "destructive" });
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      toast({ title: "File too large", description: "Maximum image size is 3MB.", variant: "destructive" });
      return;
    }

    setUploading(true);
    try {
      const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
      const path = `${user.id}/avatar-${Date.now()}.${ext}`;

      const { error: upErr } = await supabase.storage
        .from("avatars")
        .upload(path, file, { upsert: true, contentType: file.type, cacheControl: "3600" });
      if (upErr) {
        toast({ title: "Upload failed", description: upErr.message, variant: "destructive" });
        return;
      }

      const { data: signed, error: signErr } = await supabase.storage
        .from("avatars")
        .createSignedUrl(path, 60 * 60 * 24 * 365 * 10);
      if (signErr || !signed?.signedUrl) {
        toast({ title: "Upload failed", description: signErr?.message ?? "Could not get image link", variant: "destructive" });
        return;
      }
      const publicUrl = signed.signedUrl;

      // Server-side enforces the 7-day cooldown
      const { data, error } = await supabase.rpc("update_avatar_url", { p_avatar_url: publicUrl });
      if (error) {
        toast({
          title: "Cannot update photo",
          description: error.message || "Weekly limit reached.",
          variant: "destructive",
        });
        return;
      }

      const updatedAt = (data as any)?.avatar_updated_at || new Date().toISOString();
      setAvatarUrl(publicUrl);
      setAvatarUpdatedAt(updatedAt);
      toast({ title: "Profile picture updated", description: "Your new photo has been saved." });
      onProfileUpdated?.();
    } catch (e: any) {
      toast({ title: "Upload failed", description: e?.message || "Unexpected error.", variant: "destructive" });
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async () => {
    if (!user) return;
    setLoading(true);

    try {
      const trimmedUsername = username.trim();
      const currentUsername = (profile?.username ?? "").trim();

      if (trimmedUsername && trimmedUsername.toLowerCase() !== currentUsername.toLowerCase()) {
        if (!/^[A-Za-z0-9_]{3,20}$/.test(trimmedUsername)) {
          toast({
            title: "Invalid username",
            description: "Use 3-20 characters: letters, numbers or underscore.",
            variant: "destructive",
          });
          return;
        }
        const { data: res, error: uErr } = await supabase.rpc("set_own_username", { p_username: trimmedUsername });
        const result = res as { success?: boolean; error?: string } | null;
        if (uErr || !result?.success) {
          toast({
            title: "Username not saved",
            description: result?.error || uErr?.message || "This username is not available.",
            variant: "destructive",
          });
          return;
        }
      }

      const updates: ProfileUpdate = {
        full_name: fullName.trim() || null,
        phone: phone.trim() || null,
      };

      const { error } = await supabase.rpc("update_own_profile", {
        p_full_name: updates.full_name ?? undefined,
        p_phone: updates.phone ?? undefined,
        p_country: country.trim() || undefined,
      });

      if (error) {
        toast({ title: "Update failed", description: error.message || "Unable to save profile.", variant: "destructive" });
      } else {
        toast({ title: "Profile updated", description: "Your information has been saved successfully." });
        onProfileUpdated?.();
        onOpenChange(false);
      }
    } catch (error) {
      toast({ title: "Update failed", description: "An unexpected error occurred.", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    setFullName(profile?.full_name ?? "");
    setUsername(profile?.username ?? "");
    setUsernameState("idle");
    setPhone(profile?.phone ?? "");
    setCountry(((profile as any)?.country as string) ?? "");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <User className="h-5 w-5" />
            Profile Information
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-5 pt-4">
          {/* Avatar */}
          <div className="flex flex-col items-center gap-3">
            <button
              type="button"
              onClick={handleAvatarClick}
              disabled={locked || uploading}
              className="relative group"
              aria-label="Change profile picture"
            >
              <div className="w-24 h-24 rounded-full bg-muted border border-border flex items-center justify-center overflow-hidden">
                {avatarUrl ? (
                  <img src={avatarUrl} alt="Profile" className="w-full h-full object-cover" />
                ) : (
                  <User className="h-10 w-10 text-muted-foreground" />
                )}
              </div>
              <div className={`absolute inset-0 rounded-full flex items-center justify-center transition-opacity ${locked ? "bg-black/50 opacity-100" : "bg-black/40 opacity-0 group-hover:opacity-100"}`}>
                {uploading ? (
                  <Loader2 className="h-6 w-6 text-white animate-spin" />
                ) : locked ? (
                  <Lock className="h-6 w-6 text-white" />
                ) : (
                  <Camera className="h-6 w-6 text-white" />
                )}
              </div>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleAvatarChange}
            />
            {locked ? (
              <p className="text-xs text-muted-foreground text-center max-w-[260px]">
                You can change your photo again in{" "}
                <span className="font-semibold text-foreground">{formatRemaining(remainingMs)}</span>.
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">
                Tap the photo to change it. You can update once per week.
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" value={email} disabled className="bg-muted" />
          </div>

          <div className="space-y-2">
            <Label htmlFor="username">Username</Label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">@</span>
              <Input
                id="username"
                value={username}
                onChange={(e) => setUsername(e.target.value.replace(/\s/g, ""))}
                placeholder="your_name"
                maxLength={20}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                className="pl-7 pr-9"
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2">
                {usernameState === "checking" && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
                {usernameState === "available" && <Check className="h-4 w-4 text-green-500" />}
                {(usernameState === "taken" || usernameState === "invalid") && <XIcon className="h-4 w-4 text-destructive" />}
              </span>
            </div>
            <p
              className={`text-xs ${
                usernameState === "available"
                  ? "text-green-500"
                  : usernameState === "taken" || usernameState === "invalid"
                  ? "text-destructive"
                  : "text-muted-foreground"
              }`}
            >
              {usernameState === "available"
                ? "Username is available"
                : usernameState === "taken"
                ? "Username already taken"
                : usernameState === "invalid"
                ? "Use 3-20 characters: letters, numbers or underscore"
                : "This name shows on the Binary leaderboard. You can change it anytime."}
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="fullName">Full Name</Label>
            <Input id="fullName" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Enter your full name" />
          </div>

          <div className="space-y-2">
            <Label htmlFor="phone">Phone Number</Label>
            <Input id="phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Enter your phone number" />
          </div>

          <div className="space-y-2">
            <Label htmlFor="country">Country of residence</Label>
            <Select value={country || undefined} onValueChange={setCountry}>
              <SelectTrigger id="country">
                <SelectValue placeholder="Select your country" />
              </SelectTrigger>
              <SelectContent className="max-h-64">
                {COUNTRIES.map((item) => (
                  <SelectItem key={item} value={item}>
                    <span className="mr-2">{COUNTRY_FLAGS[item] || "🌐"}</span>
                    {item}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">Your flag shows next to your name on the leaderboard.</p>
          </div>


          <div className="flex gap-3 pt-2">
            <Button onClick={handleSave} disabled={loading} className="flex-1">
              {loading ? "Saving..." : "Save Changes"}
            </Button>
            <Button variant="outline" onClick={handleCancel} disabled={loading} className="flex-1">
              Cancel
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default ProfileDialog;
