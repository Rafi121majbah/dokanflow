
"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  clearPasswordRecoverySession,
  isPasswordRecoverySessionActive,
  supabase,
} from "@/lib/supabase";

export default function ResetPasswordPage() {
  const router = useRouter();

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState("Verifying reset link...");
  const [validSession, setValidSession] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let isMounted = true;
    let recoveryDetected = false;
    let verificationTimeout: number | undefined;

    const confirmRecoverySession = async () => {
      if (!isPasswordRecoverySessionActive()) return false;

      const { data, error } = await supabase.auth.getSession();

      if (!isMounted) return false;

      if (error || !data.session) return false;

      recoveryDetected = true;
      setValidSession(true);
      setMessage("");

      if (verificationTimeout !== undefined) {
        window.clearTimeout(verificationTimeout);
      }

      return true;
    };

    const { data } = supabase.auth.onAuthStateChange(
      (event, session) => {
        if (
          !isMounted ||
          event !== "PASSWORD_RECOVERY" ||
          !session
        ) {
          return;
        }

        recoveryDetected = true;
        setValidSession(true);
        setMessage("");

        if (verificationTimeout !== undefined) {
          window.clearTimeout(verificationTimeout);
        }
      }
    );

    void confirmRecoverySession();

    verificationTimeout = window.setTimeout(() => {
      if (
        !isMounted ||
        recoveryDetected ||
        isPasswordRecoverySessionActive()
      ) {
        return;
      }

      setValidSession(false);
      setMessage(
        "This reset link could not be verified. Please request a new password reset email and open the newest link in the same browser."
      );
    }, 10000);

    return () => {
      isMounted = false;

      if (verificationTimeout !== undefined) {
        window.clearTimeout(verificationTimeout);
      }

      data.subscription.unsubscribe();
    };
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
      const { error } = await supabase.auth.updateUser({ password });

      if (error) {
        setMessage(`Password update failed: ${error.message}`);
        return;
      }

      clearPasswordRecoverySession();

      setMessage("Password updated successfully! Redirecting to login...");

      window.setTimeout(() => {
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
          <p role="status" className="break-words text-sm text-blue-700">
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
