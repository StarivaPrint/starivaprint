import { unitPrice } from "@starivaprint/catalog";
import {
  ArrowRight,
  Box,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  Plus,
  Truck,
  WandSparkles,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useCatalog } from "./catalog-context";
import { PrintingStory } from "./printing-story";
import { money } from "./products";

type Slide = { alt: string; ids: number[] } & (
  | { src: string; story?: false }
  | { story: true; src?: undefined }
);
const slides: Slide[] = [
  {
    story: true,
    alt: "Объёмный узел из рельефных оранжевых слоёв",
    ids: [],
  },
  { src: "/spectrum.webp", alt: "Спектр — послойная модель", ids: [] },
  { src: "/hero.webp", alt: "Фактурные бирки и снежинка", ids: [0, 1] },
  { src: "/2.webp", alt: "Табличка для мяты", ids: [2] },
  { src: "/1.webp", alt: "Украшение на ёлку", ids: [1] },
  { src: "/0.webp", alt: "Бирка на сумке", ids: [0] },
];
function nextSlide(current: number, step: number) {
  return (current + step + slides.length) % slides.length;
}

export function StorefrontHero({
  viewProduct,
  onDesign,
  onCatalog,
}: {
  viewProduct: (id: number) => void;
  onDesign: () => void;
  onCatalog: () => void;
}) {
  const { entries } = useCatalog();
  const [slide, show] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const active = slides[slide] ?? slides[0]!;
  function move(step: number) {
    show((current) => nextSlide(current, step));
  }
  useEffect(() => {
    if (hovered || focused) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let timer: number | undefined;
    function schedule() {
      window.clearTimeout(timer);
      if (!motion.matches) {
        timer = window.setTimeout(
          () => show((current) => nextSlide(current, 1)),
          slide === 0 ? 9800 : 6800,
        );
      }
    }
    schedule();
    motion.addEventListener("change", schedule);
    return () => {
      window.clearTimeout(timer);
      motion.removeEventListener("change", schedule);
    };
  }, [hovered, focused, slide]);
  return (
    <div
      className="hero"
      role="region"
      aria-label="Примеры изделий"
      aria-roledescription="карусель"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={() => setFocused(false)}
    >
      <div className="intro wrap">
        <div className="eyebrow">Мастерская 3D-печати</div>
        <h1>
          Ваш дизайн
          <br />
          <em>в объёме</em>
        </h1>
        <p>
          Создайте бирку, табличку или украшение. Выберите форму, цвет и надпись
          — сразу увидите 3D-модель и цену.
        </p>
        <div className="actions">
          <button type="button" className="primary" onClick={onDesign}>
            <Box />
            Создать макет
          </button>
          <button type="button" className="secondary" onClick={onCatalog}>
            В каталог <ArrowRight />
          </button>
        </div>
        <a className="idea-link" href="#idea">
          Есть своя идея? Обсудить заказ <ArrowRight />
        </a>
        <div className="hero-assurance">
          <span>
            <WandSparkles aria-hidden />
            Цена видна сразу
          </span>
          <span>
            <CircleCheck aria-hidden />
            Без регистрации
          </span>
          <span>
            <Truck aria-hidden />
            Доставка Ozon
          </span>
        </div>
        <div className="dots">
          {slides.map(({ alt }, n) => (
            <button
              type="button"
              key={alt}
              aria-label={`Слайд ${n + 1}: ${alt}`}
              aria-pressed={slide === n}
              onClick={() => show(n)}
            />
          ))}
        </div>
      </div>
      <div
        className={
          active.src === "/spectrum.webp" ? "slider sculpture" : "slider"
        }
        onTouchStart={({ touches }) => {
          const point = touches[0];
          touch.current =
            touches.length === 1 && point
              ? { x: point.clientX, y: point.clientY }
              : null;
        }}
        onTouchCancel={() => {
          touch.current = null;
        }}
        onTouchEnd={({ changedTouches }) => {
          const start = touch.current;
          touch.current = null;
          const end = changedTouches[0];
          if (!start || !end) return;
          const dx = end.clientX - start.x;
          if (
            Math.abs(dx) > 50 &&
            Math.abs(dx) > Math.abs(end.clientY - start.y) * 1.5
          )
            move(dx < 0 ? 1 : -1);
        }}
      >
        <span className="visually-hidden" aria-live="polite" aria-atomic="true">
          {slide + 1} из {slides.length}. {active.alt}
        </span>
        {active.src === "/spectrum.webp" && (
          <span className="model-label">FIG. 02 &nbsp; / &nbsp; SPECTRUM</span>
        )}
        {active.story ? (
          <PrintingStory key="printing-story" />
        ) : (
          <img
            key={active.src}
            src={active.src}
            fetchPriority="high"
            alt={active.alt}
          />
        )}
        {active.ids.map(
          (id) =>
            entries[id] &&
            !entries[id].photo && (
              <button
                type="button"
                key={id}
                className={`pin pin-${id}`}
                aria-label={entries[id].name}
                onClick={() => viewProduct(id)}
              >
                <Plus />
                <span>
                  {entries[id].name} · {money(unitPrice(entries[id]) / 100)}
                </span>
              </button>
            ),
        )}
        <div className="arrows">
          <button type="button" aria-label="Назад" onClick={() => move(-1)}>
            <ChevronLeft />
          </button>
          <button type="button" aria-label="Вперёд" onClick={() => move(1)}>
            <ChevronRight />
          </button>
        </div>
      </div>
    </div>
  );
}
