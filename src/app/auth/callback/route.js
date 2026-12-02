import { createServerClient } from "@supabase/ssr";
import { NextResponse } from "next/server";
import {
  createRecoveryState,
  RECOVERY_STATE_COOKIE,
  RECOVERY_STATE_COOKIE_PATH,
  RECOVERY_STATE_MAX_AGE,
} from "@/lib/auth/recovery-state";
import { CANONICAL_SITE_URL } from "@/lib/site";

function recoveryCookieOptions() {
  return {
    httpOnly: true,
    secure: CANONICAL_SITE_URL.startsWith("https://"),
    sameSite: "lax",
    path: RECOVERY_STATE_COOKIE_PATH,
    maxAge: RECOVERY_STATE_MAX_AGE,
  };
}

export async function GET(request) {
  const redirect = NextResponse.redirect(
    new URL("/reset-password", CANONICAL_SITE_URL),
    303,
  );
  redirect.headers.set("Cache-Control", "no-store");
  redirect.cookies.set(RECOVERY_STATE_COOKIE, "", {
    ...recoveryCookieOptions(),
    maxAge: 0,
  });

  const code = new URL(request.url).searchParams.get("code");
  if (!code) return redirect;

  try {
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
      {
        auth: { detectSessionInUrl: false },
        cookies: {
          getAll() {
            return request.cookies.getAll();
          },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value, options }) => {
              redirect.cookies.set(name, value, options);
            });
          },
        },
      },
    );

    const { data, error: exchangeError } =
      await supabase.auth.exchangeCodeForSession(code);

    // PKCE exchange returns the stored verifier suffix (helpers.ts), which is
    // PASSWORD_RECOVERY. The implicit URL flow uses a different marker.
    if (
      exchangeError ||
      data?.redirectType !== "PASSWORD_RECOVERY" ||
      !data.session?.user?.id
    ) {
      return redirect;
    }

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user || user.id !== data.session.user.id) {
      return redirect;
    }

    const state = createRecoveryState(user.id, data.session.access_token);
    redirect.cookies.set(RECOVERY_STATE_COOKIE, state, recoveryCookieOptions());
    return redirect;
  } catch (error) {
    console.error("Unable to complete the password recovery callback.", error);
    return redirect;
  }
}
