"use client";
import { useActionState, useState } from "react";
import Link from "next/link";
import { Eye, EyeOff, KeyRound, Loader2, Lock, Mail, PlayCircle, ShieldCheck, User } from "lucide-react";
import { getSupabase } from "@/lib/supabase/client";
import { tAuth, tStory } from "@/lib/strings.bg";
import { authAction, type AuthState } from "./actions";

type Mode = "in" | "up";
type Role = "citizen" | "admin";

function GoogleLogo() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

function Segmented<T extends string>({ value, onChange, items, label }: { value: T; onChange: (v: T) => void; items: [T, string][]; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="flex rounded-[10px] bg-fill p-0.5">
      {items.map(([v, text]) => (
        <button
          key={v}
          type="button"
          role="tab"
          aria-selected={value === v}
          onClick={() => onChange(v)}
          className={`h-10 flex-1 rounded-[8px] text-[15px] font-semibold ${value === v ? "bg-card-2 text-ink shadow-sm" : "text-ink-2"}`}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

function Field({ icon: Icon, children }: { icon: typeof Mail; children: React.ReactNode }) {
  return (
    <label className="flex h-[52px] items-center gap-3 rounded-[10px] bg-card px-3.5 focus-within:shadow-[inset_0_0_0_1.5px_var(--accent)]">
      <Icon size={19} className="shrink-0 text-ink-3" aria-hidden />
      {children}
    </label>
  );
}

const input = "min-w-0 flex-1 bg-transparent text-[17px] text-ink outline-none placeholder:text-ink-3 focus-visible:outline-none";

export default function LoginForm({ next, initialError }: { next: string; initialError?: string }) {
  const [mode, setMode] = useState<Mode>("in");
  const [role, setRole] = useState<Role>("citizen");
  const [show, setShow] = useState(false);
  const [google, setGoogle] = useState(false);
  // Controlled, so a failed submit does not wipe what was typed (React resets uncontrolled form fields).
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [state, action, pending] = useActionState<AuthState, FormData>(authAction, null);
  const error = state?.error ?? initialError;
  const adminSignUp = mode === "up" && role === "admin";

  const withGoogle = async () => {
    setGoogle(true);
    const { error } = await getSupabase().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${location.origin}/auth/callback?next=${encodeURIComponent(next)}` },
    });
    if (error) setGoogle(false);
  };

  return (
    <main className="theme-night anim-screen flex min-h-dvh items-center justify-center px-5 py-10">
      <div className="w-full max-w-sm">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icons/mark-128.png" alt="" width={64} height={64} className="rounded-[16px]" />
        <h1 className="mt-5 text-[30px] font-bold leading-tight tracking-[-0.02em]">{tAuth.welcome}</h1>
        <p className="mt-1.5 text-[15px] leading-snug text-ink-2">{tAuth.subtitle}</p>

        <div className="mt-7">
          <Segmented
            label={tAuth.signIn}
            value={mode}
            onChange={setMode}
            items={[
              ["in", tAuth.signIn],
              ["up", tAuth.signUp],
            ]}
          />
        </div>

        <form action={action} className="mt-4 space-y-2.5" noValidate>
          <input type="hidden" name="next" value={next} />
          <input type="hidden" name="mode" value={mode} />
          <input type="hidden" name="role" value={mode === "up" ? role : "citizen"} />

          {mode === "up" && (
            <div className="grid grid-cols-2 gap-2 pb-1.5">
              {(
                [
                  ["citizen", tAuth.citizen, User],
                  ["admin", tAuth.admin, ShieldCheck],
                ] as const
              ).map(([v, text, Icon]) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={role === v}
                  onClick={() => setRole(v)}
                  className={`flex h-[60px] flex-col items-center justify-center gap-1 rounded-[10px] text-[14px] font-semibold ${
                    role === v ? "bg-accent/15 text-accent shadow-[inset_0_0_0_1.5px_var(--accent)]" : "bg-card text-ink-2"
                  }`}
                >
                  <Icon size={19} aria-hidden />
                  {text}
                </button>
              ))}
            </div>
          )}

          <Field icon={Mail}>
            <input value={email} onChange={(e) => setEmail(e.target.value)} name="email" type="email" inputMode="email" autoComplete="email" placeholder={tAuth.email} aria-label={tAuth.email} className={input} required />
          </Field>
          <Field icon={Lock}>
            <input
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              name="password"
              type={show ? "text" : "password"}
              autoComplete={mode === "in" ? "current-password" : "new-password"}
              placeholder={tAuth.password}
              aria-label={tAuth.password}
              className={input}
              required
              minLength={6}
            />
            <button type="button" onClick={() => setShow((s) => !s)} aria-label={tAuth.password} className="-mr-2 flex h-11 w-11 items-center justify-center text-ink-3">
              {show ? <EyeOff size={19} aria-hidden /> : <Eye size={19} aria-hidden />}
            </button>
          </Field>
          {adminSignUp && (
            <>
              <Field icon={KeyRound}>
                <input value={code} onChange={(e) => setCode(e.target.value)} name="code" type="password" autoComplete="off" placeholder={tAuth.adminCode} aria-label={tAuth.adminCode} className={input} required />
              </Field>
              <p className="px-1 text-[12px] text-ink-3">{tAuth.adminCodeHint}</p>
            </>
          )}

          {error && (
            <p role="alert" className="rounded-[10px] bg-[#ff453a]/15 px-3.5 py-2.5 text-[14px] font-medium text-[#ff6b61]">
              {tAuth.errors[error] ?? tAuth.errors.server}
            </p>
          )}

          <button type="submit" disabled={pending} className="btn btn-primary mt-1 w-full rounded-[10px]">
            {pending && <Loader2 size={19} className="spin" aria-hidden />}
            {mode === "in" ? tAuth.submitSignIn : tAuth.submitSignUp}
          </button>
        </form>

        {adminSignUp ? (
          <p className="mt-5 text-center text-[13px] text-ink-3">{tAuth.googleAdminNote}</p>
        ) : (
          <>
            <div className="my-5 flex items-center gap-3 text-[13px] text-ink-3">
              <span className="h-px flex-1 bg-hair" />
              {tAuth.or}
              <span className="h-px flex-1 bg-hair" />
            </div>
            <button
              type="button"
              onClick={withGoogle}
              disabled={google}
              className="flex h-[52px] w-full items-center justify-center gap-2.5 rounded-[10px] bg-white text-[16px] font-semibold text-[#1f1f1f] disabled:opacity-60"
            >
              {google ? <Loader2 size={19} className="spin" aria-hidden /> : <GoogleLogo />}
              {tAuth.google}
            </button>
          </>
        )}
        <Link href="/story" className="mt-6 flex min-h-[44px] items-center justify-center gap-2 text-[15px] font-semibold text-accent">
          <PlayCircle size={18} aria-hidden /> {tStory.howRow}
        </Link>
      </div>
    </main>
  );
}
