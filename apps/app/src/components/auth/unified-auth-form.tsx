"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { paths } from "@starivaprint/config";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  Input,
  PasswordInput,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@starivaprint/ui";
import { IconArrowRight, IconKey, IconMail } from "@tabler/icons-react";
import type { Route } from "next";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { authClient } from "~/auth/client";

const emailPasswordSchema = z.object({
  email: z.email("Некорректный адрес электронной почты"),
  password: z.string().min(8, "Пароль должен содержать не менее 8 символов"),
});

const emailOtpSchema = z.object({
  email: z.email("Некорректный адрес электронной почты"),
});

type EmailPasswordData = z.infer<typeof emailPasswordSchema>;
type EmailOtpData = z.infer<typeof emailOtpSchema>;

export function UnifiedAuthForm({
  mode = "signin",
  nextPath = paths.dashboard.root,
  ...props
}: React.ComponentProps<typeof Card> & {
  mode?: "signin" | "signup";
  nextPath?: string;
}) {
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const passwordForm = useForm<EmailPasswordData>({
    resolver: zodResolver(emailPasswordSchema),
    defaultValues: { email: "", password: "" },
  });

  const otpForm = useForm<EmailOtpData>({
    resolver: zodResolver(emailOtpSchema),
    defaultValues: { email: "" },
  });

  const onPasswordSubmit = async (data: EmailPasswordData) => {
    setLoading(true);
    try {
      if (mode === "signup") {
        const { error } = await authClient.signUp.email({
          email: data.email,
          password: data.password,
          name: data.email.split("@")[0] ?? "Пользователь",
        });
        if (error) {
          if (error.code === "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL") {
            toast.error(
              "Пользователь уже существует. Используйте другой адрес почты.",
            );
          } else {
            toast.error(
              error.message ||
                "Не удалось создать аккаунт. Попробуйте ещё раз.",
            );
          }
          return;
        }
        toast.success("Аккаунт успешно создан!");
      } else {
        const { error } = await authClient.signIn.email({
          email: data.email,
          password: data.password,
        });
        if (error) {
          toast.error(error.message || "Неверный адрес почты или пароль.");
          return;
        }
        toast.success("Вы успешно вошли!");
      }
      window.location.assign(nextPath);
    } catch (_error) {
      toast.error(
        mode === "signup"
          ? "Не удалось создать аккаунт. Попробуйте ещё раз."
          : "Неверный адрес почты или пароль.",
      );
    } finally {
      setLoading(false);
    }
  };

  const onOtpSubmit = async (data: EmailOtpData) => {
    setLoading(true);
    try {
      const { error } = await authClient.emailOtp.sendVerificationOtp({
        email: data.email,
        type: "sign-in",
      });
      if (error) {
        toast.error(
          error.message || "Не удалось отправить код. Попробуйте ещё раз.",
        );
        return;
      }
      localStorage.setItem("otp_email", data.email);
      toast.success("Код отправлен! Проверьте почту.");
      router.push(
        `${paths.auth.otp}?next=${encodeURIComponent(nextPath)}` as Route,
      );
    } catch (_error) {
      toast.error("Не удалось отправить код. Попробуйте ещё раз.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card {...props}>
      <CardHeader>
        <CardTitle>
          <h1>{mode === "signup" ? "Создать аккаунт" : "С возвращением"}</h1>
        </CardTitle>
        <CardDescription>
          {mode === "signup"
            ? "Создайте кабинет для заказов и тиражей"
            : "Войдите в кабинет покупателя"}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-6">
          <Tabs defaultValue="password" className="w-full gap-6">
            <TabsList className="grid h-11 w-full grid-cols-2 rounded-xl p-1">
              <TabsTrigger className="rounded-lg" value="password">
                <IconKey />
                Пароль
              </TabsTrigger>
              <TabsTrigger className="rounded-lg" value="otp">
                <IconMail />
                Код из письма
              </TabsTrigger>
            </TabsList>

            <TabsContent value="password">
              <Form {...passwordForm}>
                <form
                  onSubmit={passwordForm.handleSubmit(onPasswordSubmit)}
                  className="space-y-5"
                >
                  <FormField
                    control={passwordForm.control}
                    name="email"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Электронная почта</FormLabel>
                        <FormControl>
                          <Input
                            type="email"
                            placeholder="name@mail.ru"
                            autoComplete="email"
                            spellCheck={false}
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={passwordForm.control}
                    name="password"
                    render={({ field }) => (
                      <FormItem>
                        <div className="flex items-center justify-between">
                          <FormLabel>Пароль</FormLabel>
                          {mode === "signin" && (
                            <Link
                              href={paths.auth.forgotPassword}
                              className="text-[13px] text-muted-foreground hover:text-foreground"
                            >
                              Забыли пароль?
                            </Link>
                          )}
                        </div>
                        <FormControl>
                          <PasswordInput
                            placeholder={
                              mode === "signup"
                                ? "Не менее 8 символов"
                                : "••••••••"
                            }
                            autoComplete={
                              mode === "signup"
                                ? "new-password"
                                : "current-password"
                            }
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <Button type="submit" className="w-full" disabled={loading}>
                    {loading
                      ? mode === "signup"
                        ? "Создание аккаунта…"
                        : "Вход…"
                      : mode === "signup"
                        ? "Создать аккаунт"
                        : "Войти"}
                    <IconArrowRight aria-hidden="true" />
                  </Button>
                </form>
              </Form>
            </TabsContent>

            <TabsContent value="otp">
              <Form {...otpForm}>
                <form
                  onSubmit={otpForm.handleSubmit(onOtpSubmit)}
                  className="space-y-5"
                >
                  <FormField
                    control={otpForm.control}
                    name="email"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Электронная почта</FormLabel>
                        <FormControl>
                          <Input
                            type="email"
                            placeholder="name@mail.ru"
                            autoComplete="email"
                            spellCheck={false}
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <Button type="submit" className="w-full" disabled={loading}>
                    {loading ? "Отправка кода…" : "Отправить код"}
                  </Button>
                </form>
              </Form>
            </TabsContent>
          </Tabs>

          <div className="text-center text-sm text-muted-foreground">
            {mode === "signup" ? (
              <>
                Уже есть аккаунт?{" "}
                <Link
                  href={{
                    pathname: paths.auth.login,
                    query: { next: nextPath },
                  }}
                  className="font-semibold text-primary underline-offset-4 hover:underline"
                >
                  Войти
                </Link>
              </>
            ) : (
              <>
                Нет аккаунта?{" "}
                <Link
                  href={{
                    pathname: paths.auth.signup,
                    query: { next: nextPath },
                  }}
                  className="font-semibold text-primary underline-offset-4 hover:underline"
                >
                  Зарегистрироваться
                </Link>
              </>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
