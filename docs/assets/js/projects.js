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
 function printReport(data){
  const {R,s,view,assumptions,date}=data,m=metrics(data,names());
  const sheet=document.createElement("article");
  sheet.className="wifi-report md-typeset netcalc";
  const issues=[R.flag,...(s?.m==="manual"?R.input.plan.issues||[]:[]),s?.m==="fb"?R.kt.why:null].filter(Boolean);
  sheet.innerHTML=`<h1>${esc(names())}</h1><p>Проект Wi-Fi · ${new Date().toLocaleDateString("ru-RU")} · каталог от ${esc(date)}</p>
  <p>${esc(assumptions)}</p><table>${Object.entries(m).slice(1).map(([k,v])=>`<tr><th>${k}</th><td>${esc(v)}</td></tr>`).join("")}</table>
  ${issues.map(msg=>`<p>${esc(msg)}</p>`).join("")}
  <h2>План и прогноз покрытия</h2>${view}
  <h2>Проверка после монтажа</h2><p>В каждой комнате сделайте три замера с одного устройства. Запишите средний по порядку результат скорости, уровень сигнала и задержку до роутера.</p>
  <table><thead><tr><th>Помещение</th><th>RSSI, дБм</th><th>TCP, Мбит/с</th><th>RTT, мс</th></tr></thead><tbody>${R.geom.rooms.map(([name])=>`<tr><td>${esc(name)}</td><td></td><td></td><td></td></tr>`).join("")}</tbody></table>`;
  sheet.querySelectorAll(".gl-q,button").forEach(e=>e.remove());
  if(slots.every(Boolean)){const block=document.createElement("div");compare(block);sheet.append(block)}
  sheet.setAttribute("data-st-off","");
  document.body.append(sheet);
  const old=document.title;
  document.title=names();
  const cleanup=()=>{sheet.remove();document.title=old;root.removeEventListener("afterprint",cleanup)};
  root.addEventListener("afterprint",cleanup);
  try{root.print()}catch(e){cleanup();throw e}
 }
 function result(out){
  const box=document.createElement("div");box.className="pj pj-tools";
  box.innerHTML=`<div><button type="button" data-slot="0">Записать А</button><button type="button" data-slot="1">Записать Б</button><button type="button" data-report>Отчёт · печать / PDF</button></div>
    <details class="pj-drawing"><summary>Скачать чертёж</summary>
    <label><input type="checkbox" data-map checked> Показать покрытие, если оно рассчитано</label>
    <div><button type="button" data-drawing="svg">SVG</button> <button type="button" data-drawing="png">PNG</button> <button type="button" data-drawing="pdf">Только план · PDF</button></div>
    <small>Текущий вариант без исходной фотографии. Для PDF выберите «Сохранить как PDF» в окне печати.</small></details>
    <div class="pj-compare" role="status"></div><small>Печатается вариант на плане. В диалоге печати выберите «Сохранить как PDF».</small>`;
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
root.WifiProjects={mount,parse,metrics};
})(globalThis);

