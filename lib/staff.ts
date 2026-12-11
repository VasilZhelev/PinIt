import "server-only";
import { isAdmin } from "@/lib/auth";

/** Staff = a signed-in user whose profile role is 'admin'. */
export async function isStaff(): Promise<boolean> {
  return isAdmin();
}
