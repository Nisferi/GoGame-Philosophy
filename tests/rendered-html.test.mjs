import assert from "node:assert/strict";
import test from "node:test";

test("ships the GoGame Philosophy experience", async () => {
  const page = await import("node:fs/promises").then((fs) =>
    fs.readFile(new URL("../app/page.tsx", import.meta.url), "utf8"),
  );
  assert.match(page, /GoGame Philosophy/);
  assert.match(page, /attemptMove/);
  assert.match(page, /boardVariants/);
  assert.match(page, /19/);
  assert.match(page, /data-pressure/);
  assert.match(page, /Шахр-и Сохта/);
  assert.match(page, /Главное меню/);
  assert.match(page, /Локальная партия/);
  assert.match(page, /areaScore/);
  assert.match(page, /Включить музыку/);
  assert.match(page, /Ассирия/);
  assert.match(page, /civilizations-atlas\.png/);
});
