import { cn } from "@starivaprint/ui";
import {
  ClipboardCheck,
  PackageCheck,
  PackageOpen,
  Printer,
} from "lucide-react";
import { orderFlow, stageIndex } from "./order-utils";

const icons = [ClipboardCheck, Printer, PackageCheck, PackageOpen];
const labels = ["Принят", "Печать", "Готов", "Выдан"];

export function OrderProgress({
  stage,
  compact = false,
}: {
  stage: string;
  compact?: boolean;
}) {
  const cancelled = stage === "Отменена";
  const current = stageIndex(stage);

  if (cancelled) {
    return (
      <div className="rounded-xl border border-destructive/20 bg-destructive/10 px-3 py-2 text-sm text-destructive">
        Заказ отменён. Если это ошибка, напишите в поддержку.
      </div>
    );
  }

  return (
    <div className={cn("grid gap-2", compact && "gap-1.5")}>
      <div className="flex items-center">
        {orderFlow.map((flowStage, index) => {
          const Icon = icons[index] ?? ClipboardCheck;
          const complete = index < current;
          const active = index === current;
          return (
            <div
              key={flowStage}
              className={cn(
                "flex min-w-0 items-center",
                index < orderFlow.length - 1 && "flex-1",
              )}
            >
              <div
                className={cn("flex items-center gap-2", compact && "gap-1.5")}
              >
                <span
                  className={cn(
                    "grid size-8 shrink-0 place-items-center rounded-full border transition-colors",
                    compact && "size-6",
                    complete &&
                      "border-primary bg-primary text-primary-foreground",
                    active && "border-primary bg-primary/10 text-primary",
                    !complete && !active && "bg-muted text-muted-foreground",
                  )}
                >
                  <Icon size={compact ? 13 : 15} aria-hidden="true" />
                </span>
                {!compact && (
                  <span
                    className={cn(
                      "hidden text-xs font-medium sm:block",
                      active ? "text-foreground" : "text-muted-foreground",
                    )}
                  >
                    {labels[index]}
                  </span>
                )}
              </div>
              {index < orderFlow.length - 1 && (
                <span
                  className={cn(
                    "mx-2 h-px min-w-3 flex-1",
                    index < current ? "bg-primary" : "bg-border",
                  )}
                />
              )}
            </div>
          );
        })}
      </div>
      {!compact && (
        <p className="text-sm text-muted-foreground">
          {current === 0 && "Заявка у мастера: проверяем макет и детали."}
          {current === 1 &&
            "Изделие печатается или стоит в очереди на принтер."}
          {current === 2 && "Проверяем качество и готовим заказ к выдаче."}
          {current === 3 && "Заказ выдан. Спасибо, что выбрали мастерскую!"}
        </p>
      )}
    </div>
  );
}
