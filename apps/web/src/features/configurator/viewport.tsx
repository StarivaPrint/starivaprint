import { Minus, Plus, Rotate3D, Scan, Sun } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import styles from "./configurator.module.css";
import { type Layer, Preview } from "./preview";
import { type Design, fonts, type Offset, weights } from "./pricing";
import type { createPrintScene } from "./print-scene";

const home = { x: -0.37, y: -0.24, zoom: 1 };

export function Viewport({
  d,
  scale,
  layer,
  set,
}: {
  d: Design;
  scale: boolean;
  layer?: Layer;
  set: (patch: Partial<Design>) => void;
}) {
  const [pending, move] = useState<Offset>();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [scene, setScene] = useState<ReturnType<typeof createPrintScene>>();
  const [failed, fail] = useState(false);
  const [ready, setReady] = useState(false);
  const [view, setView] = useState(home);
  const [sideLight, setSideLight] = useState(false);
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    let disposed = false;
    let current: ReturnType<typeof createPrintScene> | undefined;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        observer.disconnect();
        import("./print-scene")
          .then(({ createPrintScene }) => {
            if (disposed) return;
            current = createPrintScene(element);
            setScene(current);
          })
          .catch(() => fail(true));
      },
      { rootMargin: "350px" },
    );
    const lost = () => fail(true);
    element.addEventListener("webglcontextlost", lost);
    observer.observe(element);
    return () => {
      disposed = true;
      element.removeEventListener("webglcontextlost", lost);
      observer.disconnect();
      current?.dispose();
    };
  }, []);

  useEffect(() => {
    if (!scene || failed) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        await document.fonts.load(
          `${weights[d.font]} 100px "${fonts[d.font]}"`,
          d.text + d.note,
        );
        if (cancelled) return;
        scene.update(d);
        setReady(true);
      } catch {
        if (!cancelled) fail(true);
      }
    }, 65);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [scene, d, failed]);
  useEffect(() => {
    scene?.view(view.x, view.y, view.zoom, sideLight);
  }, [scene, view, sideLight]);

  function rotate(dx: number, dy: number) {
    setView((v) => ({
      ...v,
      x: Math.max(-1.45, Math.min(1.45, v.x + dy)),
      y: v.y + dx,
    }));
  }
  const interactive = ready && !failed && !scale && !layer;
  return (
    <>
      <canvas
        ref={canvas}
        className={styles.viewport}
        aria-label="3D-модель. Вращайте мышью, пальцем или стрелками клавиатуры"
        aria-hidden={!interactive}
        tabIndex={interactive ? 0 : -1}
        style={{ visibility: interactive ? "visible" : "hidden" }}
        onPointerDown={(event) => {
          if (!event.isPrimary || event.button !== 0) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = {
            id: event.pointerId,
            x: event.clientX,
            y: event.clientY,
          };
        }}
        onPointerMove={(event) => {
          const prev = drag.current;
          if (!prev || prev.id !== event.pointerId) return;
          rotate(
            (event.clientX - prev.x) * 0.01,
            (event.clientY - prev.y) * 0.01,
          );
          prev.x = event.clientX;
          prev.y = event.clientY;
        }}
        onLostPointerCapture={() => {
          drag.current = null;
        }}
        onKeyDown={(event) => {
          if (!event.key.startsWith("Arrow")) return;
          event.preventDefault();
          rotate(
            event.key === "ArrowLeft"
              ? -0.16
              : event.key === "ArrowRight"
                ? 0.16
                : 0,
            event.key === "ArrowUp"
              ? -0.16
              : event.key === "ArrowDown"
                ? 0.16
                : 0,
          );
        }}
      />
      {!interactive && (
        <Preview
          d={layer && pending ? { ...d, [layer]: pending } : d}
          scale={scale}
          edit={
            layer
              ? {
                  layer,
                  move: (offset, commit) => {
                    move(commit ? undefined : offset);
                    if (commit) set({ [layer]: offset });
                  },
                }
              : undefined
          }
        />
      )}
      {failed && !scale && !layer && (
        <span className={styles.fallback}>2D · 3D-просмотр недоступен</span>
      )}
      {interactive && (
        <div className={styles.camera}>
          <span>
            <Rotate3D size={16} />
            Потяните для вращения
          </span>
          <button
            type="button"
            aria-label="Отдалить"
            disabled={view.zoom <= 0.5}
            onClick={() => setView({ ...view, zoom: view.zoom - 0.25 })}
          >
            <Minus />
          </button>
          <output>{Math.round(view.zoom * 100)}%</output>
          <button
            type="button"
            aria-label="Приблизить"
            disabled={view.zoom >= 2}
            onClick={() => setView({ ...view, zoom: view.zoom + 0.25 })}
          >
            <Plus />
          </button>
          <button
            type="button"
            aria-label="Вернуть исходный ракурс"
            title="Вернуть исходный ракурс"
            onClick={() => setView(home)}
          >
            <Scan />
          </button>
          <button
            type="button"
            aria-label="Боковой свет"
            title="Боковой свет"
            aria-pressed={sideLight}
            onClick={() => setSideLight(!sideLight)}
          >
            <Sun />
          </button>
        </div>
      )}
    </>
  );
}
