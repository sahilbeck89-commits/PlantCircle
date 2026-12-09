"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff, AlertCircle, ArrowRight } from "lucide-react";
import { PlantCircleLogo } from "@/components/shared/PlantCircleLogo";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { safeRedirectPath } from "@/lib/auth-helpers";
import { loginUser, resendConfirmationEmail } from "@/lib/data";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = safeRedirectPath(searchParams.get("next"));

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [emailNotConfirmed, setEmailNotConfirmed] = useState(false);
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
    setEmailNotConfirmed(false);
    setResendNotice(null);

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
      const response = await loginUser({ email, password, rememberMe });
      if (!response.success) {
        setEmailNotConfirmed(Boolean(response.emailNotConfirmed));
        setError(response.error ?? "Unable to sign in.");
        return;
      }
      router.push(nextPath);
    } finally {
      setIsLoading(false);
    }
  }

  async function handleResendConfirmation() {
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

  return (
    <div className="mx-auto w-full max-w-md space-y-8">
      <div className="flex flex-col items-center text-center space-y-3">
        <PlantCircleLogo href="/" />
        <div className="space-y-1 pt-2">
          <h1 className="text-2xl font-medium tracking-tight text-[#26352B]">
            Welcome back
          </h1>
          <p className="text-sm text-[#5A6B5F]">
            Sign in to check on your shared plant circles.
          </p>
        </div>
      </div>

      <Card elevation="floating" className="p-6 sm:p-8 rounded-[18px]">
        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          {error && (
            <div
              role="alert"
              className="space-y-2.5 rounded-[12px] border border-[#F0CFC4] bg-[#FDF2EE] p-3.5 text-sm text-[#9A4026]"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
              {emailNotConfirmed && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isResending || resendCooldown > 0}
                  onClick={handleResendConfirmation}
                  className="w-full"
                >
                  {isResending
                    ? "Sending confirmation email..."
                    : resendCooldown > 0
                    ? `Resend available in ${resendCooldown}s`
                    : "Resend confirmation email"}
                </Button>
              )}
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

          <div className="space-y-1.5">
            <label
              htmlFor="login-email"
              className="block text-xs font-medium text-[#26352B]"
            >
              Email address
            </label>
            <Input
              id="login-email"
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
              htmlFor="login-password"
              className="block text-xs font-medium text-[#26352B]"
            >
              Password
            </label>
            <div className="relative">
              <Input
                id="login-password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Enter your password"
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

          <div className="flex items-center justify-between">
            <label className="inline-flex items-center gap-2 text-xs text-[#5A6B5F] cursor-pointer">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="h-4 w-4 rounded border-[#D2D8C8] text-[#245C43] focus:ring-[#245C43]"
              />
              <span>Remember me</span>
            </label>
          </div>

          <Button
            type="submit"
            size="lg"
            disabled={isLoading}
            className="w-full"
          >
            {isLoading ? "Signing in..." : "Sign in"}
            {!isLoading && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
          </Button>
        </form>
      </Card>

      <p className="text-center text-sm text-[#5A6B5F]">
        New to PlantCircle?{" "}
        <Link
          href={nextPath !== "/dashboard" ? `/signup?next=${encodeURIComponent(nextPath)}` : "/signup"}
          className="font-medium text-[#245C43] hover:underline"
        >
          Create an account
        </Link>
      </p>
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className="min-h-screen flex flex-col justify-center bg-[#F7F8F2] px-4 py-12 sm:px-6">
      <Suspense fallback={<div className="mx-auto w-full max-w-md h-96 animate-pulse rounded-[18px] bg-[#E4E7DC]" />}>
        <LoginForm />
      </Suspense>
    </div>
  );
}
