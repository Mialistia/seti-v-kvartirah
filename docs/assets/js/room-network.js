// Сетевой черновик редактора комнат. Координаты устройств хранятся в сантиметрах от угла комнаты.
(function (root) {
  "use strict";

  const maxDevices = 64;
  const maxBends = 256;
  const defaultPorts = { router: 4, switch: 8, ap: 1, jack: 2, pc: 1, tv: 1 };
  const client=d=>d.type==="pc"||d.type==="tv";
  const wired=d=>client(d)||d.type==="jack";
  const namesByType={jack:"RJ-45",pc:"ПК",tv:"Телевизор"};
  function accepts(d,source){
    if(!source)return !wired(d);
    if(client(source))return false;
    if(client(d))return source.type==="jack";
    if(source.type==="jack")return false;
    if(d.type==="jack")return source.type==="router"||source.type==="switch";
    return true;
  }
  const inside = (r, x, y) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  const byId = (items) => new Map(items.map(item => [item.id, item]));

  function point(s, device) {
    const r = s.rooms.find(room => room.id === device.roomId);
    if (!r) throw Error("Комната устройства не найдена.");
    return { x: r.x + device.x, y: r.y + device.y };
  }

  function bendInside(b, bend) {
    return bend && typeof bend === "object" && !Array.isArray(bend) &&
      [bend.x, bend.y].every(Number.isFinite) && inside(b, bend.x, bend.y);
  }

  function routeOf(route, uplink, b) {
    if (route == null) return route;
    if (uplink === null) throw Error("Сначала выберите, куда подключено устройство.");
    if (!Array.isArray(route) || route.length > maxBends) {
      throw Error("Кабельная трасса должна содержать не более 256 поворотов.");
    }
    return Array.from(route, bend => {
      if (!bendInside(b, bend)) throw Error("Поворот кабеля должен находиться в габаритах плана.");
      return { x: bend.x, y: bend.y };
    });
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
      Object.assign(item,root.Engineering?.clean(device));
      if(wired(item)){item.ports=defaultPorts[type];item.poe=0}
      if(device.powered===true&&type!=="jack")item.powered=true;
      const clean = { ...item, roomId, x, y };
      if (Object.hasOwn(device, "route")) {
        const route = routeOf(device.route, uplink, b);
        if (route !== undefined) clean.route = route;
      }
      network.push(clean);
      classic.push({ ...item, ...(item.model?{roomId}:{}), pos: [(r.x + x - b.x) / 100, (r.y + y - b.y) / 100] });
    }
    if (classic.length) root.NetLayout.validateNetwork({ W: b.w / 100, H: b.h / 100, network: classic },true);
    const map=byId(network),taken=new Set();
    for(const d of network){
      if(!d.uplink)continue;
      if(!accepts(d,map.get(d.uplink)))throw Error("Подключите RJ-45 к роутеру или коммутатору, а ПК и ТВ — к розетке.");
      if(client(d)){
        if(taken.has(d.uplink))throw Error("Эта розетка уже занята. Выберите другую.");
        taken.add(d.uplink);
      }
    }
    return { network, classic, b };
  }

  const validate = (s) => read(s).network;

  function path(s, d) {
    if (!Array.isArray(d.route) || d.uplink === null) return [];
    const source = d.uplink === "entry" ? null : s.network?.find(item => item.id === d.uplink);
    const start = d.uplink === "entry" ? root.RoomModel.entry(s) : source && point(s, source);
    if (!start) return [];
    return [start, ...d.route.map(({ x, y }) => ({ x, y })), point(s, d)];
  }

  function lengthM(s, d) {
    const points = path(s, d);
    if (!points.length) return null;
    let length = 0;
    for (let i = 1; i < points.length; i++) {
      length += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
    }
    return length / 100;
  }

  function toPlan(s) {
    const { network, classic, b } = read(s);
    const clean = { ...s, network };
    return classic.map((d, i) => {
      const device = network[i], cableM = lengthM(clean, device);
      if (cableM === null) return d;
      return { ...d, cableM, route: device.route.map(({ x, y }) => [(x - b.x) / 100, (y - b.y) / 100]) };
    });
  }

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
    const base = namesByType[type]||root.NetLayout.DEV_NAME[type], names = new Set(network.map(d => d.name));
    let name = base, suffix = 2;
    while (names.has(name)) name = base + " " + suffix++;
    const connected = network.filter(d => reachesEntry(d, devices));
    const router = connected.find(d => d.type === "router");
    const sw = connected.find(d => d.type === "switch");
    let uplink = null;
    if (type === "router") uplink = "entry";
    if (type === "switch") uplink = router?.id ?? null;
    if (type === "ap"||type==="jack") uplink = sw?.id ?? router?.id ?? null;
    if(client({type})){
      const available=network.filter(t=>t.type==="jack"&&!network.some(o=>o.uplink===t.id));
      const distance=t=>{const p=point(s,t);return Math.hypot(p.x-x,p.y-y)};
      uplink=available.sort((a,b)=>distance(a)-distance(b))[0]?.id??null;
    }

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
    const previousUplink = d.uplink;
    for (const key of ["type", "name", "ports", "poe", "uplink", "powered","model","cost","radio","feed"]) {
      if (Object.hasOwn(patch, key)) d[key] = patch[key];
    }
    if (d.uplink !== previousUplink && Array.isArray(d.route)) d.route = null;
    if (Object.hasOwn(patch, "route")) d.route = patch.route;
    return validate({ ...s, network });
  }

  function reconnect(previous, remaining) {
    const old = byId(previous), keep = byId(remaining);
    return remaining.map(d => {
      let up = d.uplink;
      while (up !== null && up !== "entry" && !keep.has(up)) up = old.get(up).uplink;
      if(up!==d.uplink&&(wired(d)||(up==="entry"&&d.type!=="router")))up=null;
      if (up !== d.uplink && Array.isArray(d.route)) return { ...d, uplink: up, route: null };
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

  function reflow(before, after, follow=false) {
    const previous = validate(before), oldRooms = byId(before.rooms), rooms = byId(after.rooms);
    const added = after.rooms.filter(r => !oldRooms.has(r.id));
    const b = root.RoomModel.limits(after.rooms);
    const remaining = [];
    for (const d of previous) {
      const kept = rooms.get(d.roomId);
      if (!kept) continue;
      const old = oldRooms.get(d.roomId), cut = splitOff(old, kept, added);
      const x = old.x + d.x, y = old.y + d.y;
      if (follow && Array.isArray(d.route)) d.route=d.route.map(p=>root.RoomModel.followPoint(before,after,p));
      if (Array.isArray(d.route) && d.route.some(bend => !bendInside(b, bend))) d.route = null;
      if (cut && !inside(kept, x, y) && inside(cut, x, y)) {
        remaining.push({ ...d, roomId: cut.id, x: x - cut.x, y: y - cut.y });
      } else {
        remaining.push({ ...d, x: Math.min(d.x, kept.w), y: Math.min(d.y, kept.h) });
      }
    }
    return validate({ ...after, network: reconnect(previous, remaining) });
  }

  // Покрытие отрезка объединением комнат. Движение вдоль стены разрешено.
  function insidePlan(rooms,p,q){
    const intervals=[];
    for(const r of rooms){
      let lo=0,hi=1;
      for(const [axis,len] of [["x","w"],["y","h"]]){
        const d=q[axis]-p[axis],a=r[axis]-p[axis],b=a+r[len];
        if(!d){if(a>0||b<0)hi=-1;continue}
        lo=Math.max(lo,Math.min(a/d,b/d));
        hi=Math.min(hi,Math.max(a/d,b/d));
      }
      if(lo<=hi)intervals.push([lo,hi]);
    }
    let end=0;
    for(const [a,b] of intervals.sort((a,b)=>a[0]-b[0])){
      if(a>end+1e-9)return false;
      end=Math.max(end,b);
      if(end>=1)return true;
    }
    return false;
  }
  function outside(s){
    return (s.network||[]).filter(d=>{
      const points=path(s,d);
      return points.some((p,i)=>i&&!insidePlan(s.rooms,points[i-1],p));
    });
  }
  function issues(s){
    const list=s.connectedOnly?audit(s.network).issues:warnings(s);
    for(const d of outside(s))list.push(`«${d.name}» — кабель выходит за контур квартиры. Проверьте повороты и длину.`);
    return list;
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

  function audit(network){
    const power=root.Engineering?.poeIssues(network)||new Map();
    const by=byId(network),problems=new Map(),ready=new Set();
    for(const node of network){
      let d=node;
      const seen=new Set();
      while(d){
        let reason="";
        if(power.has(d.id))reason=power.get(d.id);
        else if(seen.has(d.id))reason="цикл";
        else if(!d.uplink)reason="нет подключения";
        else if(1+network.filter(x=>x.uplink===d.id).length>d.ports)reason="не хватает портов";
        else if(!Array.isArray(d.route))reason="нет трассы кабеля";
        else if(d.type!=="jack"&&!d.powered)reason="питание не подтверждено";
        else if(d.uplink==="entry"&&d.type!=="router")reason="нет роутера на вводе";
        else if(d.uplink!=="entry"&&!by.has(d.uplink))reason="нет источника";
        if(reason){problems.set(node.id,`${node.name} — ${d===node?"":d.name+" / "}${reason}`);break}
        if(d.uplink==="entry"){ready.add(node.id);break}
        seen.add(d.id);d=by.get(d.uplink);
      }
    }
    return {ready,issues:[...problems.values()]};
  }
  function orthogonal(points){
    const out=[];
    for(const p of points){
      const prev=out.at(-1);
      if(prev&&prev.x===p.x&&prev.y===p.y)continue;
      if(prev&&prev.x!==p.x&&prev.y!==p.y)out.push({x:p.x,y:prev.y});
      out.push(p);
    }
    return out;
  }
  root.RoomNetwork = { outside,issues,insidePlan,accepts,client,wired,audit, orthogonal, validate, add, move, update, remove, reflow, point, path, lengthM, toPlan, warnings };
})(globalThis);
