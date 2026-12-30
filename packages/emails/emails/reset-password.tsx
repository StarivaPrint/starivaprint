import { Link, Section, Text } from "@react-email/components";
import { APP_CONFIG, env } from "@starivaprint/config";

import { EmailLayout } from "./components/email-layout";
import { EmailButton } from "./components/email-ui";

export default function ResetPasswordEmail({
  resetLink = `${env.APP_URL}/auth/reset-password?token=abc123`,
}: {
  resetLink?: string;
}) {
  return (
    <EmailLayout
      preview={`Ссылка для сброса пароля — ${APP_CONFIG.shortName}`}
      eyebrow="Безопасность аккаунта"
      title="Новый пароль — почти готов"
      footerNote="Если вы не запрашивали сброс пароля, проигнорируйте письмо: текущий пароль останется прежним."
    >
      <Text className="m-0 text-[15px] leading-[24px] text-[#56565f]">
        Здравствуйте! Мы получили запрос на сброс пароля. Нажмите кнопку ниже и
        придумайте новый пароль — это займёт меньше минуты.
      </Text>

      <EmailButton href={resetLink}>Выбрать новый пароль</EmailButton>

      <Section className="my-[24px] rounded-[18px] bg-[#f7f7f9] px-[18px] py-[16px]">
        <Text className="m-0 text-[12px] font-bold uppercase leading-[16px] tracking-[1px] text-[#8a8a92]">
          Если кнопка не сработала
        </Text>
        <Text className="mb-0 mt-[8px] text-[13px] leading-[20px] text-[#56565f]">
          Скопируйте ссылку и откройте её в браузере:
        </Text>
        <Link
          href={resetLink}
          className="break-all text-[13px] font-semibold leading-[20px] text-[#c53b04] no-underline"
        >
          {resetLink}
        </Link>
      </Section>

      <Section className="mt-[24px] border-l-[4px] border-solid border-[#ff642c] pl-[14px]">
        <Text className="m-0 text-[14px] font-extrabold leading-[20px] text-[#161619]">
          Ссылка действует 1 час
        </Text>
        <Text className="mb-0 mt-[4px] text-[13px] leading-[20px] text-[#686872]">
          После этого можно запросить новую ссылку. Для безопасности мы никогда
          не спрашиваем пароль по email.
        </Text>
      </Section>
    </EmailLayout>
  );
}
