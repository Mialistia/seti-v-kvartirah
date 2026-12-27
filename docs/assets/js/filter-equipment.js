(function(){
 const host=globalThis.document?.getElementById?.("all-equipment");
 if(!host?.dataset||host.dataset.ready)return;
 const table=host.nextElementSibling?.closest("table")||host.nextElementSibling?.querySelector("table");
 if(!table)return;
 host.dataset.ready="1";
 const [name,band,limit]=host.querySelectorAll("input,select");
 function filter(){
  let count=0;
  for(const row of table.tBodies[0].rows){
   const [model,,,bands,,price]=row.cells;
   row.hidden=!model.textContent.toLowerCase().includes(name.value.trim().toLowerCase())||
    !!band.value&&!bands.textContent.split(" + ").includes(band.value)||
    !!limit.value&&Number(price.textContent)>Number(limit.value);
   if(!row.hidden)count++;
  }
  host.querySelector("span").textContent="Моделей — "+count;
 }
 host.addEventListener("input",filter);filter();
})();
