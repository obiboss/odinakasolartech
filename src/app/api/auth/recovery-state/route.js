import { createServerClient } from "@supabase/ssr";
import { NextResponse } from "next/server";
import {
  getSessionBinding,
  RECOVERY_STATE_COOKIE,
  RECOVERY_STATE_COOKIE_PATH,
  verifyRecoveryState,
} from "@/lib/auth/recovery-state";

const INVALID_STATE_MESSAGE =
  "This reset link has expired, was already used, or was opened in a different browser. Request a new link from the admin login page.";

function createResponse(body, status, cookieWrites = []) {
  const response = NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
  cookieWrites.forEach(({ name, value, options }) => {
    response.cookies.set(name, value, options);
  });
  return response;
}

function createSupabaseClient(request, cookieWrites) {
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookieWrites.push(...cookiesToSet);
        },
      },
    },
  );
}

function getRecoveryCookieDeletion() {
  return {
    name: RECOVERY_STATE_COOKIE,
    value: "",
    options: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: RECOVERY_STATE_COOKIE_PATH,
      maxAge: 0,
    },
  };
}

async function validateRecoveryRequest(request, cookieWrites) {
  const stateCookie = request.cookies.get(RECOVERY_STATE_COOKIE)?.value;
  const state = verifyRecoveryState(stateCookie);
  if (!state) {
    return null;
  }

  const supabase = createSupabaseClient(request, cookieWrites);
  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  const sessionBinding = session?.access_token
    ? getSessionBinding(session.access_token)
    : null;

  if (
    sessionError ||
    userError ||
    !session?.user?.id ||
    !user ||
    session.user.id !== user.id ||
    state.sub !== user.id ||
    !sessionBinding ||
    state.session !== sessionBinding
  ) {
    return null;
  }

  return { supabase };
}

export async function GET(request) {
  const cookieWrites = [];
  try {
    const validated = await validateRecoveryRequest(request, cookieWrites);
    if (!validated) {
      cookieWrites.push(getRecoveryCookieDeletion());
      return createResponse(
        { valid: false, error: INVALID_STATE_MESSAGE },
        401,
        cookieWrites,
      );
    }

    return createResponse({ valid: true }, 200, cookieWrites);
  } catch (error) {
    console.error("Unable to validate the password recovery session.", error);
    return createResponse(
      {
        valid: false,
        error: "Unable to verify this reset session. Please try again.",
      },
      503,
      cookieWrites,
    );
  }
}

export async function POST(request) {
  const origin = request.headers.get("origin");
  if (origin) {
    let sameOrigin = false;
    try {
      sameOrigin = new URL(origin).origin === new URL(request.url).origin;
    } catch {
      sameOrigin = false;
    }
    if (!sameOrigin) {
      return createResponse(
        { error: "Invalid request origin." },
        403,
        [getRecoveryCookieDeletion()],
      );
    }
  }

  let password;
  try {
    ({ password } = await request.json());
  } catch {
    return createResponse({ error: "Invalid request body." }, 400);
  }

  if (typeof password !== "string" || password.length < 6) {
    return createResponse(
      { error: "Password must be at least 6 characters." },
      400,
    );
  }

  const cookieWrites = [];
  try {
    const validated = await validateRecoveryRequest(request, cookieWrites);
    if (!validated) {
      cookieWrites.push(getRecoveryCookieDeletion());
      return createResponse(
        { error: INVALID_STATE_MESSAGE },
        401,
        cookieWrites,
      );
    }

    const { error } = await validated.supabase.auth.updateUser({ password });
    if (error) {
      return createResponse({ error: error.message }, 400, cookieWrites);
    }

    cookieWrites.push(getRecoveryCookieDeletion());
    return createResponse({ success: true }, 200, cookieWrites);
  } catch (error) {
    console.error("Unable to update the password from a recovery session.", error);
    return createResponse(
      { error: "Unable to update your password. Please try again." },
      503,
      cookieWrites,
    );
  }
}
