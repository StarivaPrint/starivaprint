"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const consentCookie = "stariva_cookie_consent";
const consentVersion = "2026-12";
const maxAge = 60 * 60 * 24 * 365;

function hasConsent() {
  return document.cookie.split(";").some((cookie) => {
    const [name, ...value] = cookie.trim().split("=");
    if (name !== consentCookie) return false;
    try {
      return decodeURIComponent(value.join("=")).startsWith(
        `${consentVersion}:`,
      );
    } catch {
      return false;
    }
  });
}

export function CookieBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!hasConsent()) setVisible(true);
  }, []);

  function choose(choice: "all" | "necessary") {
    const value = encodeURIComponent(`${consentVersion}:${choice}`);
    const secure = location.protocol === "https:" ? "; secure" : "";
    document.cookie = `${consentCookie}=${value}; max-age=${maxAge}; path=/; samesite=lax${secure}`;
    setVisible(false);
  }

  if (!visible) return null;

  return (
    <aside className="cookie-banner" aria-label="Уведомление о cookie">
      <div>
        <h2>Cookie и хранилище браузера</h2>
        <p>
          Мы сохраняем корзину, избранное и проекты конфигуратора в этом
          браузере, а также используем технические cookie для работы сайта.
          Аналитические и рекламные cookie сейчас не применяются. Подробнее — в{" "}
          <Link href="/legal/cookies">политике cookie</Link>.
        </p>
      </div>
      <div className="cookie-actions">
        <button type="button" className="primary" onClick={() => choose("all")}>
          Принять все
        </button>
        <button
          type="button"
          className="secondary"
          onClick={() => choose("necessary")}
        >
          Только необходимые
        </button>
      </div>
    </aside>
  );
}
