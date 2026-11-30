"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  KeyRound,
  AlertCircle,
  CheckCircle2,
  Car,
  Zap,
} from "lucide-react";
import { Button, Card, Input } from "@/components/ui/primitives";
import { GoogleSignInButton } from "@/components/auth/google-signin-button";

const loginSchema = z.object({
  email: z.string().email("Enter a valid email"),
  password: z.string().min(1, "Password is required"),
});

type LoginValues = z.infer<typeof loginSchema>;

const OAUTH_ERROR_MESSAGES: Record<string, string> = {
  google_not_configured:
    "Google OAuth credentials (GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET) are not configured in Vercel Environment Variables yet. Use 1-Click Demo Sign-In, Email & Password, or Create Account below.",
  oauth_cancelled: "Google sign-in was cancelled before completion.",
  oauth_state_invalid: "OAuth session state expired or failed CSRF check. Please try again.",
  oauth_failed: "Google sign-in could not be verified. Please try again.",
};

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialMode = searchParams.get("role") === "ev_owner" ? "ev_owner" : "customer";

  const [loginMode, setLoginMode] = useState<"customer" | "ev_owner">(initialMode);
  const urlErrCode = searchParams.get("error");
  const urlErrDetail = searchParams.get("detail");
  const [error, setError] = useState<string | null>(() => {
    if (!urlErrCode || !OAUTH_ERROR_MESSAGES[urlErrCode]) return null;
    return urlErrDetail
      ? `${OAUTH_ERROR_MESSAGES[urlErrCode]} (${urlErrDetail})`
      : OAUTH_ERROR_MESSAGES[urlErrCode];
  });
  const [recoveryInfo, setRecoveryInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [demoCustomerLoading, setDemoCustomerLoading] = useState(false);

  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
  });

  async function handleDemoCustomerLogin() {
    setError(null);
    setDemoCustomerLoading(true);
    try {
      const res = await fetch("/api/v1/auth/demo-customer", { method: "POST" });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error?.message || "Could not sign in as Demo Customer");
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Network error while signing in to Demo Customer");
    } finally {
      setDemoCustomerLoading(false);
    }
  }

  async function handleDemoOwnerLogin() {
    setError(null);
    setDemoLoading(true);
    try {
      const res = await fetch("/api/v1/auth/demo-owner", { method: "POST" });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error?.message || "Could not sign in as Demo EV Owner");
        return;
      }
      router.push("/ev-pumps");
      router.refresh();
    } catch {
      setError("Network error while signing in to Demo EV Owner");
    } finally {
      setDemoLoading(false);
    }
  }

  async function onSubmit(values: LoginValues) {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/v1/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error?.message || "Invalid credentials");
        return;
      }
      const role = json.data.user.role;
      const target =
        role === "SUPER_ADMIN"
          ? "/admin"
          : role === "CUSTOMER"
            ? "/dashboard"
            : role === "EV_OPERATOR"
              ? "/ev-pumps"
              : "/operator";
      router.push(target);
      router.refresh();
    } catch {
      setError("Network error while signing in");
    } finally {
      setLoading(false);
    }
  }

  async function handleRequestRecovery() {
    const email = getValues("email");
    if (!email) {
      setError("Enter your email first to request password recovery");
      return;
    }
    const res = await fetch("/api/v1/auth/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ step: "request", email }),
    });
    const json = await res.json();
    if (json.ok) {
      setRecoveryInfo(
        "If an account exists for this email, recovery instructions have been issued."
      );
    }
  }

  return (
    <div className="bg-[#F4F7FB] min-h-[calc(100vh-4rem)] py-12">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Role Selector Tabs: Customer vs EV Owner */}
        <div className="grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => {
              setLoginMode("customer");
              setError(null);
            }}
            className={`flex items-center gap-3 rounded-2xl border p-4 text-left transition cursor-pointer ${
              loginMode === "customer"
                ? "border-blue-600 bg-white ring-2 ring-blue-500/20 shadow-sm"
                : "border-slate-200 bg-white/70 hover:bg-white"
            }`}
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600 shrink-0">
              <Car className="h-5 w-5" />
            </span>
            <div>
              <div className="font-bold text-sm text-slate-900">Sign in as Customer</div>
              <div className="text-xs text-slate-500">
                Sign in with Google to find nearby EV chargers &amp; book slots
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setLoginMode("ev_owner");
              setError(null);
            }}
            className={`flex items-center gap-3 rounded-2xl border p-4 text-left transition cursor-pointer ${
              loginMode === "ev_owner"
                ? "border-emerald-600 bg-white ring-2 ring-emerald-500/20 shadow-sm"
                : "border-slate-200 bg-white/70 hover:bg-white"
            }`}
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 shrink-0">
              <Zap className="h-5 w-5" />
            </span>
            <div>
              <div className="font-bold text-sm text-slate-900">Sign in as EV Owner</div>
              <div className="text-xs text-slate-500">
                Sign in with Google to list &amp; manage your EV charging pumps
              </div>
            </div>
          </button>
        </div>

        <div className="grid gap-6 lg:grid-cols-12 items-start">
          {/* Login Card */}
          <Card className="p-6 sm:p-8 lg:col-span-7 bg-white space-y-5">
            <div>
              <h1 className="text-2xl font-extrabold text-slate-900">
                {loginMode === "customer"
                  ? "Customer Sign In"
                  : "EV Pump Owner Sign In"}
              </h1>
              <p className="mt-1 text-xs text-slate-600">
                {loginMode === "customer"
                  ? "Continue directly with Google or sign in with your email."
                  : "Continue directly with Google to access your EV Owner dashboard — no extra documents needed right now."}
              </p>
            </div>

            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {recoveryInfo && (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                {recoveryInfo}
              </div>
            )}

            <GoogleSignInButton
              role={loginMode === "ev_owner" ? "EV_OPERATOR" : "CUSTOMER"}
              redirectTo={loginMode === "ev_owner" ? "/ev-pumps" : "/dashboard"}
              label={
                loginMode === "ev_owner"
                  ? "Continue with Google as EV Owner"
                  : "Continue with Google as Customer"
              }
            />

            {loginMode === "customer" ? (
              <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-3.5 space-y-2">
                <div className="text-xs text-blue-950 font-semibold">
                  Want instant access without creating an account? Use 1-Click Demo Driver:
                </div>
                <Button
                  type="button"
                  size="sm"
                  className="w-full bg-[#0F2942] hover:bg-[#173A5E] text-white"
                  disabled={demoCustomerLoading}
                  onClick={handleDemoCustomerLogin}
                >
                  <Car className="h-3.5 w-3.5" />
                  {demoCustomerLoading
                    ? "Signing into Demo Customer..."
                    : "1-Click Sign In as Demo Customer (Instant Access)"}
                </Button>
              </div>
            ) : (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 space-y-2">
                <div className="text-xs text-emerald-950 font-semibold">
                  No pump owner documents? Use the built-in Demo EV Owner account:
                </div>
                <Button
                  type="button"
                  variant="emerald"
                  size="sm"
                  className="w-full"
                  disabled={demoLoading}
                  onClick={handleDemoOwnerLogin}
                >
                  <Zap className="h-3.5 w-3.5" />
                  {demoLoading
                    ? "Signing into Demo EV Owner..."
                    : "1-Click Sign In as Demo EV Owner (Pre-Verified Hub)"}
                </Button>
              </div>
            )}

            <div className="relative flex items-center py-1">
              <div className="grow border-t border-slate-200" />
              <span className="mx-3 shrink text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                or sign in with email
              </span>
              <div className="grow border-t border-slate-200" />
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div>
                <label htmlFor="email" className="mb-1 block text-xs font-semibold text-slate-700">
                  Email Address
                </label>
                <Input
                  id="email"
                  type="email"
                  {...register("email")}
                  placeholder="you@example.com"
                />
                {errors.email && (
                  <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Password
                </label>
                <Input
                  id="password"
                  type="password"
                  {...register("password")}
                  placeholder="••••••••"
                />
                {errors.password && (
                  <p className="mt-1 text-xs text-red-600">{errors.password.message}</p>
                )}
              </div>

              <Button type="submit" disabled={loading} className="w-full">
                {loading ? "Signing in..." : "Sign in"}
              </Button>
            </form>

            <div className="flex items-center justify-between border-t border-slate-200 pt-4 text-xs">
              <button
                type="button"
                onClick={handleRequestRecovery}
                className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                <KeyRound className="h-3.5 w-3.5" />
                Forgot password?
              </button>
              <Link
                href={
                  loginMode === "ev_owner"
                    ? "/register?role=EV_OPERATOR"
                    : "/register?role=CUSTOMER"
                }
                className="font-semibold text-emerald-700 hover:underline"
              >
                {loginMode === "ev_owner"
                  ? "Create EV Owner Account →"
                  : "Create Customer Account →"}
              </Link>
            </div>
          </Card>

          {/* Right Info Panel */}
          <Card className="lg:col-span-5 p-6 bg-[#0F2342] text-white space-y-5">
            {loginMode === "customer" ? (
              <>
                <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-400">
                  <Car className="h-4 w-4" />
                  Customer Access
                </div>
                <h2 className="text-lg font-bold">Instant Demo &amp; Email Sign-In for Drivers</h2>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Use 1-Click Demo Customer (or register with email) to explore nearby EV charging points on the live map and pre-order slots with instant QR gate passes.
                </p>
                <div className="rounded-xl bg-white/10 p-3 text-[11px] text-slate-200 space-y-1">
                  <div className="font-bold text-emerald-300">Demo Customer Credentials:</div>
                  <div>
                    Email: <span className="font-mono text-white">demo.customer@parksmart.demo</span>
                  </div>
                  <div>
                    Password: <span className="font-mono text-white">DemoCustomer@123</span>
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-400">
                  <Zap className="h-4 w-4" />
                  EV Owner Access
                </div>
                <h2 className="text-lg font-bold">Instant Demo &amp; Google Sign-In for Owners</h2>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Use the 1-Click Demo EV Owner account (or sign in with Google) to open the live EV Pumps Dashboard without uploading physical KYC documents. Customer pre-orders sync in real time to this dashboard.
                </p>
                <div className="rounded-xl bg-white/10 p-3 text-[11px] text-slate-200 space-y-1">
                  <div className="font-bold text-emerald-300">Demo EV Owner Credentials (for 2nd window):</div>
                  <div>
                    Email: <span className="font-mono text-white">demo.owner@parksmart.demo</span>
                  </div>
                  <div>
                    Password: <span className="font-mono text-white">DemoOwner@123</span>
                  </div>
                </div>
              </>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm">Loading sign in...</div>}>
      <LoginContent />
    </Suspense>
  );
}
