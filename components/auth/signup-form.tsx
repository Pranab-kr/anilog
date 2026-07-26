"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AuthShell } from "@/components/auth/auth-shell";
import {
  AuthDivider,
  AuthError,
  AuthHeading,
  AuthSwitch,
  GoogleButton,
} from "@/components/auth/auth-form-parts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { authClient } from "@/lib/auth-client";
import { SignupData, signupSchema } from "@/validation/auth/signup.validation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";

export function SignupForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [socialLoading, setSocialLoading] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignupData>({
    resolver: zodResolver(signupSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      confirmPassword: "",
    },
  });

  const onSubmit = async (data: SignupData) => {
    setError("");

    try {
      const result = await authClient.signUp.email({
        email: data.email,
        password: data.password,
        name: data.name,
      });

      if (result.error) {
        setError(result.error.message || "Failed to sign up");
        return;
      }

      router.push("/");
      router.refresh();
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "An error occurred during signup",
      );
    }
  };

  const handleGoogleSignup = async () => {
    setError("");
    setSocialLoading(true);

    try {
      await authClient.signIn.social({
        provider: "google",
        callbackURL: "/",
      });
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Failed to sign up with Google",
      );
      setSocialLoading(false);
    }
  };

  return (
    <AuthShell>
      <div className="space-y-6">
        <AuthHeading
          title="Create an account"
          description="Start a private anime and manga library."
        />

        <AuthError message={error} />

        <GoogleButton
          onClick={handleGoogleSignup}
          loading={socialLoading}
          disabled={isSubmitting || socialLoading}
          label="Continue with Google"
        />

        <AuthDivider />

        <form onSubmit={handleSubmit(onSubmit)}>
          <FieldGroup>
            <Field data-invalid={!!errors.name}>
              <FieldLabel htmlFor="name">Name</FieldLabel>
              <Input
                id="name"
                type="text"
                placeholder="John Doe"
                autoComplete="name"
                disabled={isSubmitting || socialLoading}
                {...register("name")}
              />
              <FieldError>{errors.name?.message}</FieldError>
            </Field>

            <Field data-invalid={!!errors.email}>
              <FieldLabel htmlFor="email">Email</FieldLabel>
              <Input
                id="email"
                type="email"
                placeholder="m@example.com"
                autoComplete="email"
                disabled={isSubmitting || socialLoading}
                {...register("email")}
              />
              <FieldError>{errors.email?.message}</FieldError>
            </Field>

            <Field data-invalid={!!errors.password}>
              <FieldLabel htmlFor="password">Password</FieldLabel>
              <Input
                id="password"
                type="password"
                placeholder="••••••••"
                autoComplete="new-password"
                disabled={isSubmitting || socialLoading}
                {...register("password")}
              />
              <FieldError>{errors.password?.message}</FieldError>
            </Field>

            <Field data-invalid={!!errors.confirmPassword}>
              <FieldLabel htmlFor="confirmPassword">
                Confirm Password
              </FieldLabel>
              <Input
                id="confirmPassword"
                type="password"
                placeholder="••••••••"
                autoComplete="new-password"
                disabled={isSubmitting || socialLoading}
                {...register("confirmPassword")}
              />
              <FieldError>{errors.confirmPassword?.message}</FieldError>
            </Field>
            <Button
              type="submit"
              className="h-10 w-full gap-2"
              disabled={isSubmitting || socialLoading}
            >
              {isSubmitting ? (
                <>
                  <Spinner className="size-4" />
                  Creating account...
                </>
              ) : (
                "Create account"
              )}
            </Button>
          </FieldGroup>
        </form>

        <AuthSwitch
          prompt="Already have an account?"
          href="/login"
          label="Sign in"
        />
      </div>
    </AuthShell>
  );
}
