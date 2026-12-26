import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = { title: "پنل مدیریت", robots: { index: false } };
export default function Panel({ children }: { children: ReactNode }) { return children; }
