"use server";
import { createHash, timingSafeEqual } from "node:crypto";
import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/ssr";
import { supabaseAdmin } from "@/lib/supabase/server";
import { needsStepDue } from "@/lib/needs";

const needsStep = (next: string) => `/profile/needs?first=1&next=${encodeURIComponent(next)}`;

export type AuthState = { error?: string } | null;

// SHA-256 of the municipality's static admin sign-up code (the code itself is not stored in the repo).
const ADMIN_CODE_SHA256 = "a07442f7c59f88044328e907cbb33ad0be78019ca40a2b84e1801c00b4253fb8";

function codeOk(code: string) {
  const a = createHash("sha256").update(code.trim()).digest();
  const b = Buffer.from(ADMIN_CODE_SHA256, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

const safeNext = (n: FormDataEntryValue | null) => {
  const s = typeof n === "string" ? n : "/";
  return s.startsWith("/") && !s.startsWith("//") ? s : "/";
};

function read(fd: FormData) {
  return {
    email: String(fd.get("email") ?? "").trim().toLowerCase(),
    password: String(fd.get("password") ?? ""),
    next: safeNext(fd.get("next")),
  };
}

export async function signIn(_: AuthState, fd: FormData): Promise<AuthState> {
  const { email, password, next } = read(fd);
  if (!email || !password) return { error: "missing" };
  const sb = await supabaseServer();
  const { data, error } = await sb.auth.signInWithPassword({ email, password });
  if (error) return { error: "wrong" };
  redirect(data.user && (await needsStepDue(data.user.id)) ? needsStep(next) : next);
}

export async function signUp(_: AuthState, fd: FormData): Promise<AuthState> {
  const { email, password, next } = read(fd);
  const asAdmin = fd.get("role") === "admin";
  if (!email || !password) return { error: "missing" };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "email" };
  if (password.length < 6) return { error: "weak" };
  if (asAdmin && !codeOk(String(fd.get("code") ?? ""))) return { error: "code" };

  // Created server-side and pre-confirmed, so people can use the app right away (no confirmation email).
  const admin = supabaseAdmin();
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error || !data.user) {
    const exists = /already|exists|registered/i.test(error?.message ?? "");
    return { error: exists ? "exists" : "server" };
  }
  if (asAdmin) {
    const { error: pe } = await admin
      .from("profiles")
      .upsert({ id: data.user.id, email, role: "admin" }, { onConflict: "id" });
    if (pe) {
      console.error("signUp admin role", pe.message);
      return { error: "server" };
    }
  }
  const sb = await supabaseServer();
  const { error: se } = await sb.auth.signInWithPassword({ email, password });
  if (se) return { error: "server" };
  // New citizen account: offer the (skippable) mobility-needs step before the app. Staff go straight in.
  redirect(asAdmin ? next : needsStep(next));
}

/** Single entry for the form: mode=in → sign in, mode=up → register. */
export async function authAction(prev: AuthState, fd: FormData): Promise<AuthState> {
  return fd.get("mode") === "up" ? signUp(prev, fd) : signIn(prev, fd);
}

export async function signOut() {
  const sb = await supabaseServer();
  await sb.auth.signOut();
  redirect("/login");
}
