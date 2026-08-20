"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { APP_NAME } from "@/lib/config";

type Mode = "password" | "code";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function switchMode(next: Mode) {
    setMode(next);
    setError(null);
    setCodeSent(false);
    setCode("");
  }

  async function signInWithPassword(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setError(null);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      // Generic on purpose — no account enumeration.
      setError("Check your email and password.");
      setPending(false);
      return;
    }
    router.replace("/");
    router.refresh();
  }

  async function requestCode(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setError(null);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOtp({
      email,
      // Invite-only: never let the login box create an account.
      options: { shouldCreateUser: false },
    });
    setPending(false);
    if (error) {
      setError("Couldn't send a code to that email.");
      return;
    }
    setCodeSent(true);
  }

  async function verifyCode(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setError(null);
    const supabase = createClient();
    const { error } = await supabase.auth.verifyOtp({
      email,
      token: code,
      type: "email",
    });
    if (error) {
      setError("That code didn't work — check it and try again.");
      setPending(false);
      return;
    }
    router.replace("/");
    router.refresh();
  }

  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <div className="w-full max-w-sm rounded-xl bg-card p-8 shadow-card">
        <div className="text-center">
          <p className="font-serif text-lg font-bold uppercase tracking-[2.5px] text-primary">
            Longleaf
          </p>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {APP_NAME.replace(/^Longleaf\s*/, "")}
          </p>
        </div>

        {mode === "password" ? (
          <form onSubmit={signInWithPassword} className="mt-8 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-12"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-12"
              />
            </div>
            {error && <p className="text-sm text-destructive">{error}</p>}
            <Button type="submit" className="h-12 w-full" disabled={pending}>
              {pending ? "Signing in…" : "Sign in"}
            </Button>
            <button
              type="button"
              onClick={() => switchMode("code")}
              className="w-full text-center text-sm text-action underline-offset-4 hover:underline"
            >
              Email me a code instead
            </button>
          </form>
        ) : !codeSent ? (
          <form onSubmit={requestCode} className="mt-8 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="email-code">Email</Label>
              <Input
                id="email-code"
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-12"
              />
            </div>
            {error && <p className="text-sm text-destructive">{error}</p>}
            <Button type="submit" className="h-12 w-full" disabled={pending}>
              {pending ? "Sending…" : "Email me a code"}
            </Button>
            <button
              type="button"
              onClick={() => switchMode("password")}
              className="w-full text-center text-sm text-action underline-offset-4 hover:underline"
            >
              Use a password instead
            </button>
          </form>
        ) : (
          <form onSubmit={verifyCode} className="mt-8 space-y-4">
            <p className="text-sm text-muted-foreground">
              We sent a 6-digit code to <strong>{email}</strong>.
            </p>
            <div className="space-y-1.5">
              <Label htmlFor="otp">Code</Label>
              <Input
                id="otp"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]*"
                maxLength={6}
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="h-12 text-center text-lg tracking-[0.5em]"
              />
            </div>
            {error && <p className="text-sm text-destructive">{error}</p>}
            <Button type="submit" className="h-12 w-full" disabled={pending}>
              {pending ? "Verifying…" : "Sign in"}
            </Button>
            <button
              type="button"
              onClick={() => switchMode("code")}
              className="w-full text-center text-sm text-action underline-offset-4 hover:underline"
            >
              Send a new code
            </button>
          </form>
        )}

        <p className="mt-8 text-center text-xs text-muted-foreground">
          Private tool for Longleaf Development. Accounts are invite-only.
        </p>
      </div>
    </main>
  );
}
