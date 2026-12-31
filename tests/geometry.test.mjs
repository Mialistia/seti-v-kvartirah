import test from "node:test";
import assert from "node:assert/strict";
for(const k of ["engine","layout","furniture","rooms","room-network"])await import("../docs/assets/js/"+k+".js");
const M=RoomModel,N=RoomNetwork;
function plan(){
 const s=M.empty();
 s.rooms=[M.room("living",1,0,0,600,400)];
 return s;
}
test("Изменение размера не мутирует историю, дверь сохраняет относительную позицию",()=>{
 const s=plan(),r=s.rooms[0];
 r.lines=[{p:[0,200,600,200],door:300}];
 r.labels=[{x:50,y:50,type:"bed",name:"Спальня"}];
 const snapshot=JSON.stringify(s),n={...s,rooms:M.resize(s.rooms,1,"e",-200)};
 M.reshape(s,n);
 assert.equal(JSON.stringify(s),snapshot);
 assert.deepEqual(n.rooms[0].lines[0],{p:[0,200,400,200],door:200});
 assert.ok(Math.abs(M.validate(n).rooms[0].labels[0].x-50*400/600)<1e-9);
 const tiny={...s,rooms:M.resize(s.rooms,1,"e",-520)};
 assert.throws(()=>M.reshape(s,tiny),/90/);
 assert.equal(JSON.stringify(s),snapshot);
});
test("Перегородка не перекрывает дверной проём, касание косяка допустимо",()=>{
 const r=plan().rooms[0];r.lines=[{p:[600,200,0,200],door:300}];
 const join=p=>[{...r,lines:[...r.lines,{p}]}];
 for(const p of [[300,0,300,200],[300,0,300,400],[200,100,400,300]])
  assert.throws(()=>M.checkDoors([r],join(p)),/дверь/);
 M.checkDoors([r],join([260,0,260,200]));
 const old=join([300,0,300,200]);M.checkDoors(old,M.copy(old));
});
test("Точный разрез не смещается из-за мебели и не портит исходный план",()=>{
 const s=plan();Furnish.add(s.rooms[0],"table",300,200);
 const snapshot=M.copy(s);
 for(const offset of [0,59,541,101.5,NaN,300])assert.throws(()=>M.divide(s,1,"x",offset));
 assert.deepEqual(s,snapshot);
 const n=M.divide(s,1,"y",85);
 assert.deepEqual(n.rooms.map(r=>r.h),[85,315]);
 assert.equal(M.sum(n.rooms),24);
 assert.equal(n.rooms[1].items[0].y,s.rooms[0].items[0].y-85);
});
test("Точное деление переносит проём и блокирует разрез через окно",()=>{
 const s=plan();s.openings=[{key:1,id:1,side:"n",type:"window",at:400,size:100}];
 assert.throws(()=>M.divide(s,1,"x",400),/проём/);
 const n=M.validate(M.divide(s,1,"x",200));
 assert.equal(n.openings[0].id,2);assert.equal(n.openings[0].at,200);
 assert.equal(M.locate(n,n.openings[0]).mid,400);
});
test("Деление сохраняет несущий участок на обеих частях смежной и наружной стен",()=>{
 const s=plan();s.rooms.push(M.room("bed",2,0,400,600,300));
 const style={mat:"W1",cm:21,bearing:true};
 for(const w of M.walls(s.rooms).filter(w=>w.r.id===1&&!w.v)){
  M.editPiece(s,w,20,null,150);M.editPiece(s,w,250,style);
 }
 const n=M.validate(M.divide(s,1,"x",300));
 const targets=M.walls(n.rooms).filter(w=>!w.v&&(w.c===0||w.c===400));
 assert.equal(targets.length,4);
 for(const w of targets){
  const pieces=M.pieces(n,w);
  assert.deepEqual(pieces.at(-1).style,style);
  assert.equal(pieces.at(-1).a,Math.max(w.a,150));
 }
});
test("Замеры и повороты следуют за комнатой, общая граница остаётся на месте",()=>{
 const s=plan();s.rooms.push(M.room("bed",2,600,0,300,400));
 s.network=N.add(s,"router",200,100);
 s.network=N.update(s,s.network[0].id,{route:[{x:200,y:40},{x:600,y:40}]});
 const n=M.copy(s);n.rooms[0].y=30;
 const p={x:200,y:40,band:"5",dbm:-61,control:true};
 assert.deepEqual(M.followPoint(s,n,p),{...p,y:70});
 assert.deepEqual(N.reflow(s,n,true)[0].route,[{x:200,y:70},{x:600,y:40}]);
 assert.deepEqual(N.reflow(s,n,false)[0].route,s.network[0].route);
 assert.equal(s.network[0].route[0].y,40);
});
test("При разрезе не удваиваются координаты устройства, кабеля и замера",()=>{
 const s=plan();s.network=N.add(s,"router",500,100);
 s.network=N.update(s,s.network[0].id,{route:[{x:450,y:40}]});
 const n=M.divide(s,1,"x",300);n.network=N.reflow(s,n,true);
 assert.equal(n.network[0].roomId,2);
 assert.deepEqual(N.point(n,n.network[0]),{x:500,y:100});
 assert.deepEqual(n.network[0].route,s.network[0].route);
 assert.deepEqual(M.followPoint(s,n,{x:450,y:50}),{x:450,y:50});
});
test("Г-образный контур допускает путь по границе и выявляет выход между поворотами",()=>{
 const s=plan();s.rooms.push(M.room("bed",2,0,400,200,300));
 const a={x:500,y:350},b={x:100,y:650},c={x:200,y:400};
 assert.equal(N.insidePlan(s.rooms,a,b),false);
 assert.equal(N.insidePlan(s.rooms,b,a),false);
 assert.equal(N.insidePlan(s.rooms,c,{x:200,y:700}),true);
 assert.equal(N.insidePlan(s.rooms,{x:200,y:10},{x:200,y:700}),true);
 s.network=N.add(s,"router",100,650);
 s.network=N.update(s,s.network[0].id,{route:[a,b]});
 for(const connectedOnly of [true,false]){
  s.connectedOnly=connectedOnly;
  assert.ok(N.issues(s).some(m=>m.includes("контур")));
 }
});

test("При сдвиге перегородки сохраняется Т-образный стык и не переворачивается ветвь",()=>{
 const r=plan().rooms[0];
 r.lines=[{p:[300,0,300,320]},{p:[0,120,300,120]},{p:[300,320,600,320]}];
 M.shiftPartition(r,r.lines[0],50,0);
 assert.deepEqual(r.lines[1].p,[0,120,350,120]);
 assert.deepEqual(r.lines[2].p,[350,320,600,320]);
 assert.throws(()=>M.shiftPartition(r,r.lines[0],-400,0),/стык/);
});
