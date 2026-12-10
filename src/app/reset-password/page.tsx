
"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function ResetPasswordPage() {
  const router = useRouter();
  const verificationStarted = useRef(false);

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState("Verifying reset link...");
  const [validSession, setValidSession] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (verificationStarted.current) return;
    verificationStarted.current = true;

    async function verifyLink() {
      try {
        const url = new URL(window.location.href);
        const code = url.searchParams.get("code");
        const hashParams = new URLSearchParams(
          url.hash.startsWith("#") ? url.hash.slice(1) : url.hash
        );

        let error: { message: string } | null = null;

        if (code) {
          const result = await supabase.auth.exchangeCodeForSession(code);
          error = result.error;
        } else {
          const accessToken = hashParams.get("access_token");
          const refreshToken = hashParams.get("refresh_token");

          if (accessToken && refreshToken) {
            const result = await supabase.auth.setSession({
              access_token: accessToken,
              refresh_token: refreshToken,
            });

            error = result.error;
          } else {
            setMessage(
              "Reset link is missing. Please request a new password reset email."
            );
            return;
          }
        }

        if (error) {
          setMessage(`Verification failed: ${error.message}`);
          return;
        }

        setValidSession(true);
        setMessage("");
      } catch (err) {
        setMessage(
          err instanceof Error
            ? `Verification failed: ${err.message}`
            : "Something went wrong while verifying the reset link."
        );
      }
    }

    verifyLink();
  }, []);

  async function handleReset(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage("");

    if (password.length < 8) {
      setMessage("Password must be at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setMessage("Passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      const { error } = await supabase.auth.updateUser({
        password,
      });

      if (error) {
        setMessage(`Password update failed: ${error.message}`);
        return;
      }

      setMessage("Password updated successfully! Redirecting to login...");

      setTimeout(() => {
        router.replace("/login");
      }, 2000);
    } catch (err) {
      setMessage(
        err instanceof Error
          ? err.message
          : "Something went wrong while updating your password."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
      <form
        onSubmit={handleReset}
        className="w-full max-w-md space-y-5 rounded-2xl bg-white p-8 shadow"
      >
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Reset Password
          </h1>

          <p className="mt-2 text-sm text-gray-600">
            Enter your new password below.
          </p>
        </div>

        {validSession && (
          <>
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-700">
                New Password
              </label>

              <input
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter new password"
                className="w-full rounded-lg border border-gray-300 px-3 py-3 text-gray-900 outline-none focus:border-black"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-700">
                Confirm Password
              </label>

              <input
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirm new password"
                className="w-full rounded-lg border border-gray-300 px-3 py-3 text-gray-900 outline-none focus:border-black"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-black px-4 py-3 font-medium text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? "Updating..." : "Update Password"}
            </button>
          </>
        )}

        {message && (
          <p
            role="status"
            className="text-sm text-blue-700 break-words"
          >
            {message}
          </p>
        )}

        {!validSession && (
          <a
            href="/login"
            className="block text-center text-sm text-gray-600 underline"
          >
            Back to Login
          </a>
        )}
      </form>
    </main>
  );
}
