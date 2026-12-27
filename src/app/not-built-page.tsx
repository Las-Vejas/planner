import Link from "next/link";
import { HeroText } from "@/components/sheet/sheet";
import { SheetPage } from "@/components/sheet/sheet-shell";

/** Stands in for a page that doesn't exist yet. */
export function NotBuiltPage({ title }: { title: string }) {
  return (
    <SheetPage hero={<HeroText title={title} />}>
      <p className="py-2.5 text-[16px]">
        This page isn’t built yet, but you can already add {title.toLowerCase()} time in{" "}
        <Link href="/plan" className="font-[550] text-field-accent-text underline underline-offset-4">
          Plan
        </Link>
        .
      </p>
    </SheetPage>
  );
}
