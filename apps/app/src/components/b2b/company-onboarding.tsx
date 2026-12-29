"use client";

import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
  toast,
} from "@starivaprint/ui";
import { useMutation } from "@tanstack/react-query";
import Image from "next/image";
import { useRouter } from "next/navigation";
import type { FormEvent } from "react";

import spectrum from "~/app/auth/print-0.webp";
import { orpc } from "~/orpc/react";

export function CompanyOnboarding() {
  const router = useRouter();
  const createCompany = useMutation({
    ...orpc.b2b.createCompany.mutationOptions(),
    onSuccess: () => {
      toast.success("Профиль компании создан");
      router.refresh();
    },
    onError: (error) => {
      toast.error(error.message || "Не удалось создать компанию");
    },
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    createCompany.mutate({
      name: String(data.get("name") ?? ""),
      city: String(data.get("city") ?? ""),
    });
  }

  return (
    <Card
      id="new-request"
      className="mx-auto w-full max-w-lg overflow-hidden rounded-3xl pt-0 pb-8"
    >
      <div className="relative h-32 overflow-hidden bg-[#161619]">
        <Image
          src={spectrum}
          alt=""
          unoptimized
          className="absolute -top-32 left-1/2 w-96 -translate-x-1/2 rotate-45"
        />
      </div>
      <CardHeader>
        <CardTitle className="text-2xl tracking-tight">
          Профиль компании
        </CardTitle>
        <CardDescription>
          Укажите бренд и город для первой заявки. В следующих заказах мы
          подставим город автоматически.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form className="grid gap-5" onSubmit={submit}>
          <div className="grid gap-2">
            <Label htmlFor="company-name">Название компании или бренда</Label>
            <Input
              id="company-name"
              name="name"
              maxLength={120}
              placeholder="Например, Studio Knit"
              required
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="company-city">Город</Label>
            <Input
              id="company-city"
              name="city"
              minLength={2}
              maxLength={120}
              placeholder="Москва"
              required
            />
          </div>
          <Button type="submit" disabled={createCompany.isPending}>
            {createCompany.isPending ? "Создание…" : "Создать профиль"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
