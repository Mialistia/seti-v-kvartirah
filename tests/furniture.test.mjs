import test from "node:test";
import assert from "node:assert/strict";
for(const k of ["engine","layout","furniture","rooms","room-network"])await import("../docs/assets/js/"+k+".js");
const F=Furnish,M=RoomModel;
test("Разрез у края дивана вместо полосы 60 см",()=>{
 const s=one();F.add(s.rooms[0],"sofa",300,200);
 const n=M.divide(s,1,"x");
 assert.deepEqual(n.rooms.map(r=>r.w),[200,400]);
 assert.equal(n.rooms[1].items[0].x,0);
 assert.equal(s.rooms[0].w,600);
});
test("Карандаш и мебель — диагональ, касание и исправление старого плана",()=>{
 const r=one().rooms[0];F.add(r,"sofa",300,200);
 const wall=p=>[{...r,lines:[{p}]}];
 const bad=wall([0,0,600,400]);
 assert.throws(()=>F.checkWalls([r],bad),/пересекает/);
 assert.throws(()=>F.checkWalls(wall([300,0,300,400]).map(a=>({...a,items:[]})),wall([300,0,300,400])),/пересекает/);
 F.checkWalls([r],wall([200,0,200,400]));
 F.checkWalls(bad,M.copy(bad));F.checkWalls(bad,[r]);
});
function one(){
 const s=M.empty();s.rooms.push(M.room("living",1,100,100,600,400));return s;
}
test("Поворот, ограничение размеров, перенос через JSON",()=>{
 const s=one(),r=s.rooms[0];F.add(r,"sofa",5,15);
 F.rotate(r,0);assert.deepEqual(r.items[0],{type:"sofa",w:85,h:200,x:58,y:0,angle:90});
 assert.deepEqual(M.validate(JSON.parse(JSON.stringify(s))).rooms[0].items,r.items);
 assert.throws(()=>F.validate(r,[{...r.items[0],type:"<script>"}]));
 assert.throws(()=>F.validate(r,[{...r.items[0],w:1000}]));
});
test("Разделение комнаты не дублирует предметы",()=>{
 const s=one(),r=s.rooms[0];F.add(r,"table",100,90);F.add(r,"lan",590,300);
 M.split(s,1,"x",300);
 assert.equal(s.rooms[0].items.length,1);assert.equal(s.rooms[1].items[0].x,284);
 assert.equal(M.validate(s).rooms[1].items[0].type,"lan");
});
test("Раздельные слои мебели и розеток",()=>{
 const s=one(),r=s.rooms[0];F.add(r,"washer",100,100);F.add(r,"power",10,10);
 const layer=(a,b)=>F.layer(s.rooms,x=>x,y=>y,1,null,a,b);
 assert.match(layer(true,false),/Стиральная машина/);
 assert.doesNotMatch(layer(false,true),/Стиральная машина/);
 assert.match(layer(false,true),/230 В/);assert.equal(layer(false,false),"");
});
