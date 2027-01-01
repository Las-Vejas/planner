import { useTransition } from "react";
import { toast } from "sonner";
import type { DrinkKind } from "@/db/schema";
import { drinkLabel } from "@/lib/drinks";
import { deleteDrink, logDrink } from "@/server/drink-actions";

const OFFLINE = { ok: false as const, error: "Can’t reach Planner. Check your connection and try again." };

/** Logs a can at the current time, with a message that can undo it. `onStart` runs at once, before it is saved. */
export function useLogDrink(onStart?: (kind: DrinkKind) => void) {
  const [, startTransition] = useTransition();
  return (kind: DrinkKind) =>
    startTransition(async () => {
      onStart?.(kind);
      const result = await logDrink(kind).catch(() => OFFLINE);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(`${drinkLabel(kind)} added`, {
        action: {
          label: "Undo",
          onClick: () =>
            startTransition(async () => {
              const undone = await deleteDrink(result.data).catch(() => OFFLINE);
              if (!undone.ok) toast.error(undone.error);
            }),
        },
      });
    });
}
