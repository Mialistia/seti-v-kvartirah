// Минимальный XLSX с одним листом. Строки идут как inlineStr, формулы не исполняются.
(function(root){
"use strict";
function zip(files){
 const encoder=new TextEncoder(),data=[],directory=[];
 let offset=0;
 const word=n=>[n&255,n>>>8&255],long=n=>[...word(n),...word(n>>>16)];
 for(const [name,text] of Object.entries(files)){
  const path=encoder.encode(name),bytes=encoder.encode(text);
  let crc=-1;
  for(const b of bytes){
   crc^=b;
   for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);
  }
  const header=[20,0,0,0,0,0,0,0,33,0,...long(~crc),...long(bytes.length),...long(bytes.length),...word(path.length),0,0];
  const local=new Uint8Array([80,75,3,4,...header,...path]);
  data.push(local,bytes);
  directory.push(new Uint8Array([80,75,1,2,20,0,...header,...Array(10).fill(0),...long(offset),...path]));
  offset+=local.length+bytes.length;
 }
 const count=word(directory.length),size=directory.reduce((n,a)=>n+a.length,0);
 return new Blob([...data,...directory,new Uint8Array([80,75,5,6,0,0,0,0,...count,...count,...long(size),...long(offset),0,0])],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});
}
function workbook(q){
 const ns="http://schemas.openxmlformats.org/",doc=ns+"officeDocument/2006/relationships",sheet=ns+"spreadsheetml/2006/main";
 const rel=(t,target)=>`<Relationships xmlns="${ns}package/2006/relationships"><Relationship Id="rId1" Type="${doc}/${t}" Target="${target}"/></Relationships>`;
 const esc=x=>String(x).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
 const rows=[["Позиция","Количество","Цена, ₽","Сумма, ₽"],...q.rows,[q.partial?"Итого от":"Итого","","",q.total],...q.issues.map(x=>[x])];
 const xml=rows.map((row,i)=>`<row r="${i+1}">`+row.map((v,j)=>{
  const ref=String.fromCharCode(65+j)+(i+1);
  return typeof v==="number"?`<c r="${ref}"><v>${v}</v></c>`:`<c r="${ref}" t="inlineStr"><is><t>${esc(v)}</t></is></c>`;
 }).join("")+"</row>").join("");
 return zip({
  "[Content_Types].xml":`<Types xmlns="${ns}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`,
  "_rels/.rels":rel("officeDocument","xl/workbook.xml"),
  "xl/workbook.xml":`<workbook xmlns="${sheet}" xmlns:r="${doc}"><sheets><sheet name="Смета" sheetId="1" r:id="rId1"/></sheets></workbook>`,
  "xl/_rels/workbook.xml.rels":rel("worksheet","worksheets/sheet1.xml"),
  "xl/worksheets/sheet1.xml":`<worksheet xmlns="${sheet}"><cols><col min="1" max="1" width="56" customWidth="1"/><col min="2" max="4" width="17" customWidth="1"/></cols><sheetData>${xml}</sheetData></worksheet>`
 });
}
root.exportEstimate=R=>{
 const p=R.input.plan,q=root.Engineering.quote(p.network,p.draft?.rates,R.input.tariff,R.manualRadio);
 const url=URL.createObjectURL(workbook(q)),a=document.createElement("a");
 a.href=url;a.download="estimate.xlsx";a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
};
root.estimateWorkbook=workbook;
})(globalThis);
