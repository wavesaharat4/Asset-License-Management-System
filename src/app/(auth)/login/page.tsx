"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
} from "lucide-react";

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawCallback = searchParams.get("callbackUrl") || "";
  const safeCallback =
    rawCallback.startsWith("/") && !rawCallback.startsWith("//")
      ? rawCallback
      : "";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Sign in failed");
        setLoading(false);
        return;
      }
      const role = data.user?.role;
      const fallback = role === "ADMIN" ? "/dashboard" : "/my-assets";
      router.replace(safeCallback || fallback);
      router.refresh();
    } catch {
      setError("Unable to connect to the server");
      setLoading(false);
    }
  }

  function fillDemo(demoEmail: string, demoPassword: string) {
    setEmail(demoEmail);
    setPassword(demoPassword);
    setError(null);
  }

  return (
    <div className="min-h-screen bg-[#f4f6f9] flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-[400px] space-y-6">
        {/* Minimal Brand Header */}
        <div className="text-center space-y-2.5">
          <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#b91c1c] text-white shadow-sm">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div className="space-y-0.5">
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">
              BMSP ITAM
            </h1>
            <p className="text-xs text-slate-500">
              IT Asset &amp; Software License Management
            </p>
          </div>
        </div>

        {/* Floating Minimal Card */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-6 sm:p-8 shadow-[0_8px_30px_rgba(15,23,42,0.05)]">
          <div className="mb-6">
            <h2 className="text-base font-semibold text-slate-900">
              Sign in to your account
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Enter your work credentials to continue.
            </p>
          </div>

          {safeCallback && (
            <div className="mb-4 rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-xs text-slate-600">
              Redirect after sign in:{" "}
              <span className="font-mono font-medium text-slate-900">
                {safeCallback}
              </span>
            </div>
          )}

          {error && (
            <div className="mb-4 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="loginEmail"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Email
              </label>
              <div className="relative">
                <Mail className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="loginEmail"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@bmsp.co.th"
                  className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/10"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="loginPassword"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="loginPassword"
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-10 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 transition-colors"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-slate-900 hover:bg-slate-800 text-white py-2.5 px-4 text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50 disabled:pointer-events-none"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Signing in...
                </>
              ) : (
                <>
                  <span>Sign In</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>
        </div>

        {/* Detached Minimal Demo Account Strip */}
        <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
          <span className="text-slate-500">Demo account:</span>
          <button
            type="button"
            onClick={() => fillDemo("admin@bmsp.co.th", "Admin@1234")}
            className="rounded-full border border-slate-300 bg-white px-3.5 py-1.5 font-medium text-slate-700 hover:border-slate-400 hover:text-slate-900 hover:bg-slate-50 transition-colors"
          >
            IT Admin
          </button>
          <button
            type="button"
            onClick={() => fillDemo("somchai@bmsp.co.th", "User@1234")}
            className="rounded-full border border-slate-300 bg-white px-3.5 py-1.5 font-medium text-slate-700 hover:border-slate-400 hover:text-slate-900 hover:bg-slate-50 transition-colors"
          >
            General User
          </button>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#f4f6f9] flex items-center justify-center text-slate-500 text-sm">
          Loading...
        </div>
      }
    >
      <LoginFormContent />
    </Suspense>
  );
}
