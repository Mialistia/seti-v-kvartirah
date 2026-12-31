import assert from "node:assert/strict";
import test from "node:test";

await import("../docs/assets/js/engine.js");
await import("../docs/assets/js/layout.js");
await import("../docs/assets/js/rooms.js");
await import("../docs/assets/js/room-network.js");

const M = globalThis.RoomModel, N = globalThis.RoomNetwork, L = globalThis.NetLayout;
const rect = (id, x, y, w = 300, h = 300) => M.room("living", id, x, y, w, h);
test("После удаления роутера коммутатор не становится вводом провайдера",()=>{
 const s=state(),r=add(s,"router",-300,-120);
 add(s,"switch",25,-100);add(s,"ap",-100,0);
 s.network[1].route=[];
 const [sw,ap]=N.remove(s,r.id);
 assert.equal(sw.uplink,null);assert.equal(sw.route,null);assert.equal(ap.uplink,sw.id);
});
const state = () => ({ ...M.empty(), rooms: [rect(1, -320, -210), rect(2, -20, -210)] });
const add = (s, type, x, y) => { s.network = N.add(s, type, x, y); return s.network.at(-1); };

test("Устройства привязаны к комнате, а старый план получает координаты в метрах", () => {
  const s = state();
  assert.deepEqual(N.validate(s), []);
  assert.deepEqual(N.toPlan(s), []);
  const r = add(s, "router", -300.3, -120.4);
  const sw = add(s, "switch", 25, -100);
  const ap = add(s, "ap", -100, 0);
  assert.deepEqual([r.uplink, sw.uplink, ap.uplink], ["entry", r.id, sw.id]);
  assert.deepEqual([r.roomId, r.x, r.y], [1, 20, 90]);
  assert.deepEqual(N.point(s, r), { x: -300, y: -120 });
  const old = M.copy(s), network = N.toPlan(s);
  assert.deepEqual(network.map(d => d.pos), [[0.2, 0.9], [3.45, 1.1], [2.2, 2.1]]);
  assert.doesNotThrow(() => L.validateNetwork({ W: 6, H: 3, network }));
  assert.deepEqual(s, old);

  const moved = N.move(s, sw.id, -290, -100).find(d => d.id === sw.id);
  assert.deepEqual([moved.roomId, moved.x, moved.y, moved.uplink], [1, 30, 110, r.id]);
  assert.deepEqual(s, old);
  assert.throws(() => N.move(s, sw.id, 1000, 0), /внутри комнаты/);
  assert.throws(() => N.add(s, "ap", NaN, 0), /координаты/);
});

test("Импорт очищает записи и отклоняет неверные данные и циклы", () => {
  const s = state(), r = add(s, "router", -300, -100), sw = add(s, "switch", 25, -100);
  const network = N.update(s, sw.id, { name: "  Коммутатор & сеть  ", poe: 62.5, ports: 16 });
  network[1].other = "лишнее поле";
  const clean = N.validate({ ...s, network });
  assert.deepEqual(clean[1], { ...sw, name: "Коммутатор & сеть", poe: 62.5, ports: 16 });
  assert.notEqual(clean[0], s.network[0]);
  assert.throws(() => N.update(s, r.id, { uplink: sw.id }), /цикл/);
  assert.throws(() => N.update(s, r.id, { uplink: r.id }), /самому себе/);
  assert.throws(() => N.update(s, r.id, { uplink: "missing" }), /отсутствующее устройство/);
  assert.throws(() => N.update(s, sw.id, { ports: 0 }), /портов/);
  assert.throws(() => N.update(s, sw.id, { poe: Infinity }), /PoE/);
  assert.throws(() => N.update(s, sw.id, { name: "<img src=x>" }), /символы/);
  assert.throws(() => N.update(s, sw.id, { name: "е".repeat(41) }), /название/);
  assert.throws(() => N.validate({ ...s, network: null }), /список/);
  assert.throws(() => N.validate({ ...s, network: [r, r] }), /уникальными/);
  assert.throws(() => N.validate({ ...s, network: [{ ...r, id: "entry" }] }), /зарезервирован/);
  for (const patch of [{ x: 301 }, { x: 0.5 }, { roomId: 99 }]) {
    assert.throws(() => N.validate({ ...s, network: [{ ...r, ...patch }] }), /своей комнаты/);
  }
});

test("Устройства следуют за комнатой и остаются в её пределах при изменении размера", () => {
  const s = state(), d = add(s, "router", -30, -10);
  const after = M.copy(s);
  Object.assign(after.rooms[0], { x: -400, y: -300, w: 230, h: 180 });
  const network = N.reflow(s, after);
  assert.deepEqual(network, [{ ...d, x: 230, y: 180 }]);
  assert.deepEqual(N.point({ ...after, network }, network[0]), { x: -170, y: -120 });
  assert.equal(s.network[0].x, 290);
  assert.equal(after.network[0].x, 290);
});

test("При разрезе устройства переходят в новую часть с прежней абсолютной позицией", () => {
  for (const axis of ["x", "y"]) {
    const s = { ...M.empty(), rooms: [rect(1, -320, -210)] };
    const a = add(s, "router", -300, -180), b = add(s, "ap", -100, 0);
    const after = M.copy(s);
    M.split(after, 1, axis, 120);
    const network = N.reflow(s, after);
    assert.deepEqual(network[0], a);
    assert.deepEqual(network[1], { ...b, roomId: 2, [axis]: b[axis] - 120 });
    assert.deepEqual(N.point(after, network[1]), N.point(s, b));
  }
});

test("При удалении перепривязываются соединения к ближайшему оставшемуся звену", () => {
  const s = state(), r = add(s, "router", -300, -100), sw = add(s, "switch", 20, -100);
  const second = add(s, "switch", 40, -100), ap = add(s, "ap", -100, 0);
  s.network = N.update(s, second.id, { uplink: sw.id });
  s.network = N.update(s, ap.id, { uplink: second.id });
  assert.deepEqual(N.remove(s, sw.id).map(d => d.uplink), ["entry", r.id, second.id]);
  assert.deepEqual(N.reflow(s, { ...s, rooms: s.rooms.slice(0, 1) }).map(d => d.uplink), ["entry", r.id]);
  assert.deepEqual(N.reflow(s, { ...s, rooms: [] }), []);
  assert.deepEqual(N.remove({ ...s, network: [r] }, r.id), []);
  assert.equal(s.network.length, 4);
});

test("Предупреждения отражают разрыв пути к вводу и превышение числа портов", () => {
  const s = state(), first = add(s, "ap", -100, 0);
  assert.equal(first.uplink, null);
  assert.match(N.warnings(s)[0], /нет связи с вводом/);
  const r = add(s, "router", -300, -100), sw = add(s, "switch", 20, -100);
  s.network = N.update(s, first.id, { uplink: sw.id });
  assert.deepEqual(N.warnings(s), []);
  s.network = N.update(s, sw.id, { ports: 1 });
  assert.deepEqual(N.warnings(s), [`«${sw.name}» — не хватает портов (нужно 2, доступно 1).`]);
  s.network = N.update(s, r.id, { uplink: null });
  assert.equal(N.warnings(s).filter(w => /нет связи с вводом/.test(w)).length, 3);
});
