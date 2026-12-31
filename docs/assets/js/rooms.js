// Независимое редактирование комнат. Координаты в сантиметрах, ось Y вниз.
(function(root) {
"use strict";
const types = {
 living:["Гостиная","ж",450,400,"#f8efdf"], bed:["Спальня","ж",360,400,"#e7edf9"],
 kitchen:["Кухня","к",320,320,"#e2f1e9"], bath:["Ванная","с",220,200,"#dff1f7"],
 hall:["Прихожая","п",280,180,"#f1ede8"], office:["Кабинет","ж",300,300,"#ebe7fa"],
 kids:["Детская","ж",330,370,"#fbe7df"], store:["Кладовая","х",180,150,"#efece6"]
};
const copy=o=>o?.trace?{...JSON.parse(JSON.stringify({...o,trace:undefined})),trace:{...o.trace}}:JSON.parse(JSON.stringify(o)), clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
const sum=rs=>rs.reduce((s,r)=>s+r.w*r.h,0)/10000;
function limits(rs){
 if(!rs.length)return {x:0,y:0,w:0,h:0};
 const x=Math.min(...rs.map(r=>r.x)),y=Math.min(...rs.map(r=>r.y));
 return {x,y,w:Math.max(...rs.map(r=>r.x+r.w))-x,h:Math.max(...rs.map(r=>r.y+r.h))-y};
}
const hit=(r,s)=>r.x<s.x+s.w&&r.x+r.w>s.x&&r.y<s.y+s.h&&r.y+r.h>s.y;
const uv=(r,axis)=>axis==="x"?[r.x,r.w,r.y,r.h]:[r.y,r.h,r.x,r.w];
const touch=(r,s,axis)=>{
 const [x,w,y,h]=uv(r,axis),[X,W,Y,H]=uv(s,axis);
 return (x+w===X||x===X+W)?Math.max(0,Math.min(y+h,Y+H)-Math.max(y,Y)):0;
};
const shared=(a,b)=>touch(a,b,"x")+touch(a,b,"y");
const room=(type,id,x,y,w=types[type][2],h=types[type][3])=>({type,id,x,y,w,h,name:types[type][0]});
function demo(){
 const rooms=[room("living",1,0,0,460,410),room("bed",2,460,0,360,410),
 room("kitchen",3,0,410,340,300),room("hall",4,340,410,260,300),room("bath",5,600,410,220,300)];
 const openings=[[1,"n",225,"window",210],[2,"n",180,"window",160],[3,"w",148,"window",130],
 [4,"n",60,"door",85],[4,"n",195,"door",85],[4,"w",145,"door",85],[5,"w",142,"door",80],[4,"s",135,"entry",95]]
 .map(([id,side,at,type,size],i)=>({id,side,at,type,size,key:i+1}));
 return {rooms,openings,materials:{},network:[]};
}
const empty=()=>({rooms:[],openings:[],materials:{},network:[]});
function valid(rs){
 const b=limits(rs);
 return rs.length<=48 && b.w<=5000 && b.h<=5000 && rs.every((r,i)=>r.w>=60&&r.h>=60&&r.w<=3000&&r.h<=3000&&
  !rs.slice(i+1).some(s=>hit(r,s)));
}
function connection(rs){
 if (!rs.length) return false;
 const seen=new Set([rs[0]]);
 for(const a of seen)for(const b of rs)if(a!==b&&shared(a,b)>=20)seen.add(b);
 return seen.size===rs.length;
}
function nameFor(rs,n){
 let name=n,i=2;
 while(rs.some(r=>r.name===name))name=n.slice(0,35)+" "+i++;
 return name;
}
function place(rs,type,adjacent,src=null){
 const id=1+Math.max(0,...rs.map(r=>r.id));
 const r=src?{...src,id}:room(type,id,0,0);
 r.name=nameFor(rs,r.name);
 if(!rs.length)return r;
 const choices=[];
 for(const a of rs){
  for(const [x,y] of [[a.x+a.w,a.y],[a.x,a.y+a.h],[a.x-r.w,a.y],[a.x,a.y-r.h],
    [a.x+a.w,a.y+a.h-r.h],[a.x+a.w-r.w,a.y+a.h],[a.x-r.w,a.y+a.h-r.h],[a.x+a.w-r.w,a.y-r.h]]){
   const b={...r,x,y},all=rs.concat(b);if(!valid(all))continue;
   const box=limits(all);
   const contacts=rs.reduce((s,t)=>s+shared(t,b),0);
   choices.push([box.w*box.h/100+Math.abs(box.w-1.3*box.h)*2-contacts-(adjacent===a.id?10000:0),b]);
  }
 }
 if(!choices.length)throw Error("Нет места для комнаты. Уменьшите габариты плана.");
 return choices.sort((a,b)=>a[0]-b[0])[0][1];
}
// Предлагаем ближайшую свободную стыковку и выравнивание углов.
function magnet(rs,r,tol){
 const rest=rs.filter(a=>a.id!==r.id);
 const options=(axis)=>{
  const [x,w]=uv(r,axis),vals=new Set([x]);
  for(const s of rest){
   const [q,v]=uv(s,axis);
   for(const t of [q,q+v,q-w,q+v-w])if(Math.abs(t-x)<=tol)vals.add(t);
  }
  return [...vals];
 };
 let best=r,score=Infinity;
 for (const x of options("x"))for(const y of options("y")){
  const t={...r,x,y};if(rest.some(s=>hit(t,s)))continue;
  const aligned=rest.some(s=>shared(t,s)>0);
  const c=Math.hypot(x-r.x,y-r.y)-(aligned?tol*1.6:0)-
    (rest.some(s=>shared(t,s)>0&&[s.x,s.x+s.w].some(a=>a===x||a===x+r.w))?tol*.45:0)-
    (rest.some(s=>shared(t,s)>0&&[s.y,s.y+s.h].some(a=>a===y||a===y+r.h))?tol*.45:0);
  if(c<score){score=c;best=t;}
 }
 return best;
}
// Сдвигаем только соприкасающиеся стороны. Цепочка нужна у Т-образного стыка.
function resize(rs,id,side,delta,linked=true){
 const axis="ew".includes(side)?"x":"y",len=axis==="x"?"w":"h", positive="es".includes(side);
 const r=rs.find(a=>a.id===id),line=r[axis]+(positive?r[len]:0);
 const moved=new Set([r]);
 if(linked)for(const a of moved)for(const b of rs)if(a!==b&&touch(a,b,axis)>0&&(b[axis]===line||b[axis]+b[len]===line))moved.add(b);
 return rs.map(a=>{
   const next=copy(a);
   if(!moved.has(a))return next;
   if(a[axis]===line){next[axis]+=delta;next[len]-=delta}
   else next[len]+=delta;
   return next;
 });
}
// Работаем с независимым снимком, чтобы отклонённое изменение не портило историю.
function reshape(before,after){
 for(const r of after.rooms){
  const old=before.rooms.find(q=>q.id===r.id);
  if(!old||!r.lines?.length||(old.w===r.w&&old.h===r.h))continue;
  for(const l of r.lines){
   const [x,y,u,v]=l.p;
   l.p=l.p.map((a,j)=>Math.round(a*(j%2?r.h/old.h:r.w/old.w)));
   if(l.door!=null){
    const len=Math.hypot(l.p[2]-l.p[0],l.p[3]-l.p[1]);
    if(len<90)throw Error("Для двери в перегородке нужно не менее 90 см.");
    l.door=clamp(Math.round(l.door*len/Math.hypot(u-x,v-y)),45,len-45);
   }
  }
  for(const z of r.labels||[]){z.x*=r.w/old.w;z.y*=r.h/old.h}
 }
}
// У общей границы нет единственного владельца. Точки на ней остаются на плане.
function followPoint(before,after,p){
 const owners=before.rooms.filter(r=>p.x>=r.x&&p.x<=r.x+r.w&&p.y>=r.y&&p.y<=r.y+r.h);
 if(owners.length!==1)return p;
 const a=owners[0],b=after.rooms.find(r=>r.id===a.id);
 if(!b||a.w!==b.w||a.h!==b.h)return p;
 return {...p,x:p.x+(b.x-a.x),y:p.y+(b.y-a.y)};
}
function shiftPartition(r,line,dx,dy){
 const [x,y,u,v]=line.p;
 const sx=y===v?0:dx,sy=x===u?0:dy;
 const changes=[];
 for(const a of r.lines){
  const p=a.p.slice();
  for(const j of [0,2]){
   const X=p[j],Y=p[j+1];
   // Включая конец другой перегородки в середине перемещаемой стены.
   if((X-x)*(v-y)===(Y-y)*(u-x)&&(X-x)*(X-u)+(Y-y)*(Y-v)<=0){
    p[j]+=sx;p[j+1]+=sy;
   }
  }
  if((p[2]-p[0])*(a.p[2]-a.p[0])+(p[3]-p[1])*(a.p[3]-a.p[1])<=0)
   throw Error("Сдвиг разрушит стык перегородок. Уменьшите расстояние.");
  changes.push(p);
 }
 r.lines.forEach((a,i)=>{a.p=changes[i]});
}
function doorConflicts(rooms){
 const bad=[];
 for(const r of rooms)for(const l of r.lines||[]){
  if(!l.door)continue;
  const [x,y,u,v]=doorPoints(l),vertical=x===u;
  for(const other of r.lines){
   if(other===l)continue;
   const [a,b,c,d]=other.p,delta=vertical?c-a:d-b;
   if(!delta)continue;
   const t=(vertical?x-a:y-b)/delta;
   if(t<0||t>1)continue;
   const q=vertical?b+t*(d-b):a+t*(c-a);
   if(q>Math.min(vertical?y:x,vertical?v:u)&&q<Math.max(vertical?y:x,vertical?v:u))
    bad.push(JSON.stringify([r.id,l.p,l.door,other.p]));
  }
 }
 return bad;
}
function checkDoors(before,after){
 const old=new Set(doorConflicts(before));
 if(doorConflicts(after).some(k=>!old.has(k)))throw Error("Перегородка пересекает дверь. Сдвиньте дверь или конец стены.");
}
const edge=(r,side)=>{
 const v="ew".includes(side);
 return {v,c:v?r.x+(side==="e"?r.w:0):r.y+(side==="s"?r.h:0),a:v?r.y:r.x,b:v?r.y+r.h:r.x+r.w};
};
const opposite={n:"s",s:"n",w:"e",e:"w"};
function walls(rs){
 const out=[];
 for(const r of rs)for(const side of ["n","e","s","w"]){
  const e=edge(r,side), other=[];
  for(const n of rs){
   if(n===r)continue;
   const f=edge(n,opposite[side]);
   if(e.c===f.c&&f.b>e.a&&f.a<e.b)other.push({a:Math.max(e.a,f.a),b:Math.min(e.b,f.b),n});
  }
  let a=e.a;
  for(const q of other.sort((u,v)=>u.a-v.a)){
   if(q.a>a)out.push({...e,r,side,a,b:q.a});
   if(q.n.id>r.id)out.push({...e,r,side,...q,key:[r.id,q.n.id].join("-")});
   a=q.b;
  }
  if(a<e.b)out.push({...e,r,side,a});
 }
 return out;
}
function locate(state,o,segments=walls(state.rooms)){
 const r=state.rooms.find(a=>a.id===o.id);if(!r)return;
 const e=edge(r,o.side),mid=e.a+o.at;
 const w=segments.find(z=>z.v===e.v&&z.c===e.c&&z.a<=mid-o.size/2&&z.b>=mid+o.size/2&&
 (["door","passage"].includes(o.type)?!!z.n:!z.n)&&(z.r.id===r.id||z.n?.id===r.id));
 if(!w)return;
 return {...w,mid,start:mid-o.size/2,end:mid+o.size/2,opening:o};
}
function openingAt(state,seg,coord,type,key,size){
 size=size||({entry:90,window:130,door:80})[type];
 if(seg.n&&type!=="door")throw Error("Выберите наружную стену.");
 if(!seg.n&&type==="door")throw Error("Для двери между комнатами выберите общую стену.");
 if(seg.b-seg.a<size+10)throw Error("Для проёма нужен более длинный участок.");
 const mid=clamp(Math.round(coord/5)*5,seg.a+size/2+5,seg.b-size/2-5);
 return {id:seg.r.id,side:seg.side,type,key,size,at:mid-edge(seg.r,seg.side).a};
}
function openingsValid(s){
 const segments=walls(s.rooms),used=[];
 for(const o of s.openings){
  const p=locate(s,o,segments);
  if(!p||used.some(q=>p.v===q.v&&p.c===q.c&&p.start<q.end+2&&p.end>q.start-2))return false;
  used.push(p);
 }
 return true;
}
// Если при сдвиге стыка прежняя точка больше не подходит, ищем место на той же стене.
function restoreOpenings(before,after){
 const old=walls(before.rooms),segs=walls(after.rooms),all=after.openings;
 after.openings=[];
 const pending=[];
 for(const a of all){
  after.openings.push(a);
  if(!openingsValid(after)){after.openings.pop();pending.push(a)}
 }
 for(const a of pending){
  const z=locate(before,a,old);
  if(!z)continue;
  const r=after.rooms.find(b=>b.id===a.id);
  if(!r)continue;
  const e=edge(r,a.side);
  const candidates=segs.filter(b=>b.key===z.key&&b.c===e.c&&b.v===e.v&&(b.r.id===a.id||b.n?.id===a.id)&&b.b-b.a>=a.size+10);
  candidates.sort((b,c)=>Math.abs((b.b+b.a)/2-z.mid)-Math.abs((c.b+c.a)/2-z.mid));
  for(const b of candidates){
   const at=clamp(a.at+e.a,b.a+5+a.size/2,b.b-5-a.size/2)-e.a;
   after.openings.push({...a,at});
   if(openingsValid(after))break;
   after.openings.pop();
  }
 }
 return all.length-after.openings.length;
}
function split(s,id,axis,offset){
 if(!["x","y"].includes(axis)||!Number.isInteger(offset))throw Error("Укажите целое число сантиметров.");
 const oldWalls=s.overrides?walls(copy(s.rooms)):[];

 const r=s.rooms.find(q=>q.id===id),len=axis==="x"?"w":"h";
 if(r.lines?.length)throw Error("Для следующего разреза используйте карандаш.");
 if(offset<60||r[len]-offset<60)throw Error("По обе стороны нужно оставить хотя бы 60 см.");
 const n={...r,id:1+Math.max(...s.rooms.map(a=>a.id)),name:nameFor(s.rooms,r.name),[axis]:r[axis]+offset,[len]:r[len]-offset};
 if(r.items)root.Furnish.split(r,n,axis,offset);
 r[len]=offset;
 s.rooms.push(n);
 for(const o of s.openings.filter(o=>o.id===id)){
  if(o.side===(axis==="x"?"e":"s")) o.id=n.id;
  else if((axis==="x"?"ns":"we").includes(o.side)&&o.at>offset){o.id=n.id;o.at-=offset;}
 }
 const segs=walls(s.rooms);
 for(const w of segs.filter(w=>w.n&&(w.r.id===n.id||w.n.id===n.id))){
  const peer=w.r===n?w.n:w.r;
  const old=s.materials[[id,peer.id].sort((a,b)=>a-b).join("-")];
  if(old)s.materials[w.key]=old;
 }
 if(!openingsValid(s))throw Error("Перегородка пересекает проём. Сдвиньте линию.");
 // Унаследовать участки по координатам, включая общую стену с соседней комнатой.
 if(s.overrides){
  const next={};
  for(const w of segs){
   const old=oldWalls.find(a=>a.v===w.v&&a.c===w.c&&a.a<=w.a&&a.b>=w.b&&!!a.n===!!w.n);
   if(!old)continue;
   const parts=s.overrides[wallId(old)];
   if(!parts)continue;
   let start=old.a;
   const out=[];
   for(const part of parts){
    const end=Math.min(old.b,old.a+part.end);
    if(start<w.b&&end>w.a)out.push({end:Math.min(end,w.b)-w.a,style:part.style});
    start=end;
   }
   if(out.length)next[wallId(w)]=out;
  }
  s.overrides=next;
 }
}
// Ищем ближайший к центру разрез у края предмета или проёма.
function divide(s,id,axis,exact){
 const r=s.rooms.find(b=>b.id===id);if(r.lines?.length)throw Error("Для следующего разреза используйте карандаш.");const len=axis==="x"?r.w:r.h;
 if(exact!=null){
  const n=copy(s);
  split(n,id,axis,exact);
  return n;
 }
 const at=new Set([Math.round(len/2),60,len-60]);
 for(const item of r.items||[]){
  at.add(Math.floor(item[axis]));
  at.add(Math.ceil(item[axis]+item[axis==="x"?"w":"h"]));
 }
 const segments=walls(s.rooms);
 for(const o of s.openings){
  const z=locate(s,o,segments);
  if(!z||z.v!==(axis==="y")||(z.r.id!==id&&z.n?.id!==id))continue;
  at.add(Math.floor(z.start-r[axis]-5));at.add(Math.ceil(z.end-r[axis]+5));
 }
 for(const off of [...at].sort((a,b)=>Math.abs(a-len/2)-Math.abs(b-len/2))){
  if(off<60||len-off<60)continue;
  const n=copy(s);
  try{split(n,id,axis,off);return n}catch{continue}
 }
 throw Error("Нет места для перегородки. Сдвиньте предмет или проём либо увеличьте комнату.");
}
// Перегородки задаются в сантиметрах относительно угла исходного помещения.
const finishes={W1:"Железобетон",W1k:"Кирпич, массивная стена",W2:"Кирпич / газобетон",W3:"Гипсокартон",W6:"Металл",W7a:"Перегородка санузла",W7b:"Капитальная стена санузла"};
const standard={mat:"W2",cm:10,bearing:false};
function profile(p){
 if(!p||!Object.hasOwn(finishes,p.mat)||!Number.isInteger(p.cm)||p.cm<1||p.cm>100||typeof p.bearing!=="boolean")throw Error("Проверьте материал и толщину стены (1–100 см).");
 return {mat:p.mat,cm:p.cm,bearing:p.bearing};
}
function wallId(w){return w.key||[w.r.id,w.side,w.a-edge(w.r,w.side).a].join("-")}
function baseStyle(s,w){
 const mat=s.materials[w.key];
 return mat&&mat!=="O"?{mat,cm:mat==="W1"?20:10,bearing:["W1","W7b"].includes(mat)}:s.profile||standard;
}
function pieces(s,w){
 const key=wallId(w), parts=s.overrides?.[key]||[],out=[];
 let start=w.a;
 for(const part of parts){
  const end=Math.min(w.b,w.a+part.end);
  if(end>start)out.push({a:start,b:end,style:part.style||baseStyle(s,w)});
  start=end;
 }
 if(start<w.b)out.push({a:start,b:w.b,style:baseStyle(s,w)});
 return out;
}
function editPiece(s,w,at,style,splitAt){
 const list=pieces(s,w),key=wallId(w);
 const i=list.findIndex(v=>at>=v.a&&at<v.b);
 if(i<0)throw Error("Выберите участок стены.");
 const arr=list.map(({b},j)=>({end:b-w.a,style:s.overrides?.[key]?.[j]?.style||null}));
 if(splitAt!=null){
  if(!Number.isInteger(splitAt)||splitAt<=list[i].a-w.a||splitAt>=list[i].b-w.a)throw Error("Срез должен быть внутри участка.");
  arr.splice(i,0,{...arr[i],end:splitAt});
 }else arr[i].style=style;
 (s.overrides??={})[key]=arr;
}
function checkLines(r){
 if(!Array.isArray(r.lines)||r.lines.length>64)throw Error("До 64 участков на комнату.");
 return r.lines.map(({p,style,door},i)=>{
  if(!Array.isArray(p)||p.length!==4||!p.every((v,j)=>Number.isInteger(v)&&v>=0&&v<=(j%2?r.h:r.w)))throw Error("Перегородка выходит за комнату.");
  const [x,y,u,v]=p,dx=u-x,dy=v-y;
  if(Math.hypot(dx,dy)<5)throw Error("Минимальная длина участка — 5 см.");
  if(x===u&&(x===0||x===r.w)||y===v&&(y===0||y===r.h))throw Error("Здесь уже есть стена. Выберите её для настройки.");
  for(const {p:[a,b,c,d]} of r.lines.slice(0,i)){
   const proj=(X,Y)=>(X-x)*dx+(Y-y)*dy;
   if((a-x)*dy===(b-y)*dx&&(c-x)*dy===(d-y)*dx&&Math.max(proj(a,b),proj(c,d))>0&&Math.min(proj(a,b),proj(c,d))<dx*dx+dy*dy)throw Error("Участки стены накладываются.");
  }
  const result={p:p.slice()};
  if(style)result.style=profile(style);
  if(door!=null){
   if(dx&&dy||!Number.isInteger(door)||door<45||door>Math.hypot(dx,dy)-45)throw Error("Для двери шириной 80 см оставьте по 5 см стены с краёв.");
   result.door=door;
  }
  return result;
 });
}
// Разбиваем по координатам узлов и обходим смежные ячейки через открытые грани.
// Угол из двух отрезков создаёт Г-образную комнату без лишней стены на стыке.
function doorPoints({p:[x,y,u,v],door}){
 return [door-40,door+40].flatMap(d=>[x+Math.sign(u-x)*d,y+Math.sign(v-y)*d]);
}
function zones(r){
 const lines=(r.lines||[]).map(l=>l.p).filter(([a,b,c,d])=>a===c||b===d);
 const axis=(i,len)=>[...new Set([0,len,...lines.flatMap(p=>[p[i],p[i+2]])])].sort((a,b)=>a-b);
 const xs=axis(0,r.w),ys=axis(1,r.h),nx=xs.length-1,ny=ys.length-1;
 const cells=new Int16Array(nx*ny),out=[];
 function blocked(i,j,x,y){
  const v=i!==x,c=v?xs[Math.max(i,x)]:ys[Math.max(j,y)],a=v?ys[j]:xs[i];
  return lines.some(([l,t,h,b])=>v?l===c&&h===c&&Math.min(t,b)<=a&&a<Math.max(t,b):t===c&&b===c&&Math.min(l,h)<=a&&a<Math.max(l,h));
 }
 for(let k=0;k<cells.length;k++){
  if(cells[k])continue;
  const todo=[k];out.push({parts:[],area:0});cells[k]=out.length;
  for(const t of todo){
   const i=t%nx,j=Math.floor(t/nx);
   for(const [x,y] of [[i-1,j],[i+1,j],[i,j-1],[i,j+1]]){
    const u=y*nx+x;
    if(x>=0&&x<nx&&y>=0&&y<ny&&!cells[u]&&!blocked(i,j,x,y)){cells[u]=out.length;todo.push(u)}
   }
  }
 }
 for(let j=0;j<ny;j++)for(let i=0;i<nx;){
  const k=cells[j*nx+i],z=out[k-1],a=xs[i];
  while(i<nx&&cells[j*nx+i]===k)i++;
  const b=xs[i],prev=z.parts.find(p=>p[0]===a&&p[2]===b&&p[3]===ys[j]);
  if(prev)prev[3]=ys[j+1];else z.parts.push([a,ys[j],b,ys[j+1]]);
  z.area+=(b-a)*(ys[j+1]-ys[j])/10000;
 }
 return out.map((z,i)=>{
  const tag=r.labels?.find(l=>contains(z,l.x,l.y));
  const box=z.parts.reduce((a,b)=>(a[2]-a[0])*(a[3]-a[1])>(b[2]-b[0])*(b[3]-b[1])?a:b);
  return {...z,box,name:tag?.name||(i?r.name.slice(0,34)+" · "+(i+1):r.name),type:tag?.type||r.type};
 });
}
function contains(z,x,y){return z.parts.some(([l,t,h,b])=>l<=x&&x<h&&t<=y&&y<b)}
function roomsOf(rs){return rs.flatMap(r=>zones(r).map(z=>({...z,r})))}
function roomData(r,src){
 if(src.items!=null)r.items=root.Furnish.validate(r,src.items);
 if(src.lines!=null&&!Array.isArray(src.lines))throw Error("Проверьте участки стен.");
 if(src.lines?.length){
  r.lines=checkLines(src);
  if(src.labels){
   if(!Array.isArray(src.labels)||src.labels.length>48)throw Error("Проверьте подписи.");
   r.labels=src.labels.map(({name,type,x,y})=>{
    if(typeof name!=="string"||!name.trim()||name.length>40||Object.hasOwn(Object.prototype,name)||!Object.hasOwn(types,type)||!Number.isFinite(x)||!Number.isFinite(y)||x<0||y<0||x>=r.w||y>=r.h)throw Error("Проверьте название и положение комнаты.");
    return {name:name.trim(),type,x,y};
   });
  }
 }
}
function settings(s,clean){
 if(s.samples!==undefined){
  if(!Array.isArray(s.samples)||s.samples.length>120)throw Error("Допустимо до 120 точек замеров.");
  clean.samples=s.samples.map(p=>{
   if(!p||!["2,4","5","6"].includes(p.band)||![p.x,p.y].every(n=>Number.isSafeInteger(n)&&Math.abs(n)<1100000)||
    !Number.isFinite(p.dbm)||p.dbm< -120||p.dbm> -1||typeof p.control!=="boolean")throw Error("Проверьте диапазон, координаты и RSSI замера.");
   return {x:p.x,y:p.y,band:p.band,dbm:p.dbm,control:p.control};
  });
 }
 if(s.profile)clean.profile=profile(s.profile);
 if(s.overrides){
  const overrides={};
  for(const w of walls(clean.rooms)){
   const key=wallId(w),list=s.overrides[key];if(!list)continue;
   if(!Array.isArray(list)||list.length>64)throw Error("До 64 участков на стену.");
   let last=0;
   overrides[key]=list.map(({end,style})=>{
    if(!Number.isInteger(end)||end<=last||end>5000)throw Error("Проверьте границы участка.");
    last=end;return {end,style:style?profile(style):null};
   });
  }
  clean.overrides=overrides;
 }
 if(clean.rooms.some(r=>r.lines)){
  const all=roomsOf(clean.rooms);
  if(all.length>48||all.some(z=>z.area<0.09))throw Error("Слишком маленькое помещение или больше 48 комнат.");
  if(new Set(all.map(z=>z.name)).size!==all.length)throw Error("Названия комнат должны отличаться.");
  for(const o of clean.openings){
   const w=locate(clean,o);if(!w)continue;
   for(const r of [w.r,w.n].filter(Boolean))for(const {p} of r.lines||[])for(const [x,y] of [[p[0]+r.x,p[1]+r.y],[p[2]+r.x,p[3]+r.y]]){
    if((w.v?x:y)===w.c&&(w.v?y:x)>w.start&&(w.v?y:x)<w.end)throw Error("Перегородка попала в проём. Сдвиньте точку.");
   }
  }
 }
}
function validate(s){
 if(!s||!Array.isArray(s.rooms)||s.rooms.length>48||!Array.isArray(s.openings)||s.openings.length>160)throw Error("Неверный формат проекта.");
 const ids=new Set(),names=new Set(),keys=new Set();
 const rooms=s.rooms.map(src=>{const {id,type,name,x,y,w,h}=src;
  if(!Number.isSafeInteger(id)||id<1||id>100000||ids.has(id)||typeof type!=="string"||!Object.hasOwn(types,type)||typeof name!=="string"||!name.trim()||name.length>40||Object.hasOwn(Object.prototype,name.trim())||names.has(name.trim())||
   ![x,y,w,h].every(z=>Number.isSafeInteger(z)&&Math.abs(z)<1e6))throw Error("Проверьте размеры и названия комнат.");
  ids.add(id);names.add(name.trim());const r={id,type,name:name.trim(),x,y,w,h};roomData(r,src);return r;
 });
 if(!valid(rooms))throw Error("Комнаты пересекаются или выходят за допустимые размеры.");
 const openings=s.openings.map(({id,side,at,size,type,key})=>{
  if(!ids.has(id)||typeof side!=="string"||!Object.hasOwn(opposite,side)||!["door","window","entry","passage"].includes(type)||!Number.isFinite(at)||!Number.isInteger(size)||size<40||size>(type==="window"?3000:400)||!Number.isInteger(key)||key<=0||key>100000||keys.has(key))throw Error("Проверьте проёмы.");
  keys.add(key);return {id,side,at,size,type,key};
 });
 const materials={};
 for(const [k,v] of Object.entries(s.materials||{}))if(/^\d+-\d+$/.test(k)&&["W1","W2","W3","W6","W7a","W7b","O"].includes(v))materials[k]=v;
 const clean={rooms,openings,materials,network:[]};settings(s,clean);if(s.connectedOnly===true)clean.connectedOnly=true;
 if(s.trace)clean.trace=root.PlanTrace.validate(s.trace);
 if(s.rates&&root.Engineering)clean.rates=root.Engineering.rates(s.rates);
 if(["2,4","5","6"].includes(s.band))clean.band=s.band;
 if(typeof s.template==="string"&&/^К[1-5]$/.test(s.template)){
  clean.template=s.template;clean.mirror=s.mirror===true;
 }
 if(root.RoomNetwork)clean.network=root.RoomNetwork.validate({...clean,network:s.network});
 else if(s.network?.length)throw Error("Для загрузки схемы нужен модуль сети.");
 if(openings.filter(o=>o.type==="entry").length>1||!openingsValid(clean))throw Error("Проёмы перекрываются или вышли за край стены.");
 return clean;
}
function entrance(segments,holes){
 let ent=holes.find(h=>h.opening.type==="entry");
 if(!ent){
  const e=segments.filter(w=>!w.n).sort((a,b)=>Number(b.r.type==="hall")-Number(a.r.type==="hall")||b.b-b.a-(a.b-a.a))[0];
  const mid=(e.a+e.b)/2,k=Math.min(45,(e.b-e.a)/2);
  ent={...e,start:mid-k,end:mid+k,mid};
 }
 return ent;
}
function entry(state){
 if(!state.rooms.length)return null;
 const segments=walls(state.rooms),ent=entrance(segments,state.openings.map(o=>locate(state,o,segments)).filter(Boolean));
 const inward=ent.c+("wn".includes(ent.side)?25:-25);
 return ent.v?{x:inward,y:ent.mid}:{x:ent.mid,y:inward};
}
function toPlan(state,opts){
 const clean=validate(state),{rooms,openings,materials}=clean, b=limits(rooms),area=sum(rooms);
 if(!connection(rooms))throw Error("Соедините комнаты общей стеной. Стыкуйте их за середину.");
 if(area<15||area>300)throw Error("Для расчёта нужна площадь от 15 до 300 м². Черновик можно сохранить.");
 const actual=roomsOf(rooms);
 if(!actual.some(r=>["ж","к"].includes(types[r.type][1])))throw Error("Добавьте жилую комнату или кухню.");
 const count=actual.filter(r=>types[r.type][1]==="ж").length;
 // Студия отделяет кухонную зону без перегородки. В евроформате кухня-гостиная считается жилой.
 const roomCount=count===1&&(actual.length===1||clean.template==="К1")?0:count+(clean.template==="К5"&&rooms.some(r=>r.type==="kitchen"&&r.name==="Кухня-гостиная")?1:0);
 const cls=opts.eng.classify(roomCount,area)[0];
 const segments=walls(rooms), holes=openings.map(o=>locate(state,o,segments));
 const P=(x,y)=>[(x-b.x)/100,(y-b.y)/100],point=(z,a)=>z.v?P(z.c,a):P(a,z.c);
 const ln=(z,a,c)=>[...point(z,a),...point(z,c)];
 const ent=entrance(segments,holes);
 const plan={v:1,draft:clean,roomCount,outline:segments.filter(z=>!z.n).map(z=>ln(z,z.a,z.b)),studio:true,title:"Моя квартира",cls,base:null,W:b.w/100,H:b.h/100,area,auto:true,
   rooms:actual.map(z=>[z.name,types[z.type][1],z.parts.map(([x,y,u,v])=>[...P(z.r.x+x,z.r.y+y),...P(z.r.x+u,z.r.y+v)])]),
   door:[point(ent,ent.start),point(ent,ent.end)],windows:holes.filter(h=>h.opening.type==="window").map(h=>[point(h,h.start),point(h,h.end)]),walls:[]};
 plan.depths=[];
 const wall=(segment,cm)=>{plan.walls.push(segment);plan.depths.push(cm)};
 for(const r of rooms)for(const l of r.lines||[]){
  const depth=(l.style||clean.profile||standard).cm;
  const [x,y,u,v]=l.p,mat=(l.style||clean.profile||standard).mat;
  const at=(a,b)=>P(r.x+a,r.y+b);
  if(!l.door)wall([...at(x,y),...at(u,v),mat],depth);
  else{
   const [a,b,c,d]=doorPoints(l);
   wall([...at(x,y),...at(a,b),mat],depth);wall([...at(a,b),...at(c,d),"W4"],null);wall([...at(c,d),...at(u,v),mat],depth);
  }
 }
 for(const w of segments.filter(z=>z.n)){
  const gaps=holes.filter(h=>h.key===w.key);
  for(const h of gaps)wall([...ln(w,h.start,h.end),h.opening.type==="passage"?"O":"W4"],null);
  for(const part of pieces(clean,w)){
   let pos=part.a;
   const mat=materials[w.key]==="O"?"O":part.style.mat;
   for(const h of gaps.filter(h=>h.start<part.b&&h.end>part.a).sort((a,b)=>a.start-b.start)){
    if(pos<h.start)wall([...ln(w,pos,h.start),mat],part.style.cm);
    pos=h.end;
   }
   if(pos<part.b)wall([...ln(w,pos,part.b),mat],part.style.cm);
  }
 }
 const L=root.NetLayout;
 plan.pos=L.autoPos(plan,L.nsatOf(opts.plans,cls),opts.plans.WT);
 const input=entry(clean);
 plan.pos.entry=P(input.x,input.y);plan.manualNetwork=clean.network.length>0;
 if(clean.connectedOnly)plan.connectedOnly=true;
 plan.network=plan.manualNetwork?root.RoomNetwork.toPlan(clean):L.defaultNetwork(plan);
 return plan;
}
root.RoomModel={shiftPartition,reshape,checkDoors,followPoint,profile,doorPoints,zones,roomsOf,contains,standard,finishes,wallId,pieces,editPiece,entry,divide,restoreOpenings,types,empty,demo,room,limits,valid,connection,shared,place,magnet,resize,copy,clamp,edge,walls,locate,openingAt,openingsValid,split,validate,sum,nameFor,toPlan};
})(globalThis);
