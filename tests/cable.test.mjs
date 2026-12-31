import assert from "node:assert/strict";
import test from "node:test";

await import("../docs/assets/js/engine.js");
await import("../docs/assets/js/layout.js");
await import("../docs/assets/js/rooms.js");
await import("../docs/assets/js/room-network.js");

const M = globalThis.RoomModel, N = globalThis.RoomNetwork;

function setup() {
  const s = M.empty();
  s.rooms = [M.room("living", 1, -300, -100, 300, 300), M.room("hall", 2, 0, -100, 300, 300)];
  s.network = N.add(s, "router", -100, 0);
  s.network = N.add(s, "switch", 100, 0);
  s.network = N.add(s, "ap", 150, 100);
  return s;
}

test("Проложенная прямая отличается от отсутствующей трассы", () => {
  const s = setup();
  const [router, sw] = s.network;
  assert.deepEqual(N.path(s, router), []);
  assert.equal(N.lengthM(s, sw), null);
  assert.equal(Object.hasOwn(N.toPlan(s)[1], "cableM"), false);

  s.network = N.update(s, router.id, { route: [] });
  s.network = N.update(s, sw.id, { route: [] });
  assert.deepEqual(N.path(s, s.network[0]), [M.entry(s), { x: -100, y: 0 }]);
  assert.deepEqual(N.path(s, s.network[1]), [{ x: -100, y: 0 }, { x: 100, y: 0 }]);
  assert.equal(N.lengthM(s, s.network[1]), 2);
  assert.deepEqual(N.toPlan(s)[1].route, []);
  assert.equal(N.toPlan(s)[1].cableM, 2);

  s.network = N.update(s, sw.id, { route: null });
  assert.equal(N.lengthM(s, s.network[1]), null);
});

test("Повороты сохраняются в абсолютных сантиметрах и экспортируются в метрах от границ плана", () => {
  const s = setup(), sw = s.network[1];
  const route = [{ x: -100, y: 100, extra: "лишнее поле" }, { x: 100, y: 100 }];
  const network = N.update(s, sw.id, { route });
  assert.equal(s.network[1].route, undefined);
  s.network = network;
  route[0].y = -100;
  assert.deepEqual(N.path(s, network[1]), [
    { x: -100, y: 0 }, { x: -100, y: 100 }, { x: 100, y: 100 }, { x: 100, y: 0 }
  ]);
  assert.equal(N.lengthM(s, network[1]), 4);
  assert.deepEqual(N.toPlan(s)[1].route, [[2, 2], [4, 2]]);
  assert.equal(N.toPlan(s)[1].cableM, 4);
  const moved = N.move(s, sw.id, 100, -50);
  assert.deepEqual(moved[1].route, network[1].route);
  assert.equal(N.lengthM({ ...s, network: moved }, moved[1]), 4.5);
});

test("Проверка отклоняет неверные координаты, слишком длинные списки и трассу без источника", () => {
  const s = setup(), sw = s.network[1];
  for (const route of [{}, [null], Array(1), [{ x: 0, y: Infinity }], [{ x: "10", y: 0 }],
    [{ x: 301, y: 10 }], Array(257).fill({ x: 0, y: 0 })]) {
    assert.throws(() => N.update(s, sw.id, { route }), /кабел/i);
  }
  assert.throws(() => N.update(s, sw.id, { uplink: null, route: [] }), /подключено/);
  assert.doesNotThrow(() => N.update(s, sw.id, { route: [{ x: -12.25, y: 30.75 }] }));
});

test("Смена источника сбрасывает его трассу и сохраняет трассы прочих соединений", () => {
  const s = setup(), [r, sw, ap] = s.network;
  s.network = N.update(s, sw.id, { route: [] });
  s.network = N.update(s, ap.id, { route: [{ x: 100, y: 100 }] });
  assert.deepEqual(N.update(s, ap.id, { uplink: sw.id })[2].route, [{ x: 100, y: 100 }]);
  assert.equal(N.update(s, ap.id, { uplink: r.id })[2].route, null);
  assert.deepEqual(N.update(s, sw.id, { uplink: "entry" })[2].route, [{ x: 100, y: 100 }]);
  const [, reconnected] = N.remove(s, sw.id);
  assert.equal(reconnected.uplink, r.id);
  assert.equal(reconnected.route, null);
  assert.deepEqual(s.network[2].route, [{ x: 100, y: 100 }]);

  const [nextSwitch, nextAp] = N.reflow(s, { ...s, rooms: s.rooms.slice(1) });
  assert.equal(nextSwitch.uplink, null, "потеря роутера не создаёт прямое подключение к провайдеру");
  assert.equal(nextSwitch.route, null);
  assert.deepEqual(nextAp.route, [{ x: 100, y: 100 }]);
});

test("Изменение габаритов сбрасывает вышедшие за границы трассы", () => {
  const s = setup(), [r, sw] = s.network;
  s.network = N.update(s, r.id, { route: [{ x: 299, y: 0 }] });
  s.network = N.update(s, sw.id, { route: [{ x: 200, y: 0 }] });
  const rooms = [s.rooms[0], { ...s.rooms[1], w: 250 }];
  const network = N.reflow(s, { ...s, rooms });
  assert.equal(network[0].route, null);
  assert.deepEqual(network[1].route, [{ x: 200, y: 0 }]);
});

test("Проверка цепочки от точки доступа до ввода",()=>{
 const devices=setup().network.map((d,i,a)=>({...d,powered:true,route:[],uplink:i?a[i-1].id:"entry"}));
 assert.equal(N.audit(devices).ready.size,3);
 devices[1].powered=false;
 assert.deepEqual([...N.audit(devices).ready],[devices[0].id]);
 devices[1].powered=true;
 devices[0].route=null;
 assert.equal(N.audit(devices).ready.size,0);
 devices[0].route=[];devices[1].ports=1;
 assert.equal(N.audit(devices).ready.size,1);
});
test("Кабель под прямым углом сохраняет заданные точки",()=>{
 const a={x:0,y:20},b={x:30,y:0};
 assert.deepEqual(N.orthogonal([a,a,b]),[a,{x:30,y:20},b]);
});
