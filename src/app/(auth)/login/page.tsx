"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Lock, Mail, ShieldCheck, Loader2 } from "lucide-react";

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
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#b91c1c] text-white shadow-[0_8px_20px_rgba(185,28,28,0.25)]">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            BMSP ITAM
          </h1>
          <p className="text-sm text-slate-600">
            IT Asset &amp; Software License Management
          </p>
        </div>

        <div className="surface-card p-6 sm:p-7">
          {safeCallback && (
            <div className="mb-4 rounded-xl bg-white/65 border border-white/85 backdrop-blur-sm px-3 py-2 text-xs text-slate-700">
              Redirect after login:{" "}
              <span className="font-mono font-semibold text-slate-900">{safeCallback}</span>
            </div>
          )}

          {error && (
            <div className="mb-4 rounded-xl bg-rose-50/85 border border-rose-200/90 backdrop-blur-sm px-3.5 py-2.5 text-sm text-rose-700">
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
                <Mail className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="loginEmail"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@bmsp.co.th"
                  className="input-dark pl-10"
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
                <Lock className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="loginPassword"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="input-dark pl-10"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full py-2.5 inline-flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Signing in...
                </>
              ) : (
                "Sign In"
              )}
            </button>
          </form>

          <div className="mt-5 pt-4 border-t border-slate-200/60">
            <div className="text-xs font-medium text-slate-600 mb-2">
              Demo Accounts (บัญชีทดลอง)
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => fillDemo("admin@bmsp.co.th", "Admin@1234")}
                className="text-left rounded-xl border border-sky-200/80 bg-sky-50/70 hover:bg-sky-100/80 backdrop-blur-sm p-2.5 transition-colors"
              >
                <div className="text-xs font-semibold text-slate-900">
                  IT Admin
                </div>
                <div className="text-xs text-slate-700 truncate">
                  admin@bmsp.co.th
                </div>
              </button>
              <button
                type="button"
                onClick={() => fillDemo("somchai@bmsp.co.th", "User@1234")}
                className="text-left rounded-xl border border-teal-200/80 bg-teal-50/70 hover:bg-teal-100/80 backdrop-blur-sm p-2.5 transition-colors"
              >
                <div className="text-xs font-semibold text-slate-900">
                  General User
                </div>
                <div className="text-xs text-slate-700 truncate">
                  somchai@bmsp.co.th
                </div>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-slate-600 text-sm">
          Loading...
        </div>
      }
    >
      <LoginFormContent />
    </Suspense>
  );
}
