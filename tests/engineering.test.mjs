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
