import { useEffect, useRef } from "react";

export function PrintingStory() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let active = true;
    let stop: (() => void) | undefined;

    async function sync() {
      if (motion.matches) {
        stop?.();
        stop = undefined;
        return;
      }
      const module = await import("./printing-knot").catch(() => null);
      if (active && !motion.matches && canvas && !stop) {
        stop = module?.animateKnot(canvas);
      }
    }

    void sync();
    motion.addEventListener("change", sync);
    return () => {
      active = false;
      motion.removeEventListener("change", sync);
      stop?.();
    };
  }, []);

  return (
    <div className="printing-story" aria-hidden="true">
      <canvas ref={ref} />
      <span className="model-label">FIG. 01 &nbsp; / &nbsp; KNOT</span>
    </div>
  );
}
