import { useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { files } from "./fonts";
import { logoPath } from "./logo";
import {
  type Design,
  fonts,
  type Offset,
  palette,
  products,
  weights,
  year,
} from "./pricing";

const rect = (w: number, h: number, r: number) =>
  `M${r} 0H${w - r}Q${w} 0 ${w} ${r}V${h - r}Q${w} ${h} ${w - r} ${h}H${r}Q0 ${h} 0 ${h - r}V${r}Q0 0 ${r} 0Z`;
const oval = "M0 50A50 50 0 1 1 100 50A50 50 0 1 1 0 50Z";
const shapes = [
  [
    rect(100, 100, 2),
    rect(100, 100, 16),
    oval,
    oval,
    "M0 0H100L82 50L100 100H0Z",
    "M50 100C43 90 0 60 0 30C0 0 32 -10 50 16C68 -10 100 0 100 30C100 60 57 90 50 100Z",
  ],
  [
    rect(100, 100, 8),
    "M20 96C-6 97 -6 33 14 33Q17 0 35 15Q52 -15 67 15Q87 3 88 34C106 34 104 96 84 96Z",
    "M0 90Q0 -18 100 4Q100 116 0 90Z",
    "M0 18H73V0L100 50L73 100V82H0Z",
    rect(100, 100, 12),
  ],
  [
    oval,
    "M50 0L65 29L100 36L76 63L82 98L50 83L18 98L24 63L0 36L35 29Z",
    "M50 0L81 35H70L94 63H81L100 91H60V100H40V91H0L19 63H6L30 35H19Z",
    "M50 0L61 17L81 10L82 31L100 39L88 53L100 68L81 74L78 93L60 86L50 100L40 86L22 93L19 74L0 68L12 53L0 39L18 31L19 10L39 17Z",
    "M24 100V82Q0 70 0 40Q8 23 25 40V26C25 -9 95 -9 95 26V100Z",
    "M0 40L50 0L100 40H90V100H10V40Z",
  ],
];
export function Shape({ cat, shape }: { cat: number; shape: number }) {
  const w = cat === 2 || (!cat && [3, 5].includes(shape)) ? 30 : 50,
    h = cat === 1 ? 18 : cat || w === 30 ? 30 : 23;
  return (
    <svg
      aria-hidden="true"
      width="54"
      height="34"
      viewBox="-27 -17 54 34"
      fill="none"
      stroke="currentColor"
      strokeLinejoin="round"
      strokeWidth="1.7"
    >
      <path
        d={shapes[cat]![shape]}
        vectorEffect="non-scaling-stroke"
        transform={`translate(${-w / 2} ${cat === 1 ? -15 : -h / 2}) scale(${w / 100} ${h / 100})`}
      />
      {cat === 1 && shape !== 4 && <path d="M0 3V16" />}
    </svg>
  );
}
const art = [
  "",
  "M12 7C-2 0 -2 23 12 22C26 23 26 0 12 7M7 3L12 7L17 3M12 7V0",
  "M12 22Q-9 4 12 5Q33 4 12 22M8 1L12 5L16 1M9 10v1m6 -1v1m-3 3v1",
  "M12 7C5 -5 0 9 7 12C-5 19 9 24 12 17C19 29 24 15 17 12C29 5 15 0 12 7ZM10 12h4",
  "M12 23V13Q2 14 2 4Q12 4 12 13Q12 2 23 2Q23 13 12 13",
  "M18 7Q20 1 23 1M1 22Q12 17 12 9C20 -3 32 20 1 22Z",
];
// Cache the face by geometry: moving either layer does not change its outline.
let cachedOutline:
  | { key: string; contains: ReturnType<typeof outlineMask> }
  | undefined;

function outlineMask(path: string, w: number, h: number, custom: boolean) {
  const canvas = document.createElement("canvas");
  const width = (canvas.width = Math.ceil(w));
  const height = (canvas.height = Math.ceil(h));
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Canvas unavailable");
  if (!custom) ctx.scale(w / 100, h / 100);
  ctx.fill(new Path2D(path));
  const pixels = ctx.getImageData(0, 0, width, height).data;

  // Count pixels that are not fully inside the face, so a rectangle can
  // be tested in constant time even when it crosses a concave edge.
  const stride = width + 1;
  const outside = new Uint32Array(stride * (height + 1));
  for (let y = 0; y < height; y++) {
    let row = 0;
    for (let x = 0; x < width; x++) {
      if (pixels[(y * width + x) * 4 + 3] !== 255) row++;
      outside[(y + 1) * stride + x + 1] =
        row + (outside[y * stride + x + 1] ?? 0);
    }
  }
  return (left: number, top: number, right: number, bottom: number) => {
    const x0 = Math.floor(left);
    const y0 = Math.floor(top);
    const x1 = Math.ceil(right);
    const y1 = Math.ceil(bottom);
    if (x0 < 0 || y0 < 0 || x1 > width || y1 > height) return false;
    return (
      (outside[y1 * stride + x1] ?? 0) + (outside[y0 * stride + x0] ?? 0) ===
      (outside[y0 * stride + x1] ?? 0) + (outside[y1 * stride + x0] ?? 0)
    );
  };
}

function layout(d: Design) {
  const { cat: c, shape: s, mount: m } = d,
    [a, b = a, r = a] = products[c]!.mm[d.size]!,
    round = !c && (s === 3 || s === 5);
  const w = !c && !round ? 600 : c === 1 ? 370 : 380,
    h = !c && !round ? (600 * b) / a : c === 1 ? (s === 4 ? 255 : 174) : 380;
  const H = c === 1 && s !== 4 ? 440 : h,
    mm = !c && !round ? 600 / a : H / (round ? r : a);
  const base = palette[d.bg]![1],
    ink = palette[d.fg]![1],
    custom = !c && s < 2;
  const path = custom ? rect(w, h, s ? 32 : 4) : (shapes[c]?.[s] ?? "");
  if (!path) throw new Error("Unknown print outline");
  const holes: (readonly [number, number])[] =
    c === 1 && s === 4
      ? [[w / 2, 30]]
      : c
        ? []
        : m === 1
          ? (s === 5 ? [0.28, 0.55] : [0.26, 0.74]).flatMap((y) =>
              (s === 4
                ? [0.13, 0.69]
                : s === 5
                  ? [0.29, 0.71]
                  : s === 0 || s === 1
                    ? [0.09, 0.91]
                    : [0.22, 0.78]
              ).map((x): [number, number] => [w * x, h * y]),
            )
          : m === 3
            ? []
            : [
                [0.087 * w, h * (s === 5 ? 0.38 : 0.5)],
                ...(m === 0
                  ? ([
                      [
                        w * (s === 4 ? 0.74 : 0.913),
                        h * (s === 5 ? 0.38 : 0.5),
                      ],
                    ] as const)
                  : []),
              ];
  const holeRadius = c ? 11 : 13;
  const note = d.year ? year : d.note,
    x = w * (s === 4 && !c ? 0.42 : c === 2 && s === 4 ? 0.59 : 0.5),
    y =
      h *
      (s === 5 && !c
        ? 0.43
        : c === 2 && s === 2
          ? 0.62
          : c === 1 && s === 4
            ? 0.6
            : 0.5);
  const available =
    w *
    (c === 2
      ? 0.52
      : c === 1
        ? s === 3
          ? 0.62
          : 0.72
        : m === 1
          ? s < 2
            ? 0.69
            : s === 5
              ? 0.31
              : 0.46
          : s === 4
            ? 0.5
            : s === 5
              ? 0.58
              : 0.69);
  const style = { fontFamily: fonts[d.font], fontWeight: weights[d.font] };
  const ctx = document.createElement("canvas").getContext("2d")!;
  ctx.font = style.fontWeight + ' 100px "' + style.fontFamily + '"';
  const length = (t: string, max: number, width: number) =>
    Math.min(max, (width * 100) / Math.max(1, ctx.measureText(t).width));
  const logoSize = Math.min(64, available * 0.26);
  const reserve = d.logo ? logoSize + 9 : 0;
  const fs = length(
    d.text,
    h * (c === 2 ? 0.16 : note ? 0.31 : 0.46),
    available - (d.icon ? 46 : 0) - reserve,
  );
  const textX = x + reserve / 2 + (d.icon ? 23 : 0);
  const textWidth = Math.max(
    (fs * ctx.measureText(d.text).width) / 100,
    note
      ? Math.min(available - reserve, ctx.measureText(note).width * 0.26)
      : 0,
  );
  const logoX = x - available / 2 + logoSize / 2;
  const bounds = {
    lettering: {
      x: textX,
      y,
      halfWidth: textWidth / 2,
      halfHeight: note ? Math.max(43, fs * 0.6 + 17) : fs * 0.6,
    },
    logoOffset: {
      x: logoX,
      y,
      halfWidth: logoSize / 2,
      halfHeight: logoSize / 2,
    },
  };
  function constrain(
    layer: keyof typeof bounds,
    offset: Offset = { x: 0, y: 0 },
  ) {
    const box = bounds[layer];
    const minX = Math.min(0, Math.max(-260, box.halfWidth + 16 - box.x));
    const maxX = Math.max(0, Math.min(260, w - box.x - box.halfWidth - 16));
    const minY = Math.min(0, Math.max(-180, box.halfHeight + 16 - box.y));
    const maxY = Math.max(0, Math.min(180, h - box.y - box.halfHeight - 16));
    const delta = {
      x: Math.round(Math.max(minX, Math.min(maxX, offset.x))),
      y: Math.round(Math.max(minY, Math.min(maxY, offset.y))),
    };
    if (layer === "logoOffset" && d.logo) {
      const key = `${w}:${h}:${custom}:${path}`;
      if (cachedOutline?.key !== key) {
        cachedOutline = { key, contains: outlineMask(path, w, h, custom) };
      }
      const { contains } = cachedOutline;
      const fits = (dx: number, dy: number) => {
        const cx = box.x + dx;
        const cy = box.y + dy;
        const left = cx - box.halfWidth;
        const right = cx + box.halfWidth;
        const top = cy - box.halfHeight;
        const bottom = cy + box.halfHeight;
        return (
          contains(left, top, right, bottom) &&
          holes.every(
            ([hx, hy]) =>
              Math.hypot(
                Math.max(left - hx, 0, hx - right),
                Math.max(top - hy, 0, hy - bottom),
              ) >= holeRadius,
          )
        );
      };
      if (fits(delta.x, delta.y)) return delta;
      for (let step = 19; step >= 0; step--) {
        const dx = Math.round((delta.x * step) / 20);
        const dy = Math.round((delta.y * step) / 20);
        if (fits(dx, dy)) return { x: dx, y: dy };
      }
      // Some shapes put the default logo position outside the face.
      // Find the closest legal placement when the segment to it never fits.
      let closest = { x: 0, y: 0 };
      let distance = Infinity;
      for (let dy = Math.round(minY); dy <= Math.round(maxY); dy++) {
        for (let dx = Math.round(minX); dx <= Math.round(maxX); dx++) {
          const candidate = (dx - delta.x) ** 2 + (dy - delta.y) ** 2;
          if (candidate < distance && fits(dx, dy)) {
            closest = { x: dx, y: dy };
            distance = candidate;
          }
        }
      }
      return closest;
    }
    // Keep the anchor on the printed face even for concave silhouettes.
    if (!custom && (delta.x || delta.y)) {
      const outline = new Path2D(path);
      for (let step = 20; step > 0; step--) {
        const dx = Math.round((delta.x * step) / 20);
        const dy = Math.round((delta.y * step) / 20);
        if (
          ctx.isPointInPath(
            outline,
            ((box.x + dx) * 100) / w,
            ((box.y + dy) * 100) / h,
          )
        )
          return { x: dx, y: dy };
      }
      return { x: 0, y: 0 };
    }
    return delta;
  }
  const shift = constrain("lettering", d.lettering);
  const mark = constrain("logoOffset", d.logoOffset);
  const lines = [
    {
      text: d.text,
      x: textX + shift.x,
      y: y + fs * 0.32 - (note ? 17 : 0) + shift.y,
      size: fs,
    },
    ...(note
      ? [
          {
            text: note,
            x: x + reserve / 2 + shift.x,
            y: y + 34 + shift.y,
            size: length(note, 26, available - reserve),
          },
        ]
      : []),
  ];
  return {
    w,
    h,
    H,
    mm,
    base,
    ink,
    custom,
    path,
    holes,
    holeRadius,
    style,
    lines,
    bounds,
    constrain,
    shift,
    mark,
    logo: d.logo
      ? {
          path: logoPath(d.logo),
          x: logoX + mark.x - logoSize / 2,
          y: y + mark.y - logoSize / 2,
          scale: logoSize / 48,
        }
      : undefined,
    iconX: x - available / 2 + reserve,
    iconY: y - 19,
    stakes: c === 1 && s !== 4 ? (m ? [115, 255] : [185]) : [],
  };
}

// Two masks share the SVG layout: solid plastic and the raised print.
export function printMasks(d: Design) {
  const {
    w,
    h,
    H,
    path,
    custom,
    holes,
    holeRadius,
    stakes,
    lines,
    style,
    iconX,
    iconY,
    logo,
  } = layout(d);
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(w) + 8;
  canvas.height = Math.ceil(H) + 48;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Canvas unavailable");
  const pixels = () => ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  ctx.translate(4, 40);
  const outline = new Path2D(path);
  const plate = (frame: boolean) => {
    ctx.save();
    if (frame) {
      ctx.translate(14, 14);
      ctx.scale(1 - 28 / w, 1 - 28 / h);
      ctx.lineWidth = custom ? 5 : 1.55;
    }
    if (!custom) ctx.scale(w / 100, h / 100);
    if (frame) ctx.stroke(outline);
    else ctx.fill(outline);
    ctx.restore();
  };
  for (const v of stakes)
    ctx.fill(new Path2D(`M${v - 16} 100v290l16 50 16 -50V100Z`));
  if (d.cat === 2) {
    ctx.beginPath();
    ctx.arc(190, -8, 24, 0, Math.PI * 2);
    ctx.lineWidth = 14;
    ctx.stroke();
  }
  plate(false);
  ctx.globalCompositeOperation = "destination-out";
  for (const [x, y] of holes) {
    if (x === undefined || y === undefined) continue;
    ctx.beginPath();
    ctx.arc(x, y, holeRadius, 0, Math.PI * 2);
    ctx.fill();
  }
  const body = pixels();
  ctx.clearRect(-4, -40, canvas.width, canvas.height);
  ctx.globalCompositeOperation = "source-over";
  if (d.frame) plate(true);
  ctx.textAlign = "center";
  for (const line of lines) {
    ctx.font = `${style.fontWeight} ${line.size}px "${style.fontFamily}"`;
    ctx.fillText(line.text, line.x, line.y);
  }
  if (logo) {
    ctx.save();
    ctx.translate(logo.x, logo.y);
    ctx.scale(logo.scale, logo.scale);
    ctx.fill(new Path2D(logo.path));
    ctx.restore();
  }
  if (d.icon) {
    ctx.translate(iconX, iconY);
    ctx.scale(1.6, 1.6);
    ctx.lineWidth = 2;
    ctx.stroke(new Path2D(art[d.icon]));
  }
  return { width: canvas.width, height: canvas.height, body, relief: pixels() };
}

export type Layer = "lettering" | "logoOffset";

export function nudge(d: Design, layer: Layer, dx: number, dy: number) {
  const { constrain, shift, mark } = layout(d);
  const offset = layer === "lettering" ? shift : mark;
  return constrain(layer, { x: offset.x + dx, y: offset.y + dy });
}
export function Preview({
  d,
  scale,
  edit,
}: {
  d: Design;
  scale: boolean;
  edit?: { layer: Layer; move: (offset: Offset) => void };
}) {
  const layer = edit?.layer;
  const [pending, setPending] = useState<{
    design: Design;
    layer: Layer;
    offset: Offset;
  }>();
  const revision = useRef<{ design: Design; layer?: Layer; stop?: () => void }>(
    undefined,
  );
  useLayoutEffect(() => {
    const current: NonNullable<typeof revision.current> = { design: d, layer };
    revision.current = current;
    return () => {
      revision.current = undefined;
      current.stop?.();
    };
  }, [d, layer]);
  const displayed =
    pending && pending.design === d && pending.layer === layer
      ? { ...d, [pending.layer]: pending.offset }
      : d;
  const c = d.cat;
  const {
    w,
    h,
    H,
    mm,
    base,
    ink,
    custom,
    path,
    holes,
    holeRadius,
    style,
    lines,
    iconX,
    iconY,
    stakes,
    logo,
    bounds,
    constrain,
    shift,
    mark,
  } = layout(displayed);
  const selected = edit && bounds[edit.layer];
  const offset = edit?.layer === "logoOffset" ? mark : shift;
  const body = (
    <path d={path} transform={custom ? "" : `scale(${w / 100} ${h / 100})`} />
  );
  const grid = mm < 5 ? 10 : 5;
  return (
    <svg
      id="model"
      xmlns="http://www.w3.org/2000/svg"
      viewBox={
        edit
          ? `${-w / 2 - 35} ${-H / 2 - 45} ${w + 70} ${H + 80}`
          : "-400 -280 800 560"
      }
      width="800"
      height="560"
    >
      <title>Предпросмотр изделия: {d.text}</title>
      <defs>
        <clipPath id="plate">{body}</clipPath>
        <filter id="shadow" x="-60%" y="-60%" width="220%" height="240%">
          <feDropShadow
            dx="3"
            dy="13"
            stdDeviation="11"
            floodColor="#372410"
            floodOpacity=".42"
          />
          <feDropShadow dx="1" dy="4" stdDeviation="2" floodOpacity=".27" />
        </filter>
        <filter id="raised" x="-40%" y="-60%" width="180%" height="240%">
          <feDropShadow dx="1" dy="3" stdDeviation="1.4" floodOpacity=".55" />
          <feDropShadow
            dx="-1"
            dy="-1.4"
            stdDeviation=".7"
            floodColor="white"
            floodOpacity=".85"
          />
        </filter>
        <linearGradient id="light" x2=".6" y2="1">
          <stop stopColor="white" stopOpacity=".23" />
          <stop
            offset=".52"
            stopColor="white"
            stopOpacity={d.material === 1 ? 0.45 : 0.03}
          />
          <stop offset="1" stopColor="#452e14" stopOpacity=".09" />
        </linearGradient>
        <pattern
          id="lines"
          width="5"
          height={d.material === 2 ? 5 : 2.3}
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(-24)"
        >
          <path d="M0 0H5" stroke="#432b16" opacity=".09" />
          {c === 2 && d.material === 2 && (
            <circle cx="2" cy="3" r="1" fill="white" />
          )}
        </pattern>
        <mask id="cut">
          <rect x="-2" y="-2" width={w + 4} height={h + 12} fill="white" />
          {holes.map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={holeRadius} />
          ))}
        </mask>
      </defs>
      <g
        transform={`rotate(${scale || edit ? 0 : c ? -4 : -9}) translate(${-w / 2} ${-H / 2})`}
      >
        <g filter="url(#shadow)" fill={base}>
          {stakes.map((v) => (
            <path
              key={v}
              d={`M${v - 16} 100v290l16 50 16 -50V100Z`}
              stroke="#0002"
              strokeWidth="3"
            />
          ))}
          {c === 2 && (
            <circle
              cx="190"
              cy="-8"
              r="24"
              fill="none"
              stroke={base}
              strokeWidth="14"
            />
          )}
          <g mask="url(#cut)">
            <g transform="translate(0 8)">
              {body}
              <g fill="#241600" opacity=".31">
                {body}
              </g>
            </g>
            <g stroke="white" strokeOpacity=".65" strokeWidth="2">
              {body}
            </g>
            <g fill="url(#light)">{body}</g>
            <g fill="url(#lines)">{body}</g>
            {holes.map(([x, y], i) => (
              <circle
                key={i}
                cx={x}
                cy={y}
                r={holeRadius}
                fill="none"
                stroke="#0003"
                strokeWidth="4"
              />
            ))}
          </g>
        </g>
        <g
          filter="url(#raised)"
          fill={ink}
          clipPath="url(#plate)"
          mask="url(#cut)"
        >
          {d.frame && (
            <g
              fill="none"
              stroke={ink}
              strokeWidth={custom ? 5 : 1.55}
              transform={`translate(14 14) scale(${1 - 28 / w} ${1 - 28 / h})`}
            >
              {body}
            </g>
          )}
          {logo && (
            <path
              d={logo.path}
              transform={`translate(${logo.x} ${logo.y}) scale(${logo.scale})`}
            />
          )}
          {d.icon > 0 && (
            <path
              transform={`translate(${iconX} ${iconY}) scale(1.6)`}
              d={art[d.icon]}
              fill="none"
              stroke={ink}
              strokeWidth="2"
            />
          )}
          <g style={style} textAnchor="middle">
            {lines.map((line) => (
              <text key={line.y} x={line.x} y={line.y} fontSize={line.size}>
                {line.text}
              </text>
            ))}
          </g>
        </g>
        {edit && selected && (
          <g>
            <rect
              x={selected.x + offset.x - selected.halfWidth - 6}
              y={selected.y + offset.y - selected.halfHeight - 6}
              width={selected.halfWidth * 2 + 12}
              height={selected.halfHeight * 2 + 12}
              rx="4"
              fill="#ff642c10"
              stroke="#ed591b"
              vectorEffect="non-scaling-stroke"
            />
            <rect
              x="-35"
              y="-45"
              width={w + 70}
              height={H + 80}
              fill="transparent"
              style={{ cursor: "move", touchAction: "none" }}
              onPointerDown={(event) => {
                if (!event.isPrimary || event.button !== 0) return;
                const target = event.currentTarget;
                const matrix = target.getScreenCTM()?.inverse();
                if (!matrix) return;
                const start = new DOMPoint(
                  event.clientX,
                  event.clientY,
                ).matrixTransform(matrix);
                const current = revision.current;
                if (current?.design !== d || current.layer !== edit.layer)
                  return;
                current.stop?.();
                const id = event.pointerId;
                target.setPointerCapture(id);
                const stop = () => {
                  if (current.stop !== stop) return;
                  current.stop = undefined;
                  target.onpointermove = null;
                  target.onpointerup = null;
                  target.onpointercancel = null;
                  target.onlostpointercapture = null;
                  if (target.hasPointerCapture(id))
                    target.releasePointerCapture(id);
                  setPending(undefined);
                };
                const move = (e: PointerEvent, commit: boolean) => {
                  if (e.pointerId !== id || current.stop !== stop) return;
                  const point = new DOMPoint(
                    e.clientX,
                    e.clientY,
                  ).matrixTransform(matrix);
                  const next = constrain(edit.layer, {
                    x: offset.x + point.x - start.x,
                    y: offset.y + point.y - start.y,
                  });
                  if (commit) {
                    stop();
                    edit.move(next);
                  } else {
                    setPending({ design: d, layer: edit.layer, offset: next });
                  }
                };
                const cancel = (e: PointerEvent) => {
                  if (e.pointerId === id) stop();
                };
                current.stop = stop;
                target.onpointermove = (e) => move(e, false);
                target.onpointerup = (e) => move(e, true);
                target.onpointercancel = cancel;
                target.onlostpointercapture = cancel;
              }}
            />
          </g>
        )}
        {scale && (
          <g fontSize="16" fill="#22252A" stroke="#22252A" strokeWidth="1">
            {[w, H].map((v, j) => (
              <g
                key={j}
                transform={
                  j ? "translate(-16 0) rotate(90)" : `translate(0 ${H + 16})`
                }
              >
                <path d={`M0 0H${v}`} />
                {Array.from(
                  { length: Math.floor(v / mm / grid + 1e-6) + 1 },
                  (_, i) => (
                    <g key={i} transform={`translate(${i * mm * grid} 0)`}>
                      <path
                        d={`M0 10V-${j ? w + 16 : H + 16}`}
                        strokeOpacity=".27"
                      />
                      {i * grid * mm <= v + 0.001 && (
                        <text y="27" textAnchor="middle" stroke="none">
                          {i * grid}
                        </text>
                      )}
                    </g>
                  ),
                )}
                <text x={v + 14} y="14" stroke="none">
                  мм
                </text>
              </g>
            ))}
          </g>
        )}
      </g>
    </svg>
  );
}

export async function png(d: Design, scale: boolean) {
  const family = fonts[d.font],
    weight = weights[d.font];
  await document.fonts.load(`${weight} 100px "${family}"`, d.text + d.note);
  const host = document.createElement("div");
  const root = createRoot(host);
  let svg: SVGSVGElement;
  try {
    // Render the captured design after its fonts load, without reading the live preview.
    flushSync(() => root.render(<Preview d={d} scale={scale} />));
    const model = host.querySelector("svg");
    if (!model) throw new Error("Missing preview");
    svg = model;
  } finally {
    root.unmount();
  }
  const css = await Promise.all(
    ["latin", "cyrillic"].map(async (lang) => {
      const url = files[d.font]![lang === "latin" ? 0 : 1];
      const blob = await (await fetch(url)).blob();
      const data = await new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.readAsDataURL(blob);
      });
      return `@font-face{font-family:"${family}";font-weight:${weight};src:url(${data});unicode-range:${lang === "latin" ? "U+0000-024F" : "U+0400-052F"}}`;
    }),
  );
  const style = document.createElementNS(svg.namespaceURI, "style");
  style.textContent = css.join("");
  svg.prepend(style);
  const img = new Image();
  img.src =
    "data:image/svg+xml;charset=utf-8," +
    encodeURIComponent(new XMLSerializer().serializeToString(svg));
  await img.decode();
  const canvas = document.createElement("canvas");
  canvas.width = 800;
  canvas.height = 560;
  canvas.getContext("2d")!.drawImage(img, 0, 0);
  return canvas.toDataURL();
}
