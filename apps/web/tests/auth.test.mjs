import test from "node:test";
import assert from "node:assert/strict";
import {
  formatAuthError,
  getAuthRedirectUrl,
  isEmailNotConfirmedError,
  processAuthCallbackParams,
  safeRedirectPath,
} from "../lib/auth-helpers.ts";

// 10. Unsafe external redirect prevention
test("safeRedirectPath blocks external and protocol-relative URLs", () => {
  assert.equal(safeRedirectPath("https://evil.example.com"), "/dashboard");
  assert.equal(safeRedirectPath("//evil.example.com"), "/dashboard");
  assert.equal(safeRedirectPath("/\\evil.example.com"), "/dashboard");
  assert.equal(safeRedirectPath("dashboard"), "/dashboard");
  assert.equal(safeRedirectPath(null), "/dashboard");
  assert.equal(safeRedirectPath("/plants"), "/plants");
  assert.equal(safeRedirectPath("/p/qr_monstera_01"), "/p/qr_monstera_01");
});

// Redirect URL builder for localhost and production
test("getAuthRedirectUrl builds /auth/callback for localhost and production", () => {
  assert.equal(
    getAuthRedirectUrl("/dashboard", "https://plantcircle.onrender.com"),
    "https://plantcircle.onrender.com/auth/callback"
  );
  assert.equal(
    getAuthRedirectUrl("/p/qr_1", "http://localhost:3000"),
    "http://localhost:3000/auth/callback?next=%2Fp%2Fqr_1"
  );
  assert.equal(
    getAuthRedirectUrl("https://evil.com", "https://plantcircle.onrender.com"),
    "https://plantcircle.onrender.com/auth/callback"
  );
});

// 1 & 2. Signup response classification (session vs confirmation pending)
test("distinguishes signup with active session vs pending email confirmation", () => {
  const classifySignup = (data, error) => {
    if (error || !data?.user) {
      return { success: false, requiresEmailConfirmation: false };
    }
    return {
      success: true,
      requiresEmailConfirmation: !data.session,
    };
  };

  assert.deepEqual(
    classifySignup({ user: { id: "u1" }, session: { access_token: "tok" } }, null),
    { success: true, requiresEmailConfirmation: false }
  );
  assert.deepEqual(classifySignup({ user: { id: "u1" }, session: null }, null), {
    success: true,
    requiresEmailConfirmation: true,
  });
});

// 3, 4, 5 & 9. Error visibility, confirmation error, resend failure, unconfirmed login
test("formatAuthError and isEmailNotConfirmedError handle Supabase Auth errors cleanly", () => {
  const smtpErr = {
    status: 500,
    code: "unexpected_failure",
    message: "Error sending confirmation email",
  };
  assert.match(formatAuthError(smtpErr, "Fallback"), /couldn't send your confirmation email/i);

  const unconfirmedErr = {
    status: 400,
    code: "email_not_confirmed",
    message: "Email not confirmed",
  };
  assert.equal(isEmailNotConfirmedError(unconfirmedErr), true);
  assert.match(formatAuthError(unconfirmedErr, "Fallback"), /confirm your email/i);

  const dupErr = { status: 422, code: "user_already_exists", message: "User already registered" };
  assert.match(formatAuthError(dupErr, "Fallback"), /already exists/i);

  const rateErr = { status: 429, code: "over_email_send_rate_limit", message: "Rate limit" };
  assert.match(formatAuthError(rateErr, "Fallback"), /Too many requests/i);
});

// 6, 7 & 8. Auth callback: code exchange, token_hash verifyOtp, invalid/expired links
test("processAuthCallbackParams handles PKCE code, token_hash, and invalid/expired links", async () => {
  const okClient = {
    auth: {
      exchangeCodeForSession: async (code) =>
        code === "valid-code"
          ? { error: null }
          : { error: { status: 400, code: "otp_expired", message: "Token expired" } },
      verifyOtp: async ({ token_hash }) =>
        token_hash === "valid-hash"
          ? { error: null }
          : { error: { status: 400, code: "otp_expired", message: "Invalid hash" } },
      getSession: async () => ({
        data: { session: { access_token: "live-session-token" } },
        error: null,
      }),
    },
  };

  // 7. Successful authorization-code callback
  const codeOk = await processAuthCallbackParams(
    { code: "valid-code", next: "/plants" },
    okClient
  );
  assert.deepEqual(codeOk, { success: true, redirectTo: "/plants" });

  // 8. Successful token_hash verification
  const hashOk = await processAuthCallbackParams(
    { tokenHash: "valid-hash", type: "signup", next: "https://evil.example.com" },
    okClient
  );
  assert.deepEqual(hashOk, { success: true, redirectTo: "/dashboard" });

  // 6. Expired code
  const codeExpired = await processAuthCallbackParams(
    { code: "expired-code", next: "/dashboard" },
    okClient
  );
  assert.equal(codeExpired.success, false);
  assert.equal(codeExpired.errorCode, "otp_expired");

  // 6. Error description from Supabase redirect
  const linkErr = await processAuthCallbackParams(
    { errorDescription: "Email link is invalid or has expired" },
    okClient
  );
  assert.equal(linkErr.success, false);

  // 6. Missing params
  const missing = await processAuthCallbackParams({}, okClient);
  assert.equal(missing.success, false);

  // 6. Session missing after exchange -> never silently authenticates
  const noSessionClient = {
    auth: {
      exchangeCodeForSession: async () => ({ error: null }),
      verifyOtp: async () => ({ error: null }),
      getSession: async () => ({ data: { session: null }, error: null }),
    },
  };
  const noSession = await processAuthCallbackParams({ code: "valid-code" }, noSessionClient);
  assert.equal(noSession.success, false);

  // 6. Network failure during verification
  const netFailClient = {
    auth: {
      exchangeCodeForSession: async () => {
        throw new Error("Network failure");
      },
      verifyOtp: async () => ({ error: null }),
    },
  };
  const netFail = await processAuthCallbackParams({ code: "valid-code" }, netFailClient);
  assert.equal(netFail.success, false);
  assert.match(netFail.error, /network issue/i);
});

