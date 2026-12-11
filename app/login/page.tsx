import type { Metadata } from "next";
import { tAuth } from "@/lib/strings.bg";
import LoginForm from "./LoginForm";

export const metadata: Metadata = { title: tAuth.signIn };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const sp = await searchParams;
  return <LoginForm next={sp.next ?? "/"} initialError={sp.error} />;
}
