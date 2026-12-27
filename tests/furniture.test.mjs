import test from "node:test";
import assert from "node:assert/strict";
for(const k of ["engine","layout","furniture","rooms","room-network"])await import("../docs/assets/js/"+k+".js");
const F=Furnish,M=RoomModel;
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
