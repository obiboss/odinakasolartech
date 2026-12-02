"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

const INVALID_RECOVERY_MESSAGE =
  "This reset link has expired, was already used, or was opened in a different browser. Request a new link from the admin login page.";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [status, setStatus] = useState("checking");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    fetch("/api/auth/recovery-state", {
      cache: "no-store",
      credentials: "same-origin",
    })
      .then(async (response) => {
        const result = await response.json();
        if (!active) return;

        if (response.ok && result.valid) {
          setStatus("ready");
        } else {
          setError(result.error || INVALID_RECOVERY_MESSAGE);
          setStatus(response.status === 401 ? "invalid" : "error");
        }
      })
      .catch(() => {
        if (!active) return;
        setError("Unable to verify this reset session. Please try again.");
        setStatus("error");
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

    setBusy(true);
    try {
      const response = await fetch("/api/auth/recovery-state", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        cache: "no-store",
        body: JSON.stringify({ password }),
      });
      const result = await response.json();

      if (response.ok) {
        setStatus("success");
      } else if (response.status === 401 || response.status === 403) {
        setError(result.error || INVALID_RECOVERY_MESSAGE);
        setStatus("invalid");
      } else {
        setError(result.error || "Unable to update your password.");
      }
    } catch {
      setError("Unable to update your password. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mx-auto flex min-h-[60vh] max-w-3xl items-center justify-center px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white/90 p-6 shadow-soft backdrop-blur-xl">
        <h1 className="text-xl font-bold text-slate-900">Reset your password</h1>

        {status === "checking" ? (
          <p role="status" className="mt-4 text-sm text-slate-600">
            Verifying your password reset link...
          </p>
        ) : null}

        {status === "invalid" || status === "error" ? (
          <div
            role="alert"
            className="mt-4 rounded-2xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-700"
          >
            {error || INVALID_RECOVERY_MESSAGE}
            <p className="mt-3">
              <a className="font-semibold underline" href="/admin">
                Request a new reset link
              </a>
            </p>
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
