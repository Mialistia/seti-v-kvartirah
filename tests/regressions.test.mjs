import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import "../docs/assets/js/engine.js";
import "../docs/assets/js/glossary.js";
import "../docs/assets/js/plan.js";
import "../docs/assets/js/layout.js";
import "../docs/assets/js/calc.js";

const read = p => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const plans = read("../docs/assets/data/plans.json");
const catalog = read("./fixtures/equipment_i4.json");
const eng = NetEngine.create({plans, catalog});
const UI = NetCalcUI;
const heavy = {cls:"К3", level:2, tariff:500, dev:{tv:2, console:1, laptop:2, phone:3, pc:1, iot:8}};
const pl = {cls:"К4", level:2, tariff:500, cable_ok:false, pl_mbps:500, dev:{tv:2, console:1, laptop:3, phone:4, pc:1, iot:10}};

test("К3 — после отказа по ёмкости радиосети проверяем кабель у той же модели", () => {
  const r = eng.calc(heavy);
  const a = r.tree.find(t => t.arch === "В-радио");
  assert.equal(r.sh3.Beff, 413.8);
  assert.equal(a.C, 392);
  assert.ok(!a.ok && r.tree.find(t=>t.arch === "В-кабель").ok);
  assert.equal(r.kt.fb, false);
  assert.deepEqual([r.kt.best.name, r.kt.best.arch, r.kt.best.L, r.kt.best.C], ["Mercusys MR1500X","В-кабель",7,660]);
  assert.doesNotMatch(UI.render(r), /нет модели стандарта Wi-Fi 6/);
  const small = eng.calc({...heavy, budget:12000});
  assert.ok(small.rank.every(x=>small.planFor(x.id).card.capex <= 12000));
  assert.ok(!small.rank.some(x=>x.id===1));
});

test("Powerline — монтаж, цена, порог теста и бюджет", () => {
  const r=eng.calc(pl), opt=r.rec.opt;
  assert.equal(opt.arch,"В-PL");
  assert.equal(opt.L,0);
  assert.deepEqual(r.sh8,[]);
  assert.deepEqual(opt.cable,[0,0]);
  assert.equal(opt.capex, 4400*2+2500);
  assert.equal(opt.tco, 13880);
  assert.equal(opt.incomplete,true);
  assert.match(r.sh7.join(" "),/Powerline/);
  assert.doesNotMatch(r.sh7.join(" "),/кабельный backhaul/);
  assert.match(UI.planView(r,UI.pvDefault(r)),/Смета неполная/);
  assert.match(UI.planSvg(r,opt),/#6a1b9a/);
  for (const q of [{budget:15000},{pl_mbps:null},{pl_mbps:490}]) {
    const fail=eng.calc({...pl,...q});
    assert.ok(!fail.rec.opt);
    assert.ok(!fail.kt.best || fail.kt.fb);
  }
  assert.match(eng.calc({...pl, budget:15000}).kt.why,/D5/);
  assert.match(eng.calc({...pl, pl_mbps:490}).kt.why,/Powerline 490/);
  assert.equal(eng.calc({...pl, pl_cost:0}).rec.opt.incomplete,false);
  const withCost = eng.calc({...pl, pl_cost:2500, budget:13800}).rec.opt;
  assert.equal(withCost.capex,13800);
  assert.equal(withCost.tco,16380);
  assert.ok(!eng.calc({...pl,pl_cost:2500,budget:13799}).rank.some(x=>x.id===1));
  assert.equal(UI.toParams({...UI.defaults(), pl_cost:"0"}).p.pl_cost,0);
  assert.ok(UI.toParams({...UI.defaults(), pl_cost:"-5"}).err.length);
});

test("S1–S5 — E2 ограничивает все частотные планы, включая запасной вариант", () => {
  for (const c of read("./fixtures/cases_i4_spec.json").cases.slice(0,5)) {
    assert.equal(c.input.air160,false);
    const r=eng.calc(c.input);
    for(const id of [...r.rank.map(x=>x.id), ...(r.kt.fb ? ["fb"] : [])]) {
      const {card, plan}=r.planFor(id);
      assert.ok(card.width<=80);
      assert.ok(plan.sh7[1].startsWith("5 ГГц: "+card.width+" МГц"));
      assert.doesNotMatch(plan.sh7[1],/160 МГц/);
    }
    if(c.id==="S1") {
      assert.equal(r.rec.opt.TCPz,721);
      assert.match(r.sh7[1],/80 МГц/);
      assert.match(eng.calc({...c.input,air160:true}).sh7[1],/160 МГц/);
    }
  }
});

test("При смене ЭИИМ на 5 дБ карта и паспорт изменяются одинаково", () => {
  const user = power => ({name:"Проверка "+power,type:"Mesh-система",std:6,bands:["2,4","5"],wan:1000,lan:4,
    cls:"AX3000",eirp:{"5":power},mesh:"EasyMesh",u:2,price:9000,owned:true});
  const r=eng.calc({cls:"К1",level:1,dev:{tv:1},user:[user(18),user(23)]});
  eng.calc({cls:"К4",level:3,d_eirp:-3,air160:false});
  const [a,b]=["U1","U2"].map(k=>r.planFor(k).plan);
  assert.deepEqual(a.sh6.aps,b.sh6.aps);
  assert.ok(a.sh12.points.length && a.map.pts.length);
  for(const [i,p] of a.sh12.points.entries()) assert.ok(Math.abs(b.sh12.points[i].P-p.P-5)<0.001);
  for(const [i,p] of a.map.pts.entries()) assert.ok(Math.abs(b.map.pts[i][2]-p[2]-5)<0.001);
});
