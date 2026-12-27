// Снимки проекта содержат исходные данные. Результат пересчитывается по текущему каталогу.
(function(root){
"use strict";
const prefix="seti.project.v1.", maxBytes=3*1024*1024;
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const fmt=(n,unit="")=>Number.isFinite(n)?n.toLocaleString("ru-RU",{maximumFractionDigits:2})+unit:"—";
function parse(raw){
 if(typeof raw!=="string"||new TextEncoder().encode(raw).length>maxBytes)throw Error("Проект должен быть до 3 МБ.");
 let p;try{p=JSON.parse(raw)}catch{throw Error("Не удалось прочитать JSON.")}
 if(p?.format!=="seti-project"||p.version!==1||!p.layout?.draft||!p.fields||!p.flow||typeof p.title!=="string"||p.title.length>60)
  throw Error("Нужен файл project.json версии 1. Для планировки и моделей есть отдельные кнопки импорта.");
 return p;
}
function metrics({R,s},title){
 const manual=s?.m==="manual",x=s?.x,plan=R.input.plan;
 const result={Проект:title,"Площадь":fmt(R.sh2.area," м²"),"Тариф":fmt(R.input.tariff," Мбит/с"),"Клиенты":String(R.sh3.N)};
 if(manual){
  const q=root.Engineering.quote(plan.network,plan.draft?.rates);
  const links=plan.network.filter(d=>d.uplink),measured=links.filter(d=>Number.isFinite(d.cableM));
  return {...result,Вариант:plan.connectedOnly?"Проверенная схема":"Размещение",Оборудование:plan.network.map(n=>root.Engineering.models.get(n.model)?.name||n.name).join(", "),
   Диапазон:(plan.draft?.band||"5")+" ГГц","Покрытие":fmt(R.manualRadio?.K," %"),"В худшей зоне":"—",Кабель:measured.length?fmt(measured.reduce((a,d)=>a+d.cableM,0)," м")+" ("+measured.length+"/"+links.length+")":"Нет трасс",
   "Начальные затраты":(q.partial?"от ":"")+fmt(q.total," ₽"),"За 5 лет":"—"};
 }
 return {...result,Вариант:x?x.arch:"Нет подходящего варианта",Оборудование:x?x.name+" × "+x.n:"—",
  Диапазон:"5 ГГц","Покрытие":fmt(R.input.level===3?x?.K95:x?.K90," %"),"В худшей зоне":fmt(x?.TCPz," Мбит/с"),Кабель:fmt(x?.L," м"),
  "Начальные затраты":(x?.incomplete?"от ":"")+fmt(x?.capex," ₽"),"За 5 лет":(x?.incomplete?"от ":"")+fmt(x?.tco," ₽")};
}
// Маркировка принадлежит конкретной редакции чертежа. Источник данных — применённая схема.
function installation(R){
 const plan=R.input.plan;
 if(!plan?.manualNetwork||!plan.draft?.network?.length)return null;
 const nodes=plan.network, byId=new Map(nodes.map(d=>[d.id,d]));
 const E=root.Engineering,quote=E.quote(nodes,plan.draft.rates,R.input.tariff,R.manualRadio);
 const counts={},tags=new Map(),outputs=new Map(),lines=[],warnings=new Set([...quote.issues,...(plan.issues||[])]);
 const serial=k=>k+String(counts[k]=(counts[k]||0)+1).padStart(2,"0");
 const codes={router:"R",switch:"SW",ap:"AP",jack:"RJ",pc:"PC",tv:"TV"};
 const rows=nodes.map(d=>{
  const tag=serial(codes[d.type]);tags.set(d.id,tag);
  const [x,y]=d.pos;
  const room=plan.rooms.find(([, ,parts])=>parts.some(([a,b,c,h])=>x>=a&&x<=c&&y>=b&&y<=h))?.[0]||"—";
  const used=nodes.filter(n=>n.uplink===d.id).length+Number(!!d.uplink);
  if(used>d.ports)warnings.add(tag+" · недостаточно портов, требуется "+used+" из "+d.ports+".");
  if(!d.uplink)warnings.add(tag+" · источник не выбран.");
  return [tag,d.name,room,E.models.get(d.model)?.name||"—",used+" / "+d.ports];
 });
 const rates=E.rates(plan.draft.rates);
 let length=0,done=0;
 for(const d of nodes){
  if(!d.uplink)continue;
  const up=byId.get(d.uplink),patch=d.type==="tv"||d.type==="pc",label=serial(patch?"П":"К");
  let from="Ввод";
  if(up){
   const n=(outputs.get(up.id)||0)+1;outputs.set(up.id,n);
   const port=up.type==="jack"?"лицо":up.type==="router"?"LAN "+n:"P"+(n+Number(!!up.uplink));
   from=tags.get(up.id)+" · "+(n+Number(!!up.uplink)>up.ports?"нет порта":port);
  }
  const to=tags.get(d.id)+" · "+({router:"WAN",jack:"тыл",switch:"P1"}[d.type]||"LAN");
  const measured=Number.isFinite(d.cableM);
  if(!measured)warnings.add(label+" · сначала проложите трассу на плане.");
  if(!patch&&measured){length+=d.cableM;done++}
  lines.push({label,from,to,patch,id:d.id,parent:d.uplink,metres:measured?d.cableM:null});
 }
 if(rates.sockets>(counts.RJ||0))warnings.add("В смете есть ручное количество розеток. Сверьте его с размещёнными RJ на плане.");
 return {nodes,rows,lines,tags,quote,rates,length,done,warnings:[...warnings]};
}
function mountDrawing(plan,kit){
 const W=plan.W,H=plan.H,scale=Math.max(W,H)/40;
 const path=(pts,color,width)=>`<polyline points="${pts.map(p=>p.join(",")).join(" ")}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linejoin="round"/>`;
 const [ex,ey]=plan.pos.entry;
 const loc=new Map([["entry",[ex,ey]],...kit.nodes.map(d=>[d.id,d.pos])]);
 let g=plan.rooms.flatMap(([, ,parts])=>parts.map(([x,y,u,v])=>`<rect x="${x}" y="${y}" width="${u-x}" height="${v-y}" fill="#f3f7f6" stroke="#bccbc8" stroke-width=".025"/>`)).join("");
 for(const [x,y,u,v,t] of plan.walls)if(t!=="O")g+=path([[x,y],[u,v]],"#334955",.065);
 for(const d of kit.nodes)if(d.uplink&&Array.isArray(d.route)){
  const patch=d.type==="pc"||d.type==="tv";
  g+=path([loc.get(d.uplink),...d.route,d.pos],patch?"#b65b00":"#087968",scale*.17);
 }
 const placed=[];
 for(const [id,[x,y]] of loc){
  const tag=id==="entry"?"Ввод":kit.tags.get(id);
  let u=x,v=y;
  for(let i=0;i<140;i++){
   const r=(1.1+.34*Math.sqrt(i)*2)*scale;
   u=x+r*Math.cos(i*2.4);v=y+r*Math.sin(i*2.4);
   if(u>=0&&u<=W&&v>=0&&v<=H&&!placed.some(([a,b])=>Math.abs(a-u)<3.15*scale&&Math.abs(b-v)<1.55*scale))break;
  }
  placed.push([u,v]);
  g+=path([[x,y],[u,v]],"#213e49",scale*.08)+`<circle cx="${x}" cy="${y}" r="${scale*.24}" fill="#17344a"/>
   <g transform="translate(${u} ${v}) scale(${scale})"><rect x="-1.5" y="-.72" width="3" height="1.44" rx=".26" fill="#163a49"/><text fill="white" text-anchor="middle" y=".31" font-size=".94" font-family="sans-serif">${tag}</text></g>`;
 }
 return `<svg role="img" aria-label="Нумерация оборудования и проложенные линии" viewBox="${-2*scale} ${-scale} ${W+4*scale} ${H+2*scale}">${g}</svg>`;
}
function installationHtml(R){
 const kit=installation(R);
 if(!kit)return "";
 const {rows,lines,quote,rates,length,done,warnings,tags,nodes}=kit;
 const table=(head,body)=>'<table><thead><tr>'+head.map(h=>'<th>'+esc(h)+'</th>').join("")+'</tr></thead><tbody>'+body.map(row=>'<tr>'+row.map(v=>'<td>'+esc(v)+'</td>').join("")+'</tr>').join("")+'</tbody></table>';
 const money=v=>fmt(v," ₽");
 const branch=(id,depth=0)=>nodes.filter(d=>d.uplink===id).map(d=>{
  const l=lines.find(a=>a.id===d.id);
  return `<div class="mk-link" style="margin-left:${Math.min(depth,6)*12}px">${l?`<b>${l.label}</b> ${l.from} → ${l.to}`:tags.get(d.id)+" · без подключения"} · ${esc(d.name)}</div>`+branch(d.id,depth+1);
 }).join("");
 return `<div class="mk-set"><h2>Монтажный комплект · моя сеть</h2>
  <p>${warnings.length?"Черновик · есть замечания":"План по данным редактора"} · Устройств и розеток — ${nodes.length} · Линий — ${lines.length}</p>
  ${mountDrawing(R.input.plan,kit)}
  <p>Зелёный — стационарная линия, оранжевый — патч-корд. Показаны только проложенные трассы.</p>
  ${table(["Метка","Устройство","Комната","Модель","Порты занято / всего"],rows)}
  <h2>Структурная схема</h2>${branch("entry")}${branch(null)}
  <h2>Кабельный журнал</h2>
  ${table(["Бирка","Откуда","Куда","Тип","По плану, м"],lines.map(l=>[l.label,l.from,l.to,l.patch?"Патч-корд":"Кабель",l.metres===null?"Нет трассы":fmt(l.metres)]))}
  <p>Стационарные линии с трассой — ${done} из ${lines.filter(l=>!l.patch).length}. На плане ${fmt(length," м")}, подъём на линию ${fmt(rates.rise," м")}, запас ${rates.reserve} %. К закупке по известным трассам — ${quote.metres} м. Патч-корды отдельно.</p>
  <p>Бирку закрепить с обоих концов. Номера портов проектные, проверьте маркировку и PoE на корпусе. После изменения состава сети перепечатайте комплект.</p>
  <h2>Ведомость оборудования, материалов и работ</h2>
  ${table(["Наименование","Кол-во","Цена","Сумма"],quote.rows.map(([n,c,p,t])=>[n,c,money(p),money(t)]))}
  <p><b>Итого ${quote.partial?"от ":""}${money(quote.total)}</b></p>
  ${warnings.length?"<h3>Уточнить до монтажа</h3><ul>"+warnings.map(t=>"<li>"+esc(t)+"</li>").join("")+"</ul>":""}
  <h3>Приёмка</h3><p>Сверить маркировку портов и обе бирки каждой линии. Проверить распиновку кабельным тестером, скорость соединения на устройствах, питание точек и покрытие по комнатам.</p>
  <p>Дата ____________ Монтажник ____________________</p></div>`;
}
function mount(el,form,api){
 const host=el.querySelector(".project-host");
 host.innerHTML=`<details class="pj"><summary>Мои проекты · сохранить или открыть</summary>
 <p>Параметры, модели G3 и черновик редактора хранятся в этом браузере. Для переноса на другое устройство скачайте файл.</p>
 <label>Название <input maxlength="60" placeholder="Например, квартира на 54 м²"></label>
 <div><button data-pj="save">Сохранить копию</button><button data-pj="export">Скачать project.json</button><button data-pj="import">Открыть файл</button></div>
 <input type="file" accept=".json,application/json" hidden>
 <div class="pj-list"><select aria-label="Сохранённые проекты"></select><button data-pj="load">Открыть сохранённый</button><button data-pj="remove">Удалить копию</button></div>
 <p role="status"></p></details>`;
 const title=host.querySelector("[maxlength]"),file=host.querySelector("[type=file]"),list=host.querySelector("select"),status=host.querySelector("[role=status]");
 const names=()=>title.value.trim()||"Квартира "+(form.elements.area.value||"")+" м²";
 const controls=[...form.elements].filter(c=>c.name&&!c.name.startsWith("u_")&&!c.closest("#nc-lay")&&c.matches("input,select"));
 const values=()=>Object.fromEntries(controls.map(c=>[c.name,c.type==="checkbox"?c.checked:c.value]));
 function snapshot(){
  if(controls.some(c=>c.validity.badInput))throw Error("Исправьте некорректные числа в форме.");
  return JSON.stringify({format:"seti-project",version:1,title:names(),saved:new Date().toISOString(),fields:values(),...api.get()},null,2);
 }
 function prepare(raw){
  const data=parse(raw);
  for(const c of controls){
   const v=data.fields[c.name];
   if(c.type==="checkbox"?typeof v!=="boolean":typeof v!=="string"||v.length>80||
    (c.tagName==="SELECT"?![...c.options].some(o=>o.value===v):v!==""&&!/^-?\d+(\.\d+)?$/.test(v)))
     throw Error("Проверьте значение поля "+c.name);
  }
  const restore=api.prepare(data);
  return ()=>{
   for(const c of controls){if(c.type==="checkbox")c.checked=data.fields[c.name];else c.value=data.fields[c.name]}
   title.value=data.title;restore();
   status.textContent="Открыт проект «"+data.title+"». При наличии результата расчёт повторён по текущему каталогу.";
  };
 }
 function refresh(){
  list.replaceChildren();
  try{
   for(const k of Object.keys(localStorage).filter(k=>k.startsWith(prefix)).sort().reverse()){
    try{
     const p=parse(localStorage.getItem(k));
     list.add(new Option(p.title+" · "+new Date(p.saved).toLocaleString("ru-RU"),k));
    }catch{continue}
   }
  }catch{status.textContent="Хранилище недоступно. Используйте файл проекта."}
  list.parentElement.hidden=!list.length;
  host.querySelector("summary").textContent=list.length?"Мои проекты ("+list.length+") · продолжить или сохранить":"Мои проекты · сохранить или открыть";
 }
 function load(raw){
  const apply=prepare(raw);
  if(root.confirm("Открыть проект вместо текущей формы и черновика редактора? Несохранённые изменения будут заменены."))apply();
 }
 refresh();
 if(list.length)host.querySelector("summary").textContent="Мои проекты ("+list.length+") · продолжить или сохранить";
 host.onclick=e=>{
  const action=e.target.closest("[data-pj]")?.dataset.pj;
  if(!action)return;
  try{
   if(action==="remove"){
    if(list.value.startsWith(prefix)&&root.confirm("Удалить выбранную копию из браузера?")){localStorage.removeItem(list.value);refresh();status.textContent="Копия удалена."}
    return;
   }
   if(action==="load")return load(localStorage.getItem(list.value));
   if(action==="import"){file.click();return}
   const raw=snapshot();prepare(raw);
   if(action==="save"){
    try{localStorage.setItem(prefix+Date.now(),raw)}catch{throw Error("Не хватает места в браузере. Скачайте проект файлом.")}
    refresh();status.textContent="Копия сохранена в браузере. Всего проектов — "+list.length;
   }else{
    const url=URL.createObjectURL(new Blob([raw],{type:"application/json"}));
    const a=document.createElement("a");a.href=url;a.download="project.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
   }
  }catch(err){status.textContent=err.message}
 };
 file.onchange=async()=>{
  const f=file.files[0];file.value="";if(!f)return;
  try{if(f.size>maxBytes)throw Error("Файл больше 3 МБ.");load(await f.text())}catch(e){status.textContent=e.message}
 };
 const slots=[null,null],maps=["",""];
 function compare(output){
  output.innerHTML=slots.every(Boolean)?`<h3>Сравнение вариантов</h3><div class="eng-maps">${maps.map((svg,i)=>`<figure><figcaption>${i?"Б":"А"} · ${esc(slots[i].Диапазон)} · ${esc(slots[i].Покрытие)}</figcaption>${svg}</figure>`).join("")}</div><table><thead><tr><th>Показатель</th><th>А</th><th>Б</th></tr></thead><tbody>${Object.keys(slots[0]).map(k=>`<tr><th>${k}</th>${slots.map(m=>`<td>${esc(m[k])}</td>`).join("")}</tr>`).join("")}</tbody></table>
  <small>У ручной схемы показан прогноз без запаса на замирания. Для автоподбора применяется запас уровня обслуживания. Сравнивайте покрытия при одинаковой методике.</small>`:
  slots.some(Boolean)?"Вариант "+(slots[0]?"А":"Б")+" зафиксирован. Измените модель на плане или откройте другой проект и запишите второй вариант.":"Сравнение хранится до закрытия страницы. Выберите вариант на плане, затем запишите А или Б.";
 }
 function printReport(data,installer=false){
  const {R,s,view,assumptions,date}=data,m=metrics(data,names());
  const sheet=document.createElement("article");
  sheet.className="wifi-report md-typeset netcalc";
  const issues=[R.flag,...(s?.m==="manual"?R.input.plan.issues||[]:[]),s?.m==="fb"?R.kt.why:null].filter(Boolean);
  sheet.innerHTML=installer?`<h1>${esc(names())}</h1><p>${new Date().toLocaleDateString("ru-RU")} · каталог от ${esc(date)}</p>`+installationHtml(R):`<h1>${esc(names())}</h1><p>Проект Wi-Fi · ${new Date().toLocaleDateString("ru-RU")} · каталог от ${esc(date)}</p>
  <p>${esc(assumptions)}</p><table>${Object.entries(m).slice(1).map(([k,v])=>`<tr><th>${k}</th><td>${esc(v)}</td></tr>`).join("")}</table>
  ${issues.map(msg=>`<p>${esc(msg)}</p>`).join("")}
  <h2>План и прогноз покрытия</h2>${view}
  <h2>Проверка после монтажа</h2><p>В каждой комнате сделайте три замера с одного устройства. Запишите средний по порядку результат скорости, уровень сигнала и задержку до роутера.</p>
  <table><thead><tr><th>Помещение</th><th>RSSI, дБм</th><th>TCP, Мбит/с</th><th>RTT, мс</th></tr></thead><tbody>${R.geom.rooms.map(([name])=>`<tr><td>${esc(name)}</td><td></td><td></td><td></td></tr>`).join("")}</tbody></table>`;
  sheet.querySelectorAll(".gl-q,button").forEach(e=>e.remove());
  if(!installer&&slots.every(Boolean)){const block=document.createElement("div");compare(block);sheet.append(block)}
  sheet.setAttribute("data-st-off","");
  document.body.append(sheet);
  const old=document.title;
  document.title=names();
  const cleanup=()=>{sheet.remove();document.title=old;root.removeEventListener("afterprint",cleanup)};
  root.addEventListener("afterprint",cleanup);
  try{root.print()}catch(e){cleanup();throw e}
 }
 function result(out,source){
  const box=document.createElement("div");box.className="pj pj-tools";
  box.innerHTML=`<div><button type="button" data-slot="0">Записать А</button><button type="button" data-slot="1">Записать Б</button><button type="button" data-report>Отчёт · печать / PDF</button></div>
    <details class="pj-drawing"><summary>Скачать чертёж</summary>
    <label><input type="checkbox" data-map checked> Показать покрытие, если оно рассчитано</label>
    <div><button type="button" data-drawing="svg">SVG</button> <button type="button" data-drawing="png">PNG</button> <button type="button" data-drawing="pdf">Только план · PDF</button></div>
    <small>Текущий вариант без исходной фотографии. Для PDF выберите «Сохранить как PDF» в окне печати.</small></details>
    <div class="pj-compare" role="status"></div><small>Печатается вариант на плане. В диалоге печати выберите «Сохранить как PDF».</small>`;
  if(source?.input.plan?.manualNetwork&&source.input.plan.draft?.network?.length){
   box.querySelector(".pj-drawing").insertAdjacentHTML("afterend",`<details class="pj-drawing mk-preview"><summary>Монтажный комплект · моя сеть</summary><button type="button" data-install>Печать комплекта / PDF</button>${installationHtml(source)}</details>`);
  }
  const output=box.querySelector(".pj-compare");compare(output);
  box.onclick=async e=>{
   const b=e.target.closest("button");if(!b)return;
   try{
    const data=api.current();
    if(b.dataset.drawing){
     const svg=out.querySelector(".nc-pv-out .nc-planbox svg");
     await root.PlanDrawing.save(svg,b.dataset.drawing,box.querySelector("[data-map]").checked,names());
     return;
    }
    if(b.hasAttribute("data-install"))return printReport(data,true);
    if(b.hasAttribute("data-report"))return printReport(data);
    const i=+b.dataset.slot;
    const temp=document.createElement("template");temp.innerHTML=data.view;
    maps[i]=temp.content.querySelector(".nc-planbox svg")?.outerHTML||"";
    slots[i]=metrics(data,names());compare(output);
   }catch(err){output.textContent=err.message}
  };
  out.querySelector(".nc-pv").before(box);
 }
 return {result};
}
root.WifiProjects={mount,parse,metrics,installation,installationHtml};
})(globalThis);

