import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || "";
const SUPABASE_ANON_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || "";

let browserClient: SupabaseClient | null = null;

export function isSupabaseConfigured(): boolean {
  return (
    Boolean(SUPABASE_URL) &&
    Boolean(SUPABASE_ANON_KEY) &&
    !SUPABASE_URL.includes("YOUR-PROJECT-REF") &&
    !SUPABASE_ANON_KEY.includes("your-supabase-anon-key")
  );
}

export function getSupabaseBrowserClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (!browserClient) {
    browserClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }
  return browserClient;
}

export async function startSupabaseGoogleSignIn(nextPath = "/dashboard") {
  const client = getSupabaseBrowserClient();
  if (!client) {
    throw new Error(
      "Supabase Auth belum dikonfigurasi. Isi NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY di file .env."
    );
  }
  const origin =
    typeof window !== "undefined"
      ? window.location.origin
      : "http://localhost:3000";
  const redirectTo = `${origin}/auth/callback?next=${encodeURIComponent(nextPath)}`;

  const { error } = await client.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo,
      queryParams: {
        prompt: "select_account",
      },
    },
  });

  if (error) {
    throw error;
  }
}

export async function signInWithSupabaseEmail(
  email: string,
  password: string,
  mode: "login" | "register"
): Promise<{ accessToken: string | null; needsEmailConfirmation: boolean }> {
  const client = getSupabaseBrowserClient();
  if (!client) {
    throw new Error(
      "Supabase Auth belum dikonfigurasi di .env. Gunakan Quick Dev Access atau isi kredensial Supabase terlebih dahulu."
    );
  }

  if (mode === "register") {
    const { data, error } = await client.auth.signUp({ email, password });
    if (error) throw error;
    return {
      accessToken: data.session?.access_token ?? null,
      needsEmailConfirmation: !data.session,
    };
  }

  const { data, error } = await client.auth.signInWithPassword({
    email,
    password,
  });
  if (error) throw error;
  return {
    accessToken: data.session?.access_token ?? null,
    needsEmailConfirmation: false,
  };
}
