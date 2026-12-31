import { expect, test } from "@playwright/test";

test("redirects anonymous visitors to the login page", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveURL(/\/auth\/login\?next=%2F$/);
});

test("preserves the order attachment URL when a session cookie is stale", async ({
  page,
  context,
  baseURL,
}) => {
  await context.addCookies([
    { name: "better-auth.session_token", value: "stale", url: baseURL },
  ]);
  const next = `/orders?attach=${crypto.randomUUID()}`;
  await page.goto(next);

  const query = new URLSearchParams({ next });
  await expect(page).toHaveURL(`/auth/login?${query}`);
});

test("renders the login form", async ({ page }) => {
  await page.goto("/auth/login");

  await expect(page.getByText("С возвращением")).toBeVisible();
  // Labels must be wired to the inputs (FormLabel htmlFor → FormControl id).
  const panel = page.getByRole("tabpanel", { name: "Пароль" });
  await expect(panel.getByLabel("Электронная почта")).toHaveAttribute(
    "type",
    "email",
  );
  await expect(panel.getByLabel("Пароль", { exact: true })).toHaveAttribute(
    "type",
    "password",
  );
  await expect(page.getByRole("button", { name: "Войти" })).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Забыли пароль?" }),
  ).toBeVisible();
});
