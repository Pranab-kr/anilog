import { redirect } from "next/navigation";
import { SignupForm } from "@/components/auth/signup-form";
import { googleEnabled } from "@/lib/auth";
import { getOptionalUser } from "@/lib/auth-session";

export default async function SignupPage() {
  if (await getOptionalUser()) redirect("/");
  return <SignupForm googleEnabled={googleEnabled} />;
}
