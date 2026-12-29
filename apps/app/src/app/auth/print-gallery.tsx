"use client";

import { IconArrowLeft, IconArrowRight } from "@tabler/icons-react";
import Image from "next/image";
import { useState } from "react";
import spectrum from "./print-0.webp";
import orbit from "./print-1.webp";
import shift from "./print-2.webp";

const prints = [
  { image: spectrum, name: "Спектр" },
  { image: orbit, name: "Орбита" },
  { image: shift, name: "Сдвиг" },
] as const;

export function PrintGallery() {
  const [index, setIndex] = useState(0);
  const print = prints[index] ?? prints[0];
  return (
    <section className="print-gallery" aria-label="Серия графических работ">
      <div className="relative min-h-0 grow">
        <Image
          key={index}
          src={print.image}
          alt=""
          fill
          unoptimized
          loading="eager"
          className="object-contain"
        />
      </div>
      <div className="flex items-center gap-3">
        <div className="mr-auto flex items-center gap-5" aria-live="polite">
          <span className="font-mono text-xs tracking-wider">
            0{index + 1}{" "}
            <span className="text-white/55">/ 0{prints.length}</span>
          </span>
          <span className="h-px w-10 bg-white/30" />
          <span className="text-sm">{print.name}</span>
        </div>
        <button
          type="button"
          aria-label="Предыдущая работа"
          onClick={() => setIndex((index + prints.length - 1) % prints.length)}
        >
          <IconArrowLeft />
        </button>
        <button
          type="button"
          aria-label="Следующая работа"
          onClick={() => setIndex((index + 1) % prints.length)}
        >
          <IconArrowRight />
        </button>
      </div>
    </section>
  );
}
