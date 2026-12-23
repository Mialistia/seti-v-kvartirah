import test from 'node:test';
import assert from 'node:assert/strict';

for (const name of ['engine', 'plan', 'rooms', 'room-network', 'room-netview', 'room-result']) {
  await import(`../docs/assets/js/${name}.js`);
}
const M = RoomModel;

function fixture() {
  const draft = M.demo();
  draft.rooms.forEach(r => { r.x -= 100; r.y += 230; });
  draft.rooms[0].name = 'Гостиная <1>';
  draft.network = [{ id: 'D1', type: 'router', name: 'Мой роутер', roomId: 1, x: 70, y: 80, uplink: 'entry' }];
  const geom = {
    W: 8.2, H: 7.1, own: true, title: 'План & сеть',
    rooms: draft.rooms.map(r => [r.name, M.types[r.type][1], [[
      (r.x + 100) / 100, (r.y - 230) / 100, (r.x + r.w + 100) / 100, (r.y + r.h - 230) / 100
    ]]]),
    walls: [], pos: { entry: [4.75, 6.85] }
  };
  return {
    input: { plan: { draft } }, geom,
    map: { step: .5, pts: [[.25, .25, -36]] },
    manualMap: { step: .5, pts: [[.75, .75, -82]] }
  };
}

test('Ручной план: координаты от границ, ручное покрытие и только заданные связи', () => {
  const result = fixture();
  assert.doesNotMatch(RoomResult.svg(result,null,true), /class="rs-net-cable /);
  result.input.plan.draft.network[0].route=[{x:-30,y:915}];
  const html = RoomResult.svg(result, { aps: [[2, 1]] }, true);
  assert.match(html,/points="475,685 70,685 70,80"/);
  assert.match(html, /viewBox="-40 -40 900 790"/);
  assert.match(html, /Гостиная &lt;1&gt;/);
  assert.match(html, /План &amp; сеть/);
  for (const type of ['door', 'entry', 'window']) assert.match(html, new RegExp(`class="nc-result-${type}"`));
  assert.match(html, /class="nc-result-heat"[^>]*><path fill="#d73027" d="M50 50/);
  assert.match(html, /data-device="D1" transform="translate\(70 80\)"/);
  assert.match(html, /class="rs-net-cable rs-net-router/);
  assert.doesNotMatch(html, /nc-result-aps|#006837/);
});

test('Автоматический план: точки выбранного варианта и его покрытие', () => {
  const html = RoomResult.svg(fixture(), { aps: [[2, 1]], cable: [true] });
  assert.match(html, /class="nc-result-heat"[^>]*><path fill="#006837" d="M0 0/);
  assert.match(html, /class="nc-result-aps"><circle cx="200" cy="100"/);
  assert.doesNotMatch(html, /rs-net-cable|<polyline|data-device|#d73027/);
});

test('Обычный расчёт использует масштабированные комнаты и стены', () => {
  const R = fixture();
  R.input = {};
  R.geom.own = false;
  R.geom.walls = [[4.6, 0, 4.6, 4.1, 'W1'], [1.2, 4.1, 2.6, 4.1, 'O']];
  R.geom.door = [[4.3, 7.1], [5.2, 7.1]];
  R.geom.windows = [[[.7, 0], [3.65, 0]]];
  const html = RoomResult.svg(R, null);
  assert.match(html, /<rect x="0" y="0" width="460" height="410" fill="#f8efdf"/);
  assert.match(html, /<line x1="460" y1="0" x2="460" y2="410" stroke="#263238"/);
  assert.match(html, /class="nc-result-passage" transform="translate\(120 410\)"/);
  assert.match(html, /class="nc-result-entry" transform="translate\(430 710\)"/);
  assert.match(html, /class="nc-result-window" transform="translate\(70 0\)"/);
});

test('Прежний собственный план без черновика сохраняет прежнюю отрисовку', () => {
  const R = fixture();
  R.input = {};
  assert.equal(RoomResult.svg(R, null), NetPlan.planSvg(R, null));
});
