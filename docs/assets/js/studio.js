// Редактор свободной компоновки. Всё состояние черновика хранится отдельно от расчёта.
(function(root){
"use strict";
if(typeof document==="undefined")return;
const M=root.RoomModel,L=root.NetLayout,old=L.mount,{esc,wname}=L._;
const storage="netcalc.rooms.v1", f=n=>Number(n.toFixed(2)).toLocaleString("ru-RU"),m=n=>f(n/100);
const paths={
 pen:"M3 21l5-1L21 7l-4-4L4 16zM14 6l4 4M4 16l4 4",
 templates:"M3 3h7v8H3zM14 3h7v5h-7zM3 15h7v6H3zM14 12h7v9h-7z",
 net:"M8 3h8v6H8zM3 16h6v5H3zM15 16h6v5h-6zM12 9v4M6 16v-3h12v3",
 jack:"M3 3h18v18H3zM6 8h12v6h-3v3H9v-3H6z",pc:"M2 4h20v13H2zM12 17v4M7 21h10",tv:"M2 5h20v13H2zM8 18l-3 3m11-3 3 3",
 router:"M3 13h18v7H3zM5 13 3 4m16 9 2-9M7 17h1m3 0h1m4 0h1",
 switch:"M2 7h20v11H2zM5 11v3m3-3v3m4-3v3m4-3v3m3-3v3",
 ap:"M2 9a15 15 0 0 1 20 0M5 13a10 10 0 0 1 14 0M8 16a6 6 0 0 1 8 0M12 20h.1",
 coverage:"M12 2a10 10 0 1 0 .01 0M12 7a5 5 0 1 0 .01 0M12 12 20 4",
 mirror:"M12 3v18M8 5 2 18h6zM16 5l6 13h-6z",
 logo:"M3 3h18v18H3z M12 3v8h9M12 16v5M3 12h5",new:"M12 4v16M4 12h16",
 undo:"M9 5 3 11l6 6M4 11h11a5 5 0 0 1 0 10h-2",redo:"M15 5l6 6-6 6m5-6H9a5 5 0 0 0 0 10h2",
 fit:"M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5",close:"M6 6l12 12M6 18 18 6",minus:"M5 12h14",
 select:"M5 3l15 10-7 1-3 7z",draw:"M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5M8 12h8m-4-4v8",
 door:"M3 20h18M6 20V4h12v16M14 12h1",window:"M3 4h18v16H3zM12 4v16M3 10h18",
 entry:"M11 4h8v16h-8M2 12h12m-5-5 5 5-5 5",save:"M4 16v4h16v-4M12 3v12m-5-5 5 5 5-5",
 load:"M4 16v4h16v-4M12 15V3M7 8l5-5 5 5",copy:"M9 9h11v11H9zM5 15H3V3h12v2",
 del:"M3 6h18M6 6l1 15h10l1-15M10 10v7m4-7v7M9 5V3h6v2",x:"M3 5h18v14H3zM12 5v14",y:"M3 5h18v14H3zM3 12h18",
 pan:"M3 12h18m-3-3 3 3-3 3M6 9l-3 3 3 3M12 3v18m-3-3 3 3 3-3M9 6l3-3 3 3"
};
const icon=k=>`<svg width="19" height="19" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[k]}"/></svg>`;
const btn=(a,t,k=a,c="",hide=false)=>`<button type="button" class="${c}" data-a="${a}" aria-label="${t}" title="${t}">${paths[k]?icon(k):""}${hide?"":`<span>${t}</span>`}</button>`;
const tools={select:"Выбор",pen:"Стена",draw:"Контур",door:"Дверь",window:"Окно",entry:"Вход",pan:"Рука"};
const networkTools={select:"Выбор",router:"Роутер",switch:"Коммутатор",ap:"Точка доступа",jack:"RJ-45",pc:"ПК",tv:"ТВ",coverage:"Карта"};
const planNames=["Студия","1-комнатная","2-комнатная","3-комнатная","4-комнатная"];
const planHints=["Открытая кухня","Линейная","Распашонка","Угловая","Евроформат"];
function thumb(state){
 const box=M.limits(state.rooms),walls=M.walls(state.rooms);
 const segment=(z,a,b,color,width)=>`<path d="M${z.v?z.c:a} ${z.v?a:z.c}${z.v?"V":"H"}${b}" stroke="${color}" stroke-width="${width}"/>`;
 let svg=`<svg viewBox="-22 -22 ${box.w+44} ${box.h+44}" aria-hidden="true">`;
 for(const r of state.rooms)svg+=`<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" fill="${M.types[r.type][4]}"/>`;
 for(const w of walls)if(state.materials[w.key]!=="O")svg+=segment(w,w.a,w.b,"#35475f",w.n?11:17);
 for(const o of state.openings){
  const z=M.locate(state,o,walls);if(!z)continue;
  svg+=segment(z,z.start,z.end,({window:"#38a6c5",entry:"#1fba87"})[o.type]||"#fff",19);
 }
 return svg+"</svg>";
}
const furniture={
 bed:'<rect x="14" y="5" width="72" height="86" rx="4"/><rect x="20" y="10" width="27" height="16" rx="4"/><rect x="53" y="10" width="27" height="16" rx="4"/><path d="M14 30h72M14 37h72M24 37v54"/>',
 living:'<rect x="3" y="10" width="94" height="40" rx="9"/><rect x="11" y="19" width="78" height="31" rx="5"/><path d="M37 20v30m26-30v30"/><rect x="23" y="65" width="54" height="25" rx="10"/><circle cx="37" cy="77" r="6"/>',
 kitchen:'<path d="M4 4h92v25H29v66H4z"/><rect x="40" y="8" width="27" height="17" rx="4"/><path d="M53 4v9M4 43h25M4 70h25"/><circle cx="12" cy="51" r="4"/><circle cx="21" cy="61" r="5"/><circle cx="70" cy="65" r="21"/>',
 bath:'<rect x="6" y="6" width="46" height="88" rx="5"/><rect x="11" y="11" width="36" height="78" rx="16"/><circle cx="29" cy="22" r="3"/><rect x="62" y="6" width="32" height="36" rx="5"/><circle cx="78" cy="24" r="10"/>',
 hall:'<rect x="5" y="12" width="90" height="35" rx="3"/><path d="M35 12v35m30-35v35M5 12l15 35 15-35m30 0 15 35 15-35"/><rect x="23" y="64" width="54" height="22" rx="11"/>',
 office:'<rect x="4" y="9" width="92" height="43" rx="4"/><rect x="21" y="15" width="58" height="7" rx="2"/><rect x="29" y="33" width="42" height="13" rx="3"/><rect x="31" y="57" width="38" height="31" rx="12"/><path d="M31 78q19 10 38 0"/>',
 kids:'<rect x="5" y="5" width="43" height="90" rx="5"/><rect x="11" y="11" width="31" height="17" rx="3"/><path d="M5 35h43"/><circle cx="74" cy="63" r="19"/><circle cx="78" cy="17" r="9"/>',
 store:'<rect x="6" y="10" width="88" height="80" rx="2"/><path d="M6 10l44 80 44-80M6 90l44-80 44 80M6 50h88"/>'
};
const art=(t,x,y,d)=>`<g transform="translate(${x} ${y}) scale(${d/100})" fill="white" stroke="#788593" stroke-width="2.6" stroke-linejoin="round">${furniture[t]}</g>`;
const palette=Object.entries(M.types).map(([k,[n,,w,h,c]])=>`<button type="button" data-add="${k}"><svg width="42" height="42" viewBox="0 0 52 52" style="background:${c};border-radius:10px">${art(k,6,6,40)}</svg><span>${n}<small>${m(w)} × ${m(h)} м</small></span></button>`).join("");
L.mount=function(host,opts){
 host.innerHTML=`<div class="rs-start"><b>План квартиры</b><div><button type="button" data-studio-open>Открыть редактор</button> <button type="button" data-plans>Планировки</button> <button type="button" data-blank>С нуля</button> <button type="button" data-reset hidden>Вернуть прежние параметры</button></div><p></p></div><details><summary>Прежний редактор · старые JSON и подложка</summary><div class="rs-legacy"></div></details>`;
 const field=n=>opts.form.elements[n],details=host.querySelector("details"),reset=host.querySelector("[data-reset]");
 const N=root.RoomNetwork,V=root.RoomNetView,T=root.RoomTemplates;
 let routing=null,rightAngles=false;
 const F=root.Furnish;
 let object=null,placing="",showObjects=true,showSockets=true;
 let follow=true;
 let net=false,device="",coverage=false,chosen="К3",mirror=false;
 let previous,active=null,s=M.demo(),saved=true,sel=1,opening=0,wall="",mode="select",undo=[],redo=[],drag=null,view,timer;
 try{const item=localStorage.getItem(storage);if(item)s=M.validate(JSON.parse(item))}catch{saved=false}
 const note=()=>{reset.hidden=!active;details.hidden=!!active;
 host.querySelector("p").textContent=active?`В расчёте свой план · ${active.rooms.length} пом. · ${f(active.area)} м². ${active.manualNetwork?`В схеме устройств — ${active.network.length}. Карта ручной сети доступна через «Сеть». Автоподбор рассчитывается отдельно.`:"Изменения применяются кнопкой «К расчёту»."}`:"Откройте черновик или добавьте первую комнату на пустое поле. До применения работает план калькулятора.";
 if(active&&JSON.stringify(active.draft)!==JSON.stringify(s))
  host.querySelector("p").textContent="Черновик изменён. Расчёт использует прежний план. Чтобы обновить его, откройте редактор и нажмите «К расчёту».";
 };
 const legacy=old(host.querySelector(".rs-legacy"),{...opts,onChange:()=>{if(!active)opts.onChange()}});
 const fields=["area","rooms","cls"];
 reset.onclick=()=>{
  active=null;
  for(const name of fields){field(name).value=previous[name];field(name).disabled=false}
  note();opts.onChange()
 };
 note();
 const d=document.createElement("dialog");d.className="rs";d.setAttribute("aria-label","План квартиры");
 d.innerHTML=`<header><b>${icon("logo")}<span>План квартиры</span></b><strong></strong><div class="rs-nav">${btn("templates","Планировки","templates")}<div class="rs-tabs">${btn("rooms","Комнаты","logo")+btn("net","Сеть","net")}</div></div><div class="rs-row">${btn("undo","Отменить","undo","",true)+btn("redo","Повторить","redo","",true)}</div><i></i>
 ${btn("blank","С нуля","new","rs-text") +btn("load","Открыть JSON","load","rs-text")+btn("save","Скачать JSON","save","rs-text")+btn("apply","К расчёту","","rs-main")+btn("close","Закрыть","close","",true)}
 <input type="file" accept=".json,application/json" hidden></header>
 <div class="rs-body"><aside class="rs-types"><div class="rs-room-panel">${btn("trace","Подложка","load")}
 <details class="rs-furnish"><summary>Мебель и розетки</summary>
 ${F?.palette()||""}
 <label><input type="checkbox" data-layer="objects" checked> Мебель и техника</label>
 <label><input type="checkbox" data-layer="sockets" checked> Розетки</label>
 <p>Выберите метку RJ-45 и нажмите «Подключить к сети».</p></details>${btn("defaults","Стены квартиры","pen")}
 <label class="rs-follow"><input type="checkbox" data-follow checked> Переносить замеры и повороты кабеля с комнатой</label>
 <small>Точки на общей стене остаются на месте.</small><h3>Добавить комнату</h3>${palette}<hr>${btn("demo","Открыть пример","logo")}</div>
 <div class="rs-net-panel"><h3>Устройства</h3>${["router","switch","ap","jack","pc","tv"].map(k=>btn(k,networkTools[k])).join("")}
 <hr>${btn("measure","Замеры","coverage")+btn("recommend","Где поставить Wi-Fi","coverage")+btn("coverage","Покрытие","coverage")}<p>Выберите устройство и нажмите на план. Потяните за значок, чтобы переместить его.</p>
 <p>«Проверка» оставит на карте только узлы с кабелем до ввода, доступными портами и подтверждённым питанием. Без проверки видны все узлы.</p>
 <p>Выберите устройство и нажмите «Проложить кабель». Поставьте точки поворота от источника к устройству.</p></div></aside>
 <div class="rs-work"><img class="rs-trace" hidden alt=""><svg class="rs-paper" aria-label="Планировка"></svg><div class="rs-guide"></div><div class="rs-empty"><b>Первая комната</b><div>${btn("first","Гостиная","new","rs-main")+btn("draw","Нарисовать","draw")}</div>${btn("trace","По изображению","load")+btn("templates","Готовые планировки","templates")}</div><div class="rs-hud">${btn("lesson","Обучение","")}${btn("layers","Слои","", "rs-layer-toggle")}${btn("out","Уменьшить","minus","",true)}<span></span>${btn("in","Увеличить","new","",true)+btn("fit","Вместить план","fit","",true)}</div>
 <div class="rs-dock rs-pen-dock">${btn("angle","90°","")+btn("prev","Назад","undo")+btn("endwall","Готово","","rs-main")+btn("cancelwall","Отмена","close")}</div>
 <div class="rs-dock rs-room-dock">${btn("types","Добавить","new","rs-mobile")+Object.entries(tools).map(([k,n])=>btn(k,n)).join("")}</div><div class="rs-dock rs-net-dock">${btn("measure","Замеры","coverage")+btn("recommend","Подбор мест","coverage")+btn("verified","Проверка","net")}${Object.entries(networkTools).map(([k,n])=>btn(k,n)).join("")}</div><div class="rs-dock rs-route-dock"><b></b>${btn("orth","Прямая","")}${btn("backpoint","Шаг назад","undo")+btn("finish","Готово","","rs-main")+btn("abort","Отмена","close")}</div><div class="rs-msg" role="status"></div></div>
 <aside class="rs-edit"></aside></div>
 <dialog class="rs-actions" aria-label="Действия на плане"></dialog>
 <dialog class="rs-gallery" aria-label="Готовые планировки"><div class="rs-ghead"><div><b>Готовые планировки</b><p>Выберите квартиру, затем откройте её для редактирования.</p></div>${btn("dismiss","Закрыть","close","",true)}</div>
 <div class="rs-cards"></div><div class="rs-gfoot">${btn("mirror","Отразить","mirror")}<small>Текущий план и сеть можно вернуть через отмену.</small>${btn("use","Открыть план","","rs-main")}</div></dialog>`;
 document.body.appendChild(d);
 const $=q=>d.querySelector(q),paper=$(".rs-paper"),ins=$(".rs-edit"),msg=$(".rs-msg"),file=$("input[type=file]");
 const gallery=$(".rs-gallery"),popup=$(".rs-actions");
 const layers={samples:"Замеры",objects:"Мебель",sockets:"Розетки в комнатах",dimensions:"Размеры",cables:"Кабели",devices:"Оборудование"};
 const visible={samples:true,dimensions:true,cables:true,devices:true};
 const locks={rooms:false,partition:false,object:false,device:false};
 function menu(title,html,e){
  popup.innerHTML='<header><strong>'+title+'</strong>'+btn("dismissActions","Закрыть","close","",true)+'</header>'+html;
  popup.showModal();
  popup.style.left=M.clamp(e?.clientX??(innerWidth-popup.offsetWidth)/2,4,innerWidth-popup.offsetWidth-4)+"px";
  popup.style.top=M.clamp(e?.clientY??(innerHeight-popup.offsetHeight)/2,4,innerHeight-popup.offsetHeight-4)+"px";
 }
 function layersMenu(){
  const rows=(obj,state,key)=>Object.entries(obj).map(([k,t])=>`<label><input type="checkbox" data-${key}="${k}" ${state[k]?"checked":""}> ${t}</label>`).join("");
  menu("Слои",rows(layers,{...visible,objects:showObjects,sockets:showSockets},"visible")+
   "<b>Запретить перетаскивание</b>"+rows({rooms:"Комнаты и их границы",partition:"Перегородки",object:"Мебель и розетки",device:"Устройства и точки кабеля"},locks,"lock")+
   "<small>Настройки действуют в редакторе до перезагрузки. Скрытые объекты участвуют в расчёте.</small>");
 }
 popup.addEventListener("change",e=>{
  const {visible:key,lock}=e.target.dataset,on=e.target.checked;
  if(lock)locks[lock]=on;
  if(key==="objects"||key==="sockets"){
   const input=$('[data-layer="'+key+'"]');input.checked=on;input.dispatchEvent(new Event("change",{bubbles:true}));
  }else if(key){
   visible[key]=on;
   if(!visible.devices){device="";if(net)mode="select"}
   refresh();
  }
 });
 popup.addEventListener("cancel",e=>e.stopPropagation());
 paper.addEventListener("contextmenu",e=>{
  e.preventDefault();
  if(pen||routing||drag)return;
  const hit=key=>e.target.closest("[data-"+key+"]")?.dataset;
  const cut=hit("cut"),obj=hit("object"),node=hit("device"),edge=hit("wall"),roomHit=hit("r");
  let title="План",actions="";
  pick();device="";
  if(net&&node){device=node.device;title="Устройство";actions=(s.network.find(t=>t.id===device)?.uplink?btn("route","Проложить кабель",""):"")+btn("del","Удалить","del")}
  else if(!net&&cut){chosenWall={id:+cut.owner,i:+cut.cut};title="Перегородка";actions=btn("del","Удалить стену","del")}
  else if(!net&&obj){object={id:+obj.owner,i:+obj.object};title="Предмет";actions=btn("turn","Повернуть","")+btn("copy","Дублировать","copy")+btn("del","Удалить","del")}
  else if(!net&&edge){
   const z=M.walls(s.rooms)[+edge.wall],p=coord(e);
   chosenWall={key:M.wallId(z),at:M.clamp(z.v?p.y:p.x,z.a,z.b-.01)};title="Стена";
  }else if(!net&&roomHit){pick(+roomHit.r);title="Комната";actions=btn("pen","Начать перегородку","pen")+btn("copy","Дублировать","copy")}
  refresh();
  menu(title,(title==="План"?"":btn("dismissActions","Свойства",""))+actions+btn("layers","Слои","")+btn("fit","Вместить план","fit"),e);
 });
 function cards(){
  $(".rs-cards").innerHTML=planNames.map((name,i)=>{
    const cls="К"+(i+1),q=T.make(opts.plans,cls,mirror);
    return `<button type="button" data-template="${cls}" aria-pressed="${cls===chosen}"><div>${thumb(q)}</div><b>${name}</b><span>${cls} · ${f(M.sum(q.rooms))} м²</span><small>${planHints[i]}</small></button>`;
  }).join("");
  $('[data-a="mirror"]').classList.toggle("rs-active",mirror);
  $('[data-a="mirror"]').setAttribute("aria-pressed",String(mirror));
  $('[data-a="use"] span').textContent="Открыть "+chosen;
 }
 function section(enabled){net=enabled;device="";coverage=false;pick();refresh()}
 function replaceOK(){
  if(!s.rooms.length&&!s.trace&&!s.samples?.length)return true;
  return !root.confirm||root.confirm("Заменить текущий черновик? Чтобы сохранить отдельную копию, нажмите «Отмена» и «Скачать JSON». После перезагрузки история отмены будет недоступна.");
 }
 function loadPlan(q){
  if(!replaceOK())return false;
  const next=M.validate(q);
  // Старый план можно открыть для исправления, даже если в нём уже есть конфликт.
  let message="Предыдущий план и сеть можно вернуть стрелкой отмены.";
  try{M.checkDoors([],next.rooms);F?.checkWalls([],next.rooms)}
  catch(e){message="План открыт. "+e.message}
  net=coverage=false;device="";pick();remember(next,true);tell(message);return true;
 }
 const room=()=>s.rooms.find(r=>r.id===sel),op=()=>s.openings.find(o=>o.key===opening);
 function tell(t){clearTimeout(timer);msg.textContent=t;timer=setTimeout(()=>msg.textContent="",4500)}
 function fit(){
 const {x,y,w,h}=s.trace&&!s.trace.hidden?root.PlanTrace.bounds(s.trace,s.rooms):M.limits(s.rooms),W=paper.clientWidth,H=paper.clientHeight;
 view={x:x+w/2,y:y+h/2,k:M.clamp(Math.min((W-70)/(w||800),(H-185)/(h||650)),.045,1.35)};
 }
 const X=x=>paper.clientWidth/2+(x-view.x)*view.k,Y=y=>paper.clientHeight/2-13+(y-view.y)*view.k;
 const coord=e=>{const b=paper.getBoundingClientRect();return {x:(e.clientX-b.left-X(0))/view.k,y:(e.clientY-b.top-Y(0))/view.k}};
 const line=(x,y,u,v,attr)=>`<line x1="${x}" y1="${y}" x2="${u}" y2="${v}" ${attr}/>`;
 const seg=(z,a,b,attr)=>z.v?line(X(z.c),Y(a),X(z.c),Y(b),attr):line(X(a),Y(z.c),X(b),Y(z.c),attr);
 const label=(x,y,t,size,color="#263448",weight=600)=>`<text x="${x}" y="${y}" font-size="${size}" text-anchor="middle" fill="${color}" font-weight="${weight}">${esc(t)}</text>`;
 let pen=null,ink=null,hover=null,free=false,chosenWall=null,chosenZone=null;
 const stroke=(st,active=false)=>`stroke="${active?"#009b81":st.bearing?"#172739":root.NetPlan?.WALL[st.mat]?.[1]||"#304056"}" stroke-width="${M.clamp(st.cm*view.k,3,36)}" stroke-linecap="square"`;
 function snapPoint(p,start){
  const tol=M.clamp(10/view.k,4,22),xy=[p.x,p.y];
  const targets=[[],[]];
  for(const r of s.rooms){
   targets[0].push(r.x,r.x+r.w);targets[1].push(r.y,r.y+r.h);
   for(const {p:[x,y,u,v]} of r.lines||[]){targets[0].push(r.x+x,r.x+u);targets[1].push(r.y+y,r.y+v)}
  }
  for(const q of pen||[])targets.forEach((list,i)=>list.push(q[i]));
  const pt=xy.map((v,i)=>{
   const best=targets[i].reduce((a,b)=>Math.abs(v-b)<Math.abs(v-a)?b:a,Infinity);
   return Math.abs(v-best)<=tol?best:Math.round(v/5)*5;
  });
  if(start&&!free){
   const axis=Math.abs(xy[0]-start[0])>Math.abs(xy[1]-start[1])?1:0;
   pt[axis]=start[axis];
  }
  return pt;
 }
 function owner(state,p){
  return state.rooms.find(r=>p.every((v,i)=>v>=(i%2?r.y:r.x)&&v<=(i%2?r.y+r.h:r.x+r.w)));
 }
 function drawn(points){
  const n=M.copy(s);
  for(let i=1;i<points.length;i++){
   const p=[...points[i-1],...points[i]],r=owner(n,p);
   if(!r)throw Error("Проведите участок внутри комнаты. На общей стене поставьте точку.");
   (r.lines??=[]).push({p:p.map((v,j)=>v-(j%2?r.y:r.x)),style:ink});
  }
  M.checkDoors(s.rooms,n.rooms);
  F?.checkWalls(s.rooms,n.rooms);
  return M.validate(n);
 }
 function mark(p){
  appendPoint(snapPoint(p,pen.at(-1)));
 }
 function appendPoint(point){
  if(!owner(s,point))throw Error("Начните внутри комнаты или на её границе.");
  if(pen.length){
   if(point.every((v,i)=>v===pen.at(-1)[i]))return;
   drawn([...pen,point]);
  }
  pen.push(point);hover=null;refresh();
 }
 function wallPanel(st,title){
  return `<h3>${title}</h3>
  <label>Материал<select data-field="material">${options(Object.keys(M.finishes),st.mat,k=>M.finishes[k])}</select></label>
  ${num("thickness",st.cm,"Толщина")}
  <label>Назначение<select data-field="bearing"><option value="0">Перегородка</option><option value="1" ${st.bearing?"selected":""}>Несущая</option></select></label>
  <p>Потери сигнала зависят от материала. Толщина задаёт ширину линии. Несущую стену отмечайте по плану здания.</p>`;
 }
 function selected(state=s){
  if(!chosenWall)return null;
  const {id,i,key,at}=chosenWall;
  if(id){
   const r=state.rooms.find(a=>a.id===id),l=r?.lines?.[i];if(!l)return null;
   const [x,y,u,v]=l.p;
   return {r,l,st:l.style||state.profile||M.standard,len:Math.hypot(u-x,v-y)};
  }
  const w=M.walls(state.rooms).find(w=>M.wallId(w)===key);if(!w)return null;
  const piece=M.pieces(state,w).find(z=>at>=z.a&&at<z.b);
  return piece&&{w,piece,st:piece.style,len:piece.b-piece.a};
 }
 function setStyle(n,st){
  const a=selected(n);
  if(!a)n.profile=st;
  else if(a.l){if(st)a.l.style=st;else delete a.l.style}
  else{
   if(n.materials[a.w.key]==="O")delete n.materials[a.w.key];
   M.editPiece(n,a.w,chosenWall.at,st);
  }
 }
 function editWalls(a){
  if(a==="defaults"&&!pen){pick();mode="defaults";refresh();return true}
  if(a==="pen"&&!pen){
   if(!s.rooms.length)throw Error("Сначала создайте комнату или откройте планировку.");
   pick();pen=[];ink=null;mode="pen";refresh();return true;
  }
  if(pen){
   if(a==="angle"){free=!free;hover=null;refresh();return true}
   if(a==="prev"||a==="undo"){pen.pop();hover=null;refresh();return true}
   if(a==="cancelwall"||a==="close"){pick();refresh();return true}
   if(a==="apply")throw Error("Завершите стену кнопкой «Готово».");
   if(a==="endwall"){
    if(pen.length<2)throw Error("Укажите начало и конец стены.");
    const n=drawn(pen),count=M.roomsOf(n.rooms).length-M.roomsOf(s.rooms).length;
    const r=owner(n,[...pen.at(-2),...pen.at(-1)]);
    pick();chosenWall={id:r.id,i:r.lines.length-1};commit(n);
    tell(count?`Новых комнат — ${count}. Выберите помещение, чтобы задать название.`:"Стена добавлена. Выберите участок для настройки.");return true;
   }
   if(!["in","out","fit"].includes(a))throw Error("Сначала завершите стену или отмените рисование.");
  }
  const n=M.copy(s),z=selected(n);
  if(a==="allwalls"){
   n.profile=n.profile||M.standard;
   n.overrides={};for(const k in n.materials)if(n.materials[k]!=="O")delete n.materials[k];
   for(const r of n.rooms)for(const l of r.lines||[])delete l.style;
   commit(n);mode="defaults";refresh();tell("Применено ко всем стенам. Отменить можно стрелкой назад.");return true;
  }
  if(a==="nodoor"&&z?.l){delete z.l.door;commit(n);return true}
 if(a==="inherit"&&z){if(z.w&&n.materials[z.w.key])setStyle(n,n.profile||M.standard);else setStyle(n,null);commit(n);return true}
  if(a==="splitwall"&&z){
   const distance=Number(ins.querySelector("[data-offset]").value);
   if(!Number.isInteger(distance)||distance<5||distance>z.len-5)throw Error("Оставьте минимум 5 см с каждой стороны.");
   if(z.l){
    if(z.l.door)throw Error("Сначала уберите дверь.");
    const [x,y,u,v]=z.l.p;
    if(x!==u&&y!==v)throw Error("Для наклонной стены задайте отдельные отрезки карандашом.");
    const mid=[x+Math.sign(u-x)*distance,y+Math.sign(v-y)*distance];
    z.r.lines.splice(chosenWall.i,1,{...z.l,p:[x,y,...mid]},{...z.l,p:[...mid,u,v]});
   }else M.editPiece(n,z.w,chosenWall.at,null,z.piece.a-z.w.a+distance);
   commit(n);tell("Теперь выберите нужную часть стены.");return true;
  }
  if(a==="del"&&z?.l){
   z.r.lines.splice(chosenWall.i,1);
   pick();commit(n);return true;
  }
  if(a==="openwall"&&z?.w?.n){n.materials[z.w.key]=n.materials[z.w.key]==="O"?"W2":"O";commit(n);return true}
  return false;
 }
 function routed(points){
  if(rightAngles&&points&&routing){
   const temp={...s,network:N.update(s,device,{route:points})};
   points=N.orthogonal(N.path(temp,temp.network.find(d=>d.id===device))).slice(1,-1);
  }
  return {...s,network:N.update(s,device,{route:points})};
 }
 function bendPoint(p,prev){
  const b=M.limits(s.rooms);
  if(p.x<b.x-12/view.k||p.y<b.y-12/view.k||p.x>b.x+b.w+12/view.k||p.y>b.y+b.h+12/view.k)throw Error("Укажите точку в пределах плана.");
  const pos={};
  for(const a of ["x","y"]){
   const size=a==="x"?"w":"h";
   const lines=s.rooms.flatMap(r=>[r[a],r[a]+r[size],...(r.lines||[]).flatMap(({p})=>a==="x"?[r.x+p[0],r.x+p[2]]:[r.y+p[1],r.y+p[3]])]);
   if(prev)lines.push(prev[a]);
   const near=lines.sort((u,v)=>Math.abs(u-p[a])-Math.abs(v-p[a]))[0];
   pos[a]=M.clamp(Math.abs(near-p[a])*view.k<9?near:Math.round(p[a]),b[a],b[a]+b[size]);
  }
  return pos;
 }
 function render(q=s,bad=false){
 if(routing&&q===s)q=routed(routing);
 const k=view.k,A=q.rooms,walls=M.walls(A),step=k*(k<.24?100:k<.55?50:25);
 const image=$(".rs-trace"),t=q.trace;
 image.hidden=!t||t.hidden||net;
 if(!image.hidden){
   if(image.getAttribute("src")!==t.src)image.src=t.src;
   Object.assign(image.style,{left:X(t.x)+"px",top:Y(t.y)+"px",width:t.w*k+"px",height:t.w*t.ih/t.iw*k+"px",opacity:t.opacity/100});
 }else if(!t&&image.getAttribute?.("src"))image.removeAttribute("src");
 paper.dataset.trace=image.hidden?"off":"on";
 paper.style.backgroundSize=`${step}px ${step}px`;paper.style.backgroundPosition=`${X(0)-step/2}px ${Y(0)-step/2}px`;
 paper.dataset.mode=mode;$(".rs-hud > span").textContent=Math.round(200*k)+"%";
 $("header strong").textContent=f(M.sum(A))+" м²";
 let g="";
 for(const r of A){
 const x=X(r.x),y=Y(r.y),w=r.w*k,h=r.h*k,cx=x+w/2,cy=y+h/2,p=Math.min(w,h),a=sel===r.id;
 g+=`<g data-r="${r.id}"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${bad&&a?"#fecaca":M.types[r.type][4]}"/>`;
 if(r.lines?.length){
  for(const [i,z] of M.zones(r).entries()){
   const [l,t,u,v]=z.box,bx=X(r.x+(l+u)/2),by=Y(r.y+(t+v)/2);
   for(const [a,b,c,d] of z.parts)g+=`<rect data-zone="${i}" x="${X(r.x+a)}" y="${Y(r.y+b)}" width="${(c-a)*k}" height="${(d-b)*k}" fill="${chosenZone===i&&sel===r.id?"#bcebe0":M.types[z.type][4]}"/>`;
   if((u-l)*k>35&&(v-t)*k>28&&!net){
    const limit=Math.max(2,Math.floor(((u-l)*k-6)/7));
    g+=label(bx,by-2,z.name.length>limit?z.name.slice(0,limit-1)+"…":z.name,12);
    g+=label(bx,by+12,f(z.area)+" м²",10);
   }
  }
  g+="</g>";continue;
 }
 if(!net&&image.hidden&&p>60&&!r.items?.length&&showObjects)g+=`<g opacity=".68">${art(r.type,x+w*.07,y+h*.06,p*.42)}</g>`;
 if(p>32&&!net){
 const n=Math.floor((w-16)/7.6),t=r.name.length>n?r.name.slice(0,n-1)+"…":r.name;
 if(p>55)g+=label(cx,cy-1,t,Math.min(14,Math.max(11,w/10)));
 g+=label(cx,cy+(p>55?17:4),f(r.w*r.h/10000)+(w>70?" м²":""),w>65?12:9,"#556377",500);
 if(visible.dimensions&&w>115&&h>110&&!a)g+=label(cx,y+h-15,`${m(r.w)} × ${m(r.h)} м`,11,"#525e70",500);
 }
 g+="</g>";
 }
 if(F)g+=`<g class="rs-furn-layer" pointer-events="${net||mode!=="select"?"none":"auto"}">${F.layer(A,X,Y,k,object,showObjects,showSockets)}</g>`;
 if(net&&coverage){
  try{g+=V.heat(drag?.kind==="device"?s:q,X,Y,k,opts)}
  catch(e){coverage=false;tell(e.message);syncTools()}
 }
 if(net)for(const r of A){
  if(r.lines?.length){for(const z of M.zones(r)){
   const [x,y,u,v]=z.box;
   if((u-x)*k>60)g+=label(X(r.x+(x+u)/2),Y(r.y+y)+16,z.name,11,"#334459");
  }continue}
  const n=Math.floor((r.w*k-14)/6.7);
  if(n>4&&r.h*k>42)g+=label(X(r.x+r.w/2),Y(r.y)+17,r.name.length>n?r.name.slice(0,n-1)+"…":r.name,11,"#334459");
 }
 for(const z of walls){
  const open=z.key&&q.materials[z.key]==="O";
  for(const piece of M.pieces(q,z)){
   const active=M.wallId(z)===chosenWall?.key&&chosenWall.at>=piece.a&&chosenWall.at<piece.b;
   g+=seg(z,piece.a,piece.b,open?'stroke="#909eaf" stroke-width="2" stroke-dasharray="4 5"':stroke(piece.style,active));
   if(piece.a>z.a&&!net)g+=`<circle cx="${X(z.v?z.c:piece.a)}" cy="${Y(z.v?piece.a:z.c)}" r="4" fill="white" stroke="#087162"/>`;
  }
 }
 const r=A.find(r=>r.id===sel);
 if(r){
 for(const side of "nesw"){
 const z=M.edge(r,side),c=(z.a+z.b)/2;
 g+=seg(z,z.a,z.b,`stroke="${bad?"#ca3939":"#386af1"}" stroke-width="3"`);
 g+=seg(z,c-Math.min(11/k,r.w/5,r.h/5),c+Math.min(11/k,r.w/5,r.h/5),'stroke="#3967ee" stroke-width="10" stroke-linecap="round"');
 g+=seg(z,c-6/k,c+6/k,'stroke="white" stroke-width="2" stroke-linecap="round"');
 }
 for(const [x,y,t] of [[X(r.x+r.w/2),Y(r.y)-18,m(r.w)],[X(r.x+r.w)+26,Y(r.y+r.h/2),m(r.h)]]){
 g+=`<rect x="${x-22}" y="${y-10}" width="44" height="20" rx="6" fill="#3865dc"/>`+label(x,y+4,t,11,"white");
 }
 }
 walls.forEach((z,i)=>g+=seg(z,z.a,z.b,`stroke="transparent" stroke-width="18" data-wall="${i}" style="cursor:${mode==="select"?(z.v?"ew-resize":"ns-resize"):"crosshair"}"`));
 for(const o of q.openings){
 const z=M.locate(q,o,walls);if(!z)continue;
 const c=opening===o.key?"#3260f6":o.type==="entry"?"#08865e":o.type==="window"?"#319fc4":"#697a8c";
 const a=z.v?X(z.c):X(z.start),b=z.v?Y(z.start):Y(z.c),l=o.size*k;
 g+=`<g data-o="${o.key}" style="cursor:grab" transform="translate(${a} ${b}) ${z.v?"rotate(90)":""}"><path stroke="white" stroke-width="9" d="M0 0H${l}"/>`;
 const flip=(z.v?z.side==="w":z.side==="s")?-1:1;
 if(o.type==="passage")g+=`<path d="M0 -4v8M${l} -4v8" stroke="${c}" stroke-width="2"/>`;
 else if(o.type==="window")g+=`<path fill="none" stroke="${c}" stroke-width="2" d="M0 -3h${l}v6H0z"/>`;
 else g+=`<g transform="scale(1 ${flip})"><path d="M0 0V${l} A${l} ${l} 0 0 0 ${l} 0Z" fill="${c}" fill-opacity=".08" stroke="${c}" stroke-width="1" pointer-events="none"/><path stroke="${c}" stroke-width="3" d="M0 0V${l}"/></g>`;
 g+=`<path stroke="transparent" stroke-width="19" d="M0 0H${l}"/></g>`;
 }
 for(const r of A)for(const [i,l] of (r.lines||[]).entries()){
  const [x,y,u,v]=l.p.map((a,j)=>j%2?Y(a+r.y):X(a+r.x));
  const active=chosenWall?.id===r.id&&chosenWall.i===i;
  g+=line(x,y,u,v,stroke(l.style||q.profile||M.standard,active));
  if(l.door){
   const [a,b,c,d]=M.doorPoints(l).map((a,j)=>j%2?Y(a+r.y):X(a+r.x));
   g+=line(a,b,c,d,`stroke="white" stroke-width="${2+M.clamp((l.style||q.profile||M.standard).cm*k,3,36)}" pointer-events="none"`);
   g+=`<path d="M${a} ${b}l${b-d} ${c-a}A${80*k} ${80*k} 0 0 0 ${c} ${d}" stroke="#536478" fill="none" pointer-events="none"/>`;
  }
  if(!net)g+=line(x,y,u,v,`stroke="transparent" stroke-width="17" data-cut="${i}" data-owner="${r.id}" style="cursor:pointer"`);
  if(active)for(const [cx,cy] of [[x,y],[u,v]])g+=`<circle cx="${cx}" cy="${cy}" r="4" stroke="#087162" fill="white" pointer-events="none"/>`;
 }
 if(pen){
  if(hover){
   const guide='stroke="#087965" stroke-width="1" stroke-dasharray="4 5" pointer-events="none"';
   g+=line(0,Y(hover[1]),paper.clientWidth,Y(hover[1]),guide)+line(X(hover[0]),0,X(hover[0]),paper.clientHeight,guide);
  }
  const trail=hover&&pen.length?[...pen,hover]:pen;
  for(let i=0;i<trail.length;i++){
   const [u,v]=trail[i],x=X(u),y=Y(v);
   if(i){
    const [a,b]=trail[i-1];
    g+=line(X(a),Y(b),x,y,`stroke="#00866e" stroke-width="5" ${i===pen.length?'stroke-dasharray="6 4"':""}`);
    g+=label((X(a)+x)/2+9,(Y(b)+y)/2-11,m(Math.hypot(a-u,b-v))+" м",12,"#005748");
   }
   g+=`<circle cx="${x}" cy="${y}" r="5" stroke="#00866e" stroke-width="2" fill="white"/>`;
  }
 }
 if(!net&&showSockets)for(const d of q.network||[])if(d.type==="jack"){
  const p=N.point(q,d);
  g+=`<g data-jack="${d.id}"><circle cx="${X(p.x)}" cy="${Y(p.y)}" r="11" fill="#14618b" stroke="white"/>${label(X(p.x),Y(p.y)+4,"RJ",10,"white")}</g>`;
 }
 if(net)g+=V.devices(q,X,Y,device);
 if(net&&!routing&&visible.samples)for(const [i,p] of (q.samples||[]).entries()){
  if(p.band!==(q.band||"5"))continue;
  const x=X(p.x),y=Y(p.y);
  g+=`<g data-sample="${i}" style="cursor:pointer"><title>М${i+1} · ${p.dbm} дБм</title><circle cx="${x}" cy="${y}" r="5" stroke="white" fill="#60428e"/>
   <rect x="${x-19}" y="${y-27}" rx="7" width="38" height="21" fill="${p.control?"#20507a":"#60428e"}"/>${label(x,y-13,"М"+(i+1),11,"white")}</g>`;
 }
 paper.classList.toggle("rs-no-cables",!visible.cables);
 paper.classList.toggle("rs-no-devices",!visible.devices);
 if(routing){
  const node=q.network.find(t=>t.id===device);
  $('[data-a="orth"] span').textContent=rightAngles?"90°":"Свободно";
  $(".rs-route-dock b").textContent=N.lengthM(q,node).toFixed(2).replace(".",",")+" м";
  $('[data-a="backpoint"]').disabled=!routing.length;
 }
 if(visible.dimensions&&!net&&!pen&&sel&&mode==="select"){
  const r=A.find(z=>z.id===sel);
  if(r&&r.w*k>92&&r.h*k>92){
   const x=X(r.x),y=Y(r.y),w=r.w*k,h=r.h*k;
   const dim=(len,n)=>`<path d="M0 -5v10M0 0H${len}M${len} -5v10" fill="none" stroke="#086757" stroke-width="1.25"/><rect x="${len/2-31}" y="-9" width="62" height="18" rx="6" fill="white" opacity=".95"/>${label(len/2,4,n+" см",11,"#075b4c")}`;
   const dy=y+h+20<paper.clientHeight-85?y+h+16:y+h-16;
   const dx=x-20>0?x-16:x+16;
   g+=`<g pointer-events="none" class="rs-dimensions"><g transform="translate(${x} ${dy})">${dim(w,r.w)}</g><g transform="translate(${dx} ${y+h}) rotate(-90)">${dim(h,r.h)}</g></g>`;
  }
 }
 if(drag?.kind==="draw"&&q.rooms.length>s.rooms.length){
  const r=q.rooms.at(-1),x=M.clamp(X(r.x+r.w/2),65,paper.clientWidth-65),y=M.clamp(Y(r.y)-9,24,paper.clientHeight-20);
  g+=`<g pointer-events="none"><rect x="${x-62}" y="${y-16}" width="124" height="22" rx="6" fill="#11584f"/>${label(x,y,r.w+" × "+r.h+" см",12,"white")}</g>`;
 }
 paper.innerHTML=g;
 }


 const options=(items,v,name)=>items.map(t=>`<option value="${t}" ${t===v?"selected":""}>${esc(name(t))}</option>`).join("");
 const num=(key,n,t)=>`<label>${t}, см<input data-field="${key}" type="number" step="1" value="${n}"></label>`;
 function syncTools(){
 $('[data-a="apply"]').disabled=!!(pen||routing);
 d.classList.toggle("rs-network",net);d.classList.toggle("rs-routing",!!routing);
 if(routing){
  $(".rs-guide").textContent="Отмечайте повороты от источника к устройству. Последний отрезок до него добавится сам.";
  ins.innerHTML=`<h3>Прокладка кабеля</h3><p>Поворотов — ${routing.length}. Поставьте следующую точку на стене или потяните за угол. Для прямого участка нажмите «Готово» без точек.</p><p>Длина указана в плоскости плана, без монтажного запаса.</p>`;
 }
 for(const b of d.querySelectorAll(".rs-dock button,.rs-net-panel button,.rs-tabs button")){
  const a=b.dataset.a,on=a==="verified"?!!s.connectedOnly:a==="orth"?rightAngles:a==="coverage"?coverage:a==="net"?net:a==="rooms"?!net:a===mode;
  b.classList.toggle("rs-active",on);b.setAttribute("aria-pressed",String(on));
 }
 }
 function refresh(center=false){
 if(center||!view)fit();
 if(!room())sel=0;if(!op())opening=0;
 const r=room(),o=op();
 if(!M.walls(s.rooms).some(z=>z.key===wall))wall="";
 const close=btn("none","Снять выделение","close","",true);
 const split=t=>btn(t,t==="x"?"Вертикально":"Горизонтально");
 const scrollKey=net?"network-"+device:"room-"+sel+"-"+opening;
 const scroll=ins.dataset.scrollKey===scrollKey?ins.scrollLeft:0;
 ins.dataset.scrollKey=scrollKey;
 if(net&&!s.network?.some(t=>t.id===device))device="";
 if(net&&!s.network?.some(t=>t.type==="router"||t.type==="ap"))coverage=false;
 ins.innerHTML=net?`<label>Карта покрытия<select data-band>${["2,4","5","6"].map(b=>`<option value="${b}" ${(s.band||"5")===b?"selected":""}>${b} ГГц</option>`).join("")}</select></label>${coverage?"<small>Нажмите на свободную точку плана для оценки скорости.</small>":""}`+V.inspector(s,device,coverage):o?`<h3>${tools[o.type]||"Проход"}${close}</h3>${num("size",o.size,"Ширина")}<p>Потяните за проём вдоль стены.</p>${btn("del","Удалить","del","rs-red")}`:
 r?`<h3>${f(r.w*r.h/10000)} м² ${close}</h3><label>Название<input data-field="name" maxlength="40" value="${esc(r.name)}"></label><label>Назначение<select data-field="type">${options(Object.keys(M.types),r.type,k=>M.types[k][0])}</select></label>
 <div class="rs-row">${num("w",r.w,"Ширина")+num("h",r.h,"Глубина")}</div>
 ${wall?`<label>Общая стена<select data-field="mat">${options(["W1","W2","W3","W6","W7a","W7b","O"],s.materials[wall]||"W2",wname)}</select></label>`:""}
 ${r.lines?.length?"<p>Для нового разделения используйте карандаш.</p>":`<div class="rs-cut"><small>Разделить комнату</small>
 <label>Отступ слева или сверху, см<input type="number" step="1" min="60" data-distance placeholder="Авто · ближе к центру"></label>
 <small>Пустое поле — автоматический выбор. С каждой стороны нужно 60 см.</small><div class="rs-row">${split("x")+split("y")}</div></div>`}
 ${btn("copy","Дублировать")+btn("del","Удалить","del","rs-red")}`:
 `<h3>Ваш план</h3><p>${s.rooms.length? "Выберите комнату для редактирования. Потяните за фон, чтобы сдвинуть план.":"Добавьте комнату или нарисуйте прямоугольник на сетке."}</p>${s.rooms.map(a=>`<button type="button" data-pick="${a.id}">${esc(a.name)} <small>${f(a.w*a.h/10000)} м²</small></button>`).join("")}`;
 const segment=selected(),zone=chosenZone!=null&&r&&M.zones(r)[chosenZone];
 d.classList.toggle("rs-drawing",!!pen);
 if(!net){
  if(pen||mode==="defaults"){
   ins.innerHTML=wallPanel((pen&&ink)||s.profile||M.standard,pen?"Новая стена":"Стены квартиры")+
    (pen?"<p>Щёлкните в начале, затем на каждом повороте. Для разделения соедините две стены под прямыми углами.</p>":btn("allwalls","Применить ко всем","pen")+btn("none","Готово","close"));
   if(pen?.length)ins.insertAdjacentHTML("afterbegin",`<div class="rs-exact"><label>Длина, см<input type="number" data-length min="5" max="5000" placeholder="120"></label><label>Направление<select data-direction><option value="1,0">→ Вправо</option><option value="-1,0">← Влево</option><option value="0,1">↓ Вниз</option><option value="0,-1">↑ Вверх</option></select></label>${btn("exact","Провести","")}</div>`);
   $('[data-a="angle"] span').textContent=free?"Свободно":"90°";
   $('[data-a="prev"]').disabled=!pen?.length;
   $('[data-a="endwall"]').disabled=!pen||pen.length<2;
  }else if(segment){
   const {st,len,w,l}=segment;
   ins.innerHTML=wallPanel(st,"Участок · "+m(len)+" м")+
    (l&&(l.p[0]===l.p[2]||l.p[1]===l.p[3])?`<label>Сдвиг, см (+ ${l.p[0]===l.p[2]?"вправо":"вниз"})<input type="number" data-shift step="1" value="5"></label>`+btn("shift","Сдвинуть",""):"")+
    btn("inherit","Как в квартире","undo")+
    (len>=10&&(!l||l.p[0]===l.p[2]||l.p[1]===l.p[3])?`<label>Разрез от начала, см<input type="number" data-offset value="${Math.round(len/2)}"></label>`+btn("splitwall","Разделить участок","pen"):"")+
    (w?.n?btn("openwall",s.materials[w.key]==="O"?"Вернуть стену":"Открытый проход","door"):"")+
    (l?.door?btn("nodoor","Убрать дверь","door"):"")+
    (l?btn("del","Удалить стену","del","rs-red"):"")+btn("none","Готово","close");
  }else if(zone&&M.zones(r).length>1){
   ins.innerHTML=`<h3>${f(zone.area)} м² ${close}</h3><label>Название<input data-field="zoneName" maxlength="40" value="${esc(zone.name)}"></label><label>Назначение<select data-field="zoneType">${options(Object.keys(M.types),zone.type,k=>M.types[k][0])}</select></label><p>Чтобы объединить помещения, выберите и удалите разделяющую стену.</p>`+btn("pen","Добавить стену","pen");
  }
 }
 const item=object&&s.rooms.find(t=>t.id===object.id)?.items?.[object.i];
 if(item&&!net){
  const outlet=F.socket(item.type);
  ins.innerHTML=`<h3>${F.types[item.type][0]} ${close}</h3>`+
    (item.type==="lan"?btn("connectJack","Подключить к сети","net","rs-main"):outlet?"<p>Метка на плане. Подключение и стоимость задаются отдельно.</p>":`<div class="rs-row">${num("objW",item.w,"Ширина")+num("objH",item.h,"Глубина")}</div>`+btn("turn","Повернуть на 90°"))+
    btn("copy","Дублировать")+btn("del","Удалить","del","rs-red");
 }
 ins.classList.toggle("rs-on",!!(item||net||r||o||segment||pen||mode==="defaults"));ins.scrollLeft=scroll;
 $(".rs-empty").hidden=!!(s.trace&&!s.trace.hidden)||!!s.rooms.length||mode!=="select";
 const intro=s.trace&&!s.trace.hidden?"Контур · обведите каждую комнату по углам":!s.rooms.length?"Добавьте комнату или нарисуйте контур":!M.connection(s.rooms)?"Сдвиньте комнаты до общей стены":"Тяните за середину комнаты или за стену";

 $(".rs-guide").textContent=net?(mode==="select"?(s.network?.length?"Тяните устройство или выберите его для настройки":"Выберите роутер и укажите место на плане"):`${mode==="measure"?"Место замера":networkTools[mode]} · нажмите внутри комнаты`):({select:intro,shiftTrace:"Передвиньте подложку за любую точку и отпустите",draw:"Потяните от угла до угла на свободном месте",door:"Нажмите на общую стену",entry:"Укажите вход на внешней стене",window:"Нажмите на наружную стену",pan:"Потяните план для перемещения"})[mode];
 if(net&&s.connectedOnly&&mode!=="measure"){
  const report=N.audit(s.network);
  $(".rs-guide").textContent=`Проверка · ${report.ready.size} из ${s.network.length} готовы · ${report.issues[0]||"портов и питания достаточно по отметкам"}`;
 }
 if(placing)$(".rs-guide").textContent=F.types[placing][0]+" · нажмите в комнате";
 else if(item)$(".rs-guide").textContent="Перетащите предмет или измените его в свойствах";
 else if(pen)$(".rs-guide").textContent=pen.length?"Отметьте поворот или конец стены → Готово":"Укажите начало стены · включена привязка";
 else if(mode==="defaults")$(".rs-guide").textContent="Настройки для новых стен и участков без исключений";
 else if(segment)$(".rs-guide").textContent=segment.l?"Потяните перегородку для перемещения":"Настройте участок или потяните за границу комнаты";
 syncTools();
 $('[data-a="undo"]').disabled=!undo.length;$('[data-a="redo"]').disabled=!redo.length;
 render();
 }
 function persist(){try{localStorage.setItem(storage,JSON.stringify(s));saved=true}catch{saved=false;tell("Браузер блокирует сохранение. Скачайте JSON.")}}
 function commit(next,center=false,clean=false){
 let removed=0;msg.textContent="";
 if(clean){
 M.reshape(s,next);
 if(follow&&s.samples)next.samples=s.samples.map(p=>M.followPoint(s,next,p));
 if(N)next.network=N.reflow(s,next,follow);
 removed=M.restoreOpenings(s,next);
 const ids=new Set(M.walls(next.rooms).map(z=>z.key));
 for(const k of Object.keys(next.materials))if(!ids.has(k))delete next.materials[k];
 }
 const lost=clean?(s.network?.length||0)-(next.network?.length||0):0;
 next=M.validate(next);
 M.checkDoors(s.rooms,next.rooms);
 F?.checkWalls(s.rooms,next.rooms);
 const merged=s.rooms.filter(r=>r.labels?.length&&r.lines?.length).filter(r=>{
  const q=next.rooms.find(t=>t.id===r.id);
  return q&&M.zones(q).length<M.zones(r).length;
 });
 if(clean||net||merged.length){
  const retained=new Map(next.network.map(d=>[d.id,d]));
  const routes=(s.network||[]).filter(d=>Array.isArray(d.route)&&!Array.isArray(retained.get(d.id)?.route)
   &&(clean||!retained.has(d.id)||retained.get(d.id).uplink!==d.uplink)).length;
  const warnings=[];
  if(merged.length)warnings.push("После объединения могут исчезнуть подписи помещений: "+merged.map(r=>r.name).join(", ")+".");
  if(removed||lost||routes)warnings.push(`Будут удалены проёмы (${removed}), устройства (${lost}) и ручные трассы (${routes}).`);
  if(clean){
   const keep=new Set(next.rooms.map(r=>r.id));
   const deleted=s.rooms.filter(r=>!keep.has(r.id));
   const count=k=>deleted.reduce((n,r)=>n+(r[k]?.length||0),0);
   if(count("items")||count("lines"))warnings.push(`В удаляемых комнатах предметов и розеток — ${count("items")}, участков перегородок — ${count("lines")}.`);
   const oldWalls=M.walls(s.rooms),newWalls=M.walls(next.rooms);
   if(next.rooms.length<=s.rooms.length||M.sum(next.rooms)>M.sum(s.rooms)){
    const affected=oldWalls.filter(w=>{
     const k=M.wallId(w);
     if(!s.overrides?.[k]&&!s.materials[w.key])return false;
     const other=newWalls.find(v=>M.wallId(v)===k);
     return !other||other.b-other.a<w.b-w.a;
    });
    if(affected.length)warnings.push(`Изменятся или исчезнут настроенные стены — ${affected.length}. Проверьте материалы и несущие участки.`);
   }
   const outside=(next.samples||[]).filter((p,i)=>N.insidePlan(s.rooms,s.samples[i],s.samples[i])&&!N.insidePlan(next.rooms,p,p));
   if(outside.length)warnings.push(`За пределами плана останутся замеры — ${outside.length}. Данные сохранятся.`);
   const oldRoutes=new Set(N.outside(s).map(d=>d.id));
   const crossings=N.outside(next).filter(d=>!oldRoutes.has(d.id));
   if(crossings.length)warnings.push(`За контур выйдут трассы — ${crossings.length}. Проверьте повороты кабеля.`);
  }
  if(clean||next.network.length<(s.network?.length||0)){
   const changed=(s.network||[]).filter(d=>retained.has(d.id)&&retained.get(d.id).uplink!==d.uplink);
   if(changed.length)warnings.push("Изменятся подключения: "+changed.map(d=>d.name).join(", ")+".");
  }
  if(warnings.length&&root.confirm&&!root.confirm(warnings.join("\n")+"\nПродолжить?"))
   throw Error("Изменение отменено. План не изменён.");
 }
 remember(next,center);
 if(removed||lost)tell(`Убрано проёмов — ${removed}, устройств — ${lost}. Вернуть можно через отмену.`);
 }
 function remember(next,center){
 undo.push(s);if(undo.length>80)undo.shift();redo=[];s=next;
 mode="select";persist();refresh(center);
 }
 function history(back){pick();const a=back?undo:redo;if(!a.length)return;(back?redo:undo).push(s);s=a.pop();device="";if(!s.rooms.length)net=coverage=false;sel=opening=0;mode="select";wall="";persist();refresh(true)}
 function safe(fn){try{fn()}catch(e){refresh();tell(e.message)}}
 function pick(id=0,o=0,key=""){object=null;placing="";pen=ink=hover=chosenWall=chosenZone=null;sel=id;opening=o;wall=key;mode="select";$(".rs-types").classList.remove("rs-show")}
 function add(t,src){const n=M.copy(s),r=M.place(n.rooms,t,sel,src);n.rooms.push(r);pick(r.id);commit(n,true,true)}
 function zoom(factor,p={x:view.x,y:view.y}){
 const k=M.clamp(view.k*factor,.04,4);
 for(const a of ["x","y"])view[a]=p[a]-(p[a]-view[a])*view.k/k;
 view.k=k;render();
 }
 let advice=null;
 function recommend(){
  advice=V.placement(s,opts,device);
  const {plan,current,target,move,add,reason,band,thr,tried}=advice;
  const stats=a=>`<strong>${f(a.K)} %</strong> площади · минимум ${f(a.low)} дБм`;
  const pin=([x,y],color)=>`<circle cx="${x}" cy="${y}" r=".21" stroke="white" stroke-width=".08" fill="${color}"/>`;
  function card(a,key,title){
   if(!a)return "";
   const map=`<svg viewBox="-.35 -.35 ${plan.W+.7} ${plan.H+.7}" aria-label="Зелёный маркер — новое место">
    ${plan.rooms.flatMap(([, ,boxes])=>boxes.map(([x,y,u,v])=>`<rect x="${x}" y="${y}" width="${u-x}" height="${v-y}" fill="#f3f7f5" stroke="#92aaa1" stroke-width=".04"/>`)).join("")}
    ${plan.walls.filter(w=>w[4]!=="O").map(([x,y,u,v])=>line(x,y,u,v,'stroke="#465a64" stroke-width=".07"')).join("")}
    ${target?pin(target.at,"#64748b"):""}${pin(a.at,"#00825f")}</svg>`;
   return `<section><b>${title}</b>${map}<div>${esc(a.name)} · ${f(a.at[0])} м вправо, ${f(a.at[1])} м вниз от левого верхнего угла плана</div>
    <div>${stats(a)}</div>${btn(key,a.move?"Перенести":"Добавить на план","")}</section>`;
  }
  menu("Где поставить Wi-Fi",`<div class="rs-suggestions">
    <div>${band} ГГц · порог ${thr} дБм · мест в поиске — ${tried}</div>
    ${current?`<p>Сейчас · ${stats(current)}. Самая слабая точка — ${esc(current.room)}. До лучшего узла «${esc(reason.name)}» ${f(reason.d)} м. Потери на расстоянии ${f(reason.fspl)} дБ, на преградах ${f(reason.L)} дБ (${reason.walls.length} шт.).</p>`:"<p>На этом диапазоне нет передатчиков. Подберём первое место.</p>"}
    ${move||add?`<small>Зелёный — предложение${target?", серый — исходное место выбранного узла":""}.</small>`:"<p>Улучшения среди доступных вариантов не найдено.</p>"}
    ${card(move,"acceptMove","Перенести "+esc(target?.name||""))}
    ${card(add,"acceptAdd",add?.type==="router"?"Поставить роутер":"Добавить точку доступа")}
    <small>Прогноз по всем размещённым узлам. Применение выключит «Проверку». Для нового узла взята типовая мощность. Проверьте питание, порты и кабели после изменения. ${band==="6"?"На 6 ГГц сначала добавьте совместимую модель вручную.":""}</small>
   </div>${btn("dismissActions","Оставить как есть","")}`);
 }
 let reading=null;
 function measureList(){
  const a=V.survey(s,opts),num=n=>Number.isFinite(n)?f(n):"—";
  const line=r=>`<tr><td><button type="button" data-reading="${r.index}">М${r.index+1} · ${esc(r.room)}</button>${r.control?" контроль":""}</td>
    <td>${num(r.dbm)}</td><td>${num(r.base)}</td><td>${num(r.corrected)}</td></tr>`;
  menu("Замеры Wi-Fi",`<div class="rs-survey">
   <p>${a.band} ГГц · передатчиков в прогнозе — ${a.active}. Измеряйте в том же диапазоне с неизменной расстановкой.</p>
   ${btn("measurePoint","Отметить точку на плане","")}
   ${!a.active?"<p>Для сравнения добавьте передатчик или проверьте фильтр «Проверка».</p>":""}
   ${a.rows.length?`<p>RSSI, дБм · нажмите метку для правки</p>
   <table><thead><tr><th>Точка</th><th>Факт</th><th>Модель</th><th>После</th></tr></thead><tbody>${a.rows.map(line).join("")}</tbody></table>
   <p>Средняя абсолютная ошибка исходного прогноза по доступным точкам — ${num(a.mae)} дБ.</p>
   ${a.k===null?"<p>Для калибровки нужны три разные точки за преградами без отметки «Контроль».</p>":
     `<p>Множитель потерь в преградах ×${num(a.k)}. Ошибка на точках подбора ${num(a.train)} → ${num(a.fit)} дБ.</p>
     ${a.overlap?"<p>Выберите для контроля другие места.</p>":a.test===null?"<p>Для независимой проверки добавьте контрольные точки.</p>":
     `<p>Ошибка на контроле ${num(a.check)} → ${num(a.test)} дБ. ${a.test<a.check-.005?"На этих точках ошибка снизилась.":"Улучшение не подтверждено."}</p>`}`}`:"<p>Замеров на этом диапазоне пока нет.</p>"}
   <small>«После» — локальная оценка по вашим точкам. Карта и основной расчёт сохраняют исходные коэффициенты. После изменения сети или стен снимите новые замеры. Точки вне плана исключаются.</small>
   </div>${btn("dismissActions","Закрыть","")}`);
 }
 function editReading(x,y,index=-1){
  const old=s.samples?.[index];
  reading={x,y,index};
  menu("Точка М"+(index<0?(s.samples?.length||0)+1:index+1),`<div class="rs-survey">
   <p>${s.band||"5"} ГГц · введите медиану трёх измерений в этой точке.</p>
   <label>RSSI, дБм<input type="number" step="any" min="-120" max="-1" required data-rssi value="${old?.dbm??""}" placeholder="−65"></label>
   <label><input type="checkbox" data-control ${old?.control?"checked":""}> Контроль · исключить из подбора</label>
   <p role="alert"></p>${btn("recordReading","Сохранить замер","")}
   ${old?btn("removeReading","Удалить замер",""):""}</div>${btn("dismissActions","Отмена","")}`);
  $("[data-rssi]").focus();
 }
 function lesson(step=0){
  const lessons=[
   ["Основа","Выберите планировку из галереи или обведите квартиру по фотографии. Если у вас уже есть план, оставьте его.","Открыть планировки","templates"],
   ["Перегородка","Выберите начальную точку. Укажите длину и направление, затем нажмите «Провести». Чтобы разделить комнату, соедините её границы и нажмите «Готово».","Попробовать стену","pen"],
   ["Роутер","Перейдите в «Сеть». Нажмите «Подбор мест» или поставьте роутер самостоятельно. Зелёная метка на схеме покажет предложенную позицию.","Подобрать место","recommend"],
   ["Кабель","Выберите роутер, нажмите «Проложить кабель». Отметьте повороты от ввода по плинтусу. Нажмите «Готово». Для остальных устройств начните от источника подключения.","Открыть сеть","net"],
   ["Проверка","Выберите диапазон, сравните карту с замерами и проверьте настройки. Нажмите «К расчёту». После заполнения анкеты раскройте монтажный комплект.","Вернуться к плану","dismissActions"]
  ];
  const [title,body,label,action]=lessons[step];
  menu("Обучение · "+(step+1)+" из "+lessons.length,
   `<div class="rs-lesson"><progress max="5" value="${step+1}"></progress><h3>${title}</h3><p>${body}</p>
   ${btn("tryLesson",label,"")}<div>${step?btn("backLesson","Назад",""):""}${step<4?btn("nextLesson","Далее",""):btn("finishLesson","Завершить","")}</div>
   <small>Кнопка «Обучение» откроет этот шаг снова. Шаги можно проходить в любом порядке.</small></div>`);
  lessonStep=step;lessonAction=action;
 }
 let lessonStep=0,lessonAction="";
 function act(a){
 if(a==="recordReading"||a==="removeReading"){
  const {x,y,index}=reading,band=s.band||"5",input=$("[data-rssi]");
  const n=M.copy(s),list=n.samples??=[];
  if(a==="recordReading"){
   const dbm=input.valueAsNumber,control=$("[data-control]").checked;
   if(!input.checkValidity()||!Number.isFinite(dbm)){$(".rs-survey [role=alert]").textContent="Укажите RSSI от −120 до −1 дБм.";return}
   if(index<0&&list.length>=120){$(".rs-survey [role=alert]").textContent="Достигнут предел 120 точек.";return}
   list[index<0?list.length:index]={x,y,band,dbm,control};
  }else if(index>=0)list.splice(index,1);
  popup.close();popup.replaceChildren();commit(n);measureList();return;
 }
 if(popup.open){popup.close();popup.replaceChildren()}
 if(["lesson","tryLesson","nextLesson","backLesson","finishLesson"].includes(a)){
  if(routing||pen)throw Error("Завершите рисование или нажмите «Отмена».");
  if(a==="finishLesson"){lessonStep=0;return}
  if(a==="tryLesson"){
   if(lessonAction==="recommend"&&s.rooms.length)section(true);
   if(lessonAction==="pen"&&net)section(false);
   if(["pen","recommend","net"].includes(lessonAction)&&!s.rooms.length)throw Error("Сначала создайте комнату или выберите планировку.");
   return act(lessonAction);
  }
  lesson(lessonStep+(a==="nextLesson"?1:a==="backLesson"?-1:0));return;
 }
 if(a==="dismissActions")return;
 if(a==="measure"||a==="measurePoint"){
  if(routing)throw Error("Завершите прокладку кабеля.");
  device="";mode=a==="measurePoint"?"measure":"select";refresh();
  if(a==="measure")measureList();return;
 }
 if(a==="recommend"){recommend();return}
 if(a==="acceptMove"||a==="acceptAdd"){
  const next=advice.apply(a==="acceptMove"?advice.move:advice.add);
  device=a==="acceptMove"?advice.target.id:next.network.at(-1).id;
  advice=null;visible.devices=true;coverage=true;commit(next);
  tell("Проверьте трассу и питание. Для возврата нажмите «Отменить».");return;
 }
 if(a==="layers"){if(routing)throw Error("Сначала завершите трассу.");layersMenu();return}
 if(a==="route"&&device)visible.cables=true;
 if(net&&["router","switch","ap","jack","pc","tv"].includes(a))visible.devices=true;
 if(a==="exact"&&pen?.length){
  const n=Number($("[data-length]").value),[x,y]=pen.at(-1),[dx,dy]=$("[data-direction]").value.split(",").map(Number);
  if(!Number.isInteger(n)||n<5||n>5000)throw Error("Введите целое число от 5 до 5000 см.");
  appendPoint([x+dx*n,y+dy*n]);return;
 }
 if(a==="shift"&&chosenWall?.id){
  if(locks.partition)throw Error("Снимите запрет перемещения перегородок в слоях.");
  const by=Number($("[data-shift]").value);
  if(!Number.isInteger(by)||!by||Math.abs(by)>5000)throw Error("Укажите сдвиг в целых сантиметрах со знаком.");
  const next=M.copy(s);shiftWall(next,by,by);commit(next);return;
 }
 if(routing){
  if(a==="orth"){rightAngles=!rightAngles;refresh();return}
  if(a==="finish"){
   const next=routed(routing);routing=null;commit(next);return;
  }
  if(a==="backpoint"||a==="undo"){routing.pop();refresh();return}
  if(a==="abort"){routing=null;refresh();return}
  if(!["fit","in","out"].includes(a)){tell("Завершите прокладку или нажмите «Отмена».");return}
 }
 if(a==="route"&&device){routing=M.copy(s.network.find(t=>t.id===device)?.route||[]);mode="select";refresh();return}
 if(a==="unroute"&&device){commit(routed(null));return}
 if(object&&a==="connectJack"){
   const next=M.copy(s),r=next.rooms.find(t=>t.id===object.id),[t]=r.items.splice(object.i,1);
   next.network=N.add(next,"jack",r.x+t.x+t.w/2,r.y+t.y+t.h/2);
   M.validate(next);pick();net=true;device=next.network.at(-1).id;commit(next);
   tell("Выберите источник подключения и проложите кабель.");return;
 }
 if(object&&["del","turn","copy"].includes(a)){
  const next=M.copy(s),r=next.rooms.find(r=>r.id===object.id),i=object.i;
  if(a==="del"){r.items.splice(i,1);object=null}
  if(a==="turn")F.rotate(r,i);
  if(a==="copy"){
   const old=r.items[i];
   const clone=F.put(r,{...old},old.x+old.w/2+(old.x<r.w/2?25:-25),old.y+old.h/2+(old.y<r.h/2?25:-25));
   if(r.items.length>=64)throw Error("В комнате уже 64 предмета.");
   object.i=r.items.push(clone)-1;
  }
  commit(next);return;
 }
 if(!net&&editWalls(a))return;
 const n=M.copy(s),r=room(),o=op();
 if(a==="trace"){
  $(".rs-types").classList.remove("rs-show");
  root.PlanTrace.open(s,(trace,move,reset)=>{
   if(reset&&!replaceOK())return;
   const next={...(reset?M.empty():s),trace};pick();commit(next,true);
   if(move){mode="shiftTrace";refresh()}
   else if(trace&&!trace.hidden&&!s.rooms.length){mode="draw";refresh()}
  });
  return;
 }
 if(a==="templates"){chosen=s.template||"К3";mirror=!!s.mirror;cards();gallery.showModal();return}
 if(a==="mirror"){mirror=!mirror;cards();return}
 if(a==="dismiss"){gallery.close();return}
 if(a==="use"){const q=M.validate(T.make(opts.plans,chosen,mirror));gallery.close();loadPlan(q);return}
 if(a==="net"||a==="rooms"){
  if(a==="net"&&!s.rooms.length){tell("Сначала выберите планировку или добавьте комнату.");return}
  return section(a==="net");
 }
 if(net&&["router","switch","ap","jack","pc","tv","select"].includes(a)){mode=a;device="";refresh();return}
 if(net&&a==="verified"){
  n.connectedOnly=!s.connectedOnly;commit(n);
  tell(s.connectedOnly?"Только цепочки с кабелем, свободными портами и подтверждённым питанием":"Прогноз по всем размещённым узлам");return;
 }
 if(net&&a==="coverage"){
  if(!coverage&&!s.network?.some(t=>t.type==="router"||t.type==="ap"))throw Error("Поставьте на план роутер или точку доступа.");
  if(!coverage)V.heat(s,X,Y,view.k,opts);
  mode="select";coverage=!coverage;refresh();return;
 }
 if(net&&a==="del"&&device){n.network=N.remove(s,device);device="";commit(n);return}
 if(a==="types")return $(".rs-types").classList.toggle("rs-show");
 $(".rs-types").classList.remove("rs-show");
 if(Object.hasOwn(tools,a)){pick();mode=a;refresh();return}
 if(a==="undo"||a==="redo")history(a==="undo");
 if(a==="first")return add("living");
 if(a==="blank"||a==="demo")return loadPlan(a==="demo"?M.demo():M.empty());
 if(a==="close")d.close();
 if(a==="fit")refresh(true);
 if(a==="none"){device="";pick();refresh()}
 if(a==="in"||a==="out")zoom(a==="in"?1.25:.8);
 if(a==="copy"&&r)add(r.type,r);
 if(a==="del"&&chosenZone!=null&&r&&M.zones(r).length>1)throw Error("Выберите разделяющую стену и удалите её.");
 if(a==="del"&&(r||o)){
 if(o)n.openings=n.openings.filter(v=>v.key!==o.key);else n.rooms=n.rooms.filter(v=>v.id!==r.id);
 pick();commit(n,true,true);
 }
 if((a==="x"||a==="y")&&r){const input=ins.querySelector("[data-distance]");
 if(input?.validity?.badInput)throw Error("Проверьте отступ в сантиметрах.");
 const state=M.divide(s,sel,a,input?.value?Number(input.value):null);
 const second=state.rooms.at(-1),len=a==="x"?"w":"h";
 pick(second.id);commit(state,false,true);
 tell(`Разделено на ${r[len]-second[len]} и ${second[len]} см. Потяните стену, чтобы изменить размеры.`)}
 if(a==="save"){
 const link=document.createElement("a");link.download="plan-rooms.json";
 link.href=URL.createObjectURL(new Blob([JSON.stringify({room_studio:1,...s},null,2)],{type:"application/json"}));
 link.click();setTimeout(()=>URL.revokeObjectURL(link.href),3000);
 }
 if(a==="load")file.click();
 if(a==="apply"){
 M.checkDoors([],s.rooms);F?.checkWalls([],s.rooms);
 const plan=M.toPlan(s,opts);
 if(plan.manualNetwork)plan.issues=N.issues(s);
 if(!active)previous=Object.fromEntries(fields.map(k=>[k,field(k).value]));
 for(const name of fields)field(name).disabled=true;
 field("area").value=String(+plan.area.toFixed(1));field("cls").value=plan.cls;
 const count=plan.roomCount;
 field("rooms").value=String(plan.rooms.length===1?0:Math.min(count,5));
 active=plan;details.open=false;note();opts.onChange();d.close();opts.run();
 }
 }
 file.onchange=async()=>{const f=file.files[0];file.value="";if(!f)return;
 try{if(f.size>2e6)throw Error("Файл больше 2 МБ.");
 const raw=JSON.parse(await f.text());if(raw.room_studio!==1)throw Error("Нужен JSON этого редактора. Старые файлы открываются в прежнем.");
 const q=M.validate(raw);if(loadPlan(q)&&q.network?.length)section(true)}catch(e){tell(e.message)}};
 d.addEventListener("click",e=>{const b=e.target.closest("button");if(!b||drag)return;
 safe(()=>{if(b.dataset.reading!==undefined){
  const i=+b.dataset.reading,r=s.samples[i];popup.close();editReading(r.x,r.y,i);return;
 }
 if(b.dataset.place){
  if(pen||routing)throw Error("Завершите рисование.");
  if(!s.rooms.length)throw Error("Сначала добавьте комнату.");
  pick();placing=b.dataset.place;mode="place";
  const socket=F.socket(placing);
  if(socket)showSockets=true;else showObjects=true;
  $(socket?'[data-layer="sockets"]':'[data-layer="objects"]').checked=true;
  refresh();
 }else if(b.dataset.template){chosen=b.dataset.template;cards();$(`[data-template="${chosen}"]`).focus({preventScroll:true})}
 else if(b.dataset.devicePick){device=b.dataset.devicePick;mode="select";refresh()}
 else if(b.dataset.add&&!pen)add(b.dataset.add);else if(b.dataset.pick){pick(+b.dataset.pick);refresh(true)}else act(b.dataset.a)})});
 $(".rs-room-panel").addEventListener("change",e=>{
  if(e.target.dataset.follow!==undefined){follow=e.target.checked;return}
  if(!e.target.dataset.layer)return;
  if(e.target.dataset.layer==="sockets")showSockets=e.target.checked;else showObjects=e.target.checked;
  object=null;placing="";if(mode==="place")mode="select";refresh();
 });
 ins.addEventListener("input",e=>{
 if(e.target.dataset.findModel!==undefined){
  const q=e.target.value.trim().toLowerCase();
  for(const opt of ins.querySelectorAll("[data-net-field=model] option"))opt.hidden=!!opt.value&&!opt.textContent.toLowerCase().includes(q);
 }
});
 ins.addEventListener("change",e=>safe(()=>{
 // Временные значения считываются по кнопке. Не перерисовываем панель при blur.
 if(["length","direction","shift","offset","distance"].some(k=>Object.hasOwn(e.target.dataset,k)))return;
 const a=e.target.dataset.field,v=e.target.value,n=M.copy(s),r=n.rooms.find(t=>t.id===sel);
 if(object&&(a==="objW"||a==="objH")){
  const t=n.rooms.find(t=>t.id===object.id),item=t.items[object.i];
  item[a==="objW"?"w":"h"]=+v;
  F.put(t,item,item.x+item.w/2,item.y+item.h/2);commit(n);return;
 }
 if(e.target.dataset.rate){
   const rates=root.Engineering.rates(s.rates);
   rates[e.target.dataset.rate]=v===""?NaN:Number(v);n.rates=root.Engineering.rates(rates);commit(n);
   ins.querySelector(".eng-panel details").open=true;return;
 }
 if(e.target.dataset.band!==undefined){n.band=v;coverage=true;commit(n);return}
 if(e.target.dataset.findModel!==undefined)return;
 if(e.target.dataset.netField){
  const key=e.target.dataset.netField;
  if(key==="model"){
    const m=root.Engineering.models.get(v),d=s.network.find(x=>x.id===device);
    n.network=N.update(s,device,{model:v,cost:null,radio:null,feed:"",powered:false,ports:m?.ports||({router:4,switch:8,ap:1})[d.type],poe:m?.poe||0});
    commit(n);return;
  }
  const val=["cost","radio"].includes(key)?(v===""?null:Number(v)):key==="powered"?v==="1":key==="uplink"?v||null:["ports","poe"].includes(key)?Number(v):v;
  n.network=N.update(s,device,{[key]:val});commit(n);return;
 }

 if(["material","thickness","bearing"].includes(a)){
  const st={...((pen&&ink)||selected()?.st||s.profile||M.standard)};
  if(a==="material")st.mat=v;
  if(a==="thickness")st.cm=Number(v);
  if(a==="bearing")st.bearing=v==="1";
  if(pen){ink=M.profile(st);refresh();return}
  const oldMode=mode;
  setStyle(n,st);commit(n);mode=oldMode;refresh();return;
 }
 if(a==="zoneName"||a==="zoneType"){
  const z=M.zones(r)[chosenZone],[x,y,u,t]=z.box;
  r.labels=(r.labels||[]).filter(l=>!M.contains(z,l.x,l.y));
  r.labels.push({x:(x+u)/2,y:(y+t)/2,name:a==="zoneName"?v:z.name,type:a==="zoneType"?v:z.type});
 }
 if(a==="size")n.openings.find(t=>t.key===opening).size=+v;
 if(a==="mat")n.materials[wall]=v;
 if(a==="name")r.name=v.trim();
 if(a==="type"){if(r.name.startsWith(M.types[r.type][0]))r.name=M.nameFor(n.rooms.filter(t=>t.id!==sel),M.types[v][0]);r.type=v}
 if(a==="w"||a==="h")n.rooms=M.resize(n.rooms,sel,a==="w"?"e":"s",+v-r[a]);
 commit(n,a==="w"||a==="h",a==="w"||a==="h");
 }));
 const snap=v=>Math.round(v/5)*5;
 paper.addEventListener("pointerdown",e=>safe(()=>{
 if(drag||e.button>1)return;
 e.preventDefault();$(".rs-types").classList.remove("rs-show");
 const p=coord(e),a=e.target.closest("[data-wall]"),z=a&&M.walls(s.rooms)[+a.dataset.wall],id=+e.target.closest("[data-r]")?.dataset.r||0;
 if(!net&&e.button===0&&placing){
  const n=M.copy(s),r=n.rooms.find(r=>p.x>=r.x&&p.x<=r.x+r.w&&p.y>=r.y&&p.y<=r.y+r.h);
  if(!r)throw Error("Укажите место внутри комнаты.");
  const i=F.add(r,placing,p.x-r.x,p.y-r.y);
  M.validate(n);pick();object={id:r.id,i};commit(n);return;
 }
 const jack=e.target.closest("[data-jack]");
 if(!net&&mode==="select"&&jack){pick();net=true;device=jack.dataset.jack;refresh();return}
 const hitObject=e.target.closest("[data-object]");
 if(!net&&e.button===0&&mode==="select"&&hitObject){
  pick();object={id:+hitObject.dataset.owner,i:+hitObject.dataset.object};
  drag={kind:"object",id:e.pointerId,x:e.clientX,y:e.clientY};paper.setPointerCapture(e.pointerId);render();return;
 }
 if(mode==="shiftTrace"&&s.trace&&e.button===0){
  drag={kind:"shiftTrace",id:e.pointerId,x:e.clientX,y:e.clientY};paper.setPointerCapture(e.pointerId);return;
 }
 if(pen&&e.button===0){mark(p);return}
 const cut=e.target.closest("[data-cut]");
 if(!net&&cut&&(mode==="select"||mode==="door")){
  const id=+cut.dataset.owner,i=+cut.dataset.cut;
  if(mode==="door"){
   const n=M.copy(s),r=n.rooms.find(r=>r.id===id),l=r.lines[i],[x,y,u,v]=l.p;
   if(x!==u&&y!==v||Math.hypot(u-x,v-y)<90)throw Error("Выберите прямой горизонтальный или вертикальный участок от 90 см.");
   l.door=M.clamp(snap(Math.hypot(p.x-r.x-x,p.y-r.y-y)),45,Math.hypot(u-x,v-y)-45);
   pick();chosenWall={id,i};commit(n);return;
  }
  pick();chosenWall={id,i};refresh();
  drag={kind:"partition",id:e.pointerId,x:e.clientX,y:e.clientY,p};paper.setPointerCapture(e.pointerId);return;
 }
 if(mode==="defaults")pick();
 const key=+e.target.closest("[data-o]")?.dataset.o||0;
 let kind="pan";
 if(e.button===1||mode==="pan")kind="pan";
 else if(net){
  const bend=e.target.closest("[data-bend]");
  if(bend&&device&&!(rightAngles&&routing)){
   drag={kind:"bend",index:Number(bend.dataset.bend),id:e.pointerId,x:e.clientX,y:e.clientY,p};
   paper.setPointerCapture(e.pointerId);return;
  }
  if(routing){
   const temp={...s,network:N.update(s,device,{route:routing})},path=N.path(temp,temp.network.find(t=>t.id===device));
   const next=routing.concat(bendPoint(p,path.at(-2)));
   routed(next);routing=next;refresh();return;
  }
  const marker=e.target.closest("[data-sample]");
  if(mode==="measure"||marker&&mode==="select"){
   let x=Math.round(p.x),y=Math.round(p.y);
   if(!marker&&!s.rooms.some(r=>x>=r.x&&y>=r.y&&x<=r.x+r.w&&y<=r.y+r.h))throw Error("Укажите место внутри комнаты.");
   const i=marker?+marker.dataset.sample:(s.samples||[]).findIndex(r=>r.x===x&&r.y===y&&r.band===(s.band||"5"));
   const old=s.samples?.[i];mode="select";refresh();editReading(old?.x??x,old?.y??y,i);return;
  }
  const node=e.target.closest("[data-device]")?.dataset.device;
  if(node&&s.network.some(t=>t.id===node)){
   device=node;mode="select";kind="device";
  }else if(mode!=="select"){
   const n=M.copy(s);n.network=N.add(s,mode,p.x,p.y);device=n.network.at(-1).id;commit(n);return;
  }else if(coverage){
   tell(V.probe(s,p));return;
  }else device="";
 }
 else if(mode==="draw")kind="draw";
 else if(mode!=="select"){
 if(!z)throw Error("Укажите свободный участок стены.");
 const n=M.copy(s),k=1+Math.max(0,...n.openings.map(o=>o.key));
 if(mode==="entry")n.openings=n.openings.filter(o=>o.type!=="entry");
 n.openings.push(M.openingAt(n,z,z.v?p.y:p.x,mode,k));M.validate(n);pick(0,k);commit(n);return;
 }else if(key){pick(0,key);kind="opening"}
 else if(z){const other=z.n&&sel===z.n.id;pick(other?z.n.id:z.r.id,0,z.key);kind="resize"}
 else if(id){pick(id);const region=e.target.closest("[data-zone]");if(region)chosenZone=+region.dataset.zone;kind="move"}
 drag={p,kind,z,id:e.pointerId,x:e.clientX,y:e.clientY,view:{...view},start:op()&&M.locate(s,op())};
 paper.setPointerCapture(e.pointerId);render();
 }));
 function shiftWall(q,dx,dy){
  const {r,l}=selected(q);
  M.shiftPartition(r,l,dx,dy);
 }
 function motion(e){
 if(pen&&!drag&&pen.length&&e.pointerType!=="touch"){hover=snapPoint(coord(e),pen.at(-1));render();return}
 const t=drag;if(!t||t.id!==e.pointerId)return;
 if(locks[t.kind]||(locks.rooms&&["move","resize"].includes(t.kind))||(locks.device&&t.kind==="bend"))return;
 const dx=e.clientX-t.x,dy=e.clientY-t.y;
 if(!t.moved&&Math.hypot(dx,dy)<4)return;t.moved=true;
 if(t.kind==="pan"){view.x=t.view.x-dx/view.k;view.y=t.view.y-dy/view.k;render();return}
 const q=M.copy(s),p=coord(e),r=q.rooms.find(a=>a.id===sel),round=e.altKey?Math.round:snap;
 if(t.kind==="object"){
  const source=q.rooms.find(r=>r.id===object.id),item=source.items[object.i];
  const target=q.rooms.find(r=>p.x>=r.x&&p.x<=r.x+r.w&&p.y>=r.y&&p.y<=r.y+r.h)||source;
  if(item.w>target.w||item.h>target.h||target!==source&&target.items?.length>=64){t.next=null;t.dest=null;render();return}
  F.put(target,item,source.x+item.x+item.w/2+dx/view.k-target.x,source.y+item.y+item.h/2+dy/view.k-target.y);
  t.dest=null;
  if(target!==source){source.items.splice(object.i,1);t.dest={id:target.id,i:(target.items??=[]).push(item)-1}}
  t.next=q;render(q);return;
 }
 if(t.kind==="shiftTrace"){
  q.trace.x+=Math.round(dx/view.k);q.trace.y+=Math.round(dy/view.k);
  t.next=q;render(q);return;
 }
 if(t.kind==="partition"){
  try{shiftWall(q,round(dx/view.k),round(dy/view.k));
   M.checkDoors(s.rooms,q.rooms);F?.checkWalls(s.rooms,q.rooms);t.next=M.validate(q);t.bad=false;render(t.next)}
  catch{t.bad=true;t.next=null}
  return;
 }
 if(t.kind==="bend"){
  try{
   const points=(routing||s.network.find(d=>d.id===device).route).slice();
   points[t.index]=bendPoint(p);
   t.next=routed(points);t.points=points;t.bad=false;render(t.next);
  }catch{t.bad=true}
  return;
 }
 if(t.kind==="device"){
  const start=N.point(s,s.network.find(d=>d.id===device));
  try{
   q.network=N.move(s,device,start.x+dx/view.k,start.y+dy/view.k);
   t.bad=false;t.next=q;render(q);
  }catch{t.bad=true;t.next=null}
  return;
 }
 if(t.kind==="move"){
 const a={...r,x:r.x+round(dx/view.k),y:r.y+round(dy/view.k)};
 const dest=s.rooms.find(b=>b.id!==sel&&Math.abs(p.x-b.x-b.w/2)<b.w*.23&&Math.abs(p.y-b.y-b.h/2)<b.h*.23);
 if(dest&&e.shiftKey&&!e.altKey&&!dest.lines?.length&&!r.lines?.length){
 const b=q.rooms.find(c=>c.id===dest.id);
 [b.name,r.name]=[r.name,b.name];[b.type,r.type]=[r.type,b.type];
 t.swap=b.id;sel=b.id;render(q);sel=r.id;t.next=q;t.bad=false;
 $(".rs-guide").textContent="Обменять только названия и назначение. Мебель останется на месте.";return;
 }
 t.swap=0;$(".rs-guide").textContent="Подведите к стене · Shift над центром комнаты меняет названия и назначение";
 Object.assign(r,e.altKey?a:M.magnet(s.rooms,a,Math.min(35,14/view.k)));
 }else if(t.kind==="resize"){
 const z=t.z,side=sel===z.r.id?z.side:({e:"w",w:"e",n:"s",s:"n"})[z.side];
 let delta=round((z.v?dx:dy)/view.k);
 if(!e.altKey){
 const edges=s.rooms.flatMap(b=>z.v?[b.x,b.x+b.w]:[b.y,b.y+b.h]).filter(c=>c!==z.c);
 const match=edges.sort((a,b)=>Math.abs(a-z.c-delta)-Math.abs(b-z.c-delta))[0];
 if(Math.abs(match-z.c-delta)<Math.min(20,9/view.k))delta=match-z.c;
 }
 q.rooms=M.resize(s.rooms,sel,side,delta,!e.shiftKey);
 }else if(t.kind==="draw"){
 let [x,u]=[snap(p.x),snap(t.p.x)].sort((a,b)=>a-b),[y,v]=[snap(p.y),snap(t.p.y)].sort((a,b)=>a-b);
 if(!e.altKey)for(const b of s.rooms){
 const near=(c,d)=>Math.abs(c-d)<Math.min(20,10/view.k)?d:c;
 x=near(x,b.x+b.w);u=near(u,b.x);y=near(y,b.y+b.h);v=near(v,b.y);
 }
 const a=M.room("living",1+Math.max(0,...s.rooms.map(b=>b.id)),x,y,Math.max(1,u-x),Math.max(1,v-y));
 a.name=M.nameFor(s.rooms,"Комната");sel=a.id;q.rooms.push(a);
 }else if(t.kind==="opening"){
 const z=t.start,o=q.openings.find(a=>a.key===opening),half=o.size/2;
 const mid=M.clamp(z.mid+round((z.v?dy:dx)/view.k),z.a+half,z.b-half);
 o.at+=mid-z.mid;
 }
 t.bad=!M.valid(q.rooms)||(t.kind==="opening"&&!M.openingsValid(q));
 t.next=q;
 if(q.rooms.some(a=>a.w<=0||a.h<=0))return;
 render(q,t.bad);
 }
 paper.addEventListener("pointermove",motion);
 paper.addEventListener("pointerup",e=>{
 if(!drag||drag.id!==e.pointerId)return;
 safe(()=>{motion(e);const t=drag;drag=null;
 if(t.kind==="object"){if(t.dest)object=t.dest;if(t.next)commit(t.next);else refresh();return}
 if(t.kind==="shiftTrace"){if(t.next)commit(t.next);else refresh();return}
 if(t.kind==="partition"){
  if(t.bad){tell("Здесь стена пересекает проём или выходит за границы.");refresh()}
  else if(t.next)commit(t.next);else refresh();
  return;
 }
 if(t.kind==="bend"){
  if(t.bad||!t.next){refresh();return}
  if(routing){routing=t.points;refresh()}else commit(t.next);
  return;
 }
 if(t.kind==="device"){
  if(t.bad){tell("Оставьте устройство внутри комнаты.");refresh()}
  else if(t.next)commit(t.next);else refresh();
  return;
 }
 if(t.bad){tell("Не помещается. Проверьте пересечения и минимальную сторону 60 см.");refresh();return}
 if(t.next){
 if(t.swap)sel=t.swap;
 const b=M.limits(t.next.rooms);
 const center=X(b.x)<22||Y(b.y)<43||X(b.x+b.w)>paper.clientWidth-22||Y(b.y+b.h)>paper.clientHeight-70;
 commit(t.next,center,true);return}
 if(!t.moved&&t.kind==="resize"&&t.z){
  const z=t.z;pick();chosenWall={key:M.wallId(z),at:M.clamp(z.v?t.p.y:t.p.x,z.a,z.b-.01)};
 }
 if(!t.moved&&t.kind==="pan"&&mode==="select"){device="";pick()}
 refresh();
 });
 });
 function cancel(){drag=null;refresh()}
 paper.addEventListener("pointercancel",cancel);
 paper.addEventListener("lostpointercapture",()=>{if(drag)cancel()});
 paper.addEventListener("wheel",e=>{e.preventDefault();if(!drag)zoom(e.deltaY<0?1.12:1/1.12,coord(e))},{passive:false});
 d.addEventListener("close",note);
 d.addEventListener("cancel",e=>{if(gallery.open)return;if(routing){e.preventDefault();routing=null;cancel();return}if(drag||mode!=="select"||$(".rs-types").classList.contains("rs-show")){e.preventDefault();pick();cancel()}});
 d.addEventListener("keydown",e=>{
 if(popup.open)return;
 if(e.key==="Enter"&&e.target.matches("[data-length],[data-shift]")){e.preventDefault();safe(()=>act(pen?"exact":"shift"));return}
 if(pen&&e.key==="Enter"&&!e.target.closest("input,select,button")){e.preventDefault();safe(()=>act("endwall"));return}
 if(routing&&e.key==="Enter"&&!e.target.closest("button")){e.preventDefault();safe(()=>act("finish"));return}
 if(gallery.open||e.target.matches("input,select")||drag)return;
 const mod=e.ctrlKey||e.metaKey;
 if(!mod&&!e.altKey&&!pen&&!routing){
  const shortcut=({KeyL:"layers",KeyF:"fit",KeyV:"select",KeyW:net?null:"pen",KeyH:net?null:"pan"})[e.code];
  if(shortcut){e.preventDefault();safe(()=>act(shortcut));return}
 }
 const a=mod&&e.code==="KeyZ"?(e.shiftKey?"redo":"undo"):mod&&e.code==="KeyY"?"redo":mod&&e.code==="KeyD"?"copy":e.key==="Delete"?"del":null;
 if(a){e.preventDefault();safe(()=>act(a))}
 });
 const observer=new ResizeObserver(()=>{if(d.open&&!drag){fit();render()}});observer.observe(paper);
 function open(blank){net=coverage=false;device="";d.showModal();pick(s.rooms[0]?.id);refresh(true);if(blank)act("blank");if(!saved)tell("Для надёжного сохранения скачайте проект в JSON.")}
 host.querySelector("[data-plans]").onclick=()=>{open(false);safe(()=>act("templates"))};
 host.querySelector("[data-studio-open]").onclick=()=>open(false);host.querySelector("[data-blank]").onclick=()=>open(true);
 function prepareProject(data){
  const draft=M.validate(data.draft);
  const old=data.legacy?L.validatePlan(data.legacy):null;
  if(old&&data.applied)throw Error("В проекте выбран лишний план.");
  const applied=data.applied?M.toPlan(M.validate(data.applied),opts):null;
  if(applied?.manualNetwork)applied.issues=N.issues(applied.draft);
  return ()=>{
    legacy.restore(old);
    active=applied;previous=Object.fromEntries(fields.map(k=>[k,typeof data.previous?.[k]==="string"?data.previous[k]:field(k).value]));
    for(const k of fields)field(k).disabled=!!active;
    if(active){
      field("area").value=String(+active.area.toFixed(1));field("cls").value=active.cls;
      field("rooms").value=String(active.rooms.length===1?0:Math.min(active.roomCount,5));
    }
    s=draft;undo=[];redo=[];device="";net=coverage=false;routing=null;pick();note();persist();
  };
 }
 return {project:()=>({draft:s,previous:active?previous:null,applied:active?.draft||null,legacy:active?null:legacy.value()}),prepareProject,
 value:()=>active||legacy.value(),errors:()=>active?[]:legacy.errors(),ran:()=>{if(!active)legacy.ran()}};
};
})(globalThis);
