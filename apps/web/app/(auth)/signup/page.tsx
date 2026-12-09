"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff, AlertCircle, ArrowRight, MailCheck } from "lucide-react";
import { PlantCircleLogo } from "@/components/shared/PlantCircleLogo";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { safeRedirectPath } from "@/lib/auth-helpers";
import { resendConfirmationEmail, signupUser } from "@/lib/data";

function SignupForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = safeRedirectPath(searchParams.get("next"));

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [pendingConfirmation, setPendingConfirmation] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resendNotice, setResendNotice] = useState<string | null>(null);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setTimeout(() => setResendCooldown((prev) => prev - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isLoading) return;
    setError(null);
    setResendNotice(null);

    if (!name.trim()) {
      setError("Please enter your full name.");
      return;
    }

    if (!email.trim() || !email.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }

    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    setIsLoading(true);
    try {
      const response = await signupUser({ name, email, password, nextPath });
      if (!response.success) {
        setError(response.error ?? "Unable to create account.");
        return;
      }
      if (response.requiresEmailConfirmation) {
        setPendingConfirmation(true);
        setResendCooldown(30);
        return;
      }
      router.push(nextPath);
    } finally {
      setIsLoading(false);
    }
  }

  async function handleResend() {
    if (isResending || resendCooldown > 0) return;
    setError(null);
    setResendNotice(null);
    setIsResending(true);
    try {
      const res = await resendConfirmationEmail(email, nextPath);
      if (!res.success) {
        setError(res.error ?? "Unable to resend confirmation email.");
        return;
      }
      setResendNotice(
        res.message ?? "Confirmation email sent. Please check your inbox and spam folder."
      );
      setResendCooldown(30);
    } finally {
      setIsResending(false);
    }
  }

  if (pendingConfirmation) {
    return (
      <div className="mx-auto w-full max-w-md space-y-8">
        <div className="flex flex-col items-center text-center space-y-3">
          <PlantCircleLogo href="/" />
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#EBF2EC] text-[#245C43]">
            <MailCheck className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-2xl font-medium tracking-tight text-[#26352B]">
              Verify your PlantCircle account
            </h1>
            <p className="text-sm text-[#5A6B5F]">
              We&apos;ve sent a confirmation link to your email address.
            </p>
            {email.trim() && (
              <p className="inline-block rounded-full bg-[#EBF2EC] px-3 py-1 text-xs font-medium text-[#245C43]">
                {email.trim()}
              </p>
            )}
          </div>
        </div>

        <Card elevation="floating" className="p-6 sm:p-8 rounded-[18px] space-y-5">
          <ol className="space-y-2 text-sm text-[#26352B] list-decimal list-inside">
            <li>Open your Gmail inbox.</li>
            <li>Find the PlantCircle confirmation email.</li>
            <li>Click &ldquo;Confirm your email&rdquo;.</li>
            <li>You&apos;ll automatically return to PlantCircle.</li>
          </ol>

          <p className="text-xs text-[#5A6B5F]">
            Don&apos;t see it? Check your spam or promotions folder, or request a new link below.
          </p>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-[12px] border border-[#F0CFC4] bg-[#FDF2EE] p-3.5 text-sm text-[#9A4026]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {resendNotice && (
            <div
              role="status"
              className="rounded-[12px] border border-[#A8BFA3] bg-[#EBF2EC] p-3.5 text-sm text-[#245C43]"
            >
              {resendNotice}
            </div>
          )}

          <Button
            type="button"
            variant="outline"
            size="lg"
            disabled={isResending || resendCooldown > 0}
            onClick={handleResend}
            className="w-full"
          >
            {isResending
              ? "Sending confirmation email..."
              : resendCooldown > 0
              ? `Resend available in ${resendCooldown}s`
              : "Resend confirmation email"}
          </Button>

          <Link
            href={nextPath !== "/dashboard" ? `/login?next=${encodeURIComponent(nextPath)}` : "/login"}
            className="block text-center text-sm font-medium text-[#245C43] hover:underline"
          >
            Back to login
          </Link>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-md space-y-8">
      <div className="flex flex-col items-center text-center space-y-3">
        <PlantCircleLogo href="/" />
        <div className="space-y-1 pt-2">
          <h1 className="text-2xl font-medium tracking-tight text-[#26352B]">
            Create your PlantCircle account
          </h1>
          <p className="text-sm text-[#5A6B5F]">
            Start coordinating plant care with your community.
          </p>
        </div>
      </div>

      <Card elevation="floating" className="p-6 sm:p-8 rounded-[18px]">
        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-[12px] border border-[#F0CFC4] bg-[#FDF2EE] p-3.5 text-sm text-[#9A4026]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="signup-name"
              className="block text-xs font-medium text-[#26352B]"
            >
              Full name
            </label>
            <Input
              id="signup-name"
              type="text"
              autoComplete="name"
              placeholder="Aarav Sharma"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={isLoading}
              required
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="signup-email"
              className="block text-xs font-medium text-[#26352B]"
            >
              Email address
            </label>
            <Input
              id="signup-email"
              type="email"
              autoComplete="email"
              placeholder="you@community.org"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={isLoading}
              required
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="signup-password"
              className="block text-xs font-medium text-[#26352B]"
            >
              Password
            </label>
            <div className="relative">
              <Input
                id="signup-password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                placeholder="At least 6 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={isLoading}
                className="pr-11"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#5A6B5F] hover:text-[#26352B] cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <Button
            type="submit"
            size="lg"
            disabled={isLoading}
            className="w-full"
          >
            {isLoading ? "Creating account..." : "Create account"}
            {!isLoading && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
          </Button>
        </form>
      </Card>

      <p className="text-center text-sm text-[#5A6B5F]">
        Already have an account?{" "}
        <Link
          href={nextPath !== "/dashboard" ? `/login?next=${encodeURIComponent(nextPath)}` : "/login"}
          className="font-medium text-[#245C43] hover:underline"
        >
          Sign in
        </Link>
      </p>
    </div>
  );
}

export default function SignupPage() {
  return (
    <div className="min-h-screen flex flex-col justify-center bg-[#F7F8F2] px-4 py-12 sm:px-6">
      <Suspense fallback={<div className="mx-auto w-full max-w-md h-96 animate-pulse rounded-[18px] bg-[#E4E7DC]" />}>
        <SignupForm />
      </Suspense>
    </div>
  );
}
