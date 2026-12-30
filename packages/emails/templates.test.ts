import { describe, expect, test } from "bun:test";
import { render } from "@react-email/components";

import OtpSignInEmail from "./emails/otp-sign-in";
import ResetPasswordEmail from "./emails/reset-password";
import WelcomeEmail from "./emails/welcome";

describe("email templates", () => {
  test("otp email renders the code in html and plain text", async () => {
    const email = OtpSignInEmail({ otp: "483920", isSignUp: false });
    const [html, text] = await Promise.all([
      render(email),
      render(email, { plainText: true }),
    ]);

    expect(html).toContain("Быстрый вход");
    expect(html).toContain("483920");
    expect(html).toContain("Stariva");
    expect(text).toContain("483920");
    expect(text).toContain("завершить вход");
    expect(text).toContain("снова откройте страницу ввода кода");
    expect(text).toContain("Действует 5 минут");
    expect(text).not.toContain("<html");
  });

  test("reset password email renders the recovery link", async () => {
    const resetLink = "https://example.com/reset?token=secret-token";
    const html = await render(ResetPasswordEmail({ resetLink }));

    expect(html).toContain("Новый пароль");
    expect(html).toContain("Выбрать новый пароль");
    expect(html).toContain(resetLink);
    expect(html).toContain("word-break:break-all");
  });

  test("welcome email renders the product tour", async () => {
    const html = await render(WelcomeEmail({ username: "Максим" }));

    expect(html).toContain("Максим, добро пожаловать!");
    expect(html).toContain("Перейти в личный кабинет");
    expect(html).toContain("Соберите своё изделие");
    expect(html).toContain("Следите за производством");
    expect(html).toContain("Сохраняйте удачные идеи");
  });
});
