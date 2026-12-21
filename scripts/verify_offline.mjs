// Проверка локальной загрузки без сети. Объекты DOM заменены только на время теста.
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const root = new URL("../offline/", import.meta.url);
const read = path => fs.readFileSync(new URL(path, root), "utf8");
const html = read("calculator.html");
const files = [...html.matchAll(/<script src="(assets\/js\/[^"]+)"/g)].map(m=>m[1]);
const ctx = vm.createContext({console, URL, structuredClone});
ctx.window = ctx;
ctx.addEventListener = () => {};
let init, requests = 0;
const el = {innerHTML:"", addEventListener(){}, querySelector(){return el;}};
ctx.fetch = () => { requests++; throw Error("Сеть отключена"); };
for (const file of files) {
  if (file.endsWith("/tables.js")) continue;
  if (file.endsWith("/calc.js")) {
    ctx.NetLayout.mount = () => null;
    ctx.document = {readyState:"loading", currentScript:{src:new URL(file,root).href},
      getElementById(){return el;},
      addEventListener(name,fn){if (name==="DOMContentLoaded") init=fn;}};
  }
  vm.runInContext(read(file),ctx,{filename:file});
}
await init();
assert.equal(requests,0);
assert.match(el.innerHTML,/id="nc-run"/);
const data=ctx.SetiOfflineData;
for(const name of ["equipment.json","plans.json"]) {
  assert.deepEqual(JSON.parse(JSON.stringify(data[name])), JSON.parse(read("assets/data/"+name)));
}
const UI=ctx.NetCalcUI, input=UI.toParams(UI.defaults());
assert.equal(input.err.length,0);
const result=ctx.NetEngine.create({plans:data["plans.json"],catalog:data["equipment.json"]}).calc(input.p);
assert.equal(result.counts.total,data["equipment.json"].count);
const rendered=UI.render(result,{updated:data["equipment.json"].updated,kt:data["equipment.json"].kt});
assert.match(rendered,/<svg/);
assert.ok(result.rec.opt && rendered.includes(result.rec.opt.name));
console.log("Локальная форма, расчёт, карта и данные проверены. Запросов fetch", requests);
