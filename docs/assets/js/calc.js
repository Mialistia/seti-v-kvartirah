// Калькулятор подбора — интерфейс страницы docs/calculator.md.
// Форма повторяет поля чек-листа обследования (коды A1–G3), расчёт — движок И4 (engine.js, шаги Ш2–Ш12).
// Данные: ../data/plans.json (типовые планы И2) и ../data/equipment.json (локальный каталог оборудования),
// пути считаются от адреса calc.js. Функции без DOM (toParams, render, planSvg) проверяются в tests/calc.test.mjs.
// Подсказки «?» к терминам — glossary.js (подключается до calc.js; без него калькулятор работает без подсказок).
// План квартиры, карта RSSI и легенда (цвета и толщина стен) — plan.js (подключается до calc.js).
// Своя планировка в форме (блок A) — layout.js и layout-ui.js (подключаются до calc.js; без них — только типовые планы).
(function (root) {
  "use strict";
  const NE = root.NetEngine;
  if (!NE) throw new Error("calc.js: сначала подключите engine.js");
  const GL = root.NetGlossary;
  const q = (id) => (GL ? GL.q(id) : "");   // маркер «?»: подсказка и ссылка на раздел «Термины и обозначения»
  function planClients(plan) {
    const counts = {pc:0, tv:0};
    for (const d of plan?.draft?.network || []) {
      if (d.type === "pc" || d.type === "tv") counts[d.type]++;
    }
    return counts;
  }
  // F1 — общее число. Сохраняем ручной ввод отдельно от автозаполнения.
  function clientTotal(raw, count) {
    if (!count || (raw !== "" && (!Number.isInteger(+raw) || +raw < 0))) return raw;
    return String(Math.max(count, +raw));
  }
  function bindClients(el, fe, currentPlan) {
    const manual = {};
    const keys = ["pc", "tv"];
    function syncClients(saved) {
      const counts = planClients(currentPlan());
      for (const k of keys) {
        const input = fe.elements?.["dev_"+k];
        if (!input) continue;
        if (saved !== undefined) {
          const raw = saved?.[k];
          manual[k] = typeof raw === "string" && /^(?:[0-9]{1,3})?$/.test(raw)
            && clientTotal(raw, counts[k]) === input.value ? raw : input.value;
        }
        if (!input.validity?.badInput) input.value = clientTotal(manual[k] ?? input.value, counts[k]);
      }
      const note = el.querySelector("#plan-clients");
      if (!note) return;
      note.hidden = !counts.pc && !counts.tv;
      note.textContent = note.hidden ? "" : `На плане уже учтены ПК — ${counts.pc}, ТВ — ${counts.tv}, включая устройства без подключения. Введите общее число, если есть ещё устройства. Очистите поле, чтобы вернуть число с плана.`;
    }
    for (const k of keys) {
      const input = fe.elements?.["dev_"+k];
      if (!input?.addEventListener) continue;
      manual[k] = input.value;
      input.addEventListener("input", () => { manual[k] = input.value; });
      input.addEventListener("change", () => {
        manual[k] = input.value;
        if (input.value === "" && !input.validity.badInput)
          input.value = clientTotal("", planClients(currentPlan())[k]);
      });
    }
    return {manual, syncClients};
  }
  const DEV_KEYS = ["tv", "console", "laptop", "phone", "pc", "iot"];   // «Планшет» заменён на «ПК» (И1, табл. 10)
  const DEV_FORM = { tv: 1, console: 1, laptop: 2, phone: 3, pc: 1, iot: 8 };   // семья из 3 человек (И1, табл. 11), планшет → ПК
  const BANDS = ["2,4", "5", "6"];
  // варианты К Телеком в таблице «Подобранное оборудование» (engine.js, R.kt): Эконом → Оптимальный → Премиум; fb — ближайший вариант парка
  const ROLE = { eco: "Эконом", opt: "Оптимальный", prem: "Премиум", fb: "Ближайший К Телеком" };
  const ROLE_Q = { eco: "eco", opt: "opt", prem: "prem", fb: "near" };
  const ROLE_HINT = { eco: "наименьшая стоимость владения TCO за 5 лет среди моделей К Телеком",
    opt: "наибольший балл S (AHP) среди моделей К Телеком — рекомендуем", prem: "наибольшие скорость TCP<sub>z</sub> и уровень P<sub>z</sub> в худшей зоне среди моделей К Телеком",
    fb: "в парке К Телеком нет модели, выполняющей все требования уровня, — ближайший вариант парка, условно" };
  const EX_BY = { eco: "дешевле по TCO", opt: "с наибольшим баллом S", prem: "с наибольшими TCP<sub>z</sub> и P<sub>z</sub>", fb: "с наибольшим баллом S" };
  const USER_TYPES = ["Роутер", "Mesh-система", "Интернет-центр", "Mesh-ретранслятор", "Точка доступа"];
  const MESH = ["EasyMesh", "Deco", "Halo", "AiMesh", "Netcraze Mesh", "SNR Mesh", "Huawei Mesh", "Xiaomi Mesh", "Tenda Mesh", "Netis Mesh", "CAPsMAN"];

  // ---------------------------------------------------------------- формат
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const isNum = (v) => typeof v === "number" && Number.isFinite(v);
  const f = (v, nd = 0) => (isNum(v) ? (nd ? NE.fmt(v, nd).replace(".", ",") : Math.round(NE.pyRound(v)).toLocaleString("ru-RU")) : "—");
  const rub = (v) => (isNum(v) ? f(v) + " ₽" : "—");
  const dmy = (iso) => (iso ? String(iso).slice(0, 10).split("-").reverse().join(".") : "—");
  const num = (v) => (v === "" || v === null || v === undefined || typeof v === "boolean" || !Number.isFinite(+v) ? null : +v);

  // ---------------------------------------------------------------- поля формы → параметры движка
  function defaults() {
    return { rooms: "2", area: "", cls: "", constr: "", L_W1: "", tariff: "500", entry_at: "прихожая", iptv: false, cable_ok: true, pl_mbps: "", pl_cost: null,
      air160: true, dev: { ...DEV_FORM }, need6: false, vpn: false, level: "2", budget: "", user: [] };
  }
  function userParams(u) {   // своё оборудование (G3): обязательные поля и то, что указано; остальное движок оценит по классу
    const e = { name: String(u.name ?? "").trim(), type: u.type, std: u.std, bands: (u.bands || []).slice(), wan: num(u.wan), lan: num(u.lan) };
    if (u.cls) e.cls = u.cls;
    for (const k of ["nss", "ch", "u", "price", "pw"]) { const v = num(u[k]); if (v !== null && v > 0) e[k] = v; }
    const eirp = {};
    for (const b of BANDS) { const v = num(u.eirp?.[b]); if (v !== null) eirp[b] = v; }
    if (Object.keys(eirp).length) e.eirp = eirp;
    if (u.mesh) e.mesh = u.mesh;
    for (const k of ["vpn", "iptv"]) if (num(u[k]) !== null) e[k] = num(u[k]);
    if (u.owned) e.owned = true;
    return e;
  }
  function toParams(fm) {   // возвращает { p — параметры calc, err — ошибки ввода }
    const err = [], p = { level: [1, 2, 3].includes(+fm.level) ? +fm.level : 2, entry_at: fm.entry_at === "центр" ? "центр" : "прихожая",
      cable_ok: !!fm.cable_ok, iptv: !!fm.iptv, vpn: !!fm.vpn, need6: !!fm.need6, air160: !!fm.air160, dev: {}, user: [] };
    const rng = (key, label, lo, hi, need = false) => {
      const raw = fm[key], v = num(raw);
      if (v === null) { if (need || (raw !== "" && raw !== null && raw !== undefined)) err.push(`${label}: укажите число`); return null; }
      if (v < lo || v > hi) { err.push(`${label}: допустимо ${lo}–${hi}`); return null; }
      return v;
    };
    p.tariff = rng("tariff", "C2 «Тариф, Мбит/с»", 10, 10000, true) ?? 500;
    const area = rng("area", "A2 «Общая площадь, м²»", 15, 300); if (area !== null) p.area = area;
    if (fm.cls) p.cls = fm.cls; else p.rooms = rng("rooms", "A3 «Число комнат»", 0, 5, true) ?? 2;
    if (fm.plan) { p.plan = fm.plan; if (fm.plan.studio) p.area = fm.plan.area; p.cls = fm.plan.cls || p.cls; delete p.rooms; }   // своя планировка (layout.js): класс — как у плана
    for (const e of fm.planErr || []) err.push("Планировка: " + e);
    if (fm.constr) p.constr = fm.constr;
    const lw = rng("L_W1", "B1 «Потери несущей стены, дБ»", 1, 40); if (lw !== null) p.L_W1 = lw;
    const pl = rng("pl_mbps", "D4 «Тест Powerline, Мбит/с»", 1, 2500); if (pl !== null) p.pl_mbps = pl;
    const price = rng("pl_cost", "D5 «Комплект Powerline, ₽»", 0, 10000000); if (price !== null) p.pl_cost = price;
    const b = rng("budget", "G2 «Бюджет, ₽»", 1, 10000000); if (b !== null) p.budget = b;
    const counts = planClients(fm.plan);
    for (const k of DEV_KEYS) {
      const v = num(fm.dev?.[k]);
      if (v === null || v < 0 || v > 200 || !Number.isInteger(v)) { if (v !== null || (fm.dev?.[k] ?? "") !== "") err.push(`F1 «${NE.DEV[k][0]}»: целое число 0–200`); p.dev[k] = 0; }
      else p.dev[k] = v;
      if (counts[k] > p.dev[k]) {
        if (fm.dev?.[k] !== "" && fm.dev?.[k] != null)
          err.push(`F1 «${NE.DEV[k][0]}»: на плане уже ${counts[k]}. Укажите общее число или очистите поле.`);
        p.dev[k] = counts[k];
      }
    }
    if (!Object.values(p.dev).some((v) => v > 0)) err.push("F1: укажите хотя бы одно устройство");
    p.user = (fm.user || []).map(userParams);
    return { p, err };
  }

  // ---------------------------------------------------------------- план квартиры (SVG), карта RSSI 5 ГГц и легенда — plan.js
  const NP = root.NetPlan;
  if (!NP) throw new Error("calc.js: сначала подключите plan.js");
  const { planSvg, legend, rssiColor } = NP;

  // ---------------------------------------------------------------- результат
  const td = (v) => `<td>${v}</td>`;
  // строка таблицы: массив ячеек, { c: ячейки, a: атрибуты <tr> } или { raw: готовая строка <tr>…</tr> }
  const tr = (r) => (Array.isArray(r) ? `<tr>${r.map(td).join("")}</tr>` : r.raw ? r.raw : `<tr${r.a ? " " + r.a : ""}>${r.c.map(td).join("")}</tr>`);
  // attrs — атрибуты таблицы для tables.js: data-st-fix (закреплённые столбцы), data-st-sort / data-st-sorted (сортировка)
  const table = (head, rows, cls = "", attrs = "") => `<div class="nc-tw ${cls}"><table${attrs ? " " + attrs : ""}><thead><tr>${head.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.map(tr).join("")}</tbody></table></div>`;
  const box = (kind, html) => `<div class="admonition ${kind}"><p>${html.charAt(0).toUpperCase() + html.slice(1)}</p></div>`;
  const kOf = (x, lv) => (lv === 3 ? x.K95 : x.K90);
  const plural = (n, a, b, c) => (n % 10 === 1 && n % 100 !== 11 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? b : c);
  const modelCell = (x) => `<b>${esc(x.name)}</b><br><small>${esc(x.src)}${x.wifi ? ", " + esc(x.wifi) : ""}${x.cls ? ", " + esc(x.cls) : ""}</small>` +
    (x.notes && x.notes.length ? `<br><small class="nc-note">${x.notes.map(esc).join("; ")}</small>` : "");
  const varCells = (R, x) => [`<span title="${esc(NE.ARCH_NAME[x.arch])}">${esc(x.arch)}</span><br><small>узлов: ${x.n}${x.kits && x.kits !== x.n ? `, комплектов: ${x.kits}` : ""}${x.L ? `, кабель ${f(x.L)} м` : ""}</small>`,
    `${f(x.TCPz)}<br><small>P<sub>z</sub> ${f(x.Pz, 1)} дБм, K ${f(kOf(x, R.input.level), 1)} %</small>`,
    `${rub(x.tco)}<br><small>CAPEX ${rub(x.capex)}</small>`, isNum(x.S) ? f(x.S, 3) : "—"];
  function analogs(R, row) {   // параметры подбора варианта — по ним можно выбрать аналог другого производителя
    const s = R.kt.req, x = row.card, n = x.n, radio = x.arch.endsWith("радио"), li = [];
    li.push(`Схема ${esc(x.arch)} — ${esc(NE.ARCH_NAME[x.arch])}${q("arch")}: ${n} ${plural(n, "узел", "узла", "узлов")} (${esc(row.type)})` +
      (n > 1 ? `, одна Mesh-экосистема${row.mesh ? ` (у варианта — ${esc(row.mesh)})` : ""}${q("mesh")}, связь узлов — ${radio ? "по радио 5 ГГц" : x.arch === "В-PL" ? "Powerline (после теста)" : `кабель${x.L ? ` ${f(x.L)} м` : ""}`}${q("backhaul")}` : x.L ? `, кабель от ввода ${f(x.L)} м${q("cable")}` : ""));
    li.push(`Wi-Fi${q("std")} не ниже ${s.std}; диапазоны 2,4 и 5 ГГц${s.need6 ? " и 6 ГГц" : ""}; порт WAN${q("wan")} ≥ ${f(s.wan)} Мбит/с; «тариф до» ≥ ${f(s.tariff)} Мбит/с; клиентов ≥ ${Math.ceil(s.dev - 1e-9)} (1,25 × N${q("n")}, N = ${R.sh3.N})`);
    li.push(`KPI уровня «${esc(s.name)}»${q("kpi")} в худшей зоне: K${q("kz")} ≥ ${s.K} %, P<sub>z</sub>${q("pz")} ≥ ${f(s.Pz)} дБм, SNR${q("snr")} ≥ ${s.SNR} дБ, TCP<sub>z</sub>${q("tcp")} ≥ ${s.TCP} Мбит/с; ёмкость C${q("c")} ≥ B<sub>эфф</sub> = ${f(s.Beff, 1)} Мбит/с. ` +
      `Ориентир — ${esc(x.name)}: TCP<sub>z</sub> ${f(x.TCPz)} Мбит/с, P<sub>z</sub> ${f(x.Pz, 1)} дБм, K ${f(kOf(x, s.level), 1)} %`);
    const fn = [s.iptv ? "IPTV" : "", s.vpn ? "VPN" : ""].filter(Boolean);
    li.push(`${fn.length ? `Функции${q("func")}: ${fn.join(", ")}; ` : ""}WPA3${n > 1 ? ", роуминг 802.11k/v" : ""}; гостевая сеть / VLAN для гостей и IoT — ${s.guest ? "обязательно для премиума" : "желательно"}`);
    li.push(`Цена оборудования${q("seg")} ${s.cap ? `не выше ${s.cap.toLocaleString("ru-RU")} ₽ — граница ценового сегмента уровня` : "— без ограничения сегмента"}; TCO 5 лет${q("tco")} варианта — ${rub(x.tco)}, для сравнения`);
    const ex = Object.entries(row.ex).filter(([, l]) => l.length);
    const exl = ex.length ? ex.map(([r, l]) => `<li>${EX_BY[r]}: ${l.map((e) => `<b>${esc(e.name)}</b> × ${e.n}, ${esc(e.arch)}, TCP<sub>z</sub> ${f(e.TCPz)} Мбит/с, TCO ${rub(e.tco)}, S ${f(e.S, 3)} <small>(№ ${e.i})</small>`).join("; ")}</li>`).join("")
      : "<li>подходящих моделей рынка нет</li>";
    return `<div class="nc-an"><p><b>Параметры подбора</b> — аналог другого производителя должен им соответствовать:</p><ul>${li.map((t) => `<li>${t}</li>`).join("")}</ul>` +
      `<p><b>Примеры с рынка</b> из списка «Все подходящие варианты»${q("src")}:</p><ul>${exl}</ul>` +
      `<p><small>Другую модель можно проверить в блоке <a href="#nc-own">«Своё оборудование» (G3)</a>${q("own")} — она рассчитывается наравне с каталогом.` +
      `${R.kt.fb ? " Если вариант не устраивает — проконсультируйтесь со специалистом К Телеком." : ""}</small></p></div>`;
  }
  function variantRows(R, uid, s) {   // строки К Телеком (Эконом → Оптимальный → Премиум), под каждой — раскрывающиеся «Аналоги»; «Свой выбор»; своё оборудование
    const rows = [];
    R.kt.rows.forEach((v, i) => {
      const x = v.card, id = `nc-an-${uid}-${i}`, rec = v.roles.includes("opt") || v.roles.includes("fb");
      const lab = v.roles.map((r) => `<b>${ROLE[r]}</b>${q(ROLE_Q[r])}`).join(" · ") +
        (v.roles.includes("opt") ? `<br><span class="nc-badge">★ Рекомендуем</span>` : v.roles.includes("fb") ? `<br><span class="nc-badge nc-cond">условно</span>` : "");
      rows.push({ a: `class="nc-row-v${rec ? " nc-rec" : ""}"`, c: [lab, modelCell(x) +
        `<br><span class="nc-nw"><button type="button" class="nc-an-b" aria-expanded="false" aria-controls="${id}">Аналоги <svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true" focusable="false"><path fill="currentColor" d="M7 10l5 5 5-5z"/></svg></button>${q("analog")}</span>`, ...varCells(R, x)] });
      rows.push({ raw: `<tr id="${id}" class="nc-an-row" hidden><td colspan="6">${analogs(R, v)}</td></tr>` });
    });
    if (typeof R.planFor === "function" && (rows.length || R.rank.length)) rows.push(ownRow(R, uid, s));
    for (const u of R.rec.user || []) rows.push([`<b>Своё</b>${q("own")}`, modelCell(u), ...varCells(R, u)]);
    return rows;
  }
  // ---------------------------------------------------------------- переключатель вариантов на плане: Ш4 (карта RSSI), Ш6–Ш8, Ш12, стоимость
  // Эконом / Оптимальный / Премиум — варианты К Телеком (R.kt.rows; одна модель — обе кнопки нажаты), «Свой выбор» — любая модель из R.rank
  // (в т. ч. своё оборудование G3). План и разделы варианта — R.planFor(id) движка; рекомендация (R.kt.best) не меняется.
  const PV = { manual:"Моя сеть", eco: "Эконом", opt: "Оптимальный", prem: "Премиум", fb: "Ближайший К Телеком", mk: "Лучший с рынка", own: "Свой выбор" };
  const PV_LONG = { fb: "Ближайший вариант К Телеком (условно)", mk: "Лучший вариант с рынка" };
  const op = (v, t, sel) => `<option value="${esc(v)}"${sel ? " selected" : ""}>${esc(t)}</option>`;
  function pvButtons(R) {   // [{ m — вариант, key — id модели или "fb", x — карточка }]
    const kt = R.kt, out = [];
    if (kt.fb && kt.best) out.push({ m: "fb", key: "fb", x: kt.best });
    else if (kt.rows.length) for (const m of ["eco", "opt", "prem"]) { const v = kt.rows.find((r) => r.roles.includes(m)); if (v) out.push({ m, key: String(v.card.id), x: v.card }); }
    else if (R.rec.opt) out.push({ m: "mk", key: String(R.rec.opt.id), x: R.rec.opt });
    return out;
  }
  function pick(R, key, m) {   // { m, key, x — карточка варианта, P — R с Ш6–Ш8, Ш12 и картой RSSI этого варианта } или null
    if (key === null || key === undefined || key === "") return null;
    if(m==="manual"&&R.input.plan?.manualNetwork)return {m,key:"@manual",P:R,x:null};
    key = String(key);
    const kt = R.kt;
    let x = null, P = null;
    if (key === "fb") { if (kt.fb && kt.best) { x = kt.best; P = { ...R, ...kt.plan }; } }
    else if (R.rec.opt && String(R.rec.opt.id) === key) { x = R.rec.opt; P = R; }   // R.sh6–R.sh12 и R.map — для rec.opt
    else if (typeof R.planFor === "function") { const r = R.planFor(key); if (r) { x = r.card; P = { ...R, ...r.plan }; } }
    if (!x) return null;
    if (!m) { const b = pvButtons(R).find((v) => v.key === key); m = b ? b.m : "own"; }
    return { m, key, x, P };
  }
  function pvDefault(R) {   // рекомендованный вариант: Оптимальный, ближайший вариант парка или лучший с рынка
    const kt = R.kt;
    return kt.fb && kt.best ? pick(R, "fb", "fb") : kt.best ? pick(R, kt.best.id, "opt") : R.rec.opt ? pick(R, R.rec.opt.id, "mk") : null;
  }
  function pvLabel(R, s) {
    if (s.m === "own") return PV.own;
    if (PV_LONG[s.m]) return PV_LONG[s.m];
    return pvButtons(R).filter((b) => b.key === s.key).map((b) => PV[b.m]).join(" · ") || PV[s.m];
  }
  function ownOptions(R, val) {   // модели из «Все подходящие варианты» (№ — место по баллу S) по источникам + ввод своего оборудования
    const grp = [["К Телеком", "К Телеком"], ["Рынок", "Рынок"], ["Пользователь", "Своё оборудование (G3)"]];
    let h = op("", "— выберите модель —", !val);
    for (const [src, t] of grp) {
      const l = R.rank.map((x, i) => [x, i + 1]).filter(([x]) => x.src === src);
      if (l.length) h += `<optgroup label="${esc(t)}">` + l.map(([x, i]) => op(x.id, `№ ${i}. ${x.name} × ${x.n}, ${x.arch}, TCP ${f(x.TCPz)}, TCO ${f(x.tco)} ₽`, String(x.id) === String(val))).join("") + "</optgroup>";
    }
    return h + `<optgroup label="Нет в списке">${op("+own", "Своё оборудование… — ввести модель (G3)")}</optgroup>`;
  }
  function ownX(R, s, uid) {   // ячейки строки «Свой выбор»: модель, схема, TCP, TCO, S
    const x = s && s.m === "own" ? s.x : null;
    return x ? [modelCell(x) + (uid ? `<br><a href="#nc-pvh-${uid}" class="nc-pv-go">↓ показано на плане</a>` : ""), ...varCells(R, x)]
      : [`<small class="nc-note">Любая модель из «Все подходящие варианты» или своё оборудование (G3) — покажется на плане вместе с картой сигнала, узлами, кабелем и паспортом сети.</small>`, "—", "—", "—", "—"];
  }
  function ownRow(R, uid, s) {
    const c = ownX(R, s, uid);
    return { a: `class="nc-row-v nc-own-r" id="nc-own-${uid}"`, c: [`<b>${PV.own}</b>${q("pick")}`,
      `<select class="nc-pv-sel" data-uid="${uid}" aria-label="Свой выбор: модель для плана">${ownOptions(R, s && s.m === "own" ? s.key : "")}</select><div class="nc-own-x">${c[0]}</div>`, ...c.slice(1)] };
  }
  function pvSwitch(R, uid, s) {   // кнопки над планом и выбор модели для «Свой выбор»
    const ov = s && s.m === "own" ? s : null;
    const btn = (m, key, sub, on) => `<button type="button" class="nc-pv-b" data-uid="${uid}" data-m="${m}" data-pv="${esc(key)}" aria-pressed="${on}"><b>${PV[m]}</b><small>${sub}</small></button>`;
    return `<div class="nc-pvs" role="group" aria-label="Вариант на плане и в разделах Ш6–Ш8, Ш12">` +
      (R.input.plan?.manualNetwork?btn("manual","@manual","Из редактора",s?.m==="manual"):"")+
      pvButtons(R).map((b) => btn(b.m, b.key, `${esc(b.x.name)} × ${b.x.n}`, !!s && b.key === s.key)).join("") +
      btn("own", ov ? ov.key : "", ov ? `${esc(ov.x.name)} × ${ov.x.n}` : "выберите модель", !!ov) + `</div>` +
      `<label class="nc-pvsel"><span>${PV.own}${q("pick")}:</span><select class="nc-pv-sel" data-uid="${uid}">${ownOptions(R, ov ? ov.key : "")}</select></label>`;
  }
  function planView(R, s) {   // стоимость, план с картой RSSI, легенда, размещение, частоты, кабель, паспорт — для варианта s
    const o = s ? s.x : null, P = s ? s.P : R, h = [];
    if(s?.m==="manual"){
      const nodes=R.input.plan.network, links=nodes.filter(d=>d.uplink);
      const measured=links.filter(d=>Number.isFinite(d.cableM));
      const total=measured.reduce((sum,d)=>sum+d.cableM,0);
      const signal=R.manualMap?`<p class="nc-legend"><b>Сигнал ${R.input.plan.draft?.band||"5"} ГГц, дБм</b> ${NP.RSSI.map(([,col,t])=>`<span><i style="background:${col}"></i>${t}</span>`).join("")}</p>`:"";
      return `<div class="nc-planbox">${root.RoomResult.svg(R,null,true)}</div>${signal}
      <p>${R.input.plan.connectedOnly?"Проверка подключений. Учитываются только узлы с подтверждённым питанием, портами и трассой до ввода.":"Прогноз размещения по всем узлам, включая неподключённые."} Для сравнения выберите вариант автоподбора выше.</p>
      <h3>Кабель по вашей трассе</h3>`+
      table(["Откуда","Куда","Длина"],nodes.map(d=>[esc(d.uplink==="entry"?"Ввод":nodes.find(n=>n.id===d.uplink)?.name||"—"),esc(d.name)+(d.model?" · "+esc(root.Engineering?.models.get(d.model)?.name):""),
        !d.uplink?"Нет подключения":Number.isFinite(d.cableM)?f(d.cableM,2)+" м":"Не проложен"]))+
      `<p>Проложено линий ${measured.length} из ${links.length}${measured.length?` · <b>${f(total,2)} м</b> по плану`:""}. Подъёмы, спуски и монтажный запас задайте в смете.</p>`+(root.Engineering?.report(R)||"");
    }
    const sg = (v, nd) => (v < 0 ? "−" : "+") + f(Math.abs(v), nd);
    if (o) {
      if (o.incomplete) h.push(box("warning", "Смета неполная. Для учёта адаптеров Powerline и патч-кордов укажите цену всего комплекта в D5."));
      h.push(`<p class="nc-pv-cost"><small><b>${esc(pvLabel(R, s))}</b> — ${esc(o.name)} × ${o.n}, схема ${esc(o.arch)}${q("arch")}: стоимость ${rub(o.capex)}${q("capex")} (оборудование ${rub(o.eq)}${o.plCost ? `, включая комплект Powerline ${rub(o.plCost)}` : ""} + монтаж), электроэнергия за 5 лет ${rub(o.opex)}${q("opex")}, ` +
        `TCO 5 лет ${rub(o.tco)}${q("tco")}, ${f(o.rub_m2)} ₽/м²${q("rubm2")}; запас к KPI${q("margin")}: P<sub>z</sub> ${sg(o.margin.Pz, 1)} дБ, TCP × ${f(o.margin.TCP, 2)}, ёмкость C${q("c")} × ${f(o.margin.C, 2)}.` +
        `${s.m === "own" && R.kt.best ? " Рекомендация не меняется — это просмотр другого варианта." : ""}</small></p>`);
    }
    h.push(`<div class="nc-planbox">${root.RoomResult?root.RoomResult.svg(P,o):planSvg(P,o)}</div>`, `<p class="nc-note">Карта пересчитывается для выбранной модели. Она зависит от ЭИИМ, схемы и размещения узлов; при одинаковых радиопараметрах карты моделей совпадают.</p>`, legend(R, o));
    if (o) {
      h.push(`<h3>Размещение, частоты, кабель (Ш6–Ш8)</h3>`);
      h.push(table([`Узел${q("node")}`, "Роль", "Координаты, м", "Помещение"], o.aps.map((p, i) => [String(i + 1), esc(P.sh6.roles[i]), `${f(p[0], 2)}; ${f(p[1], 2)}`, esc(roomAt(R.geom, p))])));
      h.push(`<ul>${P.sh7.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`);
      if (P.sh8.length) h.push(table(["№", "Откуда", "Куда", "Длина, м", `Кабель${q("cable")}`, "Трасса"], P.sh8.map((c) => [c.n, esc(c.frm), esc(c.to), f(c.L), esc(c.cat), esc(c.route)])));
      else if (o.arch === "В-PL") h.push("<p>Между комнатами используется электропроводка. Подключите узлы к адаптерам короткими патч-кордами.</p>");
      else h.push(`<p>Кабель прокладывать не нужно.</p>`);
      h.push(`<h3>Паспорт сети: что проверить замером (Ш11–Ш12)</h3>`);
      h.push(table(["Помещение", `Точка замера (центр), м${q("passport")}`, `Ожидаемый уровень 5 ГГц, дБм${q("rssi")}`], P.sh12.points.map((pt) => [esc(pt.room), `${f(pt.x, 2)}; ${f(pt.y, 2)}`, f(pt.P, 1)])));
      h.push(`<p><small>В худшей зоне: P<sub>z</sub>${q("pz")} ${f(P.sh12.Pz, 1)} дБм, TCP<sub>z</sub>${q("tcp")} ${f(P.sh12.TCPz)} Мбит/с — для уровня «${esc(P.sh12.kpi)}». Замер «после» сравнивается с этими значениями.</small></p>`);
    }
    return h.join("\n");
  }
  const archs = (R) => [...new Set(R.kt.rows.map((v) => v.card.arch).concat((R.rec.user || []).map((u) => u.arch)))];
  let UID = 0;
  function render(R, meta = {}) {
    const s2 = R.sh2, s3 = R.sh3, kpi = s3.kpi, lv = R.input.level, a = R.arch_ref, h = [], uid = ++UID;
    const kt = R.kt, s0 = R.input.plan?.manualNetwork && root.RoomResult ? pick(R,"@manual","manual") : pvDefault(R);   // план, частоты, кабель, паспорт — сначала для рекомендованного варианта
    const kz = lv === 3 ? "1,645" : "1,28";
    h.push(`<h2 id="nc-res" tabindex="-1">Результат расчёта</h2>`);
    if(meta.assumptions)h.push(`<p class="flow-note">${esc(meta.assumptions)}</p>`);
    const best=kt.best||R.rec.opt;
    if(best){
      const label=kt.fb?"Ближайшая модель · не все условия выполнены":kt.best?"Рекомендация К Телеком":"Лучший вариант из общего списка";
      const reason=kt.fb?kt.why:kt.best?"Лучший общий балл среди подходящих моделей К Телеком.":"Выбран по общему баллу из подходящих моделей.";
      const metrics=[["Начальные затраты", (best.incomplete?"от ":"")+rub(best.capex)],["Покрытие",f(kOf(best,lv),1)+" %"],["В худшей зоне",f(best.TCPz)+" Мбит/с"],["Кабель по схеме",f(best.L,1)+" м"]];
      h.push(`<section class="flow-result"><small>${label}</small><h3>${esc(best.name)} × ${best.n}</h3>
        <p>${esc(NE.ARCH_NAME[best.arch])}. ${esc(reason||"")}</p>
        <dl>${metrics.map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>
        <small>Автоподбор для ${f(s2.area,1)} м² · ${s3.N} устр. · тариф ${f(R.input.tariff)} Мбит/с. ${best.incomplete?"Смета неполная. ":""}Проверьте сигнал после установки.</small></section>`);
    }
    if (s2.warn) h.push(box("warning", esc(s2.warn)));
    if (R.input.plan?.manualNetwork) {
      const manual = R.input.plan, labels = new Map(manual.network.map(d => [d.id,d.name]));
      const preview = R.manualRadio;
      h.push(box("note", "Схема из редактора и автоматическая рекомендация рассчитаны отдельно. Ниже автоподбор использует вашу геометрию и расчётные позиции узлов." +
        (preview ? ` В вашей схеме прогнозируемая доля площади с сигналом ${manual.draft?.band||"5"} ГГц от ${f(preview.thr)} дБм составляет ${f(preview.K,1)} %. Это оценка без запаса на замирания сигнала.` : "")));
      h.push(`<details><summary>Моя сеть · ${manual.network.length} устр.</summary>` +
        table(["Устройство","Подключено к","Координаты, м","Порты","PoE, Вт"],manual.network.map(d => [
         esc(d.name),esc(d.uplink==="entry"?"Ввод провайдера":labels.get(d.uplink)||"Не подключено"),
         d.pos.map(x=>f(x,2)).join(" / "),String(d.ports),f(d.poe,1)]))+
        (manual.issues||[]).map(t=>box("warning",esc(t))).join("")+"</details>");
    } else if (s2.own) h.push(box("note", `Расчёт по своей планировке${q("layout")} — ${esc(s2.own)}: стены, помещения и места узлов заданы в форме. Это прогноз — проверить замерами «до» и «после» (блок H чек-листа, Ш11).`));
    if (R.flag) h.push(box("danger", esc(R.flag)));
    if (!R.robust.stable && R.robust.note) h.push(box("warning", `${esc(R.robust.note)}. Проверка: ${R.robust.variants.map(([l, v]) => `${esc(l)} → ${esc(v ?? "нет")}`).join("; ")}.`));
    if (R.seg_note) h.push(box("note", esc(R.seg_note)));
    if (kt.best) {
      const x = kt.best, v = kt.rows.find((r) => r.card === x), also = v ? v.roles.filter((r) => r !== "opt") : [];
      const why = kt.fb ? esc(kt.why) : "наибольший балл S среди моделей К Телеком" + (also.length ? ` — он же ${also.map((r) => (r === "eco" ? "самый экономичный" : "самый быстрый")).join(" и ")}` : "");
      h.push(`<p class="nc-best">${kt.fb ? `<span class="nc-badge nc-cond">условно</span> <b>Ближайший вариант К Телеком</b>${q("near")}` : `<span class="nc-badge">★ Рекомендуем</span> <b>Оптимальный</b>${q("opt")}`}: ` +
        `<b>${esc(x.name)} × ${x.n}</b>, схема ${esc(x.arch)} — ${esc(NE.ARCH_NAME[x.arch])}; TCP<sub>z</sub> ${f(x.TCPz)} Мбит/с, K ${f(kOf(x, lv), 1)} %, TCO 5 лет ${x.incomplete ? "от " : ""}${rub(x.tco)}${isNum(x.S) ? `, S ${f(x.S, 3)}` : ""}. ` +
        `Почему: ${why}.${kt.fb ? " Если вариант не устраивает — проконсультируйтесь со специалистом К Телеком." : ""}</p>`);
    } else if (R.rank.length) h.push(box("warning", `в парке К Телеком нет подходящей модели — см. «Все подходящие варианты» ниже; план и паспорт сети показаны для лучшего варианта с рынка (${esc(R.rec.opt.name)}). Проконсультируйтесь со специалистом К Телеком.`));
    if (!R.rank.length && !kt.rows.length) h.push(box("danger", "Ни один вариант из каталога не прошёл все условия подбора."));
    const be = R.best_effort;
    if (be) h.push(box("warning", `${esc(be.why)}. Лучший вариант: ${esc(be.name)} (${esc(be.src)}), ${esc(be.arch)}, TCP<sub>z</sub> ${f(be.TCPz)} Мбит/с, P<sub>z</sub> ${f(be.Pz, 1)} дБм.` +
      (be.cond && !R.input.pl_mbps ? " Проведите тест Powerline, укажите результат в поле D4 и пересчитайте." : "")));
    const ux = R.excluded.filter((x) => x.user);
    if (ux.length) h.push(box("note", "Своё оборудование не подошло: " + ux.map((x) => `${esc(x.name)} — ${x.why.map(esc).join("; ")}` +
      (x.best ? ` (лучший расчёт: ${esc(x.best.arch)}, TCP<sub>z</sub> ${f(x.best.TCPz)} Мбит/с, уровень ${x.best.level})` : "") + (x.warn && x.warn.length ? `; ${x.warn.map(esc).join("; ")}` : "")).join(" · ")));
    for (const u of R.rec.user || []) if (u.warn && u.warn.length) h.push(box("warning", `${esc(u.name)}: ${u.warn.map(esc).join("; ")}`));
    h.push(`<h3 id="nc-pvh-${uid}" class="nc-pvh">План квартиры и покрытие (Ш4, Ш6)</h3>`);
    h.push(`<div class="nc-pv" id="nc-pv-${uid}">${s0 && typeof R.planFor === "function" ? pvSwitch(R, uid, s0) : ""}<div class="nc-pv-out">${planView(R, s0)}</div></div>`);
    if(kt.rows.length)h.push(`<h3>Сравнение моделей К Телеком</h3><div class="flow-cards">${kt.rows.map(({roles,card:x})=>{
      const featured=roles.includes("opt");
      return `<section class="flow-card ${featured?"is-best":""}"><small>${roles.map(r=>ROLE[r]).join(" · ")}</small>
        <h4>${esc(x.name)} × ${x.n}</h4>
        <b>${x.incomplete?"от ":""}${rub(x.capex)}</b>
        <p>${f(kOf(x,lv),1)} % покрытия<br>${f(x.TCPz)} Мбит/с в худшей зоне<br>${f(x.L,1)} м кабеля</p>
        <button type="button" data-choice="${roles[0]}" data-uid="${uid}">Показать на плане</button></section>`;
    }).join("")}</div><p><small>Эконом — ниже затраты за пять лет. Оптимальный — выше общий балл. Премиум — выше скорость и сигнал в худшей зоне. Совпадающие модели объединены.</small></p>`);
    h.push("<details><summary>Подробное сравнение и аналоги</summary>");
    h.push(`<h3>Подобранное оборудование (Ш9)</h3>`);
    const rows = variantRows(R, uid, s0);
    if (rows.length) {
      h.push(table(["Вариант", `Модель${q("src")}`, `Схема${q("arch")}<br><small>узлов${q("node")}, кабель${q("cable")}</small>`,
        `TCP<sub>z</sub>${q("tcp")}, Мбит/с<br><small>P<sub>z</sub>${q("pz")}, K${q("kz")}</small>`, `TCO 5 лет${q("tco")}<br><small>CAPEX${q("capex")}</small>`, `Балл S${q("s")}`], rows, "nc-var"));
      const roles = [...new Set(kt.rows.flatMap((v) => v.roles))];
      h.push(`<p><small>${roles.map((k) => `<b>${ROLE[k]}</b> — ${ROLE_HINT[k]}`).join("; ")}${roles.length ? ". " : ""}` +
        `${kt.rows.length ? "Кнопка «Аналоги» — параметры подбора и примеры моделей других производителей. " : ""}Схемы: ${archs(R).map((a) => `${esc(a)} — ${esc(NE.ARCH_NAME[a])}`).join("; ")}.</small></p>`);
    }
    h.push("</details><details><summary>Обоснование расчёта · квартира, скорость и покрытие</summary>");
    h.push(table(["Показатель", "Значение"], [
      [`Код квартиры (Ш2)${q("code")}`, `<b>${esc(s2.code)}</b> — ${esc(R.geom.title)}${s2.own ? ` (${esc(s2.own)})${q("layout")}` : ""}; класс ${esc(s2.code.split("-")[0])}${q("cls")}; ${f(s2.area, 1)} м², масштаб плана k${q("k")} = ${f(s2.k, 3)}`],
      [`Индекс сложности у ввода, I<sub>сл</sub>${q("ic")}`, `${f(s2.ic_A.Ic, 1)} дБ (до помещения «${esc(s2.ic_A.room)}»), допустимо L<sub>доп</sub>${q("ldop")} = ${f(s2.ic_A.Ldop, 1)} дБ → ${s2.ic_A.one_node ? "один узел у ввода может справиться" : "одного узла у ввода мало"}`],
      [`Индекс сложности из центра${q("ic")}`, `${f(s2.ic_B.Ic, 1)} дБ (до «${esc(s2.ic_B.room)}»), L<sub>доп</sub>${q("ldop")} = ${f(s2.ic_B.Ldop, 1)} дБ → ${s2.ic_B.one_node ? "одного узла в центре достаточно" : "одного узла в центре мало"}`],
      [`Требуемая скорость (Ш3)${q("breq")}`, `B<sub>треб</sub> = ${f(s3.B, 1)} Мбит/с; с учётом тарифа B<sub>эфф</sub>${q("beff")} = ${f(s3.Beff, 1)} Мбит/с; устройств N${q("n")} = ${s3.N}`],
      [`KPI уровня «${esc(kpi.name)}»${q("kpi")}`, `покрытие K${q("kz")} ≥ ${kpi.K} % (z = ${kz}); уровень в худшей зоне P<sub>z</sub>${q("pz")} ≥ ${f(kpi.Pz)} дБм; SNR${q("snr")} ≥ ${kpi.SNR} дБ; TCP${q("tcp")} ≥ ${kpi.TCP} Мбит/с; Wi-Fi${q("std")} ≥ ${kpi.std}; WAN${q("wan")} ≥ ${f(kpi.wan)} Мбит/с`],
      [`Архитектура по дереву решений (Ш5)${q("arch")}`, a ? `<b>${esc(a.arch)}</b> — ${esc(NE.ARCH_NAME[a.arch])}: TCP<sub>z</sub> ${f(a.TCPz)} Мбит/с, K ${f(kOf(a, lv), 1)} %, P<sub>z</sub> ${f(a.Pz, 1)} дБм, кабель ${f(a.L)} м (эталонный узел${q("ref")})` : "нет — см. предупреждение"],
    ]));
    h.push("</details>");
    h.push(`<details><summary>Дерево архитектур (Ш5) и устойчивость решения</summary>`);
    h.push(table([`Архитектура${q("arch")}`, `Итог${q("tree")}`, `K${q("kz")}, %`, `P<sub>z</sub>${q("pz")}, дБм`, `TCP<sub>z</sub>${q("tcp")}, Мбит/с`, `C${q("c")}, Мбит/с`, `Кабель${q("cable")}, м`, `Не выполнено${q("kpi")}`], R.tree.map((t) => t.skip
      ? [esc(t.arch) + " — " + esc(NE.ARCH_NAME[t.arch]), "не рассматривается", "—", "—", "—", "—", "—", "—"]
      : [esc(t.arch) + " — " + esc(NE.ARCH_NAME[t.arch]), t.ok ? (t.cond ? "✔ условно" : "✔ проходит") : "✘ не проходит", f(kOf(t, lv), 1), f(t.Pz, 1), f(t.TCPz), f(t.C), f(t.L), t.fails.map(esc).join("; ") || "—"]), "", 'data-st-sort="0,1,2,3,4,5,6"'));
    h.push(`<p><small>Устойчивость${q("robust")} (площадь ±5 %, потери несущей стены ±2 дБ): ${R.robust.variants.map(([l, v]) => `${esc(l)} → ${esc(v ?? "нет")}`).join("; ") || "не проверялась"} — ${R.robust.stable ? "решение устойчиво" : "решение на границе"}.</small></p></details>`);
    h.push(`<details><summary>Требуемая скорость по устройствам (Ш3)</summary>`);
    h.push(table(["Устройство", `Шт.${q("n")}`, `Скорость b${q("b")}, Мбит/с`, `k<sub>одн</sub>${q("kodn")}`, `Вклад n·b·k<sub>одн</sub>, Мбит/с`], s3.rows.map((r) => [esc(r[0]), r[1], f(r[2], 1), f(r[3], 3), f(r[4], 2)])));
    h.push(`<p><small>${esc(s3.note)}${q("c")}. B<sub>треб</sub>${q("breq")} = (Σ + 6) × 1,25 = ${f(s3.B, 2)} Мбит/с.</small></p></details>`);
    h.push(`<details><summary>Все подходящие варианты (${R.rank.length}) — ранжирование по баллу S</summary>`);
    h.push(table(["№", "Модель", `Источник${q("src")}`, `Узлов${q("node")}`, `Архитектура${q("arch")}`, `TCP<sub>z</sub>${q("tcp")}`, `P<sub>z</sub>${q("pz")}`, `TCO 5 лет${q("tco")}`, `S${q("s")}`, `k1…k5${q("kk")}`], R.rank.map((x, i) =>
      [i + 1, esc(x.name) + (typeof R.planFor === "function" ? ` <button type="button" class="nc-pv-pick" data-uid="${uid}" data-pv="${esc(x.id)}" title="Показать на плане как «Свой выбор»">на план</button>` : ""), esc(x.src), x.n, esc(x.arch), f(x.TCPz), f(x.Pz, 1), rub(x.tco), f(x.S, 3), x.k.map((v) => f(v, 2)).join(" / ")]), "", 'data-st-fix="2" data-st-sort="0,1,2,3,4,5,6,7,8" data-st-sorted="8:desc"'));
    h.push(`<p><small>k1 — скорость, k2 — покрытие, k3 — проводная часть, k4 — функции, k5 — стоимость (И4, формула 10); веса AHP${q("ahp")} уровня «${esc(kpi.name)}». Сортировка — кнопки ↕ в заголовках столбцов.</small></p></details>`);
    h.push(`<details><summary>Исключённые модели (${R.excluded.length})</summary><ul>${R.excluded.map((x) => `<li>${esc(x.name)} <small>(${esc(x.src)})</small> — ${x.why.map(esc).join("; ")}</li>`).join("")}</ul></details>`);
    h.push(`<p class="nc-foot"><small>Каталог: ${R.counts.total} моделей${meta.kt !== undefined ? ` (парк К Телеком — ${meta.kt})` : ""}, данные на ${dmy(meta.updated)}; подошло ${R.counts.passed}, из парка ${R.counts.passed_kt}. ` +
      `Расчёт — ${esc(R.version)}; это прогноз по выбранному плану, итог проверяется замером «после» (Ш11)${q("passport")}.</small></p>`);
    return h.join("\n");
  }
  function roomAt(g, p) {
    for (const [name, , rs] of g.rooms) for (const [x0, y0, x1, y1] of rs) if (p[0] >= x0 && p[0] <= x1 && p[1] >= y0 && p[1] <= y1) return name;
    return "—";
  }

  const opt = (v, t, sel) => `<option value="${esc(v)}"${sel ? " selected" : ""}>${esc(t)}</option>`;
  const row = (code, label, ctl, hint = "") => `<label class="nc-row"><span><b class="nc-code">${code}</b> ${label}${hint ? ` <small>${hint}</small>` : ""}</span>${ctl}</label>`;
  const groupRow = (label, ctl, hint = "") => `<div class="nc-row nc-row-group"><span>${label}${hint ? ` <small>${hint}</small>` : ""}</span><div class="nc-group">${ctl}</div></div>`;
  function openPrintDetails(doc) { const closed = []; for (const d of doc.querySelectorAll("#nc-out details, #nc-gloss details")) if (!d.open) { d.open = true; closed.push(d); } return closed; }
  function restorePrintDetails(closed) { for (const d of closed) d.open = false; }
  root.NetCalcUI = { bindClients, planClients, clientTotal, defaults, toParams, userParams, render, planSvg, rssiColor, pick, pvDefault, pvButtons, pvLabel, planView, ownX, pvSwitch, formHtml: form, userListHtml, openPrintDetails, restorePrintDetails };
  if (typeof document === "undefined") return;

  // ---------------------------------------------------------------- страница
  const SRC = document.currentScript && document.currentScript.src;   // адрес calc.js — от него ищем ../data/*.json
  const getJson = (name) => root.SetiOfflineData?.[name] ?? fetch(new URL("../data/" + name, SRC || location.href)).then((r) => { if (!r.ok) throw new Error(name + ": " + r.status); return r.json(); });
  let projects=null,selectedPlan=null;
  let eng = null, meta = {}, users = [], lastR = null, ownPending = false, LAY = null;   // LAY — блок «Планировка» (layout-ui.js)
let flow = null, printClosed = [];
root.addEventListener("beforeprint", () => { printClosed = openPrintDetails(document); });
root.addEventListener("afterprint", () => { restorePrintDetails(printClosed); printClosed = []; });
  function form(plans) {
    const d = { ...defaults(), rooms: "", tariff: "", dev: Object.fromEntries(DEV_KEYS.map(k=>[k,""])) }, W = plans.WT, PL = NE.PLAN_OF;
    const lv = (n) => { const L = NE.LEVELS[n]; return `${L.name} — K ≥ ${L.K} %, TCP ≥ ${L.TCP} Мбит/с`; };
    return `<div class="project-host"></div><div class="nw-tools">
<div class="flow-modes" role="group" aria-label="Режим расчёта"><button type="button" id="flow-quick" aria-pressed="true">Быстрый</button><button type="button" id="flow-pro" aria-pressed="false">Профессиональный</button></div>
<button type="button" id="nw-help">Краткая методичка</button>
<button type="button" id="nw-import">Мои роутеры · JSON / XML</button>
</div>
<div class="flow-sample"><span id="flow-caption">Заполните данные своей квартиры или посмотрите готовый пример.</span> <button type="button" id="flow-demo">Попробовать на примере</button></div>
<div id="flow-progress" aria-live="polite"></div><nav class="nw-steps" aria-label="Разделы расчёта"></nav>
<div id="nc-err" class="nc-err" role="alert" aria-live="assertive" tabindex="-1"></div>
<form id="nc-form" novalidate onsubmit="return false" aria-describedby="nc-err">
<fieldset id="nw-1"><legend>Квартира и планировка${q("codes")}</legend>
${row("A3", "Число комнат" + q("cls"), `<select name="rooms"><option value="">Выберите число комнат</option>${[0, 1, 2, 3, 4, 5].map((n) => opt(n, n ? n : "студия", String(n) === d.rooms)).join("")}</select>`)}
${row("A2", "Общая площадь, м²" + q("k"), `<input name="area" type="number" min="15" max="300" step="0.1" placeholder="Например, 54">`, "от 15 до 300 м²")}
${row("A4", "Тип планировки" + q("code"), `<select name="cls">${opt("", "авто — по числу комнат и площади", true)}${Object.keys(PL).map((c) => opt(c, `${c} — ${plans.plans[PL[c]].title} (${PL[c]})`)).join("")}</select>`)}
${row("A1", "Тип дома" + q("code"), `<select name="constr">${opt("", "как в типовом плане", true)}${[["П", "П — панельный"], ["М", "М — монолитный"], ["К", "К — кирпичный"], ["С", "С — смешанный"]].map(([v, t]) => opt(v, t)).join("")}</select>`)}
${row("B1", "Потери несущей стены на 5 ГГц, дБ" + q("lw1"), `<input name="L_W1" type="number" min="1" max="40" step="0.5" placeholder="по типу дома">`, `пусто — ж/б ${W.W1[1]} дБ, кирпич ${W.W1k[1]} дБ`)}
<div id="nc-lay" class="nc-lay"></div>
</fieldset>
<fieldset id="nw-2"><legend>Ввод провайдера и кабель (C, D)</legend>
${row("C2", "Тариф, Мбит/с" + q("tariff"), `<input name="tariff" type="number" min="10" max="10000" step="10" value="${d.tariff}">`)}
${row("C3", "Место ввода кабеля", `<select name="entry_at">${opt("прихожая", "прихожая", true)}${opt("центр", "центр квартиры")}</select>`)}
${row("C4", "Нужно IPTV" + q("func"), `<input name="iptv" type="checkbox">`)}
${row("D3", "Можно проложить кабель" + q("cable"), `<select name="cable_ok">${opt("1", "да (плинтус, кабель-канал)", true)}${opt("", "нет")}</select>`)}
${row("D4", "Тест Powerline между точками, Мбит/с" + q("pl"), `<input name="pl_mbps" type="number" min="1" max="2500" placeholder="не проводился">`, "если кабель нельзя")}
${row("D5", "Стоимость адаптеров Powerline и патч-кордов, ₽" + q("pl"), `<input name="pl_cost" type="number" min="0" max="10000000" placeholder="цена неизвестна">`, "за весь комплект, 0 — уже есть")}
</fieldset>
<fieldset id="nw-3"><legend>Радиообстановка (E)</legend>
${row("E2", "Свободны каналы 36–64 (5 ГГц)" + q("ch"), `<select name="air160"><option value="unknown">Не знаю — принять 80 МГц</option>${opt("1", "да — на премиальном уровне 160 МГц")}${opt("", "нет — 80 МГц")}</select>`, "по анализатору Wi-Fi")}
</fieldset>
<fieldset id="nw-4"><legend>Пользователи и устройства (F)</legend>
<p class="nc-sub"><b class="nc-code">F1</b> Устройства, одновременно в сети, шт.${q("n")} <small>справа — скорость b${q("b")} и коэффициент одновременности k<sub>одн</sub>${q("kodn")}; из них считается B<sub>треб</sub>${q("breq")}</small></p>
<p id="plan-clients" class="nc-sub" role="status" hidden></p>
${DEV_KEYS.map((k) => row("", esc(NE.DEV[k][0]), `<input name="dev_${k}" type="number" min="0" max="200" step="1" value="${d.dev[k]}">`, `${f(NE.DEV[k][1], 1)} Мбит/с, k<sub>одн</sub> ${f(NE.DEV[k][2], 3)}`)).join("\n")}
${row("F2", "Есть клиенты Wi-Fi 6E/7 и нужен диапазон 6 ГГц" + q("ghz6"), `<input name="need6" type="checkbox">`)}
${row("F4", "Нужен VPN на роутере (удалённая работа)" + q("func"), `<input name="vpn" type="checkbox">`)}
</fieldset>
<fieldset id="nw-5"><legend>Требования и ограничения (G)</legend>
${row("G1", "Уровень обслуживания" + q("level") + q("kpi"), `<select name="level">${[1, 2, 3].map((n) => opt(n, lv(n), String(n) === d.level)).join("")}</select>`)}
${row("G2", "Бюджет на оборудование и монтаж, ₽" + q("capex"), `<input name="budget" type="number" min="1" step="100" placeholder="без ограничения">`)}
<details id="nc-own"><summary><b class="nc-code">G3</b> Мои роутеры · ввод вручную, JSON и XML</summary>
<div class="nc-own">
<div class="router-io"></div>
<p class="nc-sub"><small>Своё оборудование${q("own")}: обязательные поля отмечены *; незаполненные параметры принимаются по классу скорости (оценка${q("est")}).</small></p>
${row("", "Название *", `<input name="u_name" type="text" maxlength="80" placeholder="например, TP-Link Archer AX55">`)}
${row("", "Тип *", `<select name="u_type">${USER_TYPES.map((t, i) => opt(t, t, !i)).join("")}</select>`)}
${row("", "Стандарт Wi-Fi *" + q("std"), `<select name="u_std">${["4", "5", "6", "6E", "7"].map((s) => opt(s, "Wi-Fi " + s, s === "6")).join("")}</select>`)}
${groupRow("Диапазоны *", BANDS.map((b) => `<label class="nc-chk"><input type="checkbox" name="u_band" value="${b}" aria-label="Диапазон ${b} ГГц"${b !== "6" ? " checked" : ""}> ${b} ГГц</label>`).join(" "))}
${row("", "WAN, Мбит/с *" + q("wan"), `<select name="u_wan">${[100, 1000, 2500, 5000, 10000].map((w) => opt(w, w, w === 1000)).join("")}</select>`)}
${row("", "LAN, шт *" + q("lan"), `<input name="u_lan" type="number" min="0" max="16" value="4">`)}
${row("", "Класс скорости" + q("scls"), `<select name="u_cls">${opt("", "не знаю — по стандарту", true)}${Object.keys(NE.CLASS_DEF).map((c) => opt(c, c)).join("")}</select>`)}
${groupRow("ЭИИМ 2,4 / 5 / 6 ГГц, дБм" + q("eirp"), BANDS.map((b) => `<label class="nc-eirp">${b} ГГц <input name="u_e${b}" type="number" min="0" max="36" step="0.5" class="nc-s" placeholder="${b}" aria-label="ЭИИМ ${b} ГГц, дБм"></label>`).join(" "), "из datasheet; пусто — по умолчанию")}
${row("", "Mesh-протокол" + q("mesh"), `<select name="u_mesh">${opt("", "не знаю / нет", true)}${MESH.map((m) => opt(m, m)).join("")}</select>`, "без Mesh считается только один узел")}
${row("", "Узлов в комплекте", `<input name="u_u" type="number" min="1" max="6" value="1">`)}
${row("", "Цена комплекта, ₽" + q("est"), `<input name="u_price" type="number" min="0" step="100" placeholder="медиана рынка по классу">`)}
${row("", "Уже куплено (первый узел есть)" + q("capex"), `<input name="u_owned" type="checkbox" checked>`)}
<p><button type="button" id="nc-uadd" class="md-button">Добавить в расчёт</button> <span id="nc-umsg" class="nc-err" role="status" aria-live="polite"></span></p>
<ul id="nc-ulist"></ul>
</div></details>
</fieldset>
<div class="flow-foot"><button type="button" id="flow-back">← Назад</button><button type="button" id="flow-next">Продолжить →</button><button id="nc-run" class="md-button md-button--primary" type="submit">Рассчитать</button> <a id="nc-json" href="#" hidden>Скачать расчёт (JSON)</a></div>
</form>
<div id="nc-out"></div>`;
  }
  function readForm(fe) {
    const v = (n) => fe.elements[n].value, c = (n) => fe.elements[n].checked;
    const fm = { rooms: v("rooms"), area: v("area"), cls: v("cls"), constr: v("constr"), L_W1: v("L_W1"), tariff: v("tariff"), entry_at: v("entry_at"),
      iptv: c("iptv"), cable_ok: !!v("cable_ok"), pl_mbps: v("pl_mbps"), pl_cost: v("pl_cost"), air160: v("air160")==="1", need6: c("need6"), vpn: c("vpn"), level: v("level"),
      budget: v("budget"), dev: {}, user: users, plan: LAY ? LAY.value() : null, planErr: LAY ? LAY.errors() : [] };
    for (const k of DEV_KEYS) fm.dev[k] = v("dev_" + k);
    return fm;
  }
  function readUser(fe) {
    const v = (n) => fe.elements[n].value;
    return { name: v("u_name"), type: v("u_type"), std: v("u_std"), bands: [...fe.querySelectorAll('[name="u_band"]:checked')].map((x) => x.value),
      wan: v("u_wan"), lan: v("u_lan"), cls: v("u_cls"), eirp: Object.fromEntries(BANDS.map((b) => [b, v("u_e" + b)])), mesh: v("u_mesh"),
      u: v("u_u"), price: v("u_price"), owned: fe.elements.u_owned.checked };
  }
  function userListHtml(list) {
    return list.map((u, i) => `<li>${esc(u.name)} — ${esc(u.type)}, Wi-Fi ${esc(u.std)}, ${u.bands.map(esc).join(" / ")} ГГц, WAN ${esc(u.wan)}` +
      `${u.owned ? ", уже есть" : ""} <button type="button" class="nc-del" data-i="${i}" title="Убрать" aria-label="Убрать ${esc(u.name)}">✕</button></li>`).join("");
  }
  function showUsers(el) { el.querySelector("#nc-ulist").innerHTML = userListHtml(users); }
  // o.pick — сразу показать на плане вариант с этим id («Свой выбор»); o.scroll: "res" (по умолчанию), "pv" — к плану, "" — не прокручивать
  function wizard(el,fe) {
    const get=id=>el.querySelector("#"+id), field=k=>fe.elements[k];
    const titles=["","Квартира","Подключение","Эфир","Устройства","Бюджет"];
    const nav=el.querySelector(".nw-steps"), errors=get("nc-err"), progress=get("flow-progress");
    const advanced=["L_W1","pl_mbps","pl_cost","need6","vpn"];
    let current=1, pro=false, example=false;
    const steps=()=>pro?[1,2,3,4,5]:[1,2,4,5];
    function go(number,professional=pro,scroll=true) {
      pro=professional;
      current=number===3&&!pro?2:number;
      const path=steps(), pos=path.indexOf(current);
      get("flow-quick").setAttribute("aria-pressed",String(!pro));
      get("flow-pro").setAttribute("aria-pressed",String(pro));
      for(let i=1;i<=5;i++)get("nw-"+i).hidden=i!==current;
      for(const key of advanced) {
        const input=field(key);
        input.closest(".nc-row").hidden=!pro && !(input.type==="checkbox"?input.checked:input.value);
      }
      get("nc-own").hidden=!pro&&!users.length;
      progress.textContent=`Шаг ${pos+1} из ${path.length} · ${titles[current]}`;
      nav.innerHTML=path.map((n,i)=>`<button type="button" data-step="${n}" ${n===current?'aria-current="step"':""}><b>${i+1}</b>${titles[n]}</button>`).join("");
      get("flow-back").hidden=pos===0;
      get("flow-next").hidden=current===5;
      get("nc-run").hidden=current!==5;
      if(scroll){progress.tabIndex=-1;progress.focus({preventScroll:true});progress.scrollIntoView({block:"start"});}
    }
    function clear(){
      errors.replaceChildren();
      fe.querySelectorAll(".flow-error").forEach(e=>e.remove());
      fe.querySelectorAll("[data-flow-invalid]").forEach(e=>{
        e.removeAttribute("aria-invalid");e.removeAttribute("aria-describedby");delete e.dataset.flowInvalid;
      });
    }
    function validate(values,step=0){
      clear();
      const list=[];
      function add(k,msg){
        const input=field(k), n=+input.closest("fieldset[id^=nw-]").id.slice(3);
        if(step&&step!==n||list.some(e=>e.input===input))return;
        list.push({input,n,k,msg});
      }
      if(!values.plan&&!values.rooms)add("rooms","Выберите число комнат или студию");
      if(!values.area&&!values.plan)add("area","Укажите площадь от 15 до 300 м²");
      const map={A2:"area",A3:"rooms",B1:"L_W1",C2:"tariff",D4:"pl_mbps",D5:"pl_cost",G2:"budget"};
      for(const msg of toParams(values).err){
        const key=map[msg.slice(0,2)];
        if(key)add(key,msg);
        if(msg.startsWith("F1"))add("dev_"+(DEV_KEYS.find(k=>msg.includes("«"+NE.DEV[k][0]+"»"))||"tv"),msg);
      }
      for(const k of [...Object.values(map),...DEV_KEYS.map(k=>"dev_"+k)])
        if(field(k).validity?.badInput)add(k,"Введите число");
      if(!list.length)return true;
      list.sort((a,b)=>a.n-b.n);
      const jump=({input,n,k})=>{
        go(n,pro||advanced.includes(k),false);
        input.focus({preventScroll:true});input.scrollIntoView({block:"center"});
      };
      errors.textContent="Проверьте поля";
      for(const item of list){
        const {input,k,n,msg}=item;
        const btn=document.createElement("button");
        btn.type="button";btn.dataset.errorFor=k;btn.textContent=titles[n]+" · "+msg;btn.onclick=()=>jump(item);
        errors.append(btn);
        const info=document.createElement("div");info.className="flow-error";info.id="flow-"+k;info.textContent=msg;
        input.closest(".nc-row").after(info);
        input.dataset.flowInvalid="1";input.setAttribute("aria-invalid","true");input.setAttribute("aria-describedby",info.id);
      }
      jump(list[0]);return false;
    }
    function advance(){
      if(current===5)return false;
      if(validate(readForm(fe),current))go(steps()[steps().indexOf(current)+1]);
      return true;
    }
    get("flow-back").onclick=()=>go(steps()[steps().indexOf(current)-1]);
    get("flow-next").onclick=advance;
    get("flow-quick").onclick=()=>go(current,false,false);
    get("flow-pro").onclick=()=>go(current,true,false);
    nav.onclick=e=>{const b=e.target.closest("[data-step]");if(b)go(+b.dataset.step);};
    fe.addEventListener("input",e=>{
      if(e.target.dataset.flowInvalid){
        const input=e.target;get("flow-"+input.name)?.remove();
        input.removeAttribute("aria-invalid");input.removeAttribute("aria-describedby");delete input.dataset.flowInvalid;
        errors.querySelector('[data-error-for="'+input.name+'"]')?.remove();
        if(!errors.querySelector("button"))errors.replaceChildren();
      }
    });
    get("flow-demo").onclick=()=>{
      if(LAY?.value()||users.length){get("flow-caption").textContent="Для чистого примера откройте калькулятор в новой вкладке без своего плана и моделей.";return;}
      if(([...fe.elements].some(e=>e.matches("select,input") && !e.closest("#nc-own, #nc-lay") && (e.type==="checkbox"?e.checked:e.tagName==="SELECT"?e.selectedIndex!==Math.max(0,[...e.options].findIndex(o=>o.defaultSelected)):e.value!==e.defaultValue)))&&!root.confirm("Заменить параметры формы учебным примером?"))return;
      const d=defaults();
      const data={...d,area:"55.1",air160:"unknown",cable_ok:"1",...Object.fromEntries(DEV_KEYS.map(k=>["dev_"+k,d.dev[k]]))};
      for(const [k,v] of Object.entries(data)){
        const input=field(k);if(!input||typeof v==="object"&&v!==null)continue;
        if(input.type==="checkbox")input.checked=!!v;else input.value=v??"";
        input.dispatchEvent(new Event("change",{bubbles:true}));
      }
      example=true;
      get("flow-caption").textContent="Учебный пример · исходные параметры можно изменить.";
      go(5,pro,false);run(el);
    };
    go(1,false,false);
    function assumptions(v){
      return [example?"На основе учебного примера":"Предварительный расчёт",
        !v.plan&&!v.cls?"типовая планировка по площади и комнатам":"",
        !v.constr?"конструкции по шаблону":"",!v.L_W1?"потери стен оценочные":"",
        field("air160").value==="unknown"?"эфир не проверен, до 80 МГц":v.air160?"каналы 36–64 свободны":"до 80 МГц",
        v.cable_ok?"прокладка кабеля возможна":"без прокладки кабеля",
        !v.budget?"бюджет не ограничен":""].filter(Boolean).join(" · ");
    }
    return {go,advance,validate,assumptions,state:()=>({current,pro,example}),restore(data){
      clear(); example=data.example===true;
      get("flow-caption").textContent=example?"На основе учебного примера":"Проект восстановлен. Проверьте параметры перед расчётом.";
      go([1,2,3,4,5].includes(data.current)?data.current:1,data.pro===true,false);
    }};
  }
  function run(el, o = {}) {
    const fe = el.querySelector("#nc-form"), out = el.querySelector("#nc-out"), er = el.querySelector("#nc-err"), dl = el.querySelector("#nc-json");
    const values = readForm(fe);
    if (flow && !flow.validate(values)) { el.querySelector("#nc-json").hidden=true; return null; }
    const { p, err } = toParams(values);
    er.innerHTML = err.map(esc).join("<br>");
    if (err.length) { out.innerHTML = ""; dl.hidden = true; lastR = null; er.focus(); return null; }
    try { lastR = eng.calc(p); } catch (e) { er.textContent = "Ошибка расчёта: " + e.message; er.focus(); out.innerHTML = ""; dl.hidden = true; lastR = null; return null; }
    out.innerHTML = render(lastR, {...meta, assumptions:flow?.assumptions(values)});
    dl.hidden = false;
    selectedPlan=lastR.input.plan?.manualNetwork?pick(lastR,"@manual","manual"):pvDefault(lastR);
    projects?.result(out,lastR);
    if (LAY) LAY.ran();
    const box = out.querySelector(".nc-pv"), uid = box ? box.id.slice(6) : null;
    const s = o.pick && uid ? pick(lastR, o.pick, "own") : null;
    if (s) pvShow(uid, s);
    const sc = o.scroll === undefined ? "res" : o.scroll, to = sc === "pv" && uid ? out.querySelector("#nc-pvh-" + uid) : sc ? out.querySelector("#nc-res") : null;
    if (to) to.focus?.({preventScroll:true});
    if (to) to.scrollIntoView({ behavior: "smooth", block: "start" });
    return { s };
  }
  // переключатель вариантов на плане: перерисовать план и Ш6–Ш8, Ш12; обновить кнопки, списки «Свой выбор» и строку таблицы
  function pvShow(uid, s, o = {}) {
    const box = document.getElementById("nc-pv-" + uid);
    if (!box || !s || !lastR) return;
    selectedPlan=s;
    box.querySelector(".nc-pv-out").innerHTML = planView(lastR, s);
    box.querySelectorAll(".nc-pv-b").forEach((b) => {
      const own = b.dataset.m === "own";
      b.setAttribute("aria-pressed", String(own ? s.m === "own" : b.dataset.pv === s.key));
      if (own && s.m === "own") { b.dataset.pv = s.key; b.querySelector("small").textContent = `${s.x.name} × ${s.x.n}`; }
    });
    if (s.m === "own") {
      document.querySelectorAll(`.nc-pv-sel[data-uid="${uid}"]`).forEach((x) => { x.value = s.key; });
      const tr = document.getElementById("nc-own-" + uid);
      if (tr) { const c = ownX(lastR, s, uid); tr.querySelector(".nc-own-x").innerHTML = c[0]; for (let i = 1; i < c.length; i++) if (tr.cells[i + 1]) tr.cells[i + 1].innerHTML = c[i]; }
    }
    if (o.scroll) { const hd = document.getElementById("nc-pvh-" + uid); if (hd) hd.scrollIntoView({ behavior: "smooth", block: "start" }); }
  }
  const closeFull = () => (root.NetTables && root.NetTables.isOpen() ? root.NetTables.close() : Promise.resolve());
  function ownForm() {   // «Своё оборудование…» из списка «Свой выбор»: раскрыть G3; после «Добавить в расчёт» — пересчёт и показ на плане
    const d = document.getElementById("nc-own"); if (!d) return;
    ownPending = true;
    closeFull().then(() => {
      flow?.go(5,true,false); d.open = true;
      d.scrollIntoView({ behavior: "smooth", block: "start" });
      const n = d.querySelector('[name="u_name"]'); if (n) n.focus({ preventScroll: true });
    });
  }
  async function init() {
    const el = document.getElementById("netcalc"); if (!el) return;
    el.innerHTML = "<p>Загрузка данных калькулятора…</p>";
    let plans, cat;
    try { [plans, cat] = await Promise.all([getJson("plans.json"), getJson("equipment.json")]); }
    catch (e) { el.innerHTML = `<p class="nc-err">Не удалось загрузить данные калькулятора (${esc(e.message)}). Обновите страницу.</p>`; return; }
    const items = (cat.items || []).filter((i) => i && i.name && isNum(i.std) && isNum(i.price) && Array.isArray(i.bands));
    if (!items.length) { el.innerHTML = `<p class="nc-err">Данные об оборудовании в устаревшем формате — обновите страницу (Ctrl+F5).</p>`; return; }
    root.Engineering?.init(items);
    eng = NE.create({ plans, catalog: { items } });
    meta = { updated: cat.updated, kt: items.filter((i) => i.src === "К Телеком").length };
    el.innerHTML = form(plans);
    const fe = el.querySelector("#nc-form");
    // данные формы изменены после расчёта — предупредить, что результат устарел (пересчёт — по кнопке)
    const stale = () => { el.querySelector("#nc-json").hidden = true; const out = el.querySelector("#nc-out"); if (!lastR || out.querySelector(".nc-stale")) return;
      out.insertAdjacentHTML("afterbegin", `<div class="admonition warning nc-stale" role="status"><p>Данные формы изменены — результат ниже устарел. <button type="button" class="nc-lay-b nc-rerun">Пересчитать</button></p></div>`); };
    const {manual, syncClients} = bindClients(el, fe, () => LAY?.value());
    LAY = root.NetLayout && root.NetLayout.mount ? root.NetLayout.mount(el.querySelector("#nc-lay"), { plans, form: fe, eng, hasResult: () => !!lastR, run: () => run(el), onChange: () => { syncClients(); stale(); } }) : null;
    if (document.createElement) flow = wizard(el, fe);
    el.querySelector("#nw-import").addEventListener("click",()=>{
      flow?.go(5,true); const own=el.querySelector("#nc-own");own.open=true;
      own.scrollIntoView({block:"start"});own.querySelector("summary").focus({preventScroll:true});
    });
    if(document.createElement){
      root.RouterIO?.mount(el.querySelector(".router-io"),{
        getUsers:()=>users.slice(),validate:u=>eng.userItem(userParams(u),0),
        add:list=>{
          if(!Array.isArray(list)||!list.length||users.length+list.length>5)throw Error("Можно сравнить до пяти своих моделей.");
          list.forEach((u,i)=>eng.userItem(userParams(u),users.length+i));
          users.push(...list);showUsers(el);stale();
        }
      });
      projects=root.WifiProjects?.mount(el,fe,{
        get:()=>({manualClients:{...manual},flow:flow.state(),layout:LAY.project(),routers:users.length?JSON.parse(root.RouterIO.serialize(users,"json")):null,
          selection:!el.querySelector("#nc-json").hidden&&selectedPlan?{key:selectedPlan.key,m:selectedPlan.m}:null}),
        prepare:data=>{
          const list=data.routers?root.RouterIO.parse(JSON.stringify(data.routers),"json",{validate:u=>eng.userItem(userParams(u),0)}):[];
          const restore=LAY.prepareProject(data.layout);
          return ()=>{
            restore();syncClients(data.manualClients ?? null);users=list;showUsers(el);ownPending=false;
            flow.restore(data.flow);lastR=selectedPlan=null;el.querySelector("#nc-out").replaceChildren();el.querySelector("#nc-json").hidden=true;
            const key=data.selection?.key,mode=data.selection?.m;
            if(key&&typeof key==="string"&&[...Object.keys(PV)].includes(mode)&&run(el,{scroll:""})){
              const box=el.querySelector(".nc-pv");
              if(box)pvShow(box.id.slice(6),pick(lastR,key,mode));
            }
          };
        },
        current:()=>{
          if(!lastR||el.querySelector("#nc-json").hidden)throw Error("Сначала пересчитайте проект.");
          return {R:lastR,s:selectedPlan,assumptions:flow.assumptions(readForm(fe)),view:planView(lastR,selectedPlan),date:meta.updated};
        }
      });
      root.QuickGuide?.mount(el.querySelector("#nw-help"),fe);
      function route(){
        if(location.hash==="#planner"){
          flow.go(1,false,false);
          const btn=el.querySelector("[data-studio-open]");
          if(btn && !document.querySelector("dialog.rs[open]"))btn.click();
        }else if(location.hash==="#models")el.querySelector("#nw-import").click();
      }
      root.addEventListener("hashchange",route);
      route();
    }
    const chg = (ev) => { if (!ev.target.closest("#nc-own, #nc-lay")) stale(); };
    fe.addEventListener("input", chg); fe.addEventListener("change", chg);
    el.querySelector("#nc-out").addEventListener("click", (ev) => { if (ev.target.closest(".nc-rerun")) run(el);
      if(ev.target.closest("[data-estimate]")){
        if(el.querySelector("#nc-json").hidden){alert("Пересчитайте проект перед экспортом.");return}
        root.exportEstimate(lastR);
      } });
    fe.addEventListener("submit", (ev) => { ev.preventDefault(); if (!flow?.advance()) run(el); });
    el.querySelector("#nc-uadd").addEventListener("click", () => {
      const msg = el.querySelector("#nc-umsg"), u = readUser(fe);
      try { eng.userItem(userParams(u), users.length); } catch (e) { msg.textContent = e.message; return; }
      if (users.length >= 5) { msg.textContent = "не больше 5 моделей"; return; }
      users.push(u); fe.elements.u_name.value = ""; showUsers(el);
      const pend = ownPending, say = (t, ok) => { msg.textContent = t; msg.className = ok ? "nc-ok" : "nc-err"; };
      ownPending = false;
      if (!lastR) { say("добавлено — учтётся при расчёте", true); return; }
      const r = run(el, { pick: "U" + users.length, scroll: pend ? "pv" : "" });   // id своего оборудования в движке — U1…U5 по порядку списка
      if (!r) say("исправьте ошибки в форме и нажмите «Рассчитать»", false);
      else if (r.s) say("добавлено и показано на плане — «Свой выбор»", true);
      else say("добавлено, но не подходит по KPI — см. «Своё оборудование не подошло» в результате", false);
    });
    el.querySelector("#nc-ulist").addEventListener("click", (ev) => {
      const b = ev.target.closest(".nc-del"); if (!b) return; users.splice(+b.dataset.i, 1); showUsers(el);
      if (lastR) run(el, { scroll: "" });
    });
    el.querySelector("#nc-json").addEventListener("click", (ev) => {
      ev.preventDefault(); if (!lastR || ev.currentTarget.hidden) return;
      const { map, ...R } = lastR;
      if (R.kt && R.kt.plan) R.kt = { ...R.kt, plan: { ...R.kt.plan, map: undefined } };   // карта покрытия в JSON не нужна
      const url = URL.createObjectURL(new Blob([JSON.stringify(R, null, 1)], { type: "application/json" }));
      const a = document.createElement("a"); a.href = url; a.download = `raschet_${R.sh2.own ? R.sh2.code.replace(/-\*-|\*/g, (m) => (m.length > 1 ? "-" : "")) + "_svoy" : R.sh2.code}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
  }
  // «Аналоги ▾», переключатель вариантов и «на план» — и на странице, и в окне «На весь экран» (таблица переносится туда); ссылка на G3 раскрывает блок
  document.addEventListener("change", (ev) => {
    const sel = ev.target.closest && ev.target.closest(".nc-pv-sel");
    if (!sel || !lastR) return;
    const uid = sel.dataset.uid, v = sel.value;
    if (v === "+own") {
      const ob = document.querySelector(`#nc-pv-${uid} .nc-pv-b[data-m="own"]`);
      sel.value = ob && ob.dataset.pv ? ob.dataset.pv : "";
      ownForm();
      return;
    }
    if (v) pvShow(uid, pick(lastR, v, "own"));
  });
  document.addEventListener("click", (ev) => {
    const t = ev.target.closest ? ev.target : null;
    const choice=t?.closest?.("[data-choice]");
    if(choice){
      const id=choice.dataset.uid, b=document.querySelector(`#nc-pv-${id} .nc-pv-b[data-m="${choice.dataset.choice}"]`);
      if(b){b.click(); b.focus({preventScroll:true}); b.scrollIntoView({block:"center"});}
      return;
    }
    const pb = t && t.closest(".nc-pv-b");
    if (pb && lastR) {
      const uid = pb.dataset.uid;
      if (pb.dataset.m !== "own") { pvShow(uid, pick(lastR, pb.dataset.pv, pb.dataset.m)); return; }
      const box = document.getElementById("nc-pv-" + uid), sel = box && box.querySelector(".nc-pv-sel"), k = pb.dataset.pv || (sel && sel.value);
      if (k && k !== "+own") { pvShow(uid, pick(lastR, k, "own")); return; }
      if (sel) { sel.focus(); try { sel.showPicker(); } catch (e) { /* список откроется по клавише или касанию */ } }
      return;
    }
    const pk = t && t.closest(".nc-pv-pick");
    if (pk && lastR) { const s = pick(lastR, pk.dataset.pv, "own"); if (s) closeFull().then(() => pvShow(pk.dataset.uid, s, { scroll: true })); return; }
    const go = t && t.closest(".nc-pv-go");
    if (go) { ev.preventDefault(); const uid = go.getAttribute("href").slice(8); closeFull().then(() => { const hd = document.getElementById("nc-pvh-" + uid); if (hd) hd.scrollIntoView({ behavior: "smooth", block: "start" }); }); return; }
    const b = ev.target.closest && ev.target.closest(".nc-an-b");
    if (b) {
      const r = document.getElementById(b.getAttribute("aria-controls")); if (!r) return;
      const open = r.hidden; r.hidden = !open;
      b.setAttribute("aria-expanded", String(open));
      return;
    }
    const a = ev.target.closest && ev.target.closest('a[href="#nc-own"]');
    if (a) { const d = document.getElementById("nc-own"); if (d) { flow?.go(5,true,false); d.open = true; } }
  });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})(typeof window !== "undefined" ? window : globalThis);
