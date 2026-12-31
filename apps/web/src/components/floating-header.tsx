"use client";
import { type ReactNode, useEffect, useRef, useState } from "react";

export function FloatingHeader({
  id,
  className = "",
  children,
}: {
  id?: string;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const y = window.scrollY;
      setScrolled(y > 10);
      const max = document.documentElement.scrollHeight - window.innerHeight;
      ref.current?.style.setProperty(
        "--progress",
        max > 0 ? String(Math.min(1, y / max)) : "0",
      );
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);
  return (
    <header
      id={id}
      ref={ref}
      className={`site-header${scrolled ? " scrolled" : ""}${
        className ? ` ${className}` : ""
      }`}
    >
      {children}
    </header>
  );
}
