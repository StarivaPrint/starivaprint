import { Section, Text } from "@react-email/components";
import { APP_CONFIG } from "@starivaprint/config";

import { EmailLayout } from "./components/email-layout";

export default function OtpSignInEmail({
  otp = "123456",
  isSignUp = false,
}: {
  otp: string;
  isSignUp?: boolean;
}) {
  const actionGenitive = isSignUp ? "регистрации" : "входа";
  const actionAccusative = isSignUp ? "регистрацию" : "вход";

  return (
    <EmailLayout
      preview={`Ваш код для ${actionGenitive} — ${APP_CONFIG.shortName}`}
      eyebrow={isSignUp ? "Подтверждение почты" : "Быстрый вход"}
      title={isSignUp ? "Завершите регистрацию" : "Ваш код уже здесь"}
      footerNote="Если вы не запрашивали этот код, просто проигнорируйте письмо — никаких действий не требуется."
    >
      <Text className="m-0 text-[15px] leading-[24px] text-[#56565f]">
        {`Здравствуйте! Введите одноразовый код, чтобы безопасно завершить ${actionAccusative}. Никому не передавайте его — даже сотрудникам поддержки.`}
      </Text>

      <Section className="my-[26px] rounded-[22px] bg-[#161619] px-[24px] py-[24px] text-center">
        <Text className="m-0 text-[11px] font-extrabold uppercase leading-[15px] tracking-[2px] text-[#aaaab2]">
          Одноразовый код
        </Text>
        <Text className="mb-0 mt-[12px] text-center text-[36px] font-extrabold leading-[42px] tracking-[8px] text-white">
          {otp}
        </Text>
        <Text className="m-0 mt-[16px] inline-block rounded-full bg-[#26262c] px-[12px] py-[5px] text-[12px] font-bold leading-[16px] text-[#f4f4f6]">
          Действует 5 минут
        </Text>
      </Section>

      <Section className="rounded-[18px] bg-[#fff8f4] px-[18px] py-[15px]">
        <Text className="m-0 text-[13px] leading-[20px] text-[#7b4a32]">
          Если вкладка закрылась, снова откройте страницу ввода кода на сайте —
          этот код можно использовать, пока не истечёт срок его действия.
          Запрашивайте новый код только после того, как он истечёт.
        </Text>
      </Section>
    </EmailLayout>
  );
}
