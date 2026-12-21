import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

for (const name of ['engine', 'plan', 'layout', 'rooms', 'room-templates']) {
  await import(`../docs/assets/js/${name}.js`);
}
const read = path => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'));
const plans = read('docs/assets/data/plans.json');
const eng = NetEngine.create({ plans, catalog: read('tests/fixtures/equipment_i4.json') });
const M = RoomModel;
const cm = value => Math.round(value * 100);

function segment(points) {
  return points.map(point => point.map(cm)).sort(([ax, ay], [bx, by]) => ax - bx || ay - by);
}

function wallUnits(walls) {
  const units = new Map();
  for (const [x1, y1, x2, y2, material] of walls) {
    const vertical = x1 === x2;
    const fixed = cm(vertical ? x1 : y1);
    const extents = [cm(vertical ? y1 : x1), cm(vertical ? y2 : x2)];
    for (let i = Math.min(...extents); i < Math.max(...extents); i++) {
      units.set(`${vertical},${fixed},${i}`, material);
    }
  }
  return units;
}

for (const [cls, code] of Object.entries(NetEngine.PLAN_OF)) {
  for (const mirror of [false, true]) {
    test(`${cls}: геометрия, материалы, двери и окна ${mirror ? 'в отражении' : 'в исходном виде'}`, () => {
      const source = plans.plans[code];
      const state = RoomTemplates.make(plans, cls, mirror);
      const { network, ...validated } = M.validate(state);
      assert.deepEqual(validated, state);
      assert.deepEqual([state.template, state.mirror], [cls, mirror]);
      assert.equal(M.sum(state.rooms), source.area);
      assert(M.connection(state.rooms));
      const plan = M.toPlan(state, { eng, plans });
      assert.deepEqual([plan.cls, plan.W, plan.H, plan.area], [cls, source.W, source.H, source.area]);

      const reflect = ([x, y]) => [mirror ? source.W - x : x, y];
      assert.deepEqual(segment(plan.door), segment(source.door.map(reflect)));
      assert.deepEqual(plan.windows.map(segment).sort(), source.windows.map(w => segment(w.map(reflect))).sort());

      const expected = wallUnits(source.walls.map(([x1, y1, x2, y2, material]) =>
        [...reflect([x1, y1]), ...reflect([x2, y2]), material]));
      const actual = wallUnits(plan.walls);
      for (const [point, material] of expected) assert.equal(actual.get(point), material, point);
      for (const [point, material] of actual) assert.equal(material, expected.get(point) ?? 'O', point);

      if (mirror) {
        const original = RoomTemplates.make(plans, cls);
        assert.deepEqual(state.rooms, original.rooms.map(r => ({ ...r, x: cm(source.W) - r.x - r.w })));
      }
    });
  }
}

test('К2: составная прихожая заполняет исходный контур, её части соединены без стен', () => {
  const state = RoomTemplates.make(plans, 'К2');
  const halls = state.rooms.filter(r => r.type === 'hall');
  assert.deepEqual(halls.map(({ x, y, w, h }) => [x, y, w, h]), [
    [0, 460, 430, 140], [340, 340, 90, 120], [430, 340, 180, 80]
  ]);
  assert.equal(new Set(halls.map(r => r.name)).size, halls.length);
  const joins = M.walls(state.rooms).filter(w => w.r.type === 'hall' && w.n?.type === 'hall');
  assert.deepEqual(joins.map(w => state.materials[w.key]), ['O', 'O']);
});

test('Если задана только точка входа, дверной проём располагается на ближайшей наружной стене', () => {
  const custom = structuredClone(plans);
  const source = custom.plans[NetEngine.PLAN_OF['К3']];
  delete source.door;
  delete source.windows;
  for (const mirror of [false, true]) {
    const state = RoomTemplates.make(custom, 'К3', mirror);
    const plan = M.toPlan(state, { eng, plans: custom });
    const x = mirror ? 0 : source.W;
    assert.deepEqual(segment(plan.door), segment([[x, 5.1], [x, 6]]));
    assert.deepEqual(plan.windows, []);
  }
});
