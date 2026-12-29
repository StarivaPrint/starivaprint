import { z } from "zod";
import { projectDesign } from "~/app/products";
import type { Design } from "./pricing";

const key = "stariva.projects.v1";
const project = z.object({
  name: z.string().trim().min(1).max(60),
  design: projectDesign,
});
export type Project = z.infer<typeof project>;

export function projects() {
  return z.array(project).parse(JSON.parse(localStorage.getItem(key) ?? "[]"));
}
export function saveProject(name: string, d: Design) {
  const entry = project.parse({ name, design: d });
  const next = [entry, ...projects().filter((p) => p.name !== entry.name)];
  localStorage.setItem(key, JSON.stringify(next));
  return next;
}

export function shareHash(d: Design) {
  const bytes = new TextEncoder().encode(
    JSON.stringify(projectDesign.parse(d)),
  );
  return (
    "#design-v1=" +
    btoa(String.fromCharCode(...bytes))
      .replaceAll("+", "-")
      .replaceAll("/", "_")
      .replace(/=+$/, "")
  );
}

/** Hash for an untrusted design-shaped value; undefined when invalid. */
export function tryShareHash(value: unknown) {
  const parsed = projectDesign.safeParse(value);
  return parsed.success ? shareHash(parsed.data as Design) : undefined;
}

export function decodeProject(hash: string) {
  if (!hash.startsWith("#design-v1=")) return;
  if (hash.length > 4096) throw new Error("Invalid design");
  const encoded = hash
    .slice("#design-v1=".length)
    .replaceAll("-", "+")
    .replaceAll("_", "/");
  const bytes = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0));
  return projectDesign.parse(JSON.parse(new TextDecoder().decode(bytes)));
}

export type History = { past: Design[]; current: Design; future: Design[] };
export function updateHistory(
  state: History,
  action: "undo" | "redo" | Design,
): History {
  const { past, current, future } = state;
  if (action === "undo") {
    const prev = past.at(-1);
    return prev
      ? { past: past.slice(0, -1), current: prev, future: [current, ...future] }
      : state;
  }
  if (action === "redo") {
    const next = future[0];
    return next
      ? { past: [...past, current], current: next, future: future.slice(1) }
      : state;
  }
  if (JSON.stringify(action) === JSON.stringify(current)) return state;
  return { past: [...past.slice(-49), current], current: action, future: [] };
}
