import { iconResponse } from "@/lib/icon-art";

// Android crops maskable icons to a circle or squircle: keep the coin inside the safe zone.
export function GET() {
  return iconResponse(512, 0.22, false);
}
