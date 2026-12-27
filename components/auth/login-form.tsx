"use client";

import { useState } from "react";
import { AuthShell } from "@/components/auth/auth-shell";
import {
  AuthError,
  AuthHeading,
  AuthSwitch,
  GoogleButton,
} from "@/components/auth/auth-form-parts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { authClient } from "@/lib/auth-client";
import { navigateAfterAuth } from "@/lib/session-navigation";

export function LoginForm({ googleEnabled }: { googleEnabled: boolean }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const result = await authClient.signIn.email({
        email,
        password,
      });

      if (result.error) {
        setError(result.error.message || "Failed to sign in");
        setLoading(false);
        return;
      }

      navigateAfterAuth("/");
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "An error occurred during login",
      );
      setLoading(false);
    }
  };

  return (
    <AuthShell>
      <div className="space-y-6">
        <AuthHeading
          title="Welcome back"
          description="Sign in to pick up where you left off."
        />

        <AuthError message={error} />

        {googleEnabled && (
          <GoogleButton
            setError={setError}
            setLoading={setLoading}
            disabled={loading}
          />
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              placeholder="m@example.com"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              disabled={loading}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              placeholder="••••••••"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              disabled={loading}
            />
          </div>

          <Button type="submit" className="h-10 w-full gap-2" disabled={loading}>
            {loading ? (
              <>
                <Spinner className="size-4" />
                Signing in...
              </>
            ) : (
              "Sign in"
            )}
          </Button>
        </form>

        <AuthSwitch
          prompt="Don't have an account?"
          href="/signup"
          label="Sign up"
        />
      </div>
    </AuthShell>
  );
}
