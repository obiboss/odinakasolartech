"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/browser";

const PASSWORD_RECOVERY_REQUEST_KEY = "odinaka-password-recovery-requested-at";
const INVALID_RECOVERY_MESSAGE =
  "This password reset link is invalid, expired, or has already been used. Request a new link from the admin login page.";

export default function ResetPasswordPage() {
  const router = useRouter();
  const recoveryProcessingRef = useRef(null);
  const [supabase, setSupabase] = useState(null);
  const [status, setStatus] = useState("checking");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const url = new URL(window.location.href);
    const fragment = new URLSearchParams(url.hash.slice(1));
    const accessToken = fragment.get("access_token");
    const refreshToken = fragment.get("refresh_token");
    const recoveryType = fragment.get("type");

    if (recoveryType !== "recovery") {
      setError(
        "This is not a valid password recovery link. Request a new link from the admin login page.",
      );
      setStatus("invalid");
      return;
    }

    if (!accessToken || !refreshToken) {
      setError(
        "This password reset link is missing required tokens. Request a new link from the admin login page.",
      );
      setStatus("invalid");
      return;
    }

    let client;
    try {
      client = createClient();
    } catch (clientError) {
      setError(
        clientError instanceof Error
          ? clientError.message
          : "Unable to initialize password recovery.",
      );
      setStatus("error");
      return;
    }

    setStatus("verifying");

    if (!recoveryProcessingRef.current) {
      recoveryProcessingRef.current = (async () => {
        try {
          const {
            data: { session },
            error: sessionError,
          } = await client.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });

          if (sessionError || !session?.user?.id) {
            return { status: "invalid", message: INVALID_RECOVERY_MESSAGE };
          }

          const {
            data: { user },
            error: userError,
          } = await client.auth.getUser();

          if (userError || !user || user.id !== session.user.id) {
            return { status: "invalid", message: INVALID_RECOVERY_MESSAGE };
          }

          window.history.replaceState(
            window.history.state,
            "",
            `${url.pathname}${url.search}`,
          );

          return { status: "ready", client };
        } catch (verificationError) {
          return {
            status: "error",
            message:
              verificationError instanceof Error
                ? verificationError.message
                : "Unable to verify your password reset session.",
          };
        }
      })();
    }

    let active = true;
    recoveryProcessingRef.current.then((result) => {
      if (!active) return;

      if (result.status === "ready") {
        setSupabase(result.client);
        setStatus("ready");
      } else {
        setError(result.message);
        setStatus(result.status);
      }
    });

    return () => {
      active = false;
    };
  }, []);

  async function onSubmit(event) {
    event.preventDefault();
    setError("");

    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    if (!supabase || status !== "ready") {
      setStatus("invalid");
      setError(INVALID_RECOVERY_MESSAGE);
      return;
    }

    setBusy(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({
        password,
      });

      if (updateError) {
        const {
          data: { user },
          error: sessionError,
        } = await supabase.auth.getUser();

        if (sessionError || !user) {
          setStatus("invalid");
          setError(INVALID_RECOVERY_MESSAGE);
        } else {
          setError(updateError.message);
        }
        return;
      }

      try {
        window.localStorage.removeItem(PASSWORD_RECOVERY_REQUEST_KEY);
      } catch (storageError) {
        console.error("Unable to clear the password recovery marker.", storageError);
      }
      setStatus("success");
    } catch (updateError) {
      setError(
        updateError instanceof Error
          ? updateError.message
          : "Unable to update your password.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mx-auto flex min-h-[60vh] max-w-3xl items-center justify-center px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white/90 p-6 shadow-soft backdrop-blur-xl">
        <h1 className="text-xl font-bold text-slate-900">Reset your password</h1>

        {status === "checking" || status === "verifying" ? (
          <p role="status" className="mt-4 text-sm text-slate-600">
            Verifying your password reset link...
          </p>
        ) : null}

        {status === "invalid" ? (
          <div
            role="alert"
            className="mt-4 rounded-2xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-700"
          >
            {error || INVALID_RECOVERY_MESSAGE}
          </div>
        ) : null}

        {status === "error" ? (
          <div
            role="alert"
            className="mt-4 rounded-2xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-700"
          >
            {error}
          </div>
        ) : null}

        {status === "ready" ? (
          <form onSubmit={onSubmit} className="mt-6 space-y-3">
            <label className="block text-sm font-medium text-slate-700">
              New password
              <input
                className="mt-1 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-amber-500"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                minLength={6}
                required
              />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Confirm new password
              <input
                className="mt-1 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-amber-500"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                minLength={6}
                required
              />
            </label>

            {error ? (
              <div
                role="alert"
                className="rounded-2xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-700"
              >
                {error}
              </div>
            ) : null}

            <button
              disabled={busy}
              className="w-full cursor-pointer rounded-2xl bg-yellow-500 px-4 py-3 text-sm font-semibold text-black disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy ? "Updating password..." : "Update password"}
            </button>
          </form>
        ) : null}

        {status === "success" ? (
          <div className="mt-4 space-y-4">
            <p
              role="status"
              className="rounded-2xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-800"
            >
              Your password has been updated successfully.
            </p>
            <button
              type="button"
              onClick={() => {
                router.replace("/admin");
                router.refresh();
              }}
              className="w-full cursor-pointer rounded-2xl bg-yellow-500 px-4 py-3 text-sm font-semibold text-black"
            >
              Continue to admin
            </button>
          </div>
        ) : null}
      </div>
    </section>
  );
}
