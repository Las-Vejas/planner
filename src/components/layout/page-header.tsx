import Link from "next/link";
import { Settings } from "lucide-react";

/** Page title row. On phones it also holds the link to Settings (the sidebar has it on desktop). */
export function PageHeader({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <header className="flex items-center gap-2 pb-4">
      <h1 className="flex-1 text-2xl font-semibold tracking-tight">{title}</h1>
      {children}
      <Link
        href="/settings"
        aria-label="Settings"
        className="flex size-11 items-center justify-center rounded-md text-muted-foreground hover:bg-accent md:hidden"
      >
        <Settings className="size-5" />
      </Link>
    </header>
  );
}
