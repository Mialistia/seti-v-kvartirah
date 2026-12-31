// Предметы задаются в сантиметрах относительно угла комнаты.
(function(root){
"use strict";
const types={
 sofa:["Диван",200,85],bed:["Кровать",160,200],table:["Стол",120,65],chair:["Стул",45,45],
 cupboard:["Шкаф",150,60],fridge:["Холодильник",60,65],washer:["Стиральная машина",60,60],
 tv:["Телевизор",110,15],power:["Розетка 230 В",16,16],lan:["Розетка RJ-45",16,16]
};
const socket=t=>t==="power"||t==="lan";
const clamp=(v,b)=>Math.max(0,Math.min(Math.round(v),b));
function validate(r,items){
 if(!Array.isArray(items)||items.length>64)throw Error("Допускается до 64 предметов в комнате.");
 return items.map(({type,x,y,w,h,angle})=>{
  if(typeof type!=="string"||!Object.hasOwn(types,type)||![x,y,w,h].every(Number.isSafeInteger)||
    w<5||h<5||x<0||y<0||x+w>r.w||y+h>r.h||![0,90,180,270].includes(angle))
    throw Error("Предмет выходит за границы комнаты. Сдвиньте его или измените размеры.");
  return {type,x,y,w,h,angle};
 });
}
function put(r,item,x,y){
 if(item.w>r.w||item.h>r.h)throw Error("В этой комнате мало места для предмета.");
 item.x=clamp(x-item.w/2,r.w-item.w);item.y=clamp(y-item.h/2,r.h-item.h);
 if(socket(item.type)){
  const gaps=[item.x,r.w-item.x-item.w,item.y,r.h-item.y-item.h];
  const i=gaps.indexOf(Math.min(...gaps));
  if(gaps[i]<=20){if(i<2)item.x=i?r.w-item.w:0;else item.y=i===3?r.h-item.h:0}
 }
 return item;
}
function add(r,type,x,y){
 const [,w,h]=types[type],item=put(r,{type,w,h,angle:0},x,y);
 (r.items??=[]).push(item);return r.items.length-1;
}
function rotate(r,i){
 const a=r.items[i],{x,y,w,h}=a;
 r.items[i]=put(r,{...a,w:h,h:w,angle:(a.angle+90)%360},x+w/2,y+h/2);
}
function split(r,n,axis,offset){
 if(!r.items)return;
 const left=[],right=[],side=axis==="x"?"w":"h";
 for(const o of r.items){
  if(o[axis]>=offset)right.push({...o,[axis]:o[axis]-offset});
  else if(o[axis]+o[side]<=offset)left.push(o);
  else throw Error("Переместите предмет с линии разделения.");
 }
 r.items=left;n.items=right;
}
const glyph={
 bed:'<rect x="7" y="6" width="40" height="21" rx="5"/><rect x="53" y="6" width="40" height="21" rx="5"/><path d="M1 34H99M1 44H99"/>',
 sofa:'<rect x="13" y="5" width="74" height="21" rx="4"/><path d="M12 5V98M88 5V98M50 26V99"/>',
 table:'<rect x="6" y="8" width="88" height="84" rx="4"/>',
 chair:'<path d="M4 20H96M9 33V86H91V33"/>',
 cupboard:'<path d="M0 0L100 100M100 0L0 100M50 0V100"/>',
 washer:'<circle cx="50" cy="56" r="31"/><path d="M1 15H99M12 8H48"/>',
 fridge:'<path d="M1 33H99M12 12V24M12 42V65"/>',
 tv:'<path d="M5 25H95V70H5Z"/>'
};
function svg(r,i,X,Y,k,active=false){
 const a=r.items[i],cx=X(r.x+a.x+a.w/2),cy=Y(r.y+a.y+a.h/2),swap=a.angle%180;
 const w=(swap?a.h:a.w)*k,h=(swap?a.w:a.h)*k;
 const color=active?"#008166":a.type==="power"?"#a45312":a.type==="lan"?"#145c92":"#526576";
 const body=socket(a.type)?`<circle r="${Math.max(10,w/2)}" fill="white" stroke-width="2"/><text y="3.5" font-size="10" text-anchor="middle" fill="${color}" stroke="none" font-weight="700">${a.type==="lan"?"RJ":"⚡"}</text>`:
 `<g transform="rotate(${a.angle})"><rect x="${-w/2}" y="${-h/2}" width="${w}" height="${h}" rx="3" stroke-width="${active?3:1.5}" fill="${active?"#b8f2de":"#fbfaf6"}"/><g transform="translate(${-w/2} ${-h/2}) scale(${w/100} ${h/100})" fill="none" stroke-width="${130/Math.max(10,Math.min(w,h))}">${glyph[a.type]}</g></g>`;
 return `<g transform="translate(${cx} ${cy})" data-owner="${r.id}" data-object="${i}" stroke="${color}"><title>${types[a.type][0]}</title>${body}</g>`;
}
function layer(rooms,X,Y,k,selection,show=true,outlets=true){
 let html="";
 for(const isOutlet of [false,true])for(const r of rooms)for(const [i,item] of (r.items||[]).entries()){
  if(socket(item.type)===isOutlet&&(isOutlet?outlets:show))html+=svg(r,i,X,Y,k,selection?.id===r.id&&selection.i===i);
 }
 return html;
}
function palette(){
 return `<div class="rs-objects">${Object.entries(types).map(([t,[label]])=>`<button type="button" data-place="${t}">${label}</button>`).join("")}</div>`;
}
// Пересечение оси перегородки с открытым прямоугольником. Касание края разрешено.
function crosses([x,y,u,v],item){
 let lo=0,hi=1;
 for(const [a,d,min,size] of [[x,u-x,item.x,item.w],[y,v-y,item.y,item.h]]){
  if(!d){if(a<=min||a>=min+size)return false;continue}
  const t=(min-a)/d,b=(min+size-a)/d;
  lo=Math.max(lo,Math.min(t,b));hi=Math.min(hi,Math.max(t,b));
  if(lo>=hi)return false;
 }
 return true;
}
function checkWalls(before,after){
 // Старые файлы с пересечениями можно открыть и исправить по частям.
 const hits=r=>(r?.items||[]).flatMap(item=>(r.lines||[])
  .filter(l=>crosses(l.p,item)).map(l=>JSON.stringify([item.type,item.x,item.y,item.w,item.h,l.p])));
 for(const room of after){
  if(!room.items?.length||!room.lines?.length)continue;
  const old=hits(before.find(r=>r.id===room.id));
  for(const key of hits(room)){
   const index=old.indexOf(key);
   if(index<0)throw Error("Перегородка пересекает предмет. Сдвиньте предмет или измените линию стены.");
   old.splice(index,1);
  }
 }
}
root.Furnish={checkWalls,types,socket,validate,add,rotate,put,split,layer,palette};
})(globalThis);
