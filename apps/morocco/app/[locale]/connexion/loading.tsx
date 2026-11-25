import { AuthPageShell } from "@/components/auth/auth-page-shell";
import { AuthFormSkeleton } from "@/components/loading/auth-skeleton";

export default function SignInLoading() {
  return <AuthPageShell><AuthFormSkeleton /></AuthPageShell>;
}
