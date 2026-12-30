import { contours } from "d3-contour";
import {
  CanvasTexture,
  DirectionalLight,
  ExtrudeGeometry,
  Group,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  OrthographicCamera,
  Path,
  RepeatWrapping,
  Scene,
  Shape,
  Vector2,
  WebGLRenderer,
} from "three";
import { printMasks } from "./preview";
import { type Design, palette } from "./pricing";

type Masks = ReturnType<typeof printMasks>;

// Tracing the browser's font raster keeps Cyrillic, ligatures and counters
// identical to the PNG, without a second font parser in the client.
function extrude(masks: Masks, raised: boolean) {
  const { width, height, body, relief } = masks;
  const alpha = [];
  for (let i = 3; i < body.length; i += 4) {
    const base = body[i] ?? 0;
    alpha.push(raised ? Math.min(base, relief[i] ?? 0) : base);
  }
  const polygons = contours().size([width, height]).contour(alpha, 127.5);
  function ring(points: number[][]) {
    const path: Vector2[] = [];
    for (const [x, y] of points) {
      if (x === undefined || y === undefined) continue;
      const point = new Vector2(x - width / 2, height / 2 + 16 - y);
      const a = path.at(-2),
        b = path.at(-1);
      if (
        a &&
        b &&
        Math.abs(
          (b.x - a.x) * (point.y - b.y) - (b.y - a.y) * (point.x - b.x),
        ) < 0.035
      )
        path.pop();
      path.push(point);
    }
    return path;
  }
  const shapes = polygons.coordinates.flatMap(([outline, ...holes]) => {
    if (!outline) return [];
    const shape = new Shape(ring(outline));
    for (const hole of holes) shape.holes.push(new Path(ring(hole)));
    return [shape];
  });
  const bevel = raised ? 0.38 : 1.1;
  return new ExtrudeGeometry(shapes, {
    depth: raised ? 5 : 19,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 2,
  });
}

function filament(d: Design) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  const pixels = ctx.createImageData(256, 256);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const x = (i / 4) % 256,
      y = Math.floor(i / 1024);
    const grain = Math.sin(x * 13.37 + y * 37.03) * 43758.55;
    const noise = grain - Math.floor(grain);
    let value = 237 + 7 * Math.cos(((x + y) * Math.PI) / 2) + noise * 10;
    if (d.material === 2) {
      if (d.cat === 2) value = noise > 0.94 ? 255 : 165 + noise * 55;
      else
        value =
          204 + 28 * Math.sin(y * 0.49 + Math.sin(x * 0.049) * 2) + noise * 22;
    }
    pixels.data.fill(value, i, i + 3);
    pixels.data[i + 3] = 255;
  }
  ctx.putImageData(pixels, 0, 0);
  const texture = new CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.repeat.set(1 / 256, 1 / 256);
  return texture;
}

export function createPrintScene(canvas: HTMLCanvasElement) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const scene = new Scene();
  const camera = new OrthographicCamera(-400, 400, 300, -300, 1, 2500);
  camera.position.z = 1200;
  const model = new Group();
  const key = new DirectionalLight(0xfff6e8, 2.05);
  key.position.set(-3, 5, 5);
  const rim = new DirectionalLight(0xe3eeff, 2.5);
  rim.position.set(4, 2, -3);
  scene.add(model, key, rim, new HemisphereLight(0xffffff, 0xc7c9df, 1.65));
  const materials = [new MeshStandardMaterial(), new MeshStandardMaterial()];
  let texture: CanvasTexture | undefined;
  let geometryKey = "";
  let surfaceKey = "";
  let extent = 600;
  let span = 740;
  let zoom = 1;
  let frame = 0;
  function render() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => renderer.render(scene, camera));
  }
  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    const units = Math.max(span / w, extent / h) / zoom;
    camera.right = (w * units) / 2;
    camera.left = -camera.right;
    camera.top = (h * units) / 2;
    camera.bottom = -camera.top;
    camera.updateProjectionMatrix();
    render();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  function clear() {
    for (const mesh of model.children)
      if (mesh instanceof Mesh) mesh.geometry.dispose();
    model.clear();
  }
  return {
    update(d: Design) {
      // Price, hardware and colour edits must not retriangulate the lettering.
      const geometry = JSON.stringify([
        d.cat,
        d.shape,
        d.size,
        d.mount,
        d.text,
        d.note,
        d.year,
        d.font,
        d.icon,
        d.frame,
        d.lettering,
        d.logo,
        d.logoOffset,
      ]);
      if (geometry !== geometryKey) {
        const masks = printMasks(d);
        clear();
        span = masks.width * 1.23;
        extent = Math.max(360, masks.height * 1.23);
        materials.forEach((material, index) => {
          const mesh = new Mesh(extrude(masks, index === 1), material);
          mesh.position.z = index ? 10 : -10;
          model.add(mesh);
        });
        geometryKey = geometry;
      }
      const surface = `${d.cat}:${d.material}`;
      if (surface !== surfaceKey) {
        texture?.dispose();
        texture = filament(d);
        surfaceKey = surface;
      }
      materials.forEach((material, index) => {
        const color = index ? d.fg : d.bg;
        material.color.set(palette[color]?.[1] ?? "#ffffff");
        material.roughness = d.material === 1 ? 0.24 : d.cat === 1 ? 0.4 : 0.68;
        material.metalness = color === 8 || color === 9 ? 0.28 : 0.03;
        material.map = texture ?? null;
        material.bumpMap = texture ?? null;
        material.bumpScale = d.material === 2 ? 1.5 : 0.6;
      });
      resize();
    },
    view(x: number, y: number, magnification: number, sideLight: boolean) {
      key.position.set(sideLight ? 6 : -3, 5, sideLight ? 2 : 5);
      key.intensity = sideLight ? 3.5 : 2.05;
      model.rotation.set(x, y, 0.1, "YXZ");
      if (zoom === magnification) render();
      else {
        zoom = magnification;
        resize();
      }
    },
    dispose() {
      observer.disconnect();
      cancelAnimationFrame(frame);
      clear();
      texture?.dispose();
      for (const material of materials) material.dispose();
      renderer.dispose();
    },
  };
}
