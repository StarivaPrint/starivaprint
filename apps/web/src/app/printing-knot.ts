import {
  BufferAttribute,
  Curve,
  Mesh,
  OrthographicCamera,
  Scene,
  ShaderMaterial,
  TubeGeometry,
  Vector3,
  WebGLRenderer,
} from "three";

class Trefoil extends Curve<Vector3> {
  getPoint(t: number, point = new Vector3()) {
    const a = t * Math.PI * 2;
    return point.set(
      Math.sin(a) + 2 * Math.sin(2 * a),
      Math.cos(a) - 2 * Math.cos(2 * a),
      -1.12 * Math.sin(3 * a),
    );
  }
}

function createKnot() {
  const curve = new Trefoil();
  const geometry = new TubeGeometry(curve, 384, 0.72, 64, true);
  const { position, normal } = geometry.attributes;
  if (!position || !normal) throw new Error("Missing tube attributes");

  // Bake contact shading from the other lobes once, not on every frame.
  const samples = curve.getSpacedPoints(48).slice(0, -1);
  const delta = new Vector3();
  const p = new Vector3();
  const n = new Vector3();
  const shade = new Float32Array(position.count);
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i);
    n.fromBufferAttribute(normal, i);
    let occlusion = 0;
    for (const sample of samples) {
      delta.subVectors(sample, p);
      occlusion += Math.max(0, delta.dot(n)) / delta.lengthSq() ** 2;
    }
    shade[i] = Math.exp(-0.72 * occlusion);
  }
  geometry.setAttribute("shade", new BufferAttribute(shade, 1));

  const phase = { value: 0 };
  const material = new ShaderMaterial({
    uniforms: { phase },
    vertexShader: `
      uniform float phase;
      attribute float shade;
      varying vec3 axis;
      varying float layer, light;
      void main() {
        float a = uv.x * 6.2831853;
        float wave = sin(3.0*a - phase*2.0);
        // A softly squared section twists independently of the knot.
        float b = uv.y * 6.2831853 + 1.5*a + phase;
        vec2 section = pow(abs(vec2(cos(b), sin(b))), vec2(6.0));
        float radius = (0.70 + 0.12*wave) / pow(section.x + section.y, 1.0/6.0);
        vec3 pos = position + normal * (radius - 0.72);
        pos.z *= 1.0 + 0.14*sin(phase);
        axis = (modelViewMatrix * vec4(pos, 1.0)).xyz;
        layer = uv.x * 192.0;
        light = shade;
        gl_Position = projectionMatrix * vec4(axis, 1.0);
      }`,
    fragmentShader: `
      varying vec3 axis;
      varying float layer, light;
      void main() {
        // Filter the print grooves as they turn away from the camera.
        float detail = 1.0 - smoothstep(0.22, 0.85, fwidth(layer));
        float angle = layer * 6.2831853;
        vec3 tangent = dFdx(axis)*dFdx(layer) + dFdy(axis)*dFdy(layer);
        vec3 base = normalize(cross(dFdx(axis), dFdy(axis)));
        vec3 n = normalize(base + normalize(tangent)*sin(angle)*0.3*detail);
        vec3 key = normalize(vec3(-0.55, 0.8, 0.65));
        float diffuse = dot(key, n)*0.5 + 0.5;
        float spec = pow(max(dot(n, normalize(key+vec3(0,0,1))),0.0), 22.0);
        float edge = pow(1.0 - clamp(base.z, 0.0, 1.0), 3.0);
        vec3 color = mix(vec3(0.37,0.055,0.015), vec3(1.17,0.39,0.085), diffuse);
        color += vec3(0.12,0.30,0.23)*spec + vec3(0.29,0.21,0.16)*edge;
        color *= 1.0 - 0.32*pow(0.5 - 0.5*cos(angle), 5.0)*detail;
        color *= mix(vec3(0.41,0.14,0.09), vec3(1), light);
        gl_FragColor = vec4(color, 1.0);
      }`,
  });
  return { mesh: new Mesh(geometry, material), phase };
}

export function animateKnot(canvas: HTMLCanvasElement) {
  const context = canvas.getContext("webgl2", { alpha: true, antialias: true });
  if (!context) return;
  const renderer = new WebGLRenderer({ canvas, context, alpha: true });
  const scene = new Scene();
  const camera = new OrthographicCamera(-4.4, 4.4, 4.4, -4.4, 0.1, 20);
  camera.position.z = 10;
  const { mesh, phase } = createKnot();
  scene.add(mesh);
  const resize = new ResizeObserver(() => {
    const size = Math.min(1200, canvas.clientWidth * devicePixelRatio);
    renderer.setSize(size, size, false);
  });
  resize.observe(canvas);

  let x = 0;
  let y = 0;
  function tilt(event: PointerEvent) {
    if (event.pointerType !== "mouse") return;
    x = event.offsetX / canvas.clientWidth - 0.5;
    y = event.offsetY / canvas.clientHeight - 0.5;
  }
  function reset() {
    x = y = 0;
  }
  canvas.addEventListener("pointermove", tilt);
  canvas.addEventListener("pointerleave", reset);

  let last = 0;
  function draw(now: number) {
    if (context?.isContextLost()) {
      delete canvas.dataset.ready;
      return;
    }
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    phase.value += dt * 0.64;
    const t = phase.value;
    const ease = 1 - Math.exp(-6 * dt);
    mesh.rotation.x += (0.48 * Math.sin(t) + y - mesh.rotation.x) * ease;
    mesh.rotation.y += (0.56 * Math.sin(2 * t) + x - mesh.rotation.y) * ease;
    mesh.rotation.z = 0.32 + t / 3;
    mesh.position.y = 0.18 + 0.12 * Math.sin(2 * t);
    renderer.render(scene, camera);
    if (!canvas.hasAttribute("data-ready")) canvas.dataset.ready = "";
  }
  const visibility = new IntersectionObserver(([entry]) => {
    renderer.setAnimationLoop(entry?.isIntersecting ? draw : null);
  });
  visibility.observe(canvas);
  return () => {
    visibility.disconnect();
    resize.disconnect();
    canvas.removeEventListener("pointermove", tilt);
    canvas.removeEventListener("pointerleave", reset);
    renderer.setAnimationLoop(null);
    mesh.geometry.dispose();
    mesh.material.dispose();
    renderer.dispose();
    delete canvas.dataset.ready;
  };
}
