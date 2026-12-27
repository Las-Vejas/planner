import { BottomTabs, Sidebar } from "@/components/layout/app-nav";

/** The original look. Pages move out of this group as they get the Field Sheet layout. */
export default function ClassicLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <div className="flex min-h-dvh">
        <Sidebar />
        <main className="mx-auto w-full max-w-3xl flex-1 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-24 md:px-8 md:pt-8 md:pb-8">
          {children}
        </main>
      </div>
      <BottomTabs />
    </>
  );
}
