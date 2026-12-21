// Перенос типовых планов в редактор комнат. Исходные метры переводятся в сантиметры.
(function (root) {
  "use strict";

  const cm = value => Math.round(value * 100);
  const typeByCode = { "ж": "living", "к": "kitchen", "с": "bath", "п": "hall", "х": "store" };

  // Сохраняем нижнюю часть прихожей К2 целиком, чтобы её стык не пересекал входную дверь.
  // Вертикальные полосы верхней части позволяют включить уступ высотой 40 см в соседнюю секцию.
  function rectangles(parts) {
    if (parts.length === 1) return parts;
    const [base, ...upper] = parts;
    const xs = [...new Set(upper.flatMap(([x1, , x2]) => [x1, x2]))].sort((a, b) => a - b);
    const result = [base];
    for (let i = 1; i < xs.length; i++) {
      const left = xs[i - 1], right = xs[i];
      const spans = upper.filter(([x1, , x2]) => x1 <= left && x2 >= right)
        .sort((a, b) => a[1] - b[1]);
      for (const [, top, , bottom] of spans) {
        const prev = result.at(-1);
        if (prev?.[0] === left && prev[3] === top) prev[3] = bottom;
        else result.push([left, top, right, bottom]);
      }
    }
    return result;
  }

  function make(plans, cls, mirror = false) {
    const M = root.RoomModel;
    const plan = plans.plans[root.NetEngine.PLAN_OF[cls]];
    if (!plan) throw Error("Типовой план не найден.");
    const width = cm(plan.W);
    const tx = x => mirror ? width - cm(x) : cm(x);
    const rooms = [], materials = {}, openings = [];
    for (const [name, code, parts] of plan.rooms) {
      for (const [x1, y1, x2, y2] of rectangles(parts)) {
        const type = code === "ж" && name.startsWith("Спальня") ? "bed" : typeByCode[code];
        const room = M.room(type, rooms.length + 1, Math.min(tx(x1), tx(x2)), cm(y1),
          cm(x2) - cm(x1), cm(y2) - cm(y1));
        room.name = M.nameFor(rooms, name);
        rooms.push(room);
      }
    }
    const walls = M.walls(rooms);
    const line = ([x1, y1, x2, y2]) => {
      const v = x1 === x2;
      const a = v ? cm(y1) : tx(x1), b = v ? cm(y2) : tx(x2);
      return { v, c: v ? tx(x1) : cm(y1), a: Math.min(a, b), b: Math.max(a, b) };
    };
    const sourceWalls = plan.walls.map(coords => ({ ...line(coords), material: coords[4] }));
    const sameLine = (a, b) => a.v === b.v && a.c === b.c;
    for (const w of walls.filter(w => w.n)) {
      const source = sourceWalls.find(z => sameLine(w, z) && z.a < w.b && z.b > w.a &&
        z.material !== "W4" && z.material !== "O");
      materials[w.key] = source?.material ?? "O";
    }
    function addOpening(wall, a, b, type) {
      const { r, side } = wall;
      openings.push({ id: r.id, side, at: (a + b) / 2 - M.edge(r, side).a,
        size: b - a, type, key: openings.length + 1 });
    }
    function addOpeningOnLine(z, type, internal) {
      const wall = walls.find(w => Boolean(w.n) === internal && sameLine(w, z) && w.a <= z.a && w.b >= z.b);
      if (!wall) throw Error("Проём типового плана выходит за границы стены.");
      addOpening(wall, z.a, z.b, type);
    }
    for (const z of sourceWalls) {
      if (z.material === "W4") addOpeningOnLine(z, "door", true);
      if (z.material === "O") addOpeningOnLine(z, "passage", true);
    }
    for (const window of plan.windows ?? []) addOpeningOnLine(line(window.flat()), "window", false);
    if (plan.door) {
      addOpeningOnLine(line(plan.door.flat()), "entry", false);
    } else {
      const [x, y] = plan.pos.entry;
      const candidates = walls.filter(w => !w.n && w.b - w.a >= 40).map(w => {
        const along = w.v ? cm(y) : tx(x), across = w.v ? tx(x) : cm(y);
        const distance = Math.hypot(w.c - across, M.clamp(along, w.a, w.b) - along);
        return { w, along, distance };
      });
      const { w, along } = candidates.sort((a, b) => a.distance - b.distance)[0];
      const half = Math.min(45, Math.floor((w.b - w.a) / 2));
      const mid = M.clamp(along, w.a + half, w.b - half);
      addOpening(w, mid - half, mid + half, "entry");
    }
    return { rooms, materials, openings, template: cls, mirror: Boolean(mirror) };
  }

  root.RoomTemplates = { make };
})(globalThis);
