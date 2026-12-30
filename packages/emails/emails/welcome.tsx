import { Section, Text } from "@react-email/components";
import { APP_CONFIG, env } from "@starivaprint/config";

import { EmailLayout } from "./components/email-layout";
import { EmailButton, EmailStep } from "./components/email-ui";

export default function WelcomeEmail({
  username = "username",
}: {
  username: string;
}) {
  return (
    <EmailLayout
      preview={`Добро пожаловать в ${APP_CONFIG.shortName}`}
      eyebrow="Аккаунт готов"
      title={`${username}, добро пожаловать!`}
      footerNote="Вы получили это письмо, потому что создали аккаунт StarivaPrint. Если это были не вы, просто проигнорируйте его."
    >
      <Text className="m-0 text-[15px] leading-[24px] text-[#56565f]">
        Рады видеть вас в {APP_CONFIG.name}. Теперь можно собирать персональные
        изделия, сохранять идеи и возвращаться к ним в любой момент.
      </Text>

      <EmailButton href={env.APP_URL}>Перейти в личный кабинет</EmailButton>

      <Section className="mt-[28px] border-t border-solid border-[#eeeeef] pt-[18px]">
        <EmailStep
          number="01"
          title="Соберите своё изделие"
          text="Выберите форму, цвет и персональную гравировку — без долгих согласований."
        />
        <EmailStep
          number="02"
          title="Следите за производством"
          text="Статус печати и доставки всегда под рукой в вашем кабинете."
        />
        <EmailStep
          number="03"
          title="Сохраняйте удачные идеи"
          text="Понравившиеся конфигурации легко повторить или изменить для следующего заказа."
        />
      </Section>

      <Section className="mt-[24px] rounded-[18px] bg-[#fff8f4] px-[18px] py-[15px]">
        <Text className="m-0 text-[13px] leading-[20px] text-[#7b4a32]">
          Уже есть логотип или особенная идея? Начните с индивидуального заказа
          — мы превратим её в аккуратно напечатанную вещь.
        </Text>
      </Section>
    </EmailLayout>
  );
}
