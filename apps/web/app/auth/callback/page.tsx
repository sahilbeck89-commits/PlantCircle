"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { PlantCircleLogo } from "@/components/shared/PlantCircleLogo";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import {
  AuthCallbackClient,
  processAuthCallbackParams,
  safeRedirectPath,
} from "@/lib/auth-helpers";
import { resendConfirmationEmail } from "@/lib/data";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";

function AuthCallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [status, setStatus] = useState<"verifying" | "verified" | "error">("verifying");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [resendEmail, setResendEmail] = useState("");
  const [isResending, setIsResending] = useState(false);
  const [resendNotice, setResendNotice] = useState<string | null>(null);
  const [resendError, setResendError] = useState<string | null>(null);
  const nextPath = safeRedirectPath(searchParams.get("next"));

  useEffect(() => {
    let active = true;
    let redirectTimer: ReturnType<typeof setTimeout> | undefined;

    async function verify() {
      if (!isSupabaseConfigured) {
        if (!active) return;
        setStatus("error");
        setErrorMessage("Authentication is not configured.");
        return;
      }

      const supabase = getSupabaseClient();
      const result = await processAuthCallbackParams(
        {
          code: searchParams.get("code"),
          tokenHash: searchParams.get("token_hash"),
          type: searchParams.get("type"),
          next: searchParams.get("next"),
          errorDescription: searchParams.get("error_description"),
        },
        supabase as unknown as AuthCallbackClient
      );

      if (!active) return;

      if (!result.success) {
        setStatus("error");
        setErrorMessage(result.error ?? "Unable to verify your email link.");
        return;
      }

      setStatus("verified");
      redirectTimer = setTimeout(() => {
        router.replace(result.redirectTo);
      }, 700);
    }

    verify();
    return () => {
      active = false;
      if (redirectTimer) clearTimeout(redirectTimer);
    };
  }, [router, searchParams]);

  async function handleResend(e: React.FormEvent) {
    e.preventDefault();
    if (isResending) return;
    setResendError(null);
    setResendNotice(null);
    setIsResending(true);
    try {
      const res = await resendConfirmationEmail(resendEmail, nextPath);
      if (!res.success) {
        setResendError(res.error ?? "Unable to resend confirmation email.");
        return;
      }
      setResendNotice(
        res.message ?? "Confirmation email sent. Please check your inbox and spam folder."
      );
    } finally {
      setIsResending(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-md space-y-8">
      <div className="flex flex-col items-center text-center space-y-3">
        <PlantCircleLogo href="/" />
      </div>

      <Card elevation="floating" className="p-6 sm:p-8 rounded-[18px] text-center space-y-4">
        {status === "verifying" && (
          <>
            <Loader2 className="mx-auto h-8 w-8 animate-spin text-[#245C43]" aria-hidden="true" />
            <h1 className="text-xl font-medium text-[#26352B]">
              Confirming your email...
            </h1>
            <p className="text-sm text-[#5A6B5F]">
              Please wait while we verify your PlantCircle account.
            </p>
          </>
        )}

        {status === "verified" && (
          <>
            <CheckCircle2 className="mx-auto h-8 w-8 text-[#245C43]" aria-hidden="true" />
            <h1 className="text-xl font-medium text-[#26352B]">
              Email verified successfully!
            </h1>
            <p className="text-sm text-[#5A6B5F]">
              Welcome to PlantCircle. Taking you to your dashboard...
            </p>
          </>
        )}

        {status === "error" && (
          <>
            <AlertCircle className="mx-auto h-8 w-8 text-[#9A4026]" aria-hidden="true" />
            <h1 className="text-xl font-medium text-[#26352B]">
              Verification link invalid or expired
            </h1>
            <p className="text-sm text-[#5A6B5F]">
              {errorMessage ?? "Please sign in or request a new confirmation email."}
            </p>

            <form onSubmit={handleResend} className="space-y-2.5 pt-2 text-left">
              <Input
                type="email"
                placeholder="Enter your email to resend link"
                value={resendEmail}
                onChange={(e) => setResendEmail(e.target.value)}
                disabled={isResending}
                aria-label="Email address for new confirmation link"
                required
              />
              {resendError && (
                <p className="text-xs text-[#9A4026]" role="alert">
                  {resendError}
                </p>
              )}
              {resendNotice && (
                <p className="text-xs text-[#245C43]" role="status">
                  {resendNotice}
                </p>
              )}
              <Button type="submit" variant="outline" size="sm" disabled={isResending} className="w-full">
                {isResending ? "Sending confirmation email..." : "Request new confirmation email"}
              </Button>
            </form>

            <div className="flex flex-col gap-2 pt-2 border-t border-[#E4E7DC]">
              <Link href={nextPath !== "/dashboard" ? `/login?next=${encodeURIComponent(nextPath)}` : "/login"}>
                <Button className="w-full">Go to login</Button>
              </Link>
              <Link
                href="/signup"
                className="text-sm font-medium text-[#245C43] hover:underline"
              >
                Create a new account
              </Link>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}

export default function AuthCallbackPage() {
  return (
    <div className="min-h-screen flex flex-col justify-center bg-[#F7F8F2] px-4 py-12 sm:px-6">
      <Suspense fallback={<div className="mx-auto w-full max-w-md h-64 animate-pulse rounded-[18px] bg-[#E4E7DC]" />}>
        <AuthCallbackContent />
      </Suspense>
    </div>
  );
}
