import test from "node:test";
import assert from "node:assert/strict";
for(const k of ["engine","layout","trace","rooms","room-network"])await import("../docs/assets/js/"+k+".js");
const T=PlanTrace,M=RoomModel;
const trace={iw:1000,ih:500,x:-100,y:100,w:1000,opacity:65,src:"data:image/jpeg;base64,/9j/2Q=="};
test("Калибровка сохраняет пропорции, в том числе по диагонали",()=>{
 const a={x:0,y:0},b={x:300,y:400};
 assert.deepEqual(T.dimensions(1000,500,a,b,250),{w:500,h:250});
 for(const v of [0,null,Infinity,-5,"4"])assert.throws(()=>T.dimensions(1000,500,a,b,v));
 assert.throws(()=>T.dimensions(1000,500,a,a,100));
 assert.throws(()=>T.dimensions(1000,500,a,{x:1200,y:0},100));
});
test("Подложка переносится через JSON отдельно от размеров комнат",()=>{
 const s=M.empty();s.trace=trace;s.rooms.push(M.room("living",1,0,0,400,300));
 const result=M.validate(JSON.parse(JSON.stringify(s)));
 assert.deepEqual(T.bounds(result.trace,result.rooms),{x:-100,y:0,w:1000,h:600});
 const copy=M.copy(result);copy.trace.x+=50;assert.equal(result.trace.x,-100);
 assert.equal(M.sum(result.rooms),12);
 assert.deepEqual(M.validate(M.empty()).trace,undefined);
});
test("Внешние ссылки, SVG и недопустимые размеры отклоняются",()=>{
 for(const patch of [{src:"https://example.com/image.jpg"},{src:"data:image/svg+xml;base64,QQ=="},{iw:5000},{opacity:101},{x:Infinity},{w:-1},{src:"data:image/jpeg;base64,"+"A".repeat(720000)}])
  assert.throws(()=>M.validate({...M.empty(),trace:{...trace,...patch}}));
});
