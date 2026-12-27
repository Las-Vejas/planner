import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { Sheet, SheetApp, SheetHero, SheetScroller } from "@/components/sheet/sheet";
import { SheetShell } from "@/components/sheet/sheet-shell";
import { SIDEBAR_COOKIE } from "@/components/sheet/sidebar-cookie";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

export const metadata: Metadata = {
  title: "Planner",
  description: "Personal planner for study, gym, piano and reading",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#00bcff",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="antialiased">
      <body className="min-h-dvh">
        <Suspense fallback={<EmptySheet />}>
          <Shell>{children}</Shell>
        </Suspense>
        <Toaster position="top-center" />
      </body>
    </html>
  );
}

async function Shell({ children }: { children: React.ReactNode }) {
  const sidebar = (await cookies()).get(SIDEBAR_COOKIE)?.value === "1";
  return <SheetShell sidebar={sidebar}>{children}</SheetShell>;
}

function EmptySheet() {
  return (
    <SheetApp aria-busy="true">
      <SheetScroller>
        <SheetHero />
        <Sheet />
      </SheetScroller>
    </SheetApp>
  );
}
