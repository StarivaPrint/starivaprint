import { Button, Column, Row, Section, Text } from "@react-email/components";
import type { ReactNode } from "react";

export function EmailButton({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <Section className="my-[28px] text-center">
      <Button
        href={href}
        className="rounded-full bg-[#ff642c] px-[30px] py-[14px] text-center text-[15px] font-extrabold leading-[20px] text-[#161619] no-underline"
      >
        {children}
      </Button>
    </Section>
  );
}

export function EmailStep({
  number,
  title,
  text,
}: {
  number: string;
  title: string;
  text: string;
}) {
  return (
    <Section className="py-[10px]">
      <Row>
        <Column className="w-[48px] align-top">
          <Text className="m-0 h-[38px] w-[38px] rounded-full bg-[#fff0e8] text-center text-[13px] font-extrabold leading-[38px] text-[#c53b04]">
            {number}
          </Text>
        </Column>
        <Column className="pl-[12px] align-top">
          <Text className="m-0 text-[15px] font-extrabold leading-[21px] text-[#161619]">
            {title}
          </Text>
          <Text className="mb-0 mt-[4px] text-[13px] leading-[20px] text-[#686872]">
            {text}
          </Text>
        </Column>
      </Row>
    </Section>
  );
}
