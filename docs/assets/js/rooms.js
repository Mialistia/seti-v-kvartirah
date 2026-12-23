// Независимое редактирование комнат. Координаты в сантиметрах, ось Y вниз.
(function(root) {
"use strict";
const types = {
 living:["Гостиная","ж",450,400,"#f8efdf"], bed:["Спальня","ж",360,400,"#e7edf9"],
 kitchen:["Кухня","к",320,320,"#e2f1e9"], bath:["Ванная","с",220,200,"#dff1f7"],
 hall:["Прихожая","п",280,180,"#f1ede8"], office:["Кабинет","ж",300,300,"#ebe7fa"],
 kids:["Детская","ж",330,370,"#fbe7df"], store:["Кладовая","х",180,150,"#efece6"]
};
const copy=o=>JSON.parse(JSON.stringify(o)), clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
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
   if(!moved.has(a))return a;
   return a[axis]===line?{...a,[axis]:line+delta,[len]:a[len]-delta}:{...a,[len]:a[len]+delta};
 });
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
 const r=s.rooms.find(q=>q.id===id),len=axis==="x"?"w":"h";
 if(offset<60||r[len]-offset<60)throw Error("По обе стороны нужно оставить хотя бы 60 см.");
 const n={...r,id:1+Math.max(...s.rooms.map(a=>a.id)),name:nameFor(s.rooms,r.name),[axis]:r[axis]+offset,[len]:r[len]-offset};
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
}
// Разрез в центре или по ближайшей свободной линии около проёма.
function divide(s,id,axis){
 const r=s.rooms.find(b=>b.id===id),len=axis==="x"?r.w:r.h;
 const at=new Set([Math.round(len/2),60,len-60]);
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
 throw Error("Нет места для перегородки. Сдвиньте проём или увеличьте комнату.");
}
function validate(s){
 if(!s||!Array.isArray(s.rooms)||s.rooms.length>48||!Array.isArray(s.openings)||s.openings.length>160)throw Error("Неверный формат проекта.");
 const ids=new Set(),names=new Set(),keys=new Set();
 const rooms=s.rooms.map(({id,type,name,x,y,w,h})=>{
  if(!Number.isSafeInteger(id)||id<1||id>100000||ids.has(id)||typeof type!=="string"||!Object.hasOwn(types,type)||typeof name!=="string"||!name.trim()||name.length>40||Object.hasOwn(Object.prototype,name.trim())||names.has(name.trim())||
   ![x,y,w,h].every(z=>Number.isSafeInteger(z)&&Math.abs(z)<1e6))throw Error("Проверьте размеры и названия комнат.");
  ids.add(id);names.add(name.trim());return {id,type,name:name.trim(),x,y,w,h};
 });
 if(!valid(rooms))throw Error("Комнаты пересекаются или выходят за допустимые размеры.");
 const openings=s.openings.map(({id,side,at,size,type,key})=>{
  if(!ids.has(id)||typeof side!=="string"||!Object.hasOwn(opposite,side)||!["door","window","entry","passage"].includes(type)||!Number.isFinite(at)||!Number.isInteger(size)||size<40||size>(type==="window"?3000:400)||!Number.isInteger(key)||key<=0||key>100000||keys.has(key))throw Error("Проверьте проёмы.");
  keys.add(key);return {id,side,at,size,type,key};
 });
 const materials={};
 for(const [k,v] of Object.entries(s.materials||{}))if(/^\d+-\d+$/.test(k)&&["W1","W2","W3","W6","W7a","W7b","O"].includes(v))materials[k]=v;
 const clean={rooms,openings,materials,network:[]};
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
 if(!rooms.some(r=>["ж","к"].includes(types[r.type][1])))throw Error("Добавьте жилую комнату или кухню.");
 const count=rooms.filter(r=>types[r.type][1]==="ж").length;
 // Студия отделяет кухонную зону без перегородки. В евроформате кухня-гостиная считается жилой.
 const roomCount=count===1&&(rooms.length===1||clean.template==="К1")?0:count+(clean.template==="К5"&&rooms.some(r=>r.type==="kitchen"&&r.name==="Кухня-гостиная")?1:0);
 const cls=opts.eng.classify(roomCount,area)[0];
 const segments=walls(rooms), holes=openings.map(o=>locate(state,o,segments));
 const P=(x,y)=>[(x-b.x)/100,(y-b.y)/100],point=(z,a)=>z.v?P(z.c,a):P(a,z.c);
 const ln=(z,a,c)=>[...point(z,a),...point(z,c)];
 const ent=entrance(segments,holes);
 const plan={v:1,draft:clean,roomCount,outline:segments.filter(z=>!z.n).map(z=>ln(z,z.a,z.b)),studio:true,title:"Моя квартира",cls,base:null,W:b.w/100,H:b.h/100,area,auto:true,
   rooms:rooms.map(r=>[r.name,types[r.type][1],[[...P(r.x,r.y),...P(r.x+r.w,r.y+r.h)]]]),
   door:[point(ent,ent.start),point(ent,ent.end)],windows:holes.filter(h=>h.opening.type==="window").map(h=>[point(h,h.start),point(h,h.end)]),walls:[]};
 for(const w of segments.filter(z=>z.n)){
  let pos=w.a;
  for(const h of holes.filter(h=>h.key===w.key).sort((a,b)=>a.start-b.start)){
    if(pos<h.start)plan.walls.push([...ln(w,pos,h.start),materials[w.key]||"W2"]);
    plan.walls.push([...ln(w,h.start,h.end),h.opening.type==="passage"?"O":"W4"]);pos=h.end;
  }
  if(pos<w.b)plan.walls.push([...ln(w,pos,w.b),materials[w.key]||"W2"]);
 }
 const L=root.NetLayout;
 plan.pos=L.autoPos(plan,L.nsatOf(opts.plans,cls),opts.plans.WT);
 const input=entry(clean);
 plan.pos.entry=P(input.x,input.y);plan.manualNetwork=clean.network.length>0;
 plan.network=plan.manualNetwork?root.RoomNetwork.toPlan(clean):L.defaultNetwork(plan);
 return plan;
}
root.RoomModel={entry,divide,restoreOpenings,types,empty,demo,room,limits,valid,connection,shared,place,magnet,resize,copy,clamp,edge,walls,locate,openingAt,openingsValid,split,validate,sum,nameFor,toPlan};
})(globalThis);
