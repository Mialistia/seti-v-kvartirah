// Растровая подложка. Координаты плана в см, точки калибровки в пикселях.
(function(root){
"use strict";
const maxData=720000;
function dimensions(iw,ih,a,b,cm){
 if(![a,b].every(p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.x<=iw&&p.y>=0&&p.y<=ih))throw Error("Укажите две точки на фото.");
 const distance=Math.hypot(a.x-b.x,a.y-b.y);
 if(distance<5)throw Error("Точки слишком близко. Выберите более длинную стену.");
 if(!Number.isFinite(cm)||cm<10||cm>10000)throw Error("Укажите от 10 до 10 000 см.");
 const w=iw*cm/distance,h=ih*cm/distance;
 if(Math.max(w,h)>20000||Math.min(w,h)<10)throw Error("Проверьте размер в сантиметрах и положение точек.");
 return {w,h};
}
function validate(t){
 const {src,iw,ih}=root.NetLayout.validateImage(t);
 if(src.length>maxData||!src.startsWith("data:image/jpeg;base64,")||![t.x,t.y,t.w,t.opacity].every(Number.isFinite)||
 Math.max(Math.abs(t.x),Math.abs(t.y))>100000||t.opacity<10||t.opacity>100||t.w<10||t.w>20000||t.w*ih/iw>20000||t.w*ih/iw<10)throw Error("Проверьте параметры подложки.");
 return {src,iw,ih,x:t.x,y:t.y,w:t.w,opacity:t.opacity,hidden:t.hidden===true};
}
function bounds(t,rooms){
 const h=t.w*t.ih/t.iw;
 if(!rooms.length)return {x:t.x,y:t.y,w:t.w,h};
 const b=root.RoomModel.limits(rooms),x=Math.min(t.x,b.x),y=Math.min(t.y,b.y);
 return {x,y,w:Math.max(t.x+t.w,b.x+b.w)-x,h:Math.max(t.y+h,b.y+b.h)-y};
}
async function decode(file){
 if(!file||!["image/png","image/jpeg","image/webp"].includes(file.type)||file.size>8*1024*1024)throw Error("Выберите JPG, PNG или WebP до 8 МБ.");
 const bytes=new Uint8Array(await file.slice(0,12).arrayBuffer());
 const magic=(...seq)=>seq.every((v,i)=>bytes[i]===v);
 if(!magic(255,216,255)&&!magic(137,80,78,71,13,10,26,10)&&!(magic(82,73,70,70)&&String.fromCharCode(...bytes.slice(8))==="WEBP"))
  throw Error("Содержимое файла не похоже на JPG, PNG или WebP.");
 const url=URL.createObjectURL(file),img=new Image();
 try{
  await new Promise((ok,fail)=>{
   img.onload=ok;img.onerror=()=>fail(Error("Не удалось прочитать изображение."));img.src=url;
  });
  const size=Math.max(img.naturalWidth,img.naturalHeight);
  if(!size||img.naturalWidth*img.naturalHeight>50000000)throw Error("Уменьшите изображение до 50 мегапикселей.");
  const canvas=document.createElement("canvas"),ctx=canvas.getContext("2d");
  for(const limit of [1600,1250,960,720]){
   const k=Math.min(1,limit/size);
   canvas.width=Math.max(1,Math.round(img.naturalWidth*k));canvas.height=Math.max(1,Math.round(img.naturalHeight*k));
   ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
   const src=canvas.toDataURL("image/jpeg",.86);
   if(src.length<=maxData)return {src,iw:canvas.width,ih:canvas.height};
  }
  throw Error("Слишком много деталей. Обрежьте поля и повторите.");
 }finally{URL.revokeObjectURL(url)}
}
function open(state,apply){
 const modal=document.createElement("dialog");
 modal.className="trace-box";modal.setAttribute("aria-label","Подложка плана");
 modal.innerHTML=`<div class="trace-head"><strong>План по изображению</strong><button type="button" data-exit aria-label="Закрыть">×</button></div>
 <label class="trace-file">JPG, PNG или WebP · до 8 МБ<input type="file" accept="image/jpeg,image/png,image/webp"></label>
 <div class="trace-stage" hidden><div><img alt="План для обводки"><svg aria-label="Концы известного отрезка"></svg></div></div>
 <div class="trace-controls" hidden>
 <p>Отметьте два конца стены и укажите её длину. Для точности выберите длинную стену.</p>
 <div><label>Длина, см <input type="number" min="10" max="10000" step="any" placeholder="Например, 360"></label>
 <button type="button" data-clear>Сбросить точки</button>
 <label>Видимость <input type="range" min="10" max="100" step="5"></label></div>
 <label><input type="checkbox"> Скрыть изображение</label>
 <label data-new hidden><input type="checkbox" name="trace-new"> Начать с пустого плана вместо текущих комнат и сети</label></div>
 <output aria-live="polite"></output>
 <small>Копия изображения сохранится в браузере и в JSON. Перед отправкой проекта уберите подложку или скройте личные данные на исходном снимке.</small>
 <footer><button type="button" data-remove>Убрать подложку</button><button type="button" data-move>Сдвинуть</button><button type="button" data-ok>Применить</button></footer>`;
 document.body.append(modal);
 const $=q=>modal.querySelector(q),svg=$("svg"),len=$("[type=number]"),opacity=$("[type=range]"),hide=$("[type=checkbox]"),out=$("output");
 let img=state.trace,points=[],fresh=false,busy=false;
 opacity.value=img?.opacity??65;hide.checked=!!img?.hidden;
 $("[data-remove]").hidden=!img;
 function update(){
  $("[data-new]").hidden=!fresh||!state.rooms.length;
  $(".trace-stage").hidden=$(".trace-controls").hidden=!img;
  $("[data-ok]").disabled=$("[data-move]").disabled=true;
  out.textContent="";
  if(!img||busy)return;
  $("img").style.opacity=opacity.value/100;
  const [a,b]=points;
  const at=p=>`cx="${100*p.x/img.iw}%" cy="${100*p.y/img.ih}%"`;
  svg.innerHTML=(b?`<line ${at(a).replace("cx","x1").replace("cy","y1")} ${at(b).replace("cx","x2").replace("cy","y2")} stroke="#007965" stroke-width="3"/>`:"")+points.map(p=>`<circle ${at(p)} r="6" fill="#007965" stroke="white" stroke-width="2"/>`).join("");
  try{
   if(fresh||a){
    const {w,h}=dimensions(img.iw,img.ih,a,b,+len.value);
    out.textContent="Размер изображения на плане · "+(w/100).toFixed(2)+" × "+(h/100).toFixed(2)+" м";
   }else out.textContent="Сохранённый масштаб · ширина "+(img.w/100).toFixed(2)+" м";
   $("[data-ok]").disabled=false;$("[data-move]").disabled=hide.checked;
  }catch(e){out.textContent=a&&!b?"Теперь укажите второй конец стены.":e.message}
 }
 function preview(){if(img)$("img").src=img.src;update()}
 $("[type=file]").onchange=async e=>{
  const file=e.target.files[0];if(!file)return;
  e.target.value="";busy=true;e.target.disabled=true;update();out.textContent="Обработка…";
  try{
   img=await decode(file);points=[];fresh=true;hide.checked=false;len.value="";busy=false;preview();
  }catch(error){busy=false;update();out.textContent=error.message}
  finally{e.target.disabled=false}
 };
 svg.onclick=e=>{
  const r=svg.getBoundingClientRect();
  if(points.length===2)points=[];
  points.push({x:(e.clientX-r.left)*img.iw/r.width,y:(e.clientY-r.top)*img.ih/r.height});
  update();if(points.length===2)len.focus();
 };
 $("[data-clear]").onclick=()=>{points=[];len.value="";update()};
 hide.onchange=len.oninput=opacity.oninput=update;
 function finish(move){
  try{
   const w=points.length?dimensions(img.iw,img.ih,...points,+len.value).w:img.w;
   const reset=fresh&&$("[name=trace-new]").checked;
   const b=root.RoomModel.limits(reset?[]:state.rooms);
   let x=fresh?b.x:img.x,y=fresh?b.y:img.y;
   if(!fresh&&points.length){x+=(img.w-w)*points[0].x/img.iw;y+=(img.w-w)*points[0].y/img.iw}
   apply(validate({...img,x,y,w,opacity:+opacity.value,hidden:hide.checked}),move,reset);modal.close();
  }catch(e){out.textContent=e.message}
 }
 $("[data-ok]").onclick=()=>finish(false);$("[data-move]").onclick=()=>finish(true);
 $("[data-remove]").onclick=()=>{apply(null,false);modal.close()};
 $("[data-exit]").onclick=()=>modal.close();
 modal.onclose=()=>modal.remove();
 preview();modal.showModal();
}
root.PlanTrace={validate,bounds,dimensions,decode,open};
})(globalThis);
