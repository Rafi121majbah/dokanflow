
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function ResetPasswordPage() {
  const router = useRouter();

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState("Verifying reset link...");
  const [validSession, setValidSession] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    async function verifyLink() {
      const code = new URLSearchParams(window.location.search).get("code");

      if (!code) {
        setMessage("Reset link is missing or expired. Request a new link.");
        return;
      }

      const { error } = await supabase.auth.exchangeCodeForSession(code);

      if (error) {
        setMessage("Reset link is invalid or expired. Request a new link.");
        return;
      }

      setValidSession(true);
      setMessage("");
    }

    verifyLink();
  }, []);

  async function handleReset(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (password.length < 8) {
      setMessage("Password must be at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setMessage("Passwords do not match.");
      return;
    }

    setLoading(true);

    const { error } = await supabase.auth.updateUser({ password });

    setLoading(false);

    if (error) {
      setMessage(error.message);
      return;
    }

    setMessage("Password updated successfully! Redirecting to login...");

    setTimeout(() => router.replace("/login"), 2000);
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
      <form onSubmit={handleReset} className="w-full max-w-md space-y-5 rounded-2xl bg-white p-8 shadow">
        <h1 className="text-2xl font-bold text-gray-900">Reset Password</h1>

        <p className="text-sm text-gray-600">
          Enter your new password below.
        </p>

        {validSession && (
          <>
            <input
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="New password"
              className="w-full rounded-lg border border-gray-300 px-3 py-2"
            />

            <input
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Confirm new password"
              className="w-full rounded-lg border border-gray-300 px-3 py-2"
            />

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-black px-4 py-3 font-medium text-white disabled:opacity-50"
            >
              {loading ? "Updating..." : "Update Password"}
            </button>
          </>
        )}

        {message && (
          <p role="status" className="text-sm text-blue-700">{message}</p>
        )}
      </form>
    </main>
  );
}
