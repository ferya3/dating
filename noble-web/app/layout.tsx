import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Providers } from "@/store/providers";
import "./globals.css";

export const metadata: Metadata = { title: { default: "NOBLE", template: "%s · NOBLE" }, description: "آشنایی و همسریابی، آرام و محترمانه.", icons: { icon: "/icon.svg" } };
export const viewport: Viewport = { themeColor: "#070707", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function Root({ children }: { children: ReactNode }) {
  return <html lang="fa" dir="rtl"><body><Providers>{children}</Providers></body></html>;
}
