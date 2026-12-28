// Google OAuth through Supabase Auth (replaces the Lovable cloud-auth bridge).

import { supabase } from "../supabase/client";

type OAuthProvider = "google";

type SignInOptions = {
  redirect_uri?: string;
  extraParams?: Record<string, string>;
};

export const lovable = {
  auth: {
    signInWithOAuth: async (provider: OAuthProvider, opts?: SignInOptions) => {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: opts?.redirect_uri || window.location.origin + window.location.pathname,
          queryParams: opts?.extraParams as Record<string, string> | undefined,
        },
      });
      if (error) return { error, redirected: false };
      return { redirected: false, error: null, data };
    },
  },
};
