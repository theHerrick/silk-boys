import { iconResponse } from "@/lib/icon-art";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

// iOS rounds the corners itself, so the square stays square.
export default function AppleIcon() {
  return iconResponse(180, 0.14, false);
}
