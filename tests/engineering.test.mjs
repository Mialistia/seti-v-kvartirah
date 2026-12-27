import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
for(const k of ["engine","glossary","plan","layout","rooms","engineering","room-network","room-netview","room-result","estimate","calc"])await import("../docs/assets/js/"+k+".js");
const read=n=>JSON.parse(fs.readFileSync(new URL("../docs/assets/data/"+n+".json",import.meta.url)));
const plans=read("plans"),catalog=read("equipment"),eng=NetEngine.create({plans,catalog});
const E=Engineering,M=RoomModel,N=RoomNetwork;
NetLayout.init(plans);E.init(catalog.items);
function example(){
 const s=M.empty();s.rooms.push(M.room("living",1,0,0,300,400),M.room("bed",2,300,0,300,400));
 s.network=N.add(s,"router",100,100);
 s.network=N.add(s,"switch",200,100);
 s.network=N.add(s,"ap",400,100);
 s.network=s.network.map((d,i)=>({...d,model:["cat68","sg5","610"][i],uplink:i?s.network[i-1].id:"entry",powered:true,route:[],feed:i===2?"poe":""}));
 return M.validate(s);
}
test("Общий расчёт, проект, питание и экспорт",async()=>{
 const s=example();s.band="2,4";s.rates={reserve:20};
 const plan=M.toPlan(JSON.parse(JSON.stringify(s)),{eng,plans});
 assert.equal(plan.network[0].ports,5);
 assert.equal(plan.network[1].poe,65);
 assert.equal(N.audit(plan.network).ready.size,3);
 const result=eng.calc({...NetCalcUI.toParams(NetCalcUI.defaults()).p,plan,area:plan.area,cls:plan.cls});
 assert.ok(result.manualMap?.pts.length);
 assert.match(NetCalcUI.render(result),/Смета моей сети/);
 assert.match(E.report(result),/EAP610/);
 const q=E.quote(plan.network,plan.draft.rates,2000);
 assert.ok(q.issues.some(x=>x.includes("WAN")));
 assert.equal(q.partial,false);
 assert.equal(q.total,5789+6149+11690+q.metres*35+6*25+3*500);
 const buf=await estimateWorkbook(q).arrayBuffer();assert.equal(new DataView(buf).getUint32(0,true),0x04034b50);
});
test("Недостаток PoE выключает зависимые передатчики в проверенном режиме",()=>{
 const s=example();s.network=N.update(s,s.network[1].id,{model:"sg108"});
 assert.equal(N.audit(s.network).ready.size,2);
 assert.ok(E.quote(s.network).issues.some(x=>x.includes("PoE")));
 s.network[2].feed="inject";
 assert.equal(N.audit(s.network).ready.size,3);
 assert.ok(E.quote(s.network).rows.some(x=>x[0].includes("POE160S")));
});
test("Потери в стене, радиодиапазоны и проба в точке",()=>{
 const s=example();
 function signal(cm,band){
  s.profile={mat:"W2",cm,bearing:false};
  const plan=M.toPlan(s,{eng,plans});
  return eng.preview({plan,cls:plan.cls},[[1,1]],null,band,[E.source(plan.network[0],band)]).sample(4,1);
 }
 assert.ok(signal(10,"5").signal>signal(20,"5").signal);
 assert.ok(signal(10,"2,4").tcp>0);
 assert.equal(E.source(s.network[0],"6"),null);
 assert.ok(E.source({type:"router",model:"cat62"},"6"));
});
test("Цена комплекта, незаполненная смета и проверка входных данных",()=>{
 const kit=catalog.items.find(x=>x.u===2);
 const n={model:"cat"+kit.id,uplink:"entry",cableM:5};
 const q=E.quote([n,n],{reserve:20,plug:0,work:0,cable:1});
 assert.equal(q.total,kit.price+12);
 assert.ok(E.quote([{name:"Роутер",uplink:"entry"}]).partial);
 assert.throws(()=>E.clean({type:"ap",model:"sg5"}));
 assert.throws(()=>E.rates({cable:-1}));
 assert.throws(()=>E.clean({cost:"<b>"}));
});

test("Розетка и ПК — трассы, проверка и отдельный патч-корд",()=>{
 const s=example();
 s.network=N.add(s,"jack",250,150);
 s.network=N.add(s,"pc",150,150);
 const [,,,j,pc]=s.network;
 assert.equal(j.uplink,s.network[1].id);assert.equal(pc.uplink,j.id);
 assert.equal(E.source(pc,"5"),null);assert.equal(E.source(j,"2,4"),null);
 s.network=N.update(s,j.id,{route:[]});s.network=N.update(s,pc.id,{route:[],powered:true});
 assert.equal(N.audit(s.network).ready.size,5);
 const plan=M.toPlan(JSON.parse(JSON.stringify(s)),{eng,plans});
 assert.equal(plan.network[4].cableM,1);
 const q=E.quote(plan.network,{sockets:1,patch:190});
 assert.equal(q.rows.find(x=>x[0]==="Розетки")[1],1);
 assert.equal(q.rows.find(x=>x[0]==="Коннекторы")[1],7);
 assert.equal(q.rows.find(x=>x[0].startsWith("Патч-корд"))[3],190);
 assert.equal(q.metres,E.quote(plan.network.slice(0,4)).metres);
 assert.equal(q.partial,false);
 const R=eng.calc({...NetCalcUI.toParams(NetCalcUI.defaults()).p,plan,area:plan.area,cls:plan.cls});
 assert.match(NetCalcUI.render(R),/Патч-корд/);
 assert.match(RoomResult.svg(R,null,true),/rs-net-jack/);
});
test("Занятая RJ-45, удаление линии и недопустимые источники",()=>{
 const s=example();
 for(const kind of ["jack","tv","pc"])s.network=N.add(s,kind,120,125);
 const [r,sw,ap,j,tv,pc]=s.network;
 assert.equal(tv.uplink,j.id);assert.equal(pc.uplink,null);
 assert.throws(()=>N.update(s,pc.id,{uplink:j.id}),/занята/);
 for(const id of [r.id,sw.id,ap.id,"entry"])assert.throws(()=>N.update(s,pc.id,{uplink:id}));
 assert.throws(()=>N.update(s,j.id,{uplink:"entry"}));
 s.network=N.update(s,tv.id,{route:[]});
 s.network=N.remove(s,j.id);
 assert.equal(s.network[3].uplink,null);
 assert.equal(N.lengthM(s,s.network[3]),null);
});

test("Поиск по сетке не меняет план, после применения совпадает с картой",()=>{
 const s=example(),opts={eng,plans};
 s.network=s.network.slice(0,1);s.network[0].radio=-3;
 const saved=JSON.stringify(s);
 const a=RoomNetView.placement(s,opts);
 assert.equal(JSON.stringify(s),saved);
 assert.ok(a.move&&a.add);
 assert.ok(a.reason.d>0&&a.reason.L>=0);
 for(const choice of [a.move,a.add]){
  const n=a.apply(choice);
  assert.ok(choice.K>=a.current.K);
  const after=RoomNetView.placement(n,opts);
  assert.equal(after.current.K,choice.K);
  assert.equal(after.current.low,choice.low);
 }
 assert.equal(JSON.stringify(s),saved);
});
test("Первая установка, выбор точки доступа и диапазон объяснения",()=>{
 const s=example(),opts={eng,plans};
 const empty={...s,network:[]},first=RoomNetView.placement(empty,opts);
 assert.equal(first.current,null);
 assert.equal(first.apply(first.add).network[0].type,"router");
 s.band="2,4";
 const a=RoomNetView.placement(s,opts,s.network[2].id);
 assert.equal(a.target.type,"ap");
 assert.ok(Math.abs(a.current.low-a.reason.P)<.01);
 assert.throws(()=>RoomNetView.placement({...empty,band:"6"},opts),/модель/);
});

await import("../docs/assets/js/projects.js");
test("Монтажный журнал — цепочка портов, номера, метраж без патч-корда",()=>{
 const s=example();
 s.network=N.add(s,"jack",250,150);
 s.network=N.add(s,"pc",150,150);
 s.network=s.network.map(d=>({...d,route:[]}));
 const plan=M.toPlan(s,{eng,plans}),R={input:{plan,tariff:500}};
 const k=WifiProjects.installation(R);
 assert.equal(k.lines.length,5);
 assert.equal(k.lines[1].from,"R01 · LAN 1");
 assert.equal(k.lines[3].from,"SW01 · P3");
 assert.equal(k.lines[3].to,"RJ01 · тыл");
 assert.equal(k.lines[4].from,"RJ01 · лицо");
 assert.equal(k.lines[4].label,"П01");
 assert.equal(k.lines[4].metres,1);
 assert.equal(k.length,plan.network.slice(0,4).reduce((a,d)=>a+d.cableM,0));
 assert.equal(k.quote.metres,E.quote(plan.network).metres);
 const html=WifiProjects.installationHtml(R);
 assert.match(html,/Кабельный журнал/);
 assert.match(html,/Структурная схема/);
 assert.ok(!/NaN|undefined/.test(html));
 assert.equal(WifiProjects.installation({input:{}}),null);
});
test("Монтажный комплект отмечает неполные трассы, нехватку портов и свободные розетки",()=>{
 const s=example();
 s.network=N.add(s,"jack",250,150);
 s.network=N.add(s,"tv",150,150);
 s.network=N.update(s,s.network[4].id,{uplink:null});
 const plan=M.toPlan(s,{eng,plans});plan.network[1].ports=2;
 const R={input:{plan}},k=WifiProjects.installation(R);
 assert.match(k.lines.at(-1).from,/нет порта/);
 assert.equal(k.lines.at(-1).metres,null);
 assert.ok(k.warnings.some(x=>x.includes("проложите трассу")));
 assert.match(WifiProjects.installationHtml(R),/TV01 · без подключения/);
});

test("Синтетическая калибровка: известная поправка, раздельный контроль и сохранение",()=>{
 const s=example(),opts={eng,plans};s.network=s.network.slice(0,1);
 s.samples=[50,150,240,330].map((y,i)=>({x:460,y,dbm:-60,control:i===3,band:"5"}));
 const raw=RoomNetView.survey(s,opts);
 raw.rows.forEach((r,i)=>s.samples[i].dbm=r.predict(1.23));
 const copy=M.validate(JSON.parse(JSON.stringify(s)));
 assert.deepEqual(copy.samples,s.samples);
 const fit=RoomNetView.survey(copy,opts);
 assert.equal(fit.k,1.23);
 assert.ok(fit.fit<1e-8&&fit.test<1e-8&&fit.mae>0);
 copy.samples[3].dbm=-100;
 const changed=RoomNetView.survey(copy,opts);
 assert.equal(changed.k,1.23);
 assert.ok(changed.test>10);
 copy.band="2,4";
 assert.equal(RoomNetView.survey(copy,opts).rows.length,0);
});
test("Замеры вне плана и без стен не дают ложной калибровки",()=>{
 const s=example(),opts={eng,plans};
 s.samples=[50,100,150,990].map(x=>({x,y:200,dbm:-55,control:false,band:"5"}));
 s.network=s.network.slice(0,1);
 const result=RoomNetView.survey(s,opts);
 assert.equal(result.k,null);
 assert.equal(result.rows[3].base,null);
 assert.equal(RoomNetView.survey({...s,network:[]},opts).mae,null);
 assert.throws(()=>M.validate({...s,samples:[{...s.samples[0],dbm:55}]}),/RSSI/);
 assert.throws(()=>M.validate({...s,samples:Array(121).fill(s.samples[0])}),/120/);
});

test("Примеры раздела «Как проверить числа калькулятора»",()=>{
 assert.ok(Math.abs(eng.breq({phone:2}).B-76.25)<1e-10);
 assert.equal(eng.Ldop(1,-67,"5",0,23),23-NetEngine.fspl(1,5500)+67);
 const ref=eng.Ldop(1,-67,"5",0);
 assert.equal((ref-eng.Ldop(1,-67,"5")-67).toFixed(2),"-60.59");
 assert.equal((ref-eng.Ldop(1,-67,"5",1.645)-67).toFixed(2),"-58.76");
 assert.deepEqual(Object.values(NetEngine.LEVELS).map(v=>[v.kkey,v.K,v.Pz,v.TCP]),[["K90",80,-72,100],["K90",90,-67,300],["K95",95,-65,600]]);
});
test("Время подбора мест на демонстрационной квартире",()=>{
 const s=M.demo();s.network=[];
 const start=performance.now(),a=RoomNetView.placement(s,{eng,plans});
 console.log("Подбор мест:",a.tried,"позиций за",(performance.now()-start).toFixed(1),"мс");
 assert.ok(a.add&&a.tried>0&&a.tried<=54);
});
