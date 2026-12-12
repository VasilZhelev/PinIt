import { NextResponse } from "next/server";
import { assessSignal } from "@/lib/passability";

/** Fire-and-forget after a report: AI decides whether people can pass the obstacle (stored on the signal). */
export async function POST(req: Request) {
  try {
    const { id } = (await req.json()) as { id?: string };
    if (!id || !/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ ok: false }, { status: 400 });
    const r = await assessSignal(id);
    return NextResponse.json({ ok: !!r });
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
}
