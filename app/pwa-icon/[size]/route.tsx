import { ImageResponse } from "next/og";

export async function GET(_req: Request, ctx: { params: Promise<{ size: string }> }) {
  const { size: raw } = await ctx.params;
  const size = Math.min(1024, Math.max(32, Number(raw) || 192));
  const pin = Math.round(size * 0.46);
  return new ImageResponse(
    (
      <div
        style={{
          width: size,
          height: size,
          background: "#0A84FF",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <div
          style={{
            width: pin,
            height: pin,
            background: "#fff",
            borderRadius: `${pin}px ${pin}px ${pin}px 0`,
            transform: "rotate(-45deg) translate(0px, -6%)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <div style={{ width: pin * 0.38, height: pin * 0.38, borderRadius: pin, background: "#0A84FF" }} />
        </div>
      </div>
    ),
    { width: size, height: size },
  );
}
