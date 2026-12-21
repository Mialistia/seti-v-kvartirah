// Проверяем результат сборки локального каталога и 15 реальных сценариев И4.
import assert from "node:assert/strict";
import fs from "node:fs";
await import("../docs/assets/js/engine.js");
const NE = globalThis.NetEngine;
const read = (p) => JSON.parse(fs.readFileSync(new URL(p, import.meta.url), "utf8"));
const data = read("../docs/assets/data/equipment.json");
assert.equal(data.format, "engine_i4");
assert.equal(data.source, "local");
assert.equal(data.count, data.items.length);
assert.equal(data.kt, data.items.filter(i => i.src === "К Телеком").length);
assert.ok(data.kt > 0 && data.count > data.kt);
assert.equal(new Set(data.items.map(i => i.id)).size, data.count);
for (const it of data.items) {
  assert.ok(it.name && it.type && it.wifi && it.bands.length && it.eirp);
  for (const k of ["id","std","nss","ch","wan","u","price","pw"])
    assert.ok(Number.isFinite(it[k]) && it[k] > 0, it.name + " " + k);
}
const eng = NE.create({ plans: read("../docs/assets/data/plans.json"), catalog: data });
let withOpt = 0;
for (const c of read("./fixtures/cases_i4_base.json").cases) {
  const r = eng.calc(structuredClone(c.input));
  assert.equal(r.arch_ref?.arch ?? null, c.expect.arch_ref, `${c.id}: архитектура`);
  assert.equal(r.counts.total, data.items.length);
  if (r.rec.opt) withOpt++;
}
assert.ok(withOpt >= 10, `вариант найден только в ${withOpt} из 15 базовых примеров`);
console.log(`Оборудование: моделей ${data.items.length}, расчёт 15 базовых примеров — вариант найден в ${withOpt}`);
