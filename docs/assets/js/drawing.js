// Рисунок из результата. Копируем только геометрию, без подложки и JSON проекта.
(function(root){
"use strict";
function snapshot(svg,coverage=true){
 if(!svg)throw Error("Сначала рассчитайте план.");
 const copy=svg.cloneNode(true),{width:w,height:h}=svg.viewBox.baseVal;
 if(!(w>0&&h>0))throw Error("Не удалось определить размеры чертежа.");
 const factor=2400/Math.max(w,h);
 const originals=svg.querySelectorAll("*"),nodes=copy.querySelectorAll("*");
 const props=["color","fill","fill-opacity","stroke","stroke-width","stroke-linecap","stroke-linejoin","stroke-dasharray","stroke-opacity","opacity","font-family","font-size","font-weight","text-anchor","dominant-baseline","paint-order"];
 nodes.forEach((node,i)=>{
  const style=getComputedStyle(originals[i]);
  for(const key of props){
   const value=style.getPropertyValue(key);
   if(value&&!value.includes("url("))node.style.setProperty(key,value);
  }
  for(const attr of [...node.attributes])if(attr.name.startsWith("data-")||attr.name.startsWith("on"))node.removeAttribute(attr.name);
 });
 copy.querySelectorAll("image,foreignObject,script,.rs-net-hit,.rs-net-bend").forEach(el=>el.remove());
 if(!coverage)copy.querySelectorAll(".nc-result-heat").forEach(el=>el.remove());
 copy.setAttribute("width",Math.max(1,Math.round(w*factor)));
 copy.setAttribute("height",Math.max(1,Math.round(h*factor)));
 const bg=document.createElementNS("http://www.w3.org/2000/svg","rect");
 const box=svg.viewBox.baseVal;
 for(const key of ["x","y","width","height"])bg.setAttribute(key,box[key]);
 bg.setAttribute("fill","white");copy.prepend(bg);
 return copy;
}
function vector(copy){
 return new Blob([new XMLSerializer().serializeToString(copy)],{type:"image/svg+xml;charset=utf-8"});
}
async function raster(copy){
 const url=URL.createObjectURL(vector(copy));
 try{
  const img=new Image();
  await new Promise((ok,fail)=>{img.onload=ok;img.onerror=()=>fail(Error("Не удалось создать PNG."));img.src=url});
  const canvas=document.createElement("canvas");
  canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;
  canvas.getContext("2d").drawImage(img,0,0);
  return await new Promise((ok,fail)=>canvas.toBlob(b=>b?ok(b):fail(Error("Ошибка сохранения PNG.")),"image/png"));
 }finally{URL.revokeObjectURL(url)}
}
function print(copy,title){
 const sheet=document.createElement("article"),heading=document.createElement("h1");
 sheet.className="wifi-report wifi-drawing";heading.textContent=title;
 sheet.append(heading,copy);document.body.append(sheet);
 const old=document.title;document.title=title;
 const done=()=>{sheet.remove();document.title=old;root.removeEventListener("afterprint",done)};
 root.addEventListener("afterprint",done);
 try{root.print()}catch(err){done();throw err}
}
async function save(svg,format,coverage,title){
 const copy=snapshot(svg,coverage);
 if(format==="pdf")return print(copy,title);
 const blob=format==="png"?await raster(copy):vector(copy);
 const a=document.createElement("a");a.href=URL.createObjectURL(blob);
 a.download="plan."+format;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
}
root.PlanDrawing={save,snapshot,vector,raster};
})(globalThis);
