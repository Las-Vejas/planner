"use client";

import { useState } from "react";
import { toast } from "sonner";
import { BUTTON, CONTROL, Field, useAction } from "@/components/settings/parts";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { Drink } from "@/db/schema";
import { drinkLabel, DRINKS, type DrinkInput } from "@/lib/drinks";
import { cn } from "@/lib/utils";
import { deleteDrink, restoreDrink, updateDrink } from "@/server/drink-actions";

type Props = { drink: Drink | null; onClose: () => void; today: string };

/** Corrects or deletes one can. */
export function DrinkDialog({ drink, onClose, today }: Props) {
  // Stays while the dialog closes, after `drink` is gone.
  const [shown, setShown] = useState(drink);
  if (drink && drink !== shown) setShown(drink);
  return (
    <Dialog open={drink !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>{shown && <DrinkForm key={shown.id} drink={shown} onClose={onClose} today={today} />}</DialogContent>
    </Dialog>
  );
}

function DrinkForm({ drink, onClose, today }: { drink: Drink; onClose: () => void; today: string }) {
  const saved: DrinkInput = { kind: drink.kind, date: drink.date, time: drink.time };
  const [form, setForm] = useState(saved);
  const [saving, run] = useAction();
  const [, runUndo] = useAction();

  function remove() {
    run(
      () => deleteDrink(drink.id),
      () => {
        toast.success(`${drinkLabel(drink.kind)} deleted`, {
          action: {
            label: "Undo",
            onClick: () =>
              runUndo(async () => {
                const result = await restoreDrink(saved);
                return result.ok ? { ok: true, data: undefined } : result;
              }),
          },
        });
        onClose();
      },
    );
  }

  return (
    <form
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => updateDrink(drink.id, form), onClose);
      }}
    >
      <DialogHeader className="text-left">
        <DialogTitle>Edit can</DialogTitle>
        <DialogDescription className="sr-only">Which drink, and when.</DialogDescription>
      </DialogHeader>
      <div role="radiogroup" aria-label="Drink" className="flex rounded-field-control bg-field-sunk p-1">
        {DRINKS.map(({ kind, label }) => (
          <button
            key={kind}
            type="button"
            role="radio"
            aria-checked={form.kind === kind}
            onClick={() => setForm({ ...form, kind })}
            className={cn(
              "min-h-11 flex-1 rounded-field-small text-[15px] font-medium text-field-muted",
              form.kind === kind && "bg-field-raised text-field-ink shadow-field-raised",
            )}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Date">
          <Input
            type="date"
            required
            max={today}
            className={`${CONTROL} text-field-ink`}
            value={form.date}
            onChange={(e) => setForm({ ...form, date: e.target.value })}
          />
        </Field>
        <Field label="Time">
          <Input
            type="time"
            required
            className={`${CONTROL} text-field-ink`}
            value={form.time}
            onChange={(e) => setForm({ ...form, time: e.target.value })}
          />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-2 pt-1">
        <Button type="button" variant="outline" className={`${BUTTON} text-field-danger`} disabled={saving} onClick={remove}>
          Delete can
        </Button>
        <Button type="submit" className={BUTTON} disabled={saving}>
          Save can
        </Button>
      </div>
    </form>
  );
}
