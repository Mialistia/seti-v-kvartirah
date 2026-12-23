// Обмен моделями G3, независимо от формата файла расчёта.
(function (root) {
  "use strict";

  const FORMAT = "g3-routers", VERSION = 1, LIMIT = 5, MAX_BYTES = 64 * 1024;
  const BANDS = ["2,4", "5", "6"];
  const TYPES = ["Роутер", "Mesh-система", "Интернет-центр", "Mesh-ретранслятор", "Точка доступа"];
  const STANDARDS = ["4", "5", "6", "6E", "7"];
  const WAN = [100, 1000, 2500, 5000, 10000];
  const MESH = ["EasyMesh", "Deco", "Halo", "AiMesh", "Netcraze Mesh", "SNR Mesh", "Huawei Mesh", "Xiaomi Mesh", "Tenda Mesh", "Netis Mesh", "CAPsMAN"];
  const REQUIRED = ["name", "type", "std", "bands", "wan", "lan"];
  const OPTIONAL = ["cls", "eirp", "mesh", "u", "price", "owned"];
  const EXAMPLE = [
    { name: "Учебный роутер AX", type: "Роутер", std: "6", bands: ["2,4", "5"], wan: 1000, lan: 4, cls: "AX3000", eirp: { "2,4": 20, "5": 21.5 }, u: 1, owned: true },
    { name: "Учебный комплект Mesh", type: "Mesh-система", std: "6E", bands: ["2,4", "5", "6"], wan: 2500, lan: 2, mesh: "EasyMesh", u: 2, price: 12900, owned: false }
  ];

  const has = (obj, key) => Object.hasOwn(obj, key);
  function check(condition, message) {
    if (!condition) throw new Error(message);
  }
  function shape(obj, required, optional = []) {
    check(obj && typeof obj === "object" && !Array.isArray(obj), "ожидается объект");
    for (const key of required) check(has(obj, key), "нет поля " + key);
    for (const key of Object.keys(obj)) check(required.includes(key) || optional.includes(key), "неизвестное поле " + key);
  }
  function number(value, min, max, integer = false) {
    return Number.isFinite(value) && value >= min && value <= max && (!integer || Number.isInteger(value));
  }
  function xmlChar(cp) {
    return cp === 9 || cp === 10 || cp === 13 || (cp >= 32 && cp <= 0xD7FF) ||
      (cp >= 0xE000 && cp <= 0xFFFD) || (cp >= 0x10000 && cp <= 0x10FFFF);
  }
  function model(r) {
    shape(r, REQUIRED, OPTIONAL);
    const name = typeof r.name === "string" ? r.name.trim() : "";
    check(name.length > 0 && name.length <= 80 && !/[\u0000-\u001f]/u.test(name) &&
      [...name].every((c) => xmlChar(c.codePointAt(0))), "name: укажите название от 1 до 80 символов без управляющих знаков");
    check(TYPES.includes(r.type), "type: неизвестный тип оборудования");
    check(STANDARDS.includes(r.std), "std: допустимы строки 4, 5, 6, 6E и 7");
    check(Array.isArray(r.bands) && r.bands.length > 0 && r.bands.every((b) => BANDS.includes(b)) &&
      new Set(r.bands).size === r.bands.length, "bands: укажите диапазоны 2,4 / 5 / 6 ГГц без повторов");
    check(WAN.includes(r.wan), "wan: допустимо 100, 1000, 2500, 5000 или 10000 Мбит/с");
    check(number(r.lan, 0, 16, true), "lan: ожидается целое число от 0 до 16");
    const result = { name, type: r.type, std: r.std, bands: [...r.bands], wan: r.wan, lan: r.lan };
    if (has(r, "cls")) {
      check(typeof r.cls === "string" && root.NetEngine && has(root.NetEngine.CLASS_DEF, r.cls), "cls: неизвестный класс скорости");
      result.cls = r.cls;
    }
    if (has(r, "eirp")) {
      shape(r.eirp, [], BANDS);
      const eirp = {};
      for (const [b, power] of Object.entries(r.eirp)) {
        check(number(power, 0, 36), `eirp, ${b} ГГц: допустимо 0–36 дБм`);
        eirp[b] = power;
      }
      if (Object.keys(eirp).length) result.eirp = eirp;
    }
    if (has(r, "mesh")) {
      check(MESH.includes(r.mesh), "mesh: неизвестный протокол");
      result.mesh = r.mesh;
    }
    if (has(r, "u")) {
      check(number(r.u, 1, 6, true), "u: ожидается целое число от 1 до 6");
      result.u = r.u;
    }
    if (has(r, "price")) {
      check(number(r.price, 0, Number.MAX_VALUE), "price: ожидается неотрицательное число");
      result.price = r.price;
    }
    if (has(r, "owned")) check(typeof r.owned === "boolean", "owned: ожидается true или false");
    result.owned = r.owned ?? false;
    return result;
  }

  function models(routers, convert = (r) => r) {
    check(Array.isArray(routers) && routers.length >= 1 && routers.length <= LIMIT, "укажите от 1 до 5 моделей");
    return routers.map((r, i) => {
      try { return model(convert(r)); }
      catch (error) { throw new Error(`Модель №${i + 1}: ${error.message}`); }
    });
  }

  function parseJSON(text) {
    let doc;
    try { doc = JSON.parse(text); }
    catch { throw new Error("некорректный JSON"); }

    // JSON.parse сохраняет последнее значение повторного ключа. Проверяем повторы до импорта.
    const tokens = /"(?:[^"\\]|\\.)*"|[{}\[\]:]/gs;
    const stack = [];
    let last = "";
    for (const [token] of text.matchAll(tokens)) {
      if (token === ":" && last.startsWith('"')) {
        const key = JSON.parse(last), keys = stack.at(-1);
        check(!keys.has(key), "JSON: повторное поле " + key);
        keys.add(key);
      }
      if (token === "{") stack.push(new Set());
      if (token === "[") stack.push(null);
      if (token === "}" || token === "]") stack.pop();
      last = token;
    }
    shape(doc, ["format", "version", "routers"]);
    check(doc.format === FORMAT && doc.version === VERSION, "неизвестный формат или версия файла G3");
    return models(doc.routers);
  }

  const XML_ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
  function xmlValue(value) {
    return value.replace(/&(?:([a-z]+)|#(\d+)|#x([\da-fA-F]+));|[&<]/g, (_, entity, decimal, hex) => {
      if (entity && has(XML_ENTITIES, entity)) return XML_ENTITIES[entity];
      const cp = decimal ? Number(decimal) : hex ? Number.parseInt(hex, 16) : NaN;
      check(xmlChar(cp), "XML: некорректное значение атрибута или ссылка на символ");
      return String.fromCodePoint(cp);
    });
  }
  function xmlTree(text) {
    // Грамматика XML формата G3: декларация и элементы с атрибутами, без текстовых узлов.
    const space = "[ \\t\\r\\n]", tag = /<\/?([A-Za-z]+)((?:[ \t\r\n]+[A-Za-z]+[ \t\r\n]*=[ \t\r\n]*(?:"[^"]*"|'[^']*'))*)[ \t\r\n]*\/?>/y;
    const attr = /([A-Za-z]+)[ \t\r\n]*=[ \t\r\n]*(?:"([^"]*)"|'([^']*)')/g;
    const decl = new RegExp(`^<\\?xml${space}+version=(?:"1\\.0"|'1\\.0')(?:${space}+encoding=(?:"UTF-8"|'UTF-8'))?${space}*\\?>`);
    const spaceAt = /[ \t\r\n]*/y;
    const stack = [{ children: [] }];
    let pos = text.match(decl)?.[0].length ?? 0;
    while (pos < text.length) {
      spaceAt.lastIndex = pos;
      pos += spaceAt.exec(text)[0].length;
      if (pos === text.length) break;
      tag.lastIndex = pos;
      const match = tag.exec(text);
      check(match, "некорректная разметка XML");
      pos = tag.lastIndex;
      const [raw, name, attrs] = match;
      if (raw.startsWith("</")) {
        check(!attrs && !raw.endsWith("/>") && stack.at(-1).name === name, "XML: неверный закрывающий элемент " + name);
        stack.pop();
        continue;
      }
      check(stack.length <= 3, "XML: лишний уровень вложенности");
      const node = { name, attrs: Object.create(null), children: [] };
      for (const [, key, double, single] of attrs.matchAll(attr)) {
        check(!has(node.attrs, key), "XML: повторный атрибут " + key);
        const value = double ?? single;
        check([...value].every((c) => xmlChar(c.codePointAt(0))), "XML: недопустимый символ");
        node.attrs[key] = xmlValue(value.replace(/[\t\r\n]/g, " "));
      }
      stack.at(-1).children.push(node);
      if (!raw.endsWith("/>")) stack.push(node);
    }
    check(stack.length === 1 && stack[0].children.length === 1, "XML: ожидается один корневой элемент");
    return stack[0].children[0];
  }
  function decimal(value) {
    return typeof value === "string" && /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(value) ? Number(value) : NaN;
  }
  function parseXML(text) {
    const doc = xmlTree(text);
    check(doc.name === "routers", "XML: ожидается корневой элемент routers");
    shape(doc.attrs, ["format", "version"]);
    check(doc.attrs.format === FORMAT && doc.attrs.version === String(VERSION), "неизвестный формат или версия файла G3");
    return models(doc.children, ({ name, attrs, children }) => {
      check(name === "router", "XML: ожидается элемент router");
      shape(attrs, REQUIRED.filter((k) => k !== "bands"), OPTIONAL.filter((k) => k !== "eirp"));
      const r = { ...attrs, bands: [], eirp: {} };
      for (const key of ["wan", "lan", "u", "price"]) {
        if (has(r, key)) r[key] = decimal(r[key]);
      }
      if (has(r, "owned")) {
        check(r.owned === "true" || r.owned === "false", "owned: ожидается true или false");
        r.owned = r.owned === "true";
      }
      for (const child of children) {
        check(child.children.length === 0, "XML: лишний вложенный элемент");
        if (child.name === "band") {
          shape(child.attrs, ["ghz"]);
          r.bands.push(child.attrs.ghz);
        } else {
          check(child.name === "eirp", "XML: неизвестный элемент " + child.name);
          shape(child.attrs, ["ghz", "dbm"]);
          const { ghz, dbm } = child.attrs;
          check(BANDS.includes(ghz) && !has(r.eirp, ghz), "XML: неизвестный или повторный диапазон eirp");
          r.eirp[ghz] = decimal(dbm);
        }
      }
      return r;
    });
  }

  const XML_ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" };
  const xmlEscape = (value) => String(value).replace(/[&<>"']/g, (c) => XML_ESC[c]);
  function writeXML(list) {
    const rows = list.map(({ bands, eirp, ...fields }) => {
      const attrs = Object.entries(fields).map(([k, v]) => ` ${k}="${xmlEscape(v)}"`).join("");
      const lines = bands.map((b) => `    <band ghz="${b}"/>`);
      for (const [b, v] of Object.entries(eirp || {})) lines.push(`    <eirp ghz="${b}" dbm="${v}"/>`);
      return [`  <router${attrs}>`, ...lines, "  </router>"].join("\n");
    });
    return ['<?xml version="1.0" encoding="UTF-8"?>', `<routers format="${FORMAT}" version="${VERSION}">`, ...rows, "</routers>", ""].join("\n");
  }
  function fromForm(form) {
    const r = { ...form };
    for (const k of ["wan", "lan", "u", "price"]) {
      if (typeof r[k] === "string" && r[k] !== "") r[k] = decimal(r[k]);
    }
    for (const k of ["cls", "mesh", "u", "price"]) {
      if (r[k] === "" || r[k] === undefined) delete r[k];
    }
    if (r.eirp && typeof r.eirp === "object" && !Array.isArray(r.eirp)) {
      r.eirp = Object.fromEntries(Object.entries(r.eirp).filter(([, value]) => value !== "")
        .map(([b, value]) => [b, typeof value === "string" ? decimal(value) : value]));
    }
    return r;
  }
  function toForm(r) {
    const str = (v) => v === undefined ? "" : String(v);
    return { name: r.name, type: r.type, std: r.std, bands: r.bands, wan: str(r.wan), lan: str(r.lan),
      cls: r.cls ?? "", eirp: Object.fromEntries(BANDS.map((b) => [b, str(r.eirp?.[b])])), mesh: r.mesh ?? "",
      u: str(r.u), price: str(r.price), owned: r.owned };
  }
  function parse(text, format, { count = 0, validate = () => {} } = {}) {
    check(typeof text === "string" && new TextEncoder().encode(text).length <= MAX_BYTES, "размер файла превышает 64 КиБ");
    const read = { json: parseJSON, xml: parseXML };
    check(has(read, format), "выберите файл JSON или XML");
    const list = read[format](text.replace(/^\uFEFF/, "")).map(toForm);
    check(count + list.length <= LIMIT, `в G3 можно добавить не более ${LIMIT} моделей (сейчас ${count}, в файле ${list.length})`);
    for (const [i, r] of list.entries()) {
      try { validate(r); }
      catch (error) { throw new Error(`Модель №${i + 1}: ${error.message}`); }
    }
    return list;
  }
  function serialize(routers, format) {
    check(format === "json" || format === "xml", "выберите формат JSON или XML");
    const list = models(routers, fromForm);
    return format === "json" ? JSON.stringify({ format: FORMAT, version: VERSION, routers: list }, null, 2) + "\n" : writeXML(list);
  }

  function download(doc, list, format, filename) {
    const url = URL.createObjectURL(new Blob([serialize(list, format)], { type: `application/${format};charset=utf-8` }));
    const link = doc.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function mount(host, { getUsers, add, validate }) {
    host.classList.add("router-io");
    host.innerHTML = `
<div class="router-io-actions">
  <button type="button" class="md-button" data-router-import>Импорт JSON/XML</button>
  <input type="file" accept=".json,.xml,application/json,application/xml,text/xml" hidden>
  <button type="button" class="md-button" data-router-export="json">Экспорт JSON</button>
  <button type="button" class="md-button" data-router-export="xml">Экспорт XML</button>
</div>
<p class="router-io-status" role="status" aria-live="polite"></p>
<details class="pj"><summary>Библиотека роутеров</summary>
<p>До 100 моделей в этом браузере. Для резервной копии экспортируйте модели из G3.</p>
<button type="button" data-library-save>Сохранить модели G3</button>
<label>Модель <select data-library-list></select></label>
<button type="button" data-library-add>Добавить в G3</button>
<button type="button" data-library-remove>Удалить из библиотеки</button>
</details>
<details><summary>Формат файлов и образцы</summary>
  <p>Файл G3 версии 1 содержит от одной до пяти моделей. Импорт добавляет их к вашему списку. В файле укажите название, тип, стандарт Wi-Fi, диапазоны, скорость WAN и число LAN-портов. Добавляйте необязательные поля, если значения известны. Кодировка UTF-8, до 64 КиБ.</p>
  <div class="router-io-examples">
    <button type="button" class="md-button" data-router-example="json">Скачать образец JSON</button>
    <button type="button" class="md-button" data-router-example="xml">Скачать образец XML</button>
  </div>
</details>`;
    const input = host.querySelector('input[type="file"]');
    const importButton = host.querySelector("[data-router-import]");
    const status = host.querySelector(".router-io-status");
    const say = (text, error = false) => {
      status.textContent = text;
      status.classList.toggle("nc-err", error);
    };
    const key="seti.models.v1", select=host.querySelector("[data-library-list]");
    function readLibrary(){
      const items=JSON.parse(localStorage.getItem(key)||"[]");
      check(Array.isArray(items)&&items.length<=100,"ошибка чтения библиотеки");
      return items.map(raw=>parse(raw,"json",{validate})[0]);
    }
    function refreshLibrary(items){
      select.replaceChildren();
      for(const m of items)select.add(new Option(m.name+" · Wi-Fi "+m.std+" · "+m.lan+" LAN",serialize([m],"json")));
      select.disabled=!items.length;
      if(!items.length)select.add(new Option("Пока нет моделей",""));
    }
    function library(action){
      try{
        let items=readLibrary();
        if(action==="save"){
          const models=getUsers();
          check(models.length,"сначала добавьте модель в G3");
          const all=new Map([...items,...models].map(m=>[serialize([m],"json"),m]));
          check(all.size<=100,"в библиотеке помещается 100 моделей");
          items=[...all.keys()].map(raw=>parse(raw,"json",{validate})[0]);
        }else if(action){
          const selected=items.find(m=>serialize([m],"json")===select.value);
          check(selected,"выберите сохранённую модель");
          if(action==="add"){
            check(!getUsers().some(m=>serialize([m],"json")===select.value),"модель уже есть в G3");
            add([selected]);say("Добавлена модель "+selected.name);return;
          }
          if(!root.confirm("Удалить из библиотеки модель «"+selected.name+"»?"))return;
          items=items.filter(m=>m!==selected);
        }
        if(action){
          localStorage.setItem(key,JSON.stringify(items.map(m=>serialize([m],"json"))));
          say("В библиотеке моделей — "+items.length);
        }
        refreshLibrary(items);
      }catch(e){if(action)say("Библиотека: "+e.message,true)}
    }
    library();
    for(const action of ["save","add","remove"])
      host.querySelector("[data-library-"+action+"]").onclick=()=>library(action);
    importButton.addEventListener("click", () => input.click());
    input.addEventListener("change", async () => {
      const file = input.files[0];
      if (!file) return;
      input.value = "";
      importButton.disabled = true;
      try {
        check(file.size <= MAX_BYTES, "размер файла превышает 64 КиБ");
        const format = file.name.split(".").at(-1).toLowerCase();
        check(/\.(?:json|xml)$/i.test(file.name), "выберите файл с расширением .json или .xml");
        const bytes = await file.arrayBuffer();
        let data;
        try { data = new TextDecoder("utf-8", { fatal: true }).decode(bytes); }
        catch { throw new Error("сохраните файл в кодировке UTF-8"); }
        const list = parse(data, format, { count: getUsers().length, validate });
        add(list);
        say(`Добавлено моделей: ${list.length}. Всего в G3: ${getUsers().length} из ${LIMIT}.`);
      } catch (error) {
        say("Импорт: " + error.message, true);
      } finally {
        importButton.disabled = false;
      }
    });
    for (const button of host.querySelectorAll("[data-router-export], [data-router-example]")) {
      button.addEventListener("click", () => {
        const example = button.dataset.routerExample;
        const format = example || button.dataset.routerExport;
        try {
          const list = example ? EXAMPLE : getUsers();
          check(list.length > 0, "сначала добавьте модель в G3");
          download(host.ownerDocument, list, format, example ? `routers.${format}` : `g3-routers.${format}`);
          say("");
        } catch (error) {
          say("Экспорт: " + error.message, true);
        }
      });
    }
  }

  root.RouterIO = { mount, parse, serialize };
})(globalThis);
