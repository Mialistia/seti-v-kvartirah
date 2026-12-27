// Плановые цены оборудования в рублях. Источники и допущения — в практикуме.
(function(root){
"use strict";
const models=new Map(),bands=["2,4","5","6"];
function init(items){
 models.clear();
 for(const x of items){
  const kinds=x.type==="Mesh-система"?["router","ap"]:["Уличная точка доступа","Mesh-ретранслятор"].includes(x.type)?["ap"]:["router"];
  models.set("cat"+x.id,{...x,kinds,ports:x.type==="Mesh-система"?(x.src==="К Телеком"?Math.max(1,Math.floor(x.lan/x.u)):x.lan+1):Math.max(1,(x.lan||0)+(x.type==="Роутер"||x.type==="Интернет-центр"?1:0))});
 }
 for(const [id,name,price,ports,poe,watts] of [
  ["sg108","TL-SG108 V4",2580,8,0,0],["sg5","TL-SG1005P V6",6149,5,65,0],
  ["610","EAP610 V3 EU",11690,1,0,10.6],["650","EAP650 V1 EU",15000,1,0,13.5]
 ])models.set(id,{name:"TP-Link "+name,kinds:[watts?"ap":"switch"],price,ports,poe,watts,bands:watts?["2,4","5"]:[],std:6,ch:80});
}
init([]);
const fields={
 reserve:["Запас, %",10,100],rise:["Подъёмы на линию, м",0,100],cable:["Кабель, ₽/м",35],
 plug:["Коннектор, ₽/шт.",25],patch:["Патч-корд, ₽/шт.",250],sockets:["Розетки, всего не менее, шт.",0,128],socket:["Розетка, ₽/шт.",350],
 ductM:["Канал, м",0,10000],duct:["Канал, ₽/м",60],work:["Монтаж, ₽/линия",500],injector:["TL-POE160S, ₽/шт.",2641]
};
const esc=v=>String(v??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"})[c]);
const money=n=>n.toLocaleString("ru-RU",{maximumFractionDigits:2})+" ₽";
const round=n=>Math.round(n*100)/100;
function number(n,max=1e7,min=0){
 if(!Number.isFinite(n)||n<min||n>max)throw Error("Проверьте значение или цену в смете.");
 return round(n);
}
function rates(o={}){
 const r={};
 for(const [k,[,v,max]] of Object.entries(fields))r[k]=number(o[k]??v,max);
 if(!Number.isInteger(r.sockets))throw Error("Укажите целое число розеток.");
 return r;
}
function clean(d){
 const x={},m=models.get(d.model);
 if(d.model){
  if(!m?.kinds.includes(d.type))throw Error("Модель недоступна для выбранного устройства.");
  x.model=d.model;x.ports=m.type==="Mesh-система"?d.ports:m.ports;x.poe=m.poe||0;
 }
 if(d.cost!=null)x.cost=number(d.cost);
 if(d.radio!=null&&d.type!=="switch")x.radio=number(d.radio,40,-10);
 if(d.type==="ap"&&["poe","inject"].includes(d.feed))x.feed=d.feed;
 return x;
}
function source(d,band){
 const m=models.get(d.model);
 if(!["router","ap"].includes(d.type)||!(m?.bands||["2,4","5"]).includes(band))return null;
 return {E:d.radio??m?.eirp?.[band]??null,std:m?.std||6,ch:m?.ch||80,nss:m?.nss||2};
}
function poeIssues(network){
 const issues=new Map();
 for(const d of network){
  const loads=network.filter(n=>n.uplink===d.id&&n.feed==="poe");
  if(!loads.length)continue;
  const total=loads.reduce((s,n)=>s+(models.get(n.model)?.watts||0),0);
  for(const n of loads)if(!models.get(n.model)?.watts)issues.set(n.id,"Уточните потребление PoE или выберите точку с известной нагрузкой.");
  if(total>d.poe||!d.poe||d.model==="sg5"&&loads.length>4)
   for(const n of loads)issues.set(n.id,"PoE от "+d.name+" — требуется "+round(total)+" Вт, доступно "+d.poe+" Вт. Проверьте порты или добавьте инжектор.");
 }
 return issues;
}
function quote(network,settings,tariff=0,radio=null){
 const r=rates(settings),rows=[],issues=[],missing=[],groups=new Map();
 const add=(name,qty,price)=>{if(qty)rows.push([name,qty,price,round(qty*price)])};
 const patch=d=>["pc","tv"].includes(d.type);
 const wired=network.filter(d=>d.type==="jack"),cords=network.filter(d=>patch(d)&&d.uplink);
 const links=network.filter(d=>d.uplink&&!patch(d)),done=links.filter(d=>Number.isFinite(d.cableM));
 for(const d of network){
  const m=models.get(d.model),price=d.cost??m?.price;
  if(d.type==="jack"||patch(d)){
   if(!d.uplink)missing.push(d.name+(patch(d)?" — выберите свободную RJ-45.":" — выберите роутер или коммутатор."));
   else if(!Number.isFinite(d.cableM))missing.push(d.name+" — проложите "+(patch(d)?"патч-корд от розетки.":"кабель до розетки."));
   if(patch(d)&&!d.powered)issues.push(d.name+" — проверьте питание.");
   continue;
  }
  if(price==null)missing.push(d.name+" — укажите цену или выберите модель.");
  else{
   const key=JSON.stringify([d.model||d.id,price]);
   if(!groups.has(key))groups.set(key,{name:m?.name||d.name,price,u:m?.u||1,n:0});
   groups.get(key).n++;
  }
  if(!d.uplink)missing.push(d.name+" — укажите источник подключения.");
  else if(!Number.isFinite(d.cableM))missing.push(d.name+" — проложите кабель до устройства.");
  if(!d.powered)issues.push(d.name+" — проверьте питание и отметьте его в свойствах.");
  if(d.type==="router"&&d.uplink==="entry"&&m?.wan&&tariff>m.wan)issues.push(d.name+" — WAN "+m.wan+" Мбит/с ниже тарифа. Выберите более быстрый порт.");
  if(d.feed&&!m?.watts)issues.push(d.name+" — уточните поддержку PoE и потребление. Нагрузка не включена в расчёт мощности.");
  if(d.model&&m.u>1&&network.some(n=>n.id!==d.id&&n.model===d.model&&n.roomId!=null&&n.roomId===d.roomId))issues.push(d.name+" — узлы Mesh в одной комнате. Сравните покрытие при переносе одного из них.");
 }
 for(const g of groups.values())add(g.name,Math.ceil(g.n/g.u),g.price);
 const length=done.reduce((sum,d)=>sum+d.cableM,0);
 const metres=Math.ceil((length+done.length*r.rise)*(1+r.reserve/100));
 add("TP-Link TL-POE160S",network.filter(d=>d.feed==="inject").length,r.injector);
 add("Кабель с запасом, м",metres,r.cable);
 const fixed=wired.filter(d=>d.uplink).length;
 const ends=2*links.length-fixed;
 const extra=Math.min(ends,Math.max(0,r.sockets-wired.length));
 const sockets=wired.length+extra;
 if(r.sockets>sockets)issues.push("Число розеток ограничено количеством концов линий.");
 add("Коннекторы",ends-extra,r.plug);add("Розетки",sockets,r.socket);
 for(const d of cords)add("Патч-корд · "+d.name+(Number.isFinite(d.cableM)?" (по плану "+round(d.cableM)+" м)":" (уточнить длину)"),1,r.patch);
 add("Кабель-канал, м",r.ductM,r.duct);add("Монтаж линий",links.length,r.work);
 for(const room of radio?.rooms||[])if(room.P<radio.thr)issues.push(room.room+" — минимум "+room.P+" дБм. Перенесите узел ближе к этой зоне или поставьте дополнительную точку и повторите замер.");
 return {rows,issues:[...new Set([...missing,...issues,...poeIssues(network).values()])],partial:!!missing.length,total:round(rows.reduce((a,t)=>a+t[3],0)),metres};
}
const input=(key,label,value,extra="")=>`<label>${label}<input type="number" step="any" ${extra} data-${key} value="${esc(value)}"></label>`;
function panel(s,d){
 const net=s.network.map(n=>({...n,cableM:root.RoomNetwork.lengthM(s,n)})),q=quote(net,s.rates),r=rates(s.rates);
 const m=models.get(d?.model);
 const opts=d?[...models].filter(([,v])=>v.kinds.includes(d.type)).sort((a,b)=>a[1].name.localeCompare(b[1].name)):[];
 return `<div class="eng-panel">
 ${d?.type==="jack"?"<small>Один порт для ПК или ТВ. Розетка включена в смету. Отдельное питание не требуется.</small>":d&&["pc","tv"].includes(d.type)?"<small>Подключите к свободной RJ-45 и проложите патч-корд. Стоимость самого устройства не учитывается.</small>":d?`<label>Модель<select data-net-field="model"><option value="">Своё устройство</option>${opts.map(([id,v])=>`<option value="${id}" ${d.model===id?"selected":""}>${esc(v.name)} · ${money(v.price)}</option>`).join("")}</select></label>
 ${opts.length>5?'<input type="search" data-find-model placeholder="Фильтр по модели" aria-label="Фильтр по модели">':""}
 ${m?`<small>${m.wan?"WAN "+m.wan+" Мбит/с · ":""}${m.bands.join(" / ")}${m.bands.length?" ГГц":""}${m.watts?" · PoE+ "+m.watts+" Вт":""}${m.u>1?" · уточните порты узла · цена комплекта за "+m.u+" узла":""}</small>`:""}
 ${input('net-field="cost"',"Цена, ₽ · 0 если уже есть",d.cost??m?.price??"",'min="0"')}
 ${d.type==="ap"?`<label>Источник питания<select data-net-field="feed"><option value="">Адаптер</option><option value="poe" ${d.feed==="poe"?"selected":""}>PoE от устройства</option><option value="inject" ${d.feed==="inject"?"selected":""}>Инжектор TL-POE160S</option></select></label>`:""}
 ${d.type!=="switch"?input('net-field="radio"',"ЭИИМ, дБм · все диапазоны",d.radio??"",'placeholder="По модели или И4"'):""}`:""}
 <details><summary>Смета ${q.partial?"от ":""}${money(q.total)} · ${q.metres} м</summary>
 <p>Примерные расценки. RJ-45 считаются автоматически. Ручное количество задаёт минимум. Цена патч-корда указана за штуку. Уточните цены перед покупкой.</p>
 ${Object.entries(fields).map(([k,[label]])=>input('rate="'+k+'"',label,r[k],'min="0"')).join("")}
 ${q.rows.map(row=>`<p>${esc(row[0])} × ${row[1]} · ${money(row[3])}</p>`).join("")}
 ${q.issues.map(t=>`<p>${esc(t)}</p>`).join("")}</details></div>`;
}
function report(R){
 const p=R.input.plan,q=quote(p.network,p.draft?.rates,R.input.tariff,R.manualRadio);
 const issues=[...new Set([...q.issues,...(p.issues||[])])];
 if(p.draft?.network)for(const d of p.network)if(["router","ap"].includes(d.type)&&!source(d,p.draft.band||"5"))issues.push(d.name+" — выбранный диапазон недоступен. Переключите карту или замените устройство.");
 if(!R.manualRadio)issues.push("Нет передатчиков для выбранного диапазона. Проверьте модель, подключение и питание.");
 return `<h3>Смета моей сети · ${q.partial?"от ":""}${money(q.total)}</h3>
 <p>Расценки можно изменить в редакторе в разделе «Сеть». Включены только указанные материалы и работы. ${q.partial?"Смета неполная.":""}</p>
 <table><thead><tr><th>Позиция</th><th>Кол-во</th><th>Цена</th><th>Сумма</th></tr></thead><tbody>${q.rows.map(([n,c,v,t])=>`<tr><td>${esc(n)}</td><td>${c}</td><td>${money(v)}</td><td>${money(t)}</td></tr>`).join("")}</tbody></table>
 <button type="button" class="md-button" data-estimate>Смета Excel (.xlsx)</button>
 ${issues.length?"<h3>Что проверить</h3><ul>"+issues.map(x=>"<li>"+esc(x)+"</li>").join("")+"</ul>":""}`;
}
root.Engineering={models,init,clean,rates,source,quote,panel,report,poeIssues};
})(globalThis);
