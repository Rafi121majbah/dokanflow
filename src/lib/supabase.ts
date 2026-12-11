
import { createBrowserClient } from "@supabase/ssr";

export const supabase = createBrowserClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
);

// Capture the recovery event as soon as the shared browser client is created.
const PASSWORD_RECOVERY_MARKER = "dokanflow-password-recovery";
let passwordRecoverySessionActive = false;

supabase.auth.onAuthStateChange((event, session) => {
  if (event === "PASSWORD_RECOVERY" && session) {
    passwordRecoverySessionActive = true;

    if (typeof window !== "undefined") {
      try {
        window.sessionStorage.setItem(PASSWORD_RECOVERY_MARKER, "true");
      } catch {
        // In-memory flag remains available.
      }
    }
  } else if (event === "SIGNED_OUT") {
    passwordRecoverySessionActive = false;

    if (typeof window !== "undefined") {
      try {
        window.sessionStorage.removeItem(PASSWORD_RECOVERY_MARKER);
      } catch {
        // Ignore unavailable browser storage.
      }
    }
  }
});

export function isPasswordRecoverySessionActive() {
  if (passwordRecoverySessionActive) return true;

  if (typeof window === "undefined") return false;

  try {
    return (
      window.sessionStorage.getItem(PASSWORD_RECOVERY_MARKER) === "true"
    );
  } catch {
    return false;
  }
}

export function clearPasswordRecoverySession() {
  passwordRecoverySessionActive = false;

  if (typeof window !== "undefined") {
    try {
      window.sessionStorage.removeItem(PASSWORD_RECOVERY_MARKER);
    } catch {
      // Ignore unavailable browser storage.
    }
  }
}
