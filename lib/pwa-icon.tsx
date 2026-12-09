import { ImageResponse } from "next/og";

// The installed-app icon: a calendar page with a check mark on the panel's
// dark sidebar colour. Drawn with plain boxes so no image asset is needed.
export function renderAppIcon(size: number) {
  const s = (n: number) => Math.round((n / 512) * size);
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#18181b",
        }}
      >
        <div
          style={{
            width: s(280),
            height: s(260),
            display: "flex",
            flexDirection: "column",
            borderRadius: s(44),
            background: "#ffffff",
            overflow: "hidden",
          }}
        >
          <div style={{ height: s(70), background: "#16a34a", display: "flex" }} />
          <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <svg width={s(120)} height={s(120)} viewBox="0 0 24 24">
              <path
                d="M4 12.5l5 5L20 6.5"
                fill="none"
                stroke="#16a34a"
                strokeWidth="3.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        </div>
      </div>
    ),
    { width: size, height: size }
  );
}
