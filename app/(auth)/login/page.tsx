import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/login-form";
import { googleEnabled } from "@/lib/auth";
import { getOptionalUser } from "@/lib/auth-session";

export default async function LoginPage() {
  if (await getOptionalUser()) redirect("/");
  return <LoginForm googleEnabled={googleEnabled} />;
}
