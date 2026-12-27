// Сетевой слой студии: схема подключений, свойства устройств и поле сигнала.
(function (root) {
  "use strict";

  const types = {
    jack:["Розетка RJ-45","M3 3h18v18H3zM6 8h12v6h-3v3H9v-3H6zM9 8v3m3-3v3m3-3v3"],
    pc:["Компьютер","M2 4h20v13H2zM12 17v4M7 21h10"],
    tv:["Телевизор","M2 5h20v13H2zM8 18l-3 3m11-3 3 3M5 8h4"],
    router: ["Роутер", "M3 16h18v5H3zM6 16V9m12 7V9m-9 9.5h.01m3 0h.01M8 6a6 6 0 0 1 8 0m-6 2a3 3 0 0 1 4 0"],
    ap: ["Точка доступа", "M3 9a13 13 0 0 1 18 0M6 12.5a8.6 8.6 0 0 1 12 0m-9 3.2a4.3 4.3 0 0 1 6 0m-3 3h.01"],
    switch: ["Коммутатор", "M3 6h18v12H3zM6.5 10h2.5v3h-2.5zm4.25 0h2.5v3h-2.5zM15 10h2.5v3H15z"]
  };
  const esc = value => String(value ?? "").replace(/[&<>"]/g, c => ({"&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;"})[c]);
  const name = d => d.name || types[d.type][0];
  const selectedId = selected => typeof selected === "object" ? selected?.id : selected;
  const formatLength = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 2 });
  const glyph = type => `<path d="${types[type][1]}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>`;
  const icon = type => `<svg class="rs-net-icon rs-net-${type}" width="27" height="27" viewBox="-4 -4 32 32" aria-hidden="true">${glyph(type)}</svg>`;
  let cache;

  function compact(text) {
    const chars = Array.from(text);
    return esc(chars.length > 16 ? chars.slice(0, 15).join("") + "…" : text);
  }

  function cable(d, points, length, active) {
    let start = points[0], end = points[1], span = 0;
    for (let i = 1; i < points.length; ++i) {
      const a = points[i - 1], b = points[i], size = Math.hypot(b.x - a.x, b.y - a.y);
      if (size <= span) continue;
      start = a;
      end = b;
      span = size;
    }
    const {x: u, y: v} = start, {x, y} = end, dx = x - u, dy = y - v;
    const turn = dx < 0 ? -1 : 1, offset = span < 45 ? 24 : 9;
    const lx = (x + u) / 2 + turn * dy / (span || 1) * offset;
    const ly = (y + v) / 2 - (span ? turn * dx / span * offset : 23);
    const coords = points.map(p => `${p.x},${p.y}`).join(" ");
    const parts=active?points.slice(1).map((b,i)=>{
      const a=points[i],dist=Math.hypot(b.x-a.x,b.y-a.y);
      if(dist<54)return "";
      const total=points.slice(1).reduce((sum,p,j)=>sum+Math.hypot(p.x-points[j].x,p.y-points[j].y),0);
      return `<text x="${(a.x+b.x)/2}" y="${(a.y+b.y)/2+15}">${formatLength.format(length*dist/total)} м</text>`;
    }).join(""):"";
    return `<g class="rs-net-cable rs-net-${d.type}${active ? " rs-net-active" : ""}" pointer-events="none"><polyline class="rs-net-cable-halo" points="${coords}"/><polyline class="rs-net-cable-wire" points="${coords}"/><text x="${lx}" y="${ly}">Σ ${formatLength.format(length)} м</text>${parts}</g>`;
  }

  function bendHandles(d, points) {
    return points.slice(1, -1).map(({x,y}, index) =>
      `<g class="rs-net-bend rs-net-${d.type}" data-bend="${index}" transform="translate(${x} ${y})" pointer-events="none"><title>Поворот ${index + 1}</title><circle class="rs-net-bend-dot" r="5"/><circle class="rs-net-bend-hit" r="12" fill="transparent" pointer-events="all"/></g>`).join("");
  }

  function device(d, p, X, Y, active) {
    return `<g class="rs-net-node rs-net-${d.type}${active ? " rs-net-active" : ""}" data-device="${esc(d.id)}" transform="translate(${X(p.x)} ${Y(p.y)})" pointer-events="none">
      <title>${esc(root.Engineering?.models.get(d.model)?.name||types[d.type][0])} · ${esc(name(d))}</title>
      ${active ? '<rect class="rs-net-ring" x="-18" y="-18" width="36" height="36" rx="12"/>' : ""}
      <rect class="rs-net-body" x="-14" y="-14" width="28" height="28" rx="9"/>
      <g transform="translate(-10 -10) scale(.833333)">${glyph(d.type)}</g>
      <text y="25">${compact(name(d))}</text>
      <rect class="rs-net-hit" x="-19" y="-19" width="38" height="38" rx="10" fill="transparent" pointer-events="all"/>
    </g>`;
  }

  function devices(s, X, Y, selected) {
    const list = s.network || [], net = root.RoomNetwork, id = selectedId(selected);
    if (!list.length) return "";
    const entry = list.some(d => d.uplink === "entry") ? root.RoomModel.entry(s) : null;
    const links = [], nodes = [];
    let active = "", activeLink = "", bends = "";
    for (const d of list) {
      const p = net.point(s, d), own = d.id === id;
      if (!p) continue;
      const path = net.path(s, d);
      if (path.length >= 2) {
        const points = path.map(({x,y}) => ({x:X(x), y:Y(y)}));
        const link = cable(d, points, net.lengthM(s, d), own || d.uplink === id);
        if (own) {
          activeLink = link;
          bends = bendHandles(d, points);
        } else links.push(link);
      }
      const node = device(d, p, X, Y, own);
      if (own) active = node;
      else nodes.push(node);
    }
    const inlet = entry ? `<g class="rs-net-entry" transform="translate(${X(entry.x)} ${Y(entry.y)})" pointer-events="none">
      <title>Ввод провайдера</title><circle r="8"/><path d="M-4 0h7M0-3l3 3-3 3"/><text y="18">Ввод</text></g>` : "";
    return links.join("") + activeLink + inlet + nodes.join("") + active + bends;
  }

  const fallbackRSSI = [[-40, "#006837", "≥ −40"], [-50, "#1a9850", "−50…−40"], [-60, "#66bd63", "−60…−50"],
    [-67, "#a6d96a", "−67…−60"], [-72, "#fee08b", "−72…−67"], [-80, "#fc8d59", "−80…−72"], [-Infinity, "#d73027", "< −80"]];
  const signalScale = () => root.NetPlan?.RSSI || fallbackRSSI;

  function heatPaths(plan, view) {
    const scale = signalScale(), paths = new Map(scale.map(([, color]) => [color, []]));
    const boxes = plan.rooms.flatMap(([, , rects]) => rects);
    const half = view.step / 2;
    const cm = n => Number((n * 100).toFixed(2));
    for (const [x, y, level] of view.pts) {
      const box = boxes.find(([left, top, right, bottom]) => x >= left && x <= right && y >= top && y <= bottom);
      const band = scale.find(([threshold]) => level >= threshold);
      if (!box || !band) continue;
      const [left, top, right, bottom] = box;
      const x0 = Math.max(left, x - half), y0 = Math.max(top, y - half);
      // У последнего центра может остаться узкая полоса до стены.
      const x1 = x + view.step >= right - .001 ? right : x + half;
      const y1 = y + view.step >= bottom - .001 ? bottom : y + half;
      paths.get(band[1]).push(`M${cm(x0)} ${cm(y0)}H${cm(x1)}V${cm(y1)}H${cm(x0)}Z`);
    }
    return Array.from(paths, ([color, path]) => path.length ? `<path fill="${color}" d="${path.join("")}"/>` : "").join("");
  }

  function heat(s, X, Y, k, opts) {
    const eng = opts?.eng, plans = opts?.plans, fields = opts?.form?.elements;
    if (!eng?.preview) throw Error("Карта покрытия недоступна.");
    const ready=s.connectedOnly?root.RoomNetwork.audit(s.network).ready:null;
    const band=s.band||"5";
    const nodes=(s.network||[]).filter(d=>(!ready||ready.has(d.id))&&(root.Engineering?root.Engineering.source(d,band):["router","ap"].includes(d.type)));
    const radios=nodes.map(d=>root.Engineering?.source(d,band));
    const points=nodes
      .map(d => root.RoomNetwork.point(s, d)).filter(Boolean);
    if (!points.length) throw Error(ready?"Нет проверенных узлов. Проверьте трассы, порты и питание.":"Добавьте роутер или точку с поддержкой выбранного диапазона.");

    const bounds = root.RoomModel.limits(s.rooms);
    const aps = points.map(p => [(p.x - bounds.x) / 100, (p.y - bounds.y) / 100]);
    const constr = fields?.constr?.value || "", loss = Number(fields?.L_W1?.value);
    const L_W1 = loss >= 1 && loss <= 40 ? loss : null;
    const key = JSON.stringify([s.rooms, s.openings, s.materials, s.profile, s.overrides, band,radios,aps, constr, L_W1]);
    if (!cache || cache.key !== key || cache.eng !== eng || cache.plans !== plans) {
      const plan = root.RoomModel.toPlan(s, opts);
      const view = eng.preview({ plan, cls: plan.cls, constr, L_W1 }, aps,null,band,radios);
      if (!view?.pts?.length || !(view.step > 0)) throw Error("Для этого плана не удалось построить карту покрытия.");
      const paths = heatPaths(plan, view);
      if (!paths) throw Error("Для этого плана не удалось построить карту покрытия.");
      cache = { key, eng, plans, paths,view };
    }
    return `<g class="rs-net-heat" pointer-events="none" opacity=".61" shape-rendering="crispEdges" transform="translate(${X(bounds.x)} ${Y(bounds.y)}) scale(${k})">${cache.paths}</g>`;
  }

  function legend(s) {
    const bars = signalScale().slice().reverse().map(([, color, label]) =>
      `<span style="background:${color}" title="${esc(label)} дБм"></span>`).join("");
    return `<div class="rs-net-legend"><strong>Сигнал ${s.band||"5"} ГГц, дБм</strong><div class="rs-net-scale">${bars}</div><div class="rs-net-ticks"><span>&lt; −80</span><span>−67</span><span>≥ −40</span></div></div>`;
  }

  function warningList(s) {
    const warnings = s.connectedOnly?root.RoomNetwork.audit(s.network).issues:root.RoomNetwork.warnings(s);
    return warnings.length ? `<details class="rs-net-warnings"><summary>Предупреждения · ${warnings.length}</summary><ul>${warnings.map(w => `<li>${esc(w)}</li>`).join("")}</ul></details>` : "";
  }

  function option(value, text, selected) {
    return `<option value="${esc(value)}"${value === selected ? " selected" : ""}>${esc(text)}</option>`;
  }

  function uplinkOptions(list, d) {
    const current = d.uplink || "", blocked = new Set([d.id]);
    for (const id of blocked) for (const item of list) if (item.uplink === id) blocked.add(item.id);
    return option("", "Без подключения", current) + (root.RoomNetwork.wired(d)?"":option("entry", "Ввод провайдера", current)) +
      list.filter(item => !blocked.has(item.id)&&root.RoomNetwork.accepts(d,item)&&!(item.type==="jack"&&list.some(n=>n.id!==d.id&&n.uplink===item.id))).map(item => option(item.id, name(item), current)).join("");
  }

  function routePanel(s, d) {
    if (!d.uplink) return "";
    const length = root.RoomNetwork.lengthM(s, d), routed = length !== null;
    return `<div class="rs-net-route"><small>${routed ? `Длина кабеля · ${formatLength.format(length)} м` : "Кабель не проложен"}</small>
      <button type="button" data-a="route">${routed ? "Изменить трассу" : root.RoomNetwork.client(d)?"Проложить патч-корд":"Проложить кабель"}</button>
      ${routed ? '<button type="button" class="rs-red" data-a="unroute">Удалить трассу</button>' : ""}</div>`;
  }

  function inspector(s, selected, coverage) {
    const list = s.network || [], d = list.find(item => item.id === selectedId(selected));
    const warnings = warningList(s);
    if (d) {
      const room = s.rooms.find(r => r.id === d.roomId);
      return `<h3 class="rs-net-heading">${icon(d.type)}<span>${types[d.type][0]}${room ? `<small>${esc(room.name)}</small>` : ""}</span><button type="button" class="rs-net-clear" data-a="none" title="Снять выделение" aria-label="Снять выделение">×</button></h3>
        ${routePanel(s, d)}${root.Engineering?.panel(s,d)||""}
        ${d.type==="jack"?"":`<label>Питание<select data-net-field="powered"><option value="0">Не проверено</option><option value="1" ${d.powered?"selected":""}>Подтверждено</option></select></label>`}
        <label>Название<input data-net-field="name" maxlength="40" value="${esc(name(d))}"></label>
        <label>Подключение (uplink)<select data-net-field="uplink">${uplinkOptions(list, d)}</select></label>
        ${root.RoomNetwork.wired(d)?"":`<div class="rs-row rs-net-numbers"><label>Порты<input data-net-field="ports" ${d.model&&root.Engineering?.models.get(d.model)?.type!=="Mesh-система"?"readonly":""} type="number" min="1" max="64" step="1" value="${esc(d.ports)}"></label>
        <label>PoE, Вт<input data-net-field="poe" ${d.model?"readonly":""} type="number" min="0" max="1000" step="any" value="${esc(d.poe)}"></label></div>`}
        <button type="button" class="rs-red rs-net-remove" data-a="del">Удалить устройство</button>${coverage ? legend(s) : ""}${warnings}`;
    }
    const rows = list.map(item => `<button type="button" data-device-pick="${esc(item.id)}">${icon(item.type)}<span>${esc(name(item))}<small>${esc(root.Engineering?.models.get(item.model)?.name||types[item.type][0])}</small></span></button>`).join("");
    const length = list.reduce((sum, item) => sum + (root.RoomNetwork.lengthM(s, item) ?? 0), 0);
    return `<h3 class="rs-net-heading">Устройства${list.length ? `<small>${list.length}</small>` : ""}</h3>
      ${root.Engineering?.panel(s,null)||""}${list.length ? `<div class="rs-net-total">Кабели · <strong>${formatLength.format(length)} м</strong></div>` : ""}
      ${list.length ? `<div class="rs-net-list">${rows}</div>` : '<div class="rs-net-tip">Выберите тип устройства и нажмите на план.</div>'}
      ${coverage ? legend(s) : ""}${warnings}`;
  }

  function probe(s,p){
    const b=root.RoomModel.limits(s.rooms);
    const v=cache?.view.sample?.((p.x-b.x)/100,(p.y-b.y)/100);
    return v?(s.band||"5")+" ГГц · "+v.signal+" дБм · TCP по радио ≈ "+v.tcp+" Мбит/с без ограничений тарифа и проводной сети":"Укажите точку в комнате.";
  }
  // Поиск по конечному набору позиций. Все варианты оцениваются на той же сетке, что карта.
  function placement(s,opts,id){
    const M=root.RoomModel,N=root.RoomNetwork,E=root.Engineering,band=s.band||"5";
    const plan=M.toPlan(s,opts),b=M.limits(s.rooms),fields=opts.form?.elements;
    const loss=Number(fields?.L_W1?.value);
    const q={plan,cls:plan.cls,constr:fields?.constr?.value||"",L_W1:loss>=1&&loss<=40?loss:null};
    const nodes=s.network.filter(d=>E.source(d,band)).map(d=>{
      const p=N.point(s,d);
      return {id:d.id,name:d.name,type:d.type,at:[(p.x-b.x)/100,(p.y-b.y)/100],radio:E.source(d,band)};
    });
    const target=nodes.find(d=>d.id===id)||nodes.find(d=>d.type==="router")||nodes[0];
    const addType=s.network.some(d=>d.type==="router")?"ap":"router";
    const extra=E.source({type:addType},band);
    if(!target&&!extra)throw Error("Укажите в свойствах модель с поддержкой "+band+" ГГц.");
    const candidates=[];
    const rects=plan.rooms.map(([name,,boxes])=>({name,boxes:[...boxes].sort((a,b)=>(b[2]-b[0])*(b[3]-b[1])-(a[2]-a[0])*(a[3]-a[1]))}));
    for(const [u,v] of [[.5,.5],[.25,.5],[.75,.5],[.5,.25],[.5,.75],[.25,.25],[.75,.75],[.25,.75],[.75,.25]]){
      for(const {name,boxes} of rects)for(const [x,y,r,t] of (u===.5&&v===.5?boxes:boxes.slice(0,1))){
        if(candidates.length>=54)break;
        const at=[Math.round((x+(r-x)*u)*100)/100,Math.round((y+(t-y)*v)*100)/100];
        if(plan.walls.some(([a,b,c,d,mat])=>{
          if(mat==="O")return false;
          const dx=c-a,dy=d-b,h=Math.max(0,Math.min(1,((at[0]-a)*dx+(at[1]-b)*dy)/(dx*dx+dy*dy||1)));
          return Math.hypot(at[0]-a-h*dx,at[1]-b-h*dy)<.15;
        }))continue;
        candidates.push({name,at});
      }
    }
    if(!candidates.length)throw Error("Нет свободных мест. Проверьте размеры помещений.");
    const view=opts.eng.preview(q,nodes.length?nodes.map(d=>d.at):[candidates[0].at],null,band,nodes.map(d=>d.radio));
    const {g,thr,field}=view;
    if(!g.X.length)throw Error("Не удалось построить сетку для оценки.");
    const fixed=new Float64Array(g.X.length).fill(-Infinity);
    function combine(left,right){return left.map((v,i)=>Math.max(v,right[i]))}
    let rest=fixed;
    for(const d of nodes)if(d!==target)rest=combine(rest,field(d.at,d.radio));
    const base=target?combine(rest,field(target.at,target.radio)):rest;
    function score(levels){
      let weak=0,count=0;
      for(let i=0;i<levels.length;i++){
        if(levels[i]<levels[weak])weak=i;
        if(levels[i]>=thr)count++;
      }
      return {K:count*100/levels.length,count,low:levels[weak],room:g.N[weak],pt:[g.X[weak],g.Y[weak]]};
    }
    const current=score(base);
    const better=(a,b)=>a.count>b.count||(a.count===b.count&&a.low>b.low+.05);
    function best(move){
      const radio=move?target.radio:extra;
      if(!radio||(!move&&s.network.length>=64))return null;
      let winner=current;
      for(const c of candidates){
        if(nodes.some(d=>(!move||d!==target)&&Math.hypot(d.at[0]-c.at[0],d.at[1]-c.at[1])<.5))continue;
        const result=score(combine(move?rest:base,field(c.at,radio)));
        if(better(result,winner))winner={...result,...c,move,type:move?target.type:addType};
      }
      return winner===current?null:winner;
    }
    const move=target?best(true):null,add=(!target||current.K<100)?best(false):null;
    const reason=nodes.map(d=>({...opts.eng.why(g,d.at,current.pt,d.radio.E,band),name:d.name})).sort((a,b)=>b.P-a.P)[0];
    function apply(choice){
      if(!choice||(choice!==move&&choice!==add))throw Error("Повторите поиск.");
      const x=b.x+Math.round(choice.at[0]*100),y=b.y+Math.round(choice.at[1]*100);
      const network=choice.move?N.move(s,target.id,x,y):N.add(s,choice.type,x,y);
      return M.validate({...s,network,connectedOnly:false});
    }
    return {current:target?current:null,target,move,add,reason,band,thr,plan,apply,tried:candidates.length};
  }

  // Отдельное сравнение с натурными данными. И4 и базовая карта остаются воспроизводимыми.
  function survey(s,opts){
    const band=s.band||"5",M=root.RoomModel,N=root.RoomNetwork,eng=opts.eng;
    const plan=M.toPlan(s,opts),b=M.limits(s.rooms);
    const ready=s.connectedOnly?N.audit(s.network).ready:null;
    const nodes=s.network.filter(d=>(!ready||ready.has(d.id))&&root.Engineering.source(d,band));
    const at=p=>[(p.x-b.x)/100,(p.y-b.y)/100];
    const aps=nodes.map(d=>at(N.point(s,d))),radios=nodes.map(d=>root.Engineering.source(d,band));
    const fields=opts.form?.elements,loss=Number(fields?.L_W1?.value);
    const q={plan,cls:plan.cls,constr:fields?.constr?.value||"",L_W1:loss>=1&&loss<=40?loss:null};
    const view=aps.length?eng.preview(q,aps,null,band,radios):null;
    const rows=[];
    for(const [index,p] of (s.samples||[]).entries()){
      if(p.band!==band)continue;
      const pt=at(p),room=plan.rooms.find(([, ,parts])=>parts.some(([x,y,u,v])=>pt[0]>=x&&pt[0]<=u&&pt[1]>=y&&pt[1]<=v));
      const paths=room&&view?aps.map((ap,i)=>eng.why(view.g,ap,pt,radios[i].E,band)):[];
      const predict=k=>Math.max(...paths.map(a=>a.E-a.fspl-k*a.L));
      rows.push({...p,index,room:room?.[0]||"Вне плана",base:paths.length?predict(1):null,predict});
    }
    const valid=rows.filter(r=>r.base!==null);
    const train=valid.filter(r=>!r.control),check=valid.filter(r=>r.control);
    const mae=(group,k)=>group.length?group.reduce((sum,r)=>sum+Math.abs(r.predict(k)-r.dbm),0)/group.length:null;
    const distinct=new Set(train.filter(r=>Math.abs(r.predict(.5)-r.predict(1.5))>.01).map(r=>r.x+","+r.y));
    let k=null;
    if(distinct.size>=3){
      k=1;
      for(let i=50;i<=150;i++)if(mae(train,i/100)<mae(train,k)-1e-8)k=i/100;
    }
    for(const r of valid)if(k!==null)r.corrected=r.predict(k);
    const overlap=check.some(c=>train.some(t=>t.x===c.x&&t.y===c.y));
    return {band,rows,k,active:aps.length,mae:mae(valid,1),train:mae(train,1),fit:k===null?null:mae(train,k),
      check:mae(check,1),test:k===null||overlap?null:mae(check,k),overlap};
  }

  root.RoomNetView = { survey,placement,probe,devices, heat, heatPaths, inspector };
})(globalThis);
