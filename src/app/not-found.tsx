import Link from "next/link";
import { HeroText, sheetButton } from "@/components/sheet/sheet";
import { SheetPage } from "@/components/sheet/sheet-shell";

export default function NotFound() {
  return (
    <SheetPage
      hero={
        <HeroText title="Page not found">
          <Link href="/" className={sheetButton({ main: true })}>
            Back to Today
          </Link>
        </HeroText>
      }
    >
      <p className="py-2.5 text-[16px]">There is nothing at this address. The link may be old or mistyped.</p>
    </SheetPage>
  );
}
