const FN_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/admin-api`;
const ANON = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string;
const TOKEN_KEY = "tm_admin_token";
const SEC_KEY = "tm_admin_sec_token";

export const getAdminToken = () => sessionStorage.getItem(TOKEN_KEY);
export const setAdminToken = (t: string) => sessionStorage.setItem(TOKEN_KEY, t);
export const clearAdminToken = () => {
  sessionStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(SEC_KEY);
};

export const getSecToken = () => sessionStorage.getItem(SEC_KEY);
export const setSecToken = (t: string) => sessionStorage.setItem(SEC_KEY, t);
export const clearSecToken = () => sessionStorage.removeItem(SEC_KEY);

export async function adminCall<T = any>(action: string, payload: Record<string, unknown> = {}): Promise<T> {
  const token = getAdminToken();
  const sec = getSecToken();
  const res = await fetch(FN_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: ANON,
      Authorization: `Bearer ${ANON}`,
      ...(token ? { "x-admin-token": token } : {}),
      ...(sec ? { "x-admin-sec": sec } : {}),
    },
    body: JSON.stringify({ action, ...payload }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && action !== "login") clearAdminToken();
    throw new Error(data?.error ?? "Request failed");
  }
  return data as T;
}

export async function checkAdminSlug(slug: string) {
  const res = await adminCall<{ ok: boolean }>("check_slug", { slug });
  return res.ok;
}

export async function securityUnlock(password: string) {
  const { token } = await adminCall<{ token: string }>("security_unlock", { password });
  setSecToken(token);
  return token;
}


export async function adminLogin(password: string) {
  const { token } = await adminCall<{ token: string }>("login", { password });
  setAdminToken(token);
  return token;
}
