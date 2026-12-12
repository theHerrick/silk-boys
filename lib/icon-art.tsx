import { ImageResponse } from "next/og";

/**
 * The app mark: a gold coin wound with bands of dyed silk.
 * `inset` shrinks the coin for maskable icons, whose edges get cropped.
 */
export function iconResponse(size: number, inset = 0.14, rounded = true) {
  const coin = size * (1 - inset * 2);
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#221a2e",
          borderRadius: rounded ? size * 0.22 : 0,
        }}
      >
        <svg width={coin} height={coin} viewBox="0 0 100 100">
          <circle cx="50" cy="50" r="48" fill="#e3b341" />
          <circle cx="50" cy="50" r="40" fill="none" stroke="#a87a1c" strokeWidth="3" />
          <rect x="24" y="30" width="52" height="11" rx="5.5" fill="#b48ee0" />
          <rect x="20" y="44.5" width="60" height="11" rx="5.5" fill="#8c63c4" />
          <rect x="24" y="59" width="52" height="11" rx="5.5" fill="#b48ee0" />
        </svg>
      </div>
    ),
    { width: size, height: size },
  );
}
