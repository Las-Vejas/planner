import type { Metadata, Viewport } from "next";
import { BottomTabs, Sidebar } from "@/components/layout/app-nav";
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
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fafafa" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="antialiased">
      <body className="min-h-dvh">
        <div className="flex min-h-dvh">
          <Sidebar />
          <main className="mx-auto w-full max-w-3xl flex-1 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-24 md:px-8 md:pt-8 md:pb-8">
            {children}
          </main>
        </div>
        <BottomTabs />
        <Toaster position="top-center" />
      </body>
    </html>
  );
}
