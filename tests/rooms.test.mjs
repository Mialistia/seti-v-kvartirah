import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read=p=>fs.readFileSync(new URL("../"+p,import.meta.url),"utf8");
for(const k of ['engine','glossary','plan','layout','trace','rooms','room-network','room-netview','room-templates','room-result','calc'])await import('../docs/assets/js/'+k+'.js');
const plans=JSON.parse(read("docs/assets/data/plans.json")),catalog=JSON.parse(read("tests/fixtures/equipment_i4.json"));
const eng=NetEngine.create({plans,catalog}),M=RoomModel;
NetLayout.init(plans);
test("На пустом поле можно пристроить все восемь типов помещений",()=>{
 const a=[];
 for(const k of Object.keys(M.types)){a.push(M.place(a,k,a.at(-1)?.id));assert(M.valid(a));assert(M.connection(a))}
 const b=M.magnet([a[0]],M.room("bed",2,442,1),12);
 assert.deepEqual([b.x,b.y],[450,0]);
});
test("Перемещение общей стены и восстановление дверей",()=>{
 const s=M.demo(),n=M.copy(s);n.rooms=M.resize(s.rooms,1,"e",40);
 assert.deepEqual(n.rooms.slice(0,2).map(r=>r.w),[500,320]);
 assert.equal(M.sum(s.rooms),M.sum(n.rooms));assert.equal(M.restoreOpenings(s,n),0);
 assert.equal(M.validate(n).openings.length,8);
 assert(!M.valid(M.resize(s.rooms,1,'e',40,false)));
 const a=M.copy(s);a.rooms=M.resize(s.rooms,1,"s",25);
 assert.deepEqual(a.rooms.map(r=>r.h),[435,435,275,275,275]);
});
test("Двери, окна, разделение и защита импорта",()=>{
 const s=M.demo();assert.throws(()=>M.split(M.copy(s),1,"x",225),/проём/);
 assert.equal(M.validate(M.divide(s,1,"x")).openings.length,8);
 M.split(s,1,"x",100);assert.equal(M.validate(s).rooms.length,6);
 const outside=M.walls(s.rooms).find(w=>!w.n);
 assert.throws(()=>M.openingAt(s,outside,50,"door",90));
 const q=M.copy(s);q.openings.push({...q.openings[0],key:99});assert.throws(()=>M.validate(q));
 s.rooms[0].name='__proto__';assert.throws(()=>M.validate(s));
});
test("Г-образный план передаётся в расчёт в реальном масштабе",()=>{
 const s=M.empty();s.rooms=[M.room("bed",1,-400,0,400,400),M.room("kitchen",2,0,0,300,400),M.room("hall",3,-400,400,400,200)];
 const plan=M.toPlan(s,{eng,plans});assert.equal(plan.area,36);assert.equal(plan.W*plan.H,42);
 const {p,err}=NetCalcUI.toParams({...NetCalcUI.defaults(),area:"42",plan});
 assert.deepEqual(err,[]);const result=eng.calc(p);assert.equal(result.sh2.k,1);assert.equal(result.sh2.area,36);
 assert(result.rec.opt);assert.equal(result.geom.W,7);assert.equal(result.geom.H,6);
 assert(!result.map.pts.some(([x,y])=>x>4&&y>4));
 assert.match(NetPlan.planSvg(result,result.rec.opt),/#304056/);
 s.rooms[2].y+=5;assert.throws(()=>M.toPlan(s,{eng,plans}),/Соедините/);
});
test("Управление через события — создание, перетаскивание, отмена, JSON, расчёт",async()=>{
 const make=()=>{
  const children={};return {dataset:{},events:{},style:{},clientWidth:900,clientHeight:660,classList:{toggle(){},remove(){}},
  getBoundingClientRect:()=>({left:0,top:0}),focus(){},setPointerCapture(){},getAttribute(k){return this[k]},removeAttribute(k){delete this[k]},setAttribute(){},addEventListener(k,f){this.events[k]=f},
  querySelector:k=>children[k]??=make(),querySelectorAll:()=>[],showModal(){this.open=true},close(){this.open=false}};
 };
 const d=make(),host=make(),form=make();form.elements={area:{},rooms:{},cls:{}};
 let saved,run=0;
 const ctx=vm.createContext({document:{createElement:()=>d,body:{appendChild(){}}},ResizeObserver:class{observe(){}},
 localStorage:{getItem(){},setItem(k,v){saved=JSON.parse(v)}},setTimeout(){},clearTimeout(){},
 RoomModel:M,RoomNetwork,RoomNetView,RoomTemplates,NetLayout:{...NetLayout,mount:()=>({value:()=>null})}});
 vm.runInContext(read('docs/assets/js/studio.js'),ctx);
 const ui=ctx.NetLayout.mount(host,{plans,eng,form,onChange(){},run(){run++}});
 const click=(a,add,extra={})=>d.events.click({target:{closest:()=>({dataset:{a,add,...extra}})}});
 const paper=d.querySelector(".rs-paper");
 host.querySelector('[data-studio-open]').onclick();assert(d.open);assert.match(paper.innerHTML,/Гостиная/);
 click("blank");assert.equal(saved.rooms.length,0);
 const input=d.querySelector("input[type=file]");
 const old={room_studio:1,...M.empty(),rooms:[{...M.room("living",1,0,0,400,400),
  lines:[{p:[0,200,400,200],door:200},{p:[200,0,200,200]}]}]};
 input.files=[{size:512,text:async()=>JSON.stringify(old)}];
 await input.onchange();
 assert.equal(saved.rooms[0].lines.length,2);
 assert.match(d.querySelector(".rs-msg").textContent,/пересекает дверь/);
 click("apply");assert.equal(run,0);
 input.files=[{size:12,text:async()=>"broken"}];
 await input.onchange();assert.equal(saved.rooms[0].lines.length,2);
 click("undo");assert.equal(saved.rooms.length,0);
 const photo={iw:800,ih:400,w:800,x:0,y:0,src:"data:image/jpeg;base64,/9j/2Q==",opacity:65};
 let shift=false;
 ctx.PlanTrace={...PlanTrace,open:(s,apply)=>apply(photo,shift)};
 click("trace");assert.equal(paper.dataset.mode,"draw");
 move("",{},210,180,120,190);assert.equal(saved.rooms.length,1);
 assert.match(paper.innerHTML,/rs-dimensions/);
 const geometry=saved.rooms;
 shift=true;click("trace");move("",{},50,60);assert.ok(saved.trace.x>0);
 assert.deepEqual(saved.rooms,geometry);click("undo");assert.equal(saved.trace.x,0);
 click("blank");assert.equal(saved.trace,undefined);
 click(null,"living");click(null,"bed");assert.equal(saved.rooms.length,2);
 click("undo");assert.equal(saved.rooms.length,1);click("redo");
 const original=M.copy(saved);
 function move(selector,data,dx,dy,x=450,y=317){
 const p={clientX:x,clientY:y,button:0,pointerId:1,preventDefault(){},target:{closest:k=>k===selector?{dataset:data}:null}};
 paper.events.pointerdown(p);p.clientX+=dx;p.clientY+=dy;paper.events.pointermove(p);paper.events.pointerup(p);
 }
 move("[data-r]",{r:"1"},0,110);
 assert.notDeepEqual(saved,original);click("undo");assert.deepEqual(saved,original);
 const index=M.walls(saved.rooms).findIndex(w=>w.n);
 move("[data-wall]",{wall:String(index)},23,23);
 assert.notDeepEqual(saved,original);assert.equal(M.sum(saved.rooms),M.sum(original.rooms));click("undo");
 click("apply");assert.equal(run,1);assert(ui.value().studio);assert.equal(ui.value().area,M.sum(original.rooms));
 host.querySelector('[data-blank]').onclick();click("draw");move("",{},210,180,120,190);assert.equal(saved.rooms.length,1);

 click("templates");assert(d.querySelector(".rs-gallery").open);
 assert.equal(d.querySelector(".rs-cards").innerHTML.split("data-template=").length,6);
 click(null,null,{template:"К3"});click("mirror");click("use");
 assert.equal(saved.template,"К3");assert(saved.mirror);assert.equal(M.sum(saved.rooms),55.1);
 click("net");
 for(const [kind,x,y] of [["router",350,150],["switch",475,300],["ap",500,450]]){
  click(kind);move("",{},0,0,x,y);
 }
 assert.deepEqual(saved.network.map(t=>t.uplink),["entry","D1","D2"]);
 const panel=d.querySelector(".rs-edit");
 const edit=(k,v)=>panel.events.change({target:{dataset:{netField:k},value:v}});
 click(null,null,{devicePick:"D2"});edit("ports","16");edit("poe","80");edit("name","Шкаф 1");
 assert.equal(saved.network[1].poe,80);assert.equal(saved.network[1].ports,16);
 assert.match(paper.innerHTML,/Шкаф 1/);
 click(null,null,{devicePick:"D1"});
 assert.equal(RoomNetwork.lengthM(saved,saved.network[0]),null);
 click("route");move("",{},0,0,320,500);move("",{},0,0,320,150);
 click("finish");assert.equal(saved.network[0].route.length,2);
 const metres=RoomNetwork.lengthM(saved,saved.network[0]);
 assert(metres>0);assert.match(paper.innerHTML,/data-bend="0"/);
 move("[data-bend]",{bend:"0"},25,0,320,500);
 assert.notEqual(RoomNetwork.lengthM(saved,saved.network[0]),metres);
 click("undo");click(null,null,{devicePick:"D2"});
 const copy=JSON.stringify(saved);
 edit("uplink","D3");assert.equal(JSON.stringify(saved),copy);
 let warning="";
 ctx.confirm=message=>{warning=message;return false};
 click(null,null,{devicePick:"D1"});click("del");
 assert.match(warning,/трассы \(1\)/);assert.equal(JSON.stringify(saved),copy);
 ctx.confirm=()=>true;
 click("coverage");assert.match(paper.innerHTML,/rs-net-heat/);
 const heat=paper.innerHTML.match(/rs-net-heat.*?<\/g>/)[0];
 move("[data-device]",{device:"D3"},35,-35,500,450);
 assert.notEqual(paper.innerHTML.match(/rs-net-heat.*?<\/g>/)[0],heat);
 assert.notEqual(copy,JSON.stringify(saved));
 click("undo");assert.equal(JSON.stringify(saved),copy);
 click(null,null,{devicePick:"D2"});click("del");assert.equal(saved.network[1].uplink,"D1");
 click("undo");click("apply");assert.equal(run,2);
 const plan=ui.value();assert.equal(plan.network.length,3);assert.equal(plan.cls,"К3");
 assert.equal(plan.network[1].name,"Шкаф 1");
 const result=eng.calc(NetCalcUI.toParams({...NetCalcUI.defaults(),plan}).p);
 assert.equal(plan.network[0].cableM,metres);
 assert.match(NetCalcUI.render(result),/Кабель по вашей трассе/);
 assert.match(NetCalcUI.render(result),/nc-result-devices/);
 assert(result.manualRadio.K>0);assert.match(NetCalcUI.render(result),/Шкаф 1/);
 host.querySelector("[data-blank]").onclick();d.events.close();
 assert.match(host.querySelector("p").textContent,/Черновик изменён/);
 click("undo");assert.equal(JSON.stringify(saved),copy);d.events.close();
 assert.doesNotMatch(host.querySelector("p").textContent,/Черновик изменён/);
 click("rooms");click("net");assert.match(paper.innerHTML,/data-device="D3"/);
});
test("Варианты К1–К5 сохраняют классы и площади после экспорта и расчёта",()=>{
 for(const mirrored of [false,true])for(const cls of Object.keys(NetEngine.PLAN_OF)){
  const s=RoomTemplates.make(plans,cls,mirrored);
  s.network=RoomNetwork.add(s,"router",s.rooms[0].x+40,40);
  const plan=M.toPlan(M.validate(JSON.parse(JSON.stringify(s))),{eng,plans});
  const result=eng.calc(NetCalcUI.toParams({...NetCalcUI.defaults(),plan}).p);
  assert.equal(result.sh2.cls,cls);assert.equal(result.sh2.k,1);assert(result.manualRadio.K>0);
  assert.equal(plan.roomCount,Number(cls[1])-1);
 }
});

test("Карандаш — поворот от левой границы до нижней, две комнаты без потери площади",()=>{
 const s=M.empty(),r=M.room("living",1,100,50,450,400);
 s.rooms.push(r);
 s.profile={mat:"W3",cm:9,bearing:false};
 r.lines=[{p:[0,300,300,300]},{p:[300,300,300,400],style:{mat:"W1",cm:22,bearing:true}}];
 r.labels=[{x:100,y:350,name:"Кабинет",type:"office"}];
 const q=M.validate(JSON.parse(JSON.stringify(s)));
 assert.deepEqual(q,s);
 assert.deepEqual(M.zones(r).map(z=>z.area),[15,3]);
 const p=M.toPlan(q,{eng,plans});
 assert.equal(p.rooms[1][0],"Кабинет");
 assert.equal(p.roomCount,2);
 assert.equal(p.rooms[0][2].length,2);
 assert.deepEqual(p.walls,[[0,3,3,3,"W3"],[3,3,3,4,"W1"]]);
 const result=eng.calc({...NetCalcUI.toParams(NetCalcUI.defaults()).p,plan:p,area:p.area,cls:p.cls});
 assert.equal(result.geom.rooms.length,2);
 assert.match(NetCalcUI.render(result),/Кабинет/);
 r.lines[0].door=110;
 assert.equal(M.toPlan(s,{eng,plans}).walls.filter(w=>w[4]==="W4").length,1);
});
test("Перегородки — прямой разрез, незамкнутая и наклонная стена, защита от наложения",()=>{
 const s=M.empty(),r=M.room("living",1,0,0,450,400);
 s.rooms.push(r);
 r.lines=[{p:[225,0,225,400]}];
 assert.deepEqual(M.zones(r).map(z=>z.area),[9,9]);
 r.lines=[{p:[0,200,125,200]},{p:[125,200,220,110]}];
 const plan=M.toPlan(s,{eng,plans});
 assert.equal(plan.rooms.length,1);assert.equal(plan.walls.length,2);
 r.lines.push({p:[120,200,15,200]});
 assert.throws(()=>M.validate(s),/накладываются/);
 r.lines=[{p:[225,0,225,401]}];assert.throws(()=>M.validate(s));
 r.lines=[{p:[225,0,225,400],style:{mat:"W2",cm:-1,bearing:true}}];assert.throws(()=>M.validate(s));
 const d=M.demo();d.rooms[0].lines=[{p:[225,0,225,410]}];assert.throws(()=>M.validate(d),/проём/);
});
test("Части общей стены, наследование, сохранение и изменение материала",()=>{
 const s=M.empty();s.rooms.push(M.room("living",1,0,0,300,400),M.room("bed",2,300,0,300,400));
 const w=M.walls(s.rooms).find(w=>w.n);
 s.profile={mat:"W3",cm:8,bearing:false};
 M.editPiece(s,w,20,null,150);
 M.editPiece(s,w,300,{mat:"W1k",cm:30,bearing:true});
 const plan=M.toPlan(JSON.parse(JSON.stringify(s)),{eng,plans});
 assert.deepEqual(plan.walls,[[3,0,3,1.5,"W3"],[3,1.5,3,4,"W1k"]]);
 assert.equal(plan.draft.overrides[w.key][1].style.cm,30);
 assert.equal(plan.draft.overrides[w.key][1].style.bearing,true);
 assert.ok(eng.preview({plan,cls:plan.cls},[[1,1]]).pts.length);
});
