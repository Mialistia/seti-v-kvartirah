// Сетевой черновик редактора комнат. Координаты устройств хранятся в сантиметрах от угла комнаты.
(function (root) {
  "use strict";

  const maxDevices = 64;
  const defaultPorts = { router: 4, switch: 8, ap: 1 };
  const inside = (r, x, y) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  const byId = (items) => new Map(items.map(item => [item.id, item]));

  function point(s, device) {
    const r = s.rooms.find(room => room.id === device.roomId);
    if (!r) throw Error("Комната устройства не найдена.");
    return { x: r.x + device.x, y: r.y + device.y };
  }

  function read(s) {
    if (!s || !Array.isArray(s.rooms)) throw Error("Неверный формат проекта.");
    const source = s.network === undefined ? [] : s.network;
    if (!Array.isArray(source) || source.length > maxDevices) {
      throw Error("Укажите список из не более чем 64 сетевых устройств.");
    }

    const rooms = byId(s.rooms), network = [], classic = [];
    const b = root.RoomModel.limits(s.rooms);
    for (const device of source) {
      if (!device || typeof device !== "object" || Array.isArray(device)) {
        throw Error("Неверный формат сетевого устройства.");
      }
      const { id, type, name, ports, poe, uplink, roomId, x, y } = device;
      if (typeof type !== "string" || !Object.hasOwn(defaultPorts, type)) {
        throw Error("Неизвестный тип сетевого устройства.");
      }
      if (id === "entry") throw Error("ID «entry» зарезервирован для ввода провайдера.");
      if (typeof name !== "string" || /[<>\u0000-\u001f\u007f]/.test(name)) {
        throw Error("В названии устройства недопустимые символы.");
      }
      const r = rooms.get(roomId);
      if (!r || ![x, y].every(Number.isSafeInteger) || x < 0 || y < 0 || x > r.w || y > r.h) {
        throw Error("Устройство должно находиться внутри своей комнаты.");
      }
      const item = { id, type, name: name.trim(), ports, poe, uplink };
      network.push({ ...item, roomId, x, y });
      classic.push({ ...item, pos: [(r.x + x - b.x) / 100, (r.y + y - b.y) / 100] });
    }
    if (classic.length) root.NetLayout.validateNetwork({ W: b.w / 100, H: b.h / 100, network: classic });
    return { network, classic };
  }

  const validate = (s) => read(s).network;
  const toPlan = (s) => read(s).classic;

  function position(s, x, y, preferredId) {
    if (![x, y].every(Number.isFinite)) throw Error("Неверные координаты устройства.");
    const candidates = s.rooms.filter(r => inside(r, x, y));
    const r = candidates.find(r => r.id === preferredId) || candidates[0];
    if (!r) throw Error("Поместите устройство внутри комнаты.");
    return { roomId: r.id, x: Math.round(x - r.x), y: Math.round(y - r.y) };
  }

  function find(network, id) {
    const d = network.find(d => d.id === id);
    if (!d) throw Error("Сетевое устройство не найдено.");
    return d;
  }

  function reachesEntry(d, devices) {
    for (let up = d.uplink; up !== null; up = devices.get(up).uplink) {
      if (up === "entry") return true;
    }
    return false;
  }

  function add(s, type, x, y) {
    if (typeof type !== "string" || !Object.hasOwn(defaultPorts, type)) {
      throw Error("Неизвестный тип сетевого устройства.");
    }
    const network = validate(s), devices = byId(network);
    let number = 1;
    while (devices.has("D" + number)) number++;
    const base = root.NetLayout.DEV_NAME[type], names = new Set(network.map(d => d.name));
    let name = base, suffix = 2;
    while (names.has(name)) name = base + " " + suffix++;
    const connected = network.filter(d => reachesEntry(d, devices));
    const router = connected.find(d => d.type === "router");
    const sw = connected.find(d => d.type === "switch");
    let uplink = null;
    if (type === "router") uplink = "entry";
    if (type === "switch") uplink = router?.id ?? null;
    if (type === "ap") uplink = sw?.id ?? router?.id ?? null;

    network.push({ id: "D" + number, type, name, ports: defaultPorts[type], poe: 0, uplink,
      ...position(s, x, y) });
    return validate({ ...s, network });
  }

  function move(s, id, x, y) {
    const network = validate(s), d = find(network, id);
    Object.assign(d, position(s, x, y, d.roomId));
    return network;
  }

  function update(s, id, patch) {
    const network = validate(s), d = find(network, id);
    if (!patch || typeof patch !== "object" || Array.isArray(patch)) {
      throw Error("Неверные свойства сетевого устройства.");
    }
    for (const key of ["type", "name", "ports", "poe", "uplink"]) {
      if (Object.hasOwn(patch, key)) d[key] = patch[key];
    }
    return validate({ ...s, network });
  }

  function reconnect(previous, remaining) {
    const old = byId(previous), keep = byId(remaining);
    return remaining.map(d => {
      let up = d.uplink;
      while (up !== null && up !== "entry" && !keep.has(up)) up = old.get(up).uplink;
      return { ...d, uplink: up };
    });
  }

  function remove(s, id) {
    const network = validate(s);
    find(network, id);
    return reconnect(network, network.filter(d => d.id !== id));
  }

  function splitOff(old, kept, added) {
    if (old.x !== kept.x || old.y !== kept.y) return undefined;
    if (old.h === kept.h && old.w > kept.w) {
      return added.find(r => r.x === kept.x + kept.w && r.y === old.y &&
        r.h === old.h && r.w === old.w - kept.w);
    }
    if (old.w === kept.w && old.h > kept.h) {
      return added.find(r => r.y === kept.y + kept.h && r.x === old.x &&
        r.w === old.w && r.h === old.h - kept.h);
    }
  }

  function reflow(before, after) {
    const previous = validate(before), oldRooms = byId(before.rooms), rooms = byId(after.rooms);
    const added = after.rooms.filter(r => !oldRooms.has(r.id));
    const remaining = [];
    for (const d of previous) {
      const kept = rooms.get(d.roomId);
      if (!kept) continue;
      const old = oldRooms.get(d.roomId), cut = splitOff(old, kept, added);
      const x = old.x + d.x, y = old.y + d.y;
      if (cut && !inside(kept, x, y) && inside(cut, x, y)) {
        remaining.push({ ...d, roomId: cut.id, x: x - cut.x, y: y - cut.y });
      } else {
        remaining.push({ ...d, x: Math.min(d.x, kept.w), y: Math.min(d.y, kept.h) });
      }
    }
    return validate({ ...after, network: reconnect(previous, remaining) });
  }

  function warnings(s) {
    const network = validate(s), devices = byId(network), counts = new Map(), messages = [];
    for (const d of network) {
      if (devices.has(d.uplink)) counts.set(d.uplink, (counts.get(d.uplink) || 0) + 1);
    }
    for (const d of network) {
      const used = (counts.get(d.id) || 0) + Number(d.uplink !== null);
      if (used > d.ports) messages.push(`«${d.name}» — не хватает портов (нужно ${used}, доступно ${d.ports}).`);
      if (!reachesEntry(d, devices)) messages.push(`«${d.name}» — нет связи с вводом провайдера.`);
    }
    return messages;
  }

  root.RoomNetwork = { validate, add, move, update, remove, reflow, point, toPlan, warnings };
})(globalThis);
