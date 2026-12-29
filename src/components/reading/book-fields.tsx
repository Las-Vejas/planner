import { CONTROL as SHARED, Field } from "@/components/settings/parts";
import { Input } from "@/components/ui/input";
import type { BookInput } from "@/lib/books";

/** What is filled in gets full-strength text, so it doesn't look like a hint. */
const CONTROL = `${SHARED} text-field-ink`;

/** Title, author and pages, for a new book or an existing one. */
export function BookFields({
  value,
  onChange,
  children,
}: {
  value: BookInput;
  onChange: (change: Partial<BookInput>) => void;
  /** Sits beside the number of pages. */
  children?: React.ReactNode;
}) {
  return (
    <>
      <Field label="Title">
        <Input required maxLength={200} className={CONTROL} value={value.title} onChange={(e) => onChange({ title: e.target.value })} />
      </Field>
      <Field label="Author">
        <Input maxLength={200} className={CONTROL} value={value.author} onChange={(e) => onChange({ author: e.target.value })} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Pages in the book">
          <NumberInput min={1} max={20000} value={value.totalPages} onChange={(totalPages) => onChange({ totalPages })} />
        </Field>
        {children}
      </div>
    </>
  );
}

/** Holds NaN while empty. */
export function NumberInput({
  value,
  onChange,
  ...props
}: { value: number; onChange: (value: number) => void } & Omit<React.ComponentProps<typeof Input>, "value" | "onChange">) {
  return (
    <Input
      type="number"
      inputMode="numeric"
      required
      className={CONTROL}
      value={Number.isNaN(value) ? "" : value}
      onChange={(e) => onChange(e.target.valueAsNumber)}
      {...props}
    />
  );
}

export function FinishedOnInput({ value, today, onChange }: { value: string; today: string; onChange: (date: string) => void }) {
  return (
    <Field label="Finished on">
      <Input type="date" required max={today} className={CONTROL} value={value} onChange={(e) => onChange(e.target.value)} />
    </Field>
  );
}
