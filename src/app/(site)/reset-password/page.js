"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/browser";

const PASSWORD_RECOVERY_REQUEST_KEY = "odinaka-password-recovery-requested-at";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [supabase, setSupabase] = useState(null);
  const [status, setStatus] = useState("checking");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const url = new URL(window.location.href);
    const hasCode = url.searchParams.has("code");
    const hasRecoveryType =
      url.searchParams.get("type") === "recovery" ||
      new URLSearchParams(url.hash.slice(1)).get("type") === "recovery";
    const hasAuthError = [
      "error",
      "error_code",
      "error_description",
    ].some((key) => url.searchParams.has(key));

    if (hasAuthError) {
      setStatus("invalid");
      return;
    }

    let hasRecoveryRequest = false;
    try {
      const requestedAt = Number(
        window.localStorage.getItem(PASSWORD_RECOVERY_REQUEST_KEY),
      );
      hasRecoveryRequest = Number.isFinite(requestedAt) && requestedAt > 0;
    } catch (storageError) {
      setError(
        storageError instanceof Error
          ? storageError.message
          : "Unable to verify this password reset link.",
      );
      setStatus("error");
      return;
    }

    if (!hasRecoveryType && !(hasCode && hasRecoveryRequest)) {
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

    let active = true;
    let validationStarted = false;
    const timeout = window.setTimeout(() => {
      if (active && !validationStarted) setStatus("invalid");
    }, 15000);

    async function verifySession(session) {
      validationStarted = true;
      window.clearTimeout(timeout);
      setSupabase(client);
      setStatus("verifying");

      try {
        const {
          data: { user },
          error: userError,
        } = await client.auth.getUser();

        if (!active) return;
        if (userError || !user || user.id !== session.user.id) {
          setStatus("invalid");
          return;
        }

        setStatus("ready");
      } catch (verificationError) {
        if (!active) return;
        setError(
          verificationError instanceof Error
            ? verificationError.message
            : "Unable to verify your password reset session.",
        );
        setStatus("error");
      }
    }

    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((event, session) => {
      if (!session || validationStarted) return;

      if (event === "PASSWORD_RECOVERY") {
        window.setTimeout(() => {
          if (active) void verifySession(session);
        }, 0);
      } else if (event === "SIGNED_IN" && hasCode && hasRecoveryRequest) {
        window.setTimeout(() => {
          if (active) void verifySession(session);
        }, 0);
      }
    });

    setSupabase(client);

    return () => {
      active = false;
      window.clearTimeout(timeout);
      subscription.unsubscribe();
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
            This password reset link is invalid, expired, or has already been
            used. Request a new link from the admin login page.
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
