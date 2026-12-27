import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eye, EyeOff, Radio, ShieldCheck, Sparkles, UserPlus } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { ApiError } from "../lib/api";
import { Button, Input } from "../components/ui/Primitives";

export function SignupPage() {
  const { signup } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError("Please enter your display name.");
      return;
    }
    if (!email.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    setLoading(true);
    try {
      const user = await signup(email.trim(), password, name.trim());
      showToast({ tone: "success", title: `Welcome to Krikbuzz Live, ${user.name}!` });
      navigate("/matches/demo");
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Unable to create account. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto grid max-w-4xl gap-6 py-4 lg:grid-cols-12 lg:items-stretch lg:py-10">
      {/* Left Brand Panel */}
      <div className="hidden lg:flex lg:col-span-5 kb-card kb-hero-grid flex-col justify-between border-white/10 bg-navy-900 p-8">
        <div>
          <img src="/icon.svg" alt="Krikbuzz Live" className="h-11 w-11" />
          <h2 className="mt-6 font-display text-2xl font-black leading-tight text-white">
            Join the live cricket community.
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-slate-400">
            Predict every over, earn points, chat safely with fans, and explore grounded AI match
            summaries.
          </p>
        </div>
        <ul className="space-y-3 text-xs text-slate-300">
          <li className="flex items-center gap-2.5">
            <Radio className="h-4 w-4 text-accent" /> Free fan account — takes 10 seconds
          </li>
          <li className="flex items-center gap-2.5">
            <Sparkles className="h-4 w-4 text-cyan-400" /> Instant AI Match Assistant
          </li>
          <li className="flex items-center gap-2.5">
            <ShieldCheck className="h-4 w-4 text-emerald-400" /> Server-verified roles & security
          </li>
        </ul>
      </div>

      {/* Form Panel */}
      <div className="kb-card p-6 sm:p-8 lg:col-span-7">
        <div className="mb-6">
          <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-accent/25 bg-accent-muted text-accent">
            <UserPlus className="h-5 w-5" />
          </div>
          <h1 className="text-2xl font-extrabold text-white">Create your account</h1>
          <p className="mt-1 text-xs text-slate-400">
            Sign up free as a fan. Admin access is provisioned server-side.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label
              htmlFor="signup-name"
              className="mb-1.5 block text-xs font-semibold text-slate-300"
            >
              Display Name
            </label>
            <Input
              id="signup-name"
              required
              maxLength={80}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Saurabh"
            />
          </div>

          <div>
            <label
              htmlFor="signup-email"
              className="mb-1.5 block text-xs font-semibold text-slate-300"
            >
              Email address
            </label>
            <Input
              id="signup-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (error) setError(null);
              }}
              placeholder="you@example.com"
            />
          </div>

          <div>
            <label
              htmlFor="signup-password"
              className="mb-1.5 block text-xs font-semibold text-slate-300"
            >
              Password (minimum 6 characters)
            </label>
            <div className="relative">
              <Input
                id="signup-password"
                type={showPassword ? "text" : "password"}
                required
                minLength={6}
                autoComplete="new-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="Choose a secure password"
                className="pr-11"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="kb-focus absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-white/[0.06] hover:text-white"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200"
            >
              {error}
            </div>
          )}

          <Button type="submit" loading={loading} size="lg" className="w-full">
            Create Fan Account
          </Button>
        </form>

        <p className="mt-6 text-center text-xs text-slate-400">
          Already have an account?{" "}
          <Link to="/login" className="font-semibold text-accent hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
