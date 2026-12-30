import {
  Body,
  Container,
  Head,
  Heading,
  Html,
  Link,
  Preview,
  Section,
  Tailwind,
  Text,
} from "@react-email/components";
import { APP_CONFIG, env } from "@starivaprint/config";
import type { ReactNode } from "react";

import { emailTailwindConfig } from "../../tailwind";

export function EmailLayout({
  preview,
  eyebrow,
  title,
  children,
  footerNote,
}: {
  preview: string;
  eyebrow: string;
  title: string;
  children: ReactNode;
  footerNote?: string;
}) {
  const domain = env.APP_URL.replace(/^https?:\/\//, "");

  return (
    <Html lang="ru">
      <Head>
        <style>{`
          @media only screen and (max-width: 620px) {
            .email-shell { width: 100% !important; }
            .email-card { border-radius: 22px !important; }
            .email-content { padding: 30px 24px !important; }
            .email-title { font-size: 27px !important; line-height: 33px !important; }
          }
        `}</style>
      </Head>
      <Preview>{preview}</Preview>
      <Tailwind config={emailTailwindConfig}>
        <Body className="m-0 bg-[#f4f4f6] p-0 font-sans text-[#161619]">
          <Section className="py-[32px]">
            <Container className="email-shell mx-auto w-[560px] max-w-full px-[16px]">
              <Section className="pb-[24px] text-center">
                <Section className="mx-auto mb-[12px] h-[42px] w-[42px] rounded-[14px] bg-[#161619] text-center">
                  <Text className="m-0 text-[22px] font-extrabold leading-[42px] text-[#ff642c]">
                    S
                  </Text>
                </Section>
                <Link
                  href={env.APP_URL}
                  className="text-[23px] font-extrabold leading-[28px] tracking-[-1px] text-[#161619] no-underline"
                >
                  Stariva<span className="text-[#ff642c]">Print</span>
                </Link>
                <Text className="mb-0 mt-[4px] text-[12px] font-semibold leading-[18px] text-[#777780]">
                  Авторская 3D-печать и персональные изделия
                </Text>
              </Section>

              <Container className="email-card overflow-hidden rounded-[28px] border border-solid border-[#e5e5e9] bg-white">
                <Section className="h-[8px] bg-[#ff642c]">
                  <Text className="m-0 text-[1px] leading-[8px] text-[#ff642c]">
                    {"\u00a0"}
                  </Text>
                </Section>
                <Section className="email-content px-[38px] py-[36px]">
                  <Text className="m-0 inline-block rounded-full bg-[#fff0e8] px-[12px] py-[6px] text-[11px] font-extrabold uppercase leading-[14px] tracking-[1.8px] text-[#c53b04]">
                    {eyebrow}
                  </Text>
                  <Heading
                    as="h1"
                    className="email-title mb-[14px] mt-[18px] p-0 text-[30px] font-extrabold leading-[36px] tracking-[-1px] text-[#161619]"
                  >
                    {title}
                  </Heading>
                  {children}
                </Section>
              </Container>

              <Section className="px-[18px] pt-[24px] text-center">
                <Text className="m-0 text-[12px] leading-[19px] text-[#777780]">
                  {footerNote ??
                    `Это автоматическое письмо ${APP_CONFIG.name}. Отвечать на него не нужно.`}
                </Text>
                <Text className="mb-0 mt-[10px] text-[12px] leading-[19px] text-[#9a9aa2]">
                  <Link
                    href={env.APP_URL}
                    className="font-bold text-[#56565f] no-underline"
                  >
                    {domain}
                  </Link>
                </Text>
              </Section>
            </Container>
          </Section>
        </Body>
      </Tailwind>
    </Html>
  );
}
