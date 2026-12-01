// src/components/admin/AdminLoginInline.js
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/browser";

const PASSWORD_RECOVERY_REQUEST_KEY = "odinaka-password-recovery-requested-at";
const PASSWORD_RECOVERY_REDIRECT =
  "https://odinakachukwusolartech.com/reset-password";

export default function AdminLoginInline({ errorText = "" }) {
  const router = useRouter();
  const supabase = createClient();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(errorText);
  const [showRecovery, setShowRecovery] = useState(false);
  const [recoveryBusy, setRecoveryBusy] = useState(false);
  const [recoveryError, setRecoveryError] = useState("");
  const [recoveryMessage, setRecoveryMessage] = useState("");

  async function onSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");

    const start = performance.now();
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    console.log(
      `[SUPABASE ${Math.round(performance.now() - start)}ms] auth.signInWithPassword`,
    );

    setBusy(false);
    if (error) return setError(error.message);

    // normal navigation (NOT window.location)
    router.replace("/admin");
    router.refresh();
  }

  async function onRecoverySubmit(e) {
    e.preventDefault();
    setRecoveryBusy(true);
    setRecoveryError("");
    setRecoveryMessage("");

    try {
      window.localStorage.setItem(
        PASSWORD_RECOVERY_REQUEST_KEY,
        String(Date.now()),
      );
    } catch (storageError) {
      setRecoveryError(
        storageError instanceof Error
          ? storageError.message
          : "Password recovery is unavailable because browser storage could not be accessed.",
      );
      setRecoveryBusy(false);
      return;
    }

    try {
      const { error: requestError } =
        await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: PASSWORD_RECOVERY_REDIRECT,
        });

      if (requestError) {
        setRecoveryError(requestError.message);
        return;
      }

      setRecoveryMessage(
        "If an account exists for that email, a password reset link has been sent.",
      );
    } catch (requestError) {
      setRecoveryError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to send a password reset link.",
      );
    } finally {
      setRecoveryBusy(false);
    }
  }

  return (
    <div className="min-h-[calc(100vh-64px)] flex items-center justify-center px-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white/90 p-6 backdrop-blur-xl shadow-soft">
        <h1 className="text-xl font-bold text-slate-900">
          {showRecovery ? "Reset your password" : "Admin Login"}
        </h1>

        {showRecovery ? (
          <form onSubmit={onRecoverySubmit} className="mt-6 space-y-3">
            <p className="text-sm text-slate-600">
              Enter your admin email and we’ll send you a password reset link.
            </p>
            <input
              className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none"
              placeholder="Email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />

            {recoveryError ? (
              <div
                role="alert"
                className="rounded-2xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-700"
              >
                {recoveryError}
              </div>
            ) : null}
            {recoveryMessage ? (
              <div
                role="status"
                className="rounded-2xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-800"
              >
                {recoveryMessage}
              </div>
            ) : null}

            <button
              disabled={recoveryBusy}
              className="w-full cursor-pointer rounded-2xl bg-yellow-500 px-4 py-3 text-sm font-semibold text-black disabled:cursor-not-allowed disabled:opacity-60"
            >
              {recoveryBusy ? "Sending link..." : "Send reset link"}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowRecovery(false);
                setRecoveryError("");
                setRecoveryMessage("");
              }}
              className="w-full cursor-pointer py-2 text-sm font-semibold text-slate-600 hover:text-slate-900"
            >
              Back to sign in
            </button>
          </form>
        ) : (
          <>
            <form onSubmit={onSubmit} className="mt-6 space-y-3">
              <input
                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none"
                placeholder="Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
              <input
                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none"
                placeholder="Password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />

              {error ? (
                <div className="rounded-2xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-700">
                  {error}
                </div>
              ) : null}

              <button
                disabled={busy}
                className="w-full cursor-pointer rounded-2xl bg-yellow-500 px-4 py-3 text-sm font-semibold text-black disabled:cursor-not-allowed disabled:opacity-60"
              >
                {busy ? "Signing in..." : "Sign in"}
              </button>
            </form>
            <button
              type="button"
              onClick={() => {
                setShowRecovery(true);
                setRecoveryError("");
                setRecoveryMessage("");
              }}
              className="mt-4 w-full cursor-pointer text-sm font-semibold text-amber-700 hover:text-amber-900"
            >
              Forgot password?
            </button>
          </>
        )}
      </div>
    </div>
  );
}
