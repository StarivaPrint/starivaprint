import { test } from "bun:test";
import assert from "node:assert/strict";
import { item } from "~/app/products";
import { initial, price } from "./pricing";
import { decodeProject, shareHash, updateHistory } from "./projects";

test("Ссылка сохраняет кириллицу, рельеф и положение элементов до корзины", () => {
  const design = {
    ...initial(1),
    text: "Зелёный лук",
    note: "Весна",
    logo: "Ab+/".repeat(96),
    logoOffset: { x: -5, y: 3 },
    lettering: { x: 11, y: -4 },
  };
  const link = new URL(shareHash(design), "https://example.org/");
  const copy = decodeProject(link.hash);
  assert.deepEqual(copy, design);
  const { q, ...custom } = copy;
  const line = item.parse({
    id: copy.cat,
    color: 0,
    qty: q,
    custom: { ...custom, png: "data:image/png;base64,iVBORw0KGgo=" },
  });
  assert.equal(line.custom?.logo, design.logo);
  assert.deepEqual(line.custom?.lettering, design.lettering);
  assert.equal(price(copy).total, price(initial(1)).total);
});

test("Сторонние якоря игнорируются, повреждённые и несовместимые макеты не открываются", () => {
  assert.equal(decodeProject("#design"), undefined);
  assert.throws(() => decodeProject("#design-v1=invalid"));
  for (const fields of [
    { logo: "wrong" },
    { logoOffset: { x: 0, y: 1 } },
    { lettering: { x: 999, y: 0 } },
    { shape: 4, mount: 0 },
    { cat: 99 },
  ]) {
    const payload = JSON.stringify({ ...initial(1), text: "test", ...fields });
    assert.throws(() => decodeProject("#design-v1=" + btoa(payload)));
  }
});

test("Новая правка после отмены заменяет ветку повтора", () => {
  const current = initial(0);
  const modified = { ...current, lettering: { x: 4, y: 7 } };
  const changed = updateHistory({ past: [], current, future: [] }, modified);
  const undone = updateHistory(changed, "undo");
  assert.deepEqual(undone.current, current);
  assert.deepEqual(updateHistory(undone, "redo").current, modified);
  const other = updateHistory(undone, initial(2));
  assert.equal(updateHistory(other, "redo").current.cat, 2);
});
