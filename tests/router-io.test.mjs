import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

await import("../docs/assets/js/engine.js");
await import("../docs/assets/js/plan.js");
await import("../docs/assets/js/calc.js");
await import("../docs/assets/js/router-io.js");

const { parse, serialize } = globalThis.RouterIO;
const { userParams } = globalThis.NetCalcUI;
const read = (file) => readFileSync(new URL(file, import.meta.url), "utf8");
const { userItem } = globalThis.NetEngine.create({ catalog: JSON.parse(read("./fixtures/equipment_i4.json")) });
const validate = (user) => userItem(userParams(user), 0);
const samples = Object.fromEntries(["json", "xml"].map((format) => [format, read(`../docs/assets/examples/routers.${format}`)]));
const user = {
  name: `Мой «AX» & "Mesh" <новый> 'верхний' 😀`,
  type: "Роутер", std: "7", bands: ["5", "2,4"], wan: "2500", lan: "0", cls: "BE9300",
  eirp: { "2,4": "0", "5": "21.5", "6": "" }, mesh: "EasyMesh", u: "2", price: "0", owned: true
};

test("примеры JSON и XML содержат те же проверенные движком модели", () => {
  const json = parse(samples.json, "json", { validate });
  assert.equal(json.length, 2);
  assert.deepEqual(parse(samples.xml, "xml", { validate }), json);
  assert.equal(serialize(json, "json"), samples.json);
  assert.equal(serialize(json, "xml"), samples.xml);
});

test("модель формы G3 переносится через JSON, XML и обратно без потери значений", () => {
  for (const format of ["json", "xml"]) {
    assert.deepEqual(parse(serialize([user], format), format, { validate }), [user]);
  }
  assert.match(serialize([user], "xml"), /&amp; &quot;Mesh&quot; &lt;новый&gt; &apos;верхний&apos;/);
  assert.equal(userItem(userParams(user)).eirp["2,4"], 0);
});

test("импорт проверяет весь набор и оставшееся место до добавления", () => {
  for (const [format, contents] of Object.entries(samples)) {
    assert.equal(parse(contents, format, { count: 3, validate }).length, 2);
    assert.throws(() => parse(contents, format, { count: 4, validate }), /не более 5/);
    let checked = 0;
    assert.throws(() => parse(contents, format, {
      validate() {
        checked += 1;
        if (checked === 2) throw new Error("ошибка движка");
      }
    }), /Модель №2: ошибка движка/);
    assert.equal(checked, 2);
  }
  assert.throws(() => serialize(Array(6).fill(user), "xml"), /от 1 до 5/);
  assert.throws(() => parse(" ".repeat(65537), "json"), /64 КиБ/);
});

test("импорт JSON требует правильной схемы и типов без повторов", () => {
  assert.throws(() => parse(samples.json.replace('"version": 1', '"version": 2'), "json"), /формат или версия/);
  assert.throws(() => parse(samples.json.replace('"lan": 4', '"lan": "4"'), "json"), /Модель №1: lan/);
  assert.throws(() => parse(samples.json.replace('"wan": 1000', '"wan": 1000, "w\\u0061n": 1000'), "json"), /повторное поле wan/);
  assert.throws(() => parse(samples.json.replace('"lan": 4', '"lan": 4, "extra": 1'), "json"), /неизвестное поле extra/);
  assert.throws(() => parse(samples.json.replace(/"5",\s*"6"/, '"5", "5"'), "json"), /Модель №2: bands/);
});

test("импорт XML проверяет структуру, атрибуты и ссылки на символы", () => {
  const xml = samples.xml;
  assert.throws(() => parse(xml.replace('<routers format', '<!DOCTYPE routers><routers format'), "xml"), /разметка XML/);
  assert.throws(() => parse(xml.replace("</router>", "</model>"), "xml"), /закрывающий элемент/);
  assert.throws(() => parse(xml.replace('lan="4"', 'lan="4" lan="4"'), "xml"), /повторный атрибут lan/);
  assert.throws(() => parse(xml.replace('lan="4"', 'lan="4.3"'), "xml"), /Модель №1: lan/);
  assert.throws(() => parse(xml.replace('owned="true"', 'owned="1"'), "xml"), /Модель №1: owned/);
  assert.throws(() => parse(xml.replace('type="Роутер"', 'type="&other;"'), "xml"), /ссылка на символ/);
  const expanded = xml.replace("Учебный роутер AX", "Учебный &#x1F600; &#65; &amp; AX");
  assert.equal(parse(expanded, "xml")[0].name, "Учебный 😀 A & AX");
});
