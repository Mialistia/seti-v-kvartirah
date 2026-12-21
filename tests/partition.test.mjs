import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import '../docs/assets/js/engine.js';
import '../docs/assets/js/glossary.js';
import '../docs/assets/js/plan.js';
import '../docs/assets/js/layout.js';

const L = globalThis.NetLayout;
const plans = JSON.parse(readFileSync(new URL('../docs/assets/data/plans.json', import.meta.url)));
L.init(plans);
const blank = () => L.blank(plans,'К3',60,10);
const area = p => p.rooms.flatMap(r=>r[2]).reduce((s,[x,y,u,v])=>s+(u-x)*(v-y),0);

test('Отступ считается от границы выбранной комнаты, размеры совпадают с предпросмотром',()=>{
  const base=blank(), before=JSON.stringify(base);
  const a=L.splitRoom(base,0,'v','W2',true,3.24);
  assert.equal(JSON.stringify(base),before);
  assert.equal(a.rooms[0][2][0][2],3.25);
  assert.equal(a.walls.filter(w=>w[4]==='W4').length,1);
  assert.equal(L.partition(a,1,'v',1.5).c,4.75);
  const b=L.splitRoom(a,1,'v','W2',false,1.5);
  assert.equal(b.rooms[2][2][0][0],4.75);
  assert.equal(area(b),60);
  assert.deepEqual(L.check(b).err,[]);
  assert.equal(L.parsePlanText(JSON.stringify({netcalc_plan:1,plan:b})).rooms.length,3);
});
test('Горизонтальная стена, отступ и отклонение недопустимых размеров',()=>{
  const p=blank();
  for(const n of [0,0.2,5.75,6,NaN,Infinity,-2]) assert.throws(()=>L.splitRoom(p,0,'h','W2',false,n));
  const q=L.splitRoom(p,0,'h','W2',false,2.1);
  assert.equal(q.rooms[1][2][0][1],2.1);
  assert.equal(area(q),60);
  assert.equal(q.walls.some(w=>w[4]==='W4'),false);
});
test('Площадь сохраняется для каждого из пяти типовых планов',()=>{
  for(const cls of Object.keys(NetEngine.PLAN_OF)) {
    const p=L.fromTemplate(plans,cls);
    for(const dir of ['v','h']) {
      const q=L.splitRoom(p,0,dir);
      assert.ok(Math.abs(area(p)-area(q))<1e-6);
      assert.equal(q.rooms.length,p.rooms.length+1);
      assert.deepEqual(L.check(q).err,[]);
    }
  }
});
