export interface SupabaseAuthErrorLike {
  message?: string;
  code?: string;
  status?: number;
}

export type EmailOtpVerificationType = "signup" | "email" | "recovery" | "invite" | "email_change";

export interface AuthCallbackClient {
  auth: {
    exchangeCodeForSession: (
      code: string
    ) => Promise<{ error: SupabaseAuthErrorLike | null }>;
    verifyOtp: (params: {
      token_hash: string;
      type: EmailOtpVerificationType;
    }) => Promise<{ error: SupabaseAuthErrorLike | null }>;
    getSession?: () => Promise<{
      data: { session: unknown | null };
      error: SupabaseAuthErrorLike | null;
    }>;
  };
}

export interface AuthCallbackResult {
  success: boolean;
  redirectTo: string;
  error?: string;
  errorCode?: string;
  errorStatus?: number;
}

const VALID_OTP_TYPES = new Set<EmailOtpVerificationType>([
  "signup",
  "email",
  "recovery",
  "invite",
  "email_change",
]);

/**
 * Validates internal redirect paths to prevent open-redirect vulnerabilities.
 */
export function safeRedirectPath(rawNext: string | null | undefined): string {
  if (!rawNext) return "/dashboard";
  const trimmed = rawNext.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\") ||
    trimmed.includes("\\")
  ) {
    return "/dashboard";
  }
  return trimmed;
}

/**
 * Builds the email confirmation redirect URL for both localhost and production.
 */
export function getAuthRedirectUrl(nextPath?: string, originOverride?: string): string {
  const configuredSiteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/, "");
  const browserOrigin =
    typeof window !== "undefined" && window.location?.origin
      ? window.location.origin.replace(/\/$/, "")
      : "";
  const baseUrl =
    originOverride?.replace(/\/$/, "") ||
    configuredSiteUrl ||
    browserOrigin ||
    "http://localhost:3000";

  const safeNext = safeRedirectPath(nextPath);
  const callbackPath =
    safeNext !== "/dashboard"
      ? `/auth/callback?next=${encodeURIComponent(safeNext)}`
      : "/auth/callback";

  return `${baseUrl}${callbackPath}`;
}

export function isEmailNotConfirmedError(
  error: SupabaseAuthErrorLike | null | undefined
): boolean {
  if (!error) return false;
  const msg = (error.message || "").toLowerCase();
  const code = (error.code || "").toLowerCase();
  return code === "email_not_confirmed" || msg.includes("email not confirmed");
}

/**
 * Logs only sanitized diagnostic metadata (status and error code) in non-production.
 * Never logs emails, passwords, tokens, or API keys.
 */
export function logSanitizedAuthDiagnostic(
  context: string,
  error: SupabaseAuthErrorLike | null | undefined
): void {
  if (process.env.NODE_ENV === "production" || !error) return;
  console.warn("[PlantCircle Auth]", {
    context,
    status: error.status ?? null,
    code: error.code ?? null,
  });
}

export function formatAuthError(
  error: SupabaseAuthErrorLike | null | undefined,
  fallback: string
): string {
  if (!error) return fallback;
  const msg = (error.message || "").trim();
  const lowerMsg = msg.toLowerCase();
  const lowerCode = (error.code || "").toLowerCase();

  if (isEmailNotConfirmedError(error)) {
    return "Please confirm your email address before signing in. You can resend the confirmation email below.";
  }

  if (
    lowerMsg.includes("error sending confirmation email") ||
    lowerCode === "email_send_failed" ||
    (error.status === 500 && lowerCode === "unexpected_failure")
  ) {
    return "We couldn't send your confirmation email right now. Please verify your email address or try resending shortly.";
  }

  if (
    lowerCode === "user_already_exists" ||
    lowerMsg.includes("already registered") ||
    lowerMsg.includes("already exists")
  ) {
    return "An account with this email already exists. Try signing in instead.";
  }

  if (lowerCode === "invalid_credentials" || lowerMsg.includes("invalid login credentials")) {
    return "Invalid email or password.";
  }

  if (error.status === 429 || lowerCode.includes("rate_limit")) {
    return "Too many requests. Please wait a minute before trying again.";
  }

  return msg || fallback;
}

/**
 * Processes Supabase confirmation callback query parameters (PKCE code or token_hash).
 */
export async function processAuthCallbackParams(
  params: {
    code?: string | null;
    tokenHash?: string | null;
    type?: string | null;
    next?: string | null;
    errorDescription?: string | null;
  },
  client: AuthCallbackClient
): Promise<AuthCallbackResult> {
  const redirectTo = safeRedirectPath(params.next);

  if (params.errorDescription) {
    return {
      success: false,
      redirectTo,
      error:
        "This confirmation link has expired, was already used, or is invalid. You can request a new confirmation email below.",
    };
  }

  try {
    let verified = false;

    if (params.code) {
      const { error } = await client.auth.exchangeCodeForSession(params.code);
      if (error) {
        logSanitizedAuthDiagnostic("auth.callback.exchangeCodeForSession", error);
        return {
          success: false,
          redirectTo,
          error: "This confirmation link has expired or has already been used.",
          errorCode: error.code,
          errorStatus: error.status,
        };
      }
      verified = true;
    } else if (
      params.tokenHash &&
      params.type &&
      VALID_OTP_TYPES.has(params.type as EmailOtpVerificationType)
    ) {
      const { error } = await client.auth.verifyOtp({
        token_hash: params.tokenHash,
        type: params.type as EmailOtpVerificationType,
      });
      if (error) {
        logSanitizedAuthDiagnostic("auth.callback.verifyOtp", error);
        return {
          success: false,
          redirectTo,
          error: "This verification link has expired or is invalid.",
          errorCode: error.code,
          errorStatus: error.status,
        };
      }
      verified = true;
    }

    if (!verified) {
      return {
        success: false,
        redirectTo,
        error: "Missing or invalid verification parameters.",
      };
    }

    // Confirm an authenticated session is available before redirecting
    if (typeof client.auth.getSession === "function") {
      const { data: sessionData, error: sessionErr } = await client.auth.getSession();
      if (sessionErr || !sessionData?.session) {
        logSanitizedAuthDiagnostic("auth.callback.getSession", sessionErr);
        return {
          success: false,
          redirectTo,
          error: "Your email was checked, but a session could not be established. Please sign in.",
        };
      }
    }

    return { success: true, redirectTo };
  } catch {
    return {
      success: false,
      redirectTo,
      error: "We couldn't reach the verification service due to a network issue. Please try again.",
    };
  }
}

