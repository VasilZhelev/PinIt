import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export const STAFF_COOKIE = "pinit_staff";

function sign(v: string) {
  const secret = process.env.STAFF_DEMO_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || "pinit-dev";
  return createHmac("sha256", secret).update(v).digest("hex");
}

export function staffToken() {
  const v = `staff.${Date.now()}`;
  return `${v}.${sign(v)}`;
}

export async function isStaff(): Promise<boolean> {
  const c = (await cookies()).get(STAFF_COOKIE)?.value;
  if (!c) return false;
  const i = c.lastIndexOf(".");
  const v = c.slice(0, i);
  const sig = c.slice(i + 1);
  const exp = sign(v);
  return sig.length === exp.length && timingSafeEqual(Buffer.from(sig), Buffer.from(exp));
}
