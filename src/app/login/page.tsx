
"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type LoginMode = "login" | "signup" | "forgot";

export default function LoginPage() {
  const router = useRouter();

  const [mode, setMode] = useState<LoginMode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

  function changeMode(newMode: LoginMode) {
    setMode(newMode);
    setMessage("");
    setIsError(false);
    setPassword("");
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (loading) return;

    const cleanEmail = email.trim();

    setLoading(true);
    setMessage("");
    setIsError(false);

    try {
      if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(
          cleanEmail,
          {
            redirectTo: `${window.location.origin}/reset-password`,
          }
        );

        if (error) throw error;

        setMessage(
          "Password reset request submitted. Please check your email inbox."
        );
        return;
      }

      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/login`,
          },
        });

        if (error) throw error;

        if (data.session) {
          router.replace("/");
          router.refresh();
          return;
        }

        setMessage(
          "Account request submitted. Please check your email to confirm your account if confirmation is required."
        );
        return;
      }

      const { error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      if (error) throw error;

      router.replace("/");
      router.refresh();
    } catch (error: unknown) {
      setIsError(true);

      setMessage(
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10 text-slate-900">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-bold tracking-tight text-emerald-700">
            DokanFlow
          </h1>

          <p className="mt-2 text-xs tracking-wide text-slate-500">
            SMART SHOP MANAGEMENT
          </p>

          <h2 className="mt-6 text-xl font-semibold">
            {mode === "forgot"
              ? "Reset your password"
              : mode === "signup"
                ? "Create your account"
                : "Welcome back"}
          </h2>

          <p className="mt-2 text-sm text-slate-500">
            {mode === "forgot"
              ? "Enter your email to receive a password reset link."
              : mode === "signup"
                ? "Create an account to manage your shop."
                : "Log in to continue to your shop dashboard."}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label
              htmlFor="email"
              className="mb-1.5 block text-sm font-medium"
            >
              Email address
            </label>

            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
            />
          </div>

          {mode !== "forgot" && (
            <div>
              <label
                htmlFor="password"
                className="mb-1.5 block text-sm font-medium"
              >
                Password
              </label>

              <input
                id="password"
                type="password"
                autoComplete={
                  mode === "signup" ? "new-password" : "current-password"
                }
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
              />
            </div>
          )}

          {mode === "login" && (
            <div className="text-right">
              <button
                type="button"
                onClick={() => {
  alert("Forgot button clicked");
  changeMode("forgot");
}}
                className="text-sm font-medium text-emerald-700 hover:underline"
              >
                Forgot password?
              </button>
            </div>
          )}

          {message && (
            <div
              role="status"
              aria-live="polite"
              className={`rounded-lg p-3 text-sm ${
                isError
                  ? "bg-red-50 text-red-700"
                  : "bg-emerald-50 text-emerald-800"
              }`}
            >
              {message}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-emerald-700 px-4 py-3 font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading
              ? "Please wait..."
              : mode === "forgot"
                ? "Send reset link"
                : mode === "signup"
                  ? "Create account"
                  : "Log in"}
          </button>
        </form>

        <div className="mt-6 text-center">
          {mode === "forgot" ? (
            <button
              type="button"
              onClick={() => changeMode("login")}
              className="text-sm font-medium text-emerald-700 hover:underline"
            >
              Back to login
            </button>
          ) : (
            <button
              type="button"
              onClick={() =>
                changeMode(mode === "signup" ? "login" : "signup")
              }
              className="text-sm font-medium text-emerald-700 hover:underline"
            >
              {mode === "signup"
                ? "Already have an account? Log in"
                : "New to DokanFlow? Create an account"}
            </button>
          )}
        </div>
      </div>
    </main>
  );
}
