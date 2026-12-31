"use client";

import { isDefinedError } from "@orpc/client";
import { Button, Input } from "@starivaprint/ui";
import { useMutation } from "@tanstack/react-query";
import { Link2, LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { orpc } from "~/orpc/react";

export function AttachOrderForm({
  initialReference,
  compact = false,
}: {
  initialReference?: string;
  compact?: boolean;
}) {
  const router = useRouter();
  const [reference, setReference] = useState(initialReference ?? "");
  const autoStarted = useRef(false);
  const claim = useMutation(orpc.shop.claim.mutationOptions());

  function runClaim(value: string) {
    if (!value.trim() || claim.isPending) return;
    claim.mutate(
      { reference: value.trim() },
      {
        onSuccess: (result) => {
          toast.success(
            result.status === "already"
              ? "Этот заказ уже есть в вашем кабинете"
              : "Заказ добавлен в личный кабинет",
          );
          setReference("");
          router.refresh();
        },
        onError: (error) => {
          toast.error(
            isDefinedError(error)
              ? error.message
              : "Не удалось привязать заказ. Попробуйте ещё раз.",
          );
        },
      },
    );
  }

  useEffect(() => {
    if (!initialReference || autoStarted.current) return;
    autoStarted.current = true;
    runClaim(initialReference);
  });

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    runClaim(reference);
  }

  return (
    <form
      onSubmit={onSubmit}
      className={
        compact
          ? "flex flex-col gap-2 sm:flex-row"
          : "grid gap-3 rounded-2xl border bg-card p-4 shadow-sm sm:grid-cols-[1fr_auto] sm:items-center"
      }
    >
      {!compact && (
        <div className="sm:col-span-2">
          <h2 className="font-semibold">Привязать заказ</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Вставьте ссылку на отслеживание из подтверждения заказа — она
            работает как секретный ключ.
          </p>
        </div>
      )}
      <Input
        value={reference}
        onChange={(event) => setReference(event.target.value)}
        placeholder="https://starivaprint.ru/track/…"
        aria-label="Ссылка на отслеживание заказа"
        className={compact ? "min-w-0 flex-1" : ""}
      />
      <Button type="submit" disabled={claim.isPending || !reference.trim()}>
        {claim.isPending ? (
          <LoaderCircle className="animate-spin" aria-hidden="true" />
        ) : (
          <Link2 aria-hidden="true" />
        )}
        {claim.isPending ? "Привязываем…" : "Добавить заказ"}
      </Button>
    </form>
  );
}
