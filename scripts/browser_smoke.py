"""Проверка автономной сборки в установленном Chrome. Используется временная копия сайта."""
from pathlib import Path
import json
import sys
import time
import re
import tempfile
import shutil
import subprocess

root = Path(__file__).resolve().parents[1] / 'offline'
browser = shutil.which('google-chrome') or shutil.which('chromium')
if not browser:
    raise SystemExit('Для этой проверки нужен Chrome или Chromium')

probe = r"""
<script>
window.addEventListener("unhandledrejection",e=>document.body.dataset.reason=String(e.reason).slice(0,120));
window.addEventListener("load", async () => {
  document.body.dataset.stage="start";
  const pick = selector => document.querySelector(selector);
  const act = name => pick('.kq [data-act="' + name + '"]');
  const assert = (ok, name) => {
    if (!ok) {document.body.dataset.issue=name; throw Error(name);}
  };
  if (innerWidth < 700) document.body.setAttribute('data-md-color-scheme','slate');
  const guide=pick('#nc-quick-guide');
  document.body.dataset.viewport=String(innerWidth);
  assert(innerWidth===VIEWPORT,'viewport');
  assert(guide?.open&&guide.scrollWidth<=guide.clientWidth+1,'quickguide');
  assert(pick('.qg-demo')&&pick('.qg-tour'),'startchoices');
  pick('.qg-start').click();
  assert(!guide.open,'start');
  pick('#nw-help').click();
  assert(guide.open,'reopen');
  pick('.qg-tour').click();
  const lesson=act=>pick('.rs [data-a="'+act+'"]').click();
  assert(pick('.rs-lesson')&&pick('.rs-actions').scrollWidth<=pick('.rs-actions').clientWidth+1,'lesson1');
  lesson("nextLesson");lesson("backLesson");lesson("nextLesson");
  assert(pick('.rs-lesson h3').textContent==='Перегородка','lesson2');
  lesson("tryLesson");
  assert(pick('.rs.rs-drawing'),'trywall');
  lesson("cancelwall");lesson("lesson");
  assert(pick('.rs-lesson h3').textContent==='Перегородка','resume');
  lesson("nextLesson");lesson("nextLesson");lesson("nextLesson");lesson("finishLesson");
  assert(!pick('.rs-actions[open]'),'endlesson');
  lesson('close');
  pick('#flow-next').click();
  assert(pick('[name="rooms"]').getAttribute('aria-invalid')==='true' && pick('#nc-err button'),'required');
  pick('[name="rooms"]').value="2";
  pick('[name="area"]').value="55.1";
  pick('#flow-next').click();
  assert(!pick('#nw-2').hidden && pick('#nw-1').hidden,'advance');
  pick('#flow-back').click();
  assert(pick('[name="area"]').value==="55.1",'preserve');
  pick('[name="rooms"]').value="";
  pick('[name="area"]').value="";
  pick('#flow-demo').click();
  assert(pick('.flow-result') && pick('.flow-card') && !pick('#nc-json').hidden,'example');
  pick('[data-slot="0"]').click();pick('[data-slot="1"]').click();
  assert(pick('.pj-compare table')&&document.querySelectorAll('.eng-maps svg').length===2,'compared');
  document.body.dataset.stage="drawing";
  const picture=PlanDrawing.snapshot(pick('.nc-pv-out .nc-planbox svg'));
  assert(picture.getAttribute("width")&&PlanDrawing.vector(picture).size>500,"vector");
  const png=await PlanDrawing.raster(picture);
  assert(png.type==="image/png"&&png.size>1000,"raster");
  const nativePrint=window.print;
  let planPrinted=false;
  window.print=()=>{planPrinted=!!pick('.wifi-drawing svg');window.dispatchEvent(new Event('afterprint'))};
  pick('[data-drawing="pdf"]').click();
  assert(planPrinted&&!pick('.wifi-drawing'),'printplan');
  let printed=false;
  window.print=()=>{printed=!!pick('.wifi-report svg')&&!!pick('.wifi-report table');window.dispatchEvent(new Event('afterprint'))};
  pick('[data-report]').click(); window.print=nativePrint;
  assert(printed&&!pick('.wifi-report'),'printable');
  pick('.project-host details').open=true;
  pick('[data-pj="save"]').click();
  assert(pick('.pj-list select').options.length,'savedproject');
  pick('[name="tariff"]').value='123';
  const ask=window.confirm;window.confirm=()=>true;
  pick('[data-pj="load"]').click();window.confirm=ask;
  assert(pick('[name="tariff"]').value==='500'&&pick('.flow-result'),'restored');
  pick('[name="area"]').dispatchEvent(new Event('input',{bubbles:true}));
  assert(pick('#nc-json').hidden,'staleexport');
  pick('#nw-import').click();
  assert(pick('#nc-own').open && pick('[data-router-import]') && pick('[data-router-export="xml"]'),'models');
  pick('#nc-own').open=false;
  pick('[data-step="1"]').click();
  window.confirm=()=>true;pick('[data-blank]').click();window.confirm=ask;
  const studio = a => pick('.rs [data-a="'+a+'"]').click();
  assert(pick('.rs[open] .rs-paper').clientHeight>100,'studio');
  studio("trace");
  const modal=pick(".trace-box[open]");
  assert(modal&&modal.querySelector("[data-ok]").disabled,"traceopen");
  const canvas=document.createElement("canvas");canvas.width=800;canvas.height=400;
  canvas.getContext("2d").strokeRect(20,20,740,360);
  const input=modal.querySelector("[type=file]"),dt=new DataTransfer();
  document.body.dataset.stage="upload";
  const bytes=Uint8Array.from(atob(canvas.toDataURL("image/jpeg").split(",")[1]),c=>c.charCodeAt(0));
  dt.items.add(new File([bytes],"test.jpg",{type:"image/jpeg"}));
  input.files=dt.files;await input.onchange({target:input});
  document.body.dataset.stage="preview";
  const preview=modal.querySelector("img");
  assert(preview.src,"filedecode");
  if(!preview.complete)await new Promise((ok,fail)=>{preview.onload=ok;preview.onerror=fail});
  document.body.dataset.stage="calibrate";
  const surface=modal.querySelector("svg"),rect=surface.getBoundingClientRect();
  for(const x of [.25,.75])surface.dispatchEvent(new MouseEvent("click",{clientX:rect.left+x*rect.width,clientY:rect.top+rect.height/2}));
  const known=modal.querySelector("[type=number]");known.value="400";known.dispatchEvent(new Event("input"));
  assert(!modal.querySelector("[data-ok]").disabled&&modal.scrollWidth<=modal.clientWidth+1,"calibration");
  modal.querySelector("[data-ok]").click();
  assert(!pick(".rs-trace").hidden&&pick(".rs-paper").dataset.mode==="draw","traceactive");
  studio("undo");assert(pick(".rs-trace").hidden,"traceundo");
  studio("redo");assert(!pick(".rs-trace").hidden,"traceredo");
  studio("undo");
  document.body.dataset.stage="rooms";
  pick('.rs [data-add="living"]').click();
  const rooms = () => document.querySelectorAll('.rs-paper [data-r]').length;
  const distance=pick('.rs [data-distance]');
  distance.value='185';distance.dispatchEvent(new Event('change',{bubbles:true}));
  studio('x');
  assert(rooms()===2 && pick('.rs [data-field=w]').value==='265','exact-split');
  studio('undo');assert(rooms()===1,'split-undo');
  window.confirm=()=>false;studio('blank');window.confirm=ask;
  assert(rooms()===1,'cancel-replace');
  pick('.rs [data-add="bed"]').click();
  assert(rooms()===2,'pair');
  studio('undo'); assert(rooms()===1,'undo');
  studio('redo'); assert(rooms()===2,'redo');
  assert(pick('.rs').scrollWidth<=innerWidth+1,'studiooverflow');
  const placeItem=type=>{
    pick('.rs [data-place="'+type+'"]').click();
    const target=pick('.rs-paper [data-r="1"] rect'),box=target.getBoundingClientRect();
    target.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,clientX:box.left+box.width/2,clientY:box.top+box.height/2,button:0}));
  };
  placeItem('table');
  assert(pick('.rs-paper [data-object]'),'furniture');
  studio('turn');assert(pick('.rs [data-field=objW]').value==='65','rotated');
  studio('copy');assert(document.querySelectorAll('.rs-paper [data-object]').length===2,'copied');
  studio('del');studio('undo');studio('undo');studio('undo');studio('undo');
  placeItem('lan');
  const layer=pick('.rs [data-layer=sockets]');layer.click();
  assert(!pick('.rs-paper [data-object]'),'layerhidden');layer.click();
  assert(pick('.rs-paper [data-object]'),'layerrestored');
  studio('undo');
  studio('pen');
  const paper=pick('.rs-paper');
  const dot=(u,v)=>{
   const box=pick('.rs-paper [data-r="1"] rect').getBoundingClientRect();
   paper.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,clientX:box.left+box.width*u,clientY:box.top+box.height*v,button:0}));
  };
  dot(0,.7);
  const lengthField=pick('.rs [data-length]');
  lengthField.value='120';
  lengthField.dispatchEvent(new Event('input',{bubbles:true}));
  lengthField.dispatchEvent(new Event('change',{bubbles:true}));
  const direction=pick('.rs [data-direction]');
  direction.value='0,1';
  direction.dispatchEvent(new Event('change',{bubbles:true}));
  assert(pick('.rs [data-length]').value==='120'&&pick('.rs [data-direction]').value==='0,1','wall-input');
  direction.value='1,0';
  direction.dispatchEvent(new Event('change',{bubbles:true}));
  assert(pick('.rs [data-a="apply"]').disabled,'unfinished-wall');
  studio('exact');
  dot(.27,1);
  studio('endwall');
  assert(pick('[data-zone="1"]')&&pick('[data-cut="1"]'),'pencil');
  const beforeShift=+pick('[data-cut="1"]').getAttribute('x1');
  const offsetField=pick('.rs [data-shift]');
  offsetField.value='7';
  offsetField.dispatchEvent(new Event('change',{bubbles:true}));
  assert(pick('.rs [data-shift]').value==='7','shift-input');
  studio('shift');
  assert(+pick('[data-cut="1"]').getAttribute('x1')>beforeShift&&pick('[data-cut="1"]').getAttribute('x1')===pick('[data-cut="0"]').getAttribute('x2'),'corner');
  pick('[data-cut="1"]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
  assert(pick('.rs-actions[open] [data-a="del"]'),'wallmenu');
  pick('.rs-actions [data-a="dismissActions"]').click();
  const changeWall=(key,value)=>{
    const x=pick('.rs-edit [data-field="'+key+'"]');
    x.value=value;x.dispatchEvent(new Event('change',{bubbles:true}));
  };
  changeWall('material','W1');
  changeWall('bearing','1');
  changeWall('thickness','24');
  assert(pick('.rs-edit [data-field="thickness"]').value==='24'&&pick('.rs-edit [data-field="bearing"]').value==='1','wallsettings');
  studio('undo');studio('undo');studio('undo');studio('undo');
  studio('undo');assert(!pick('[data-cut]'),'wallundo');
  studio('templates');
  assert(document.querySelectorAll('.rs-gallery[open] [data-template]').length===5,'templates');
  pick('.rs [data-template="К3"]').click();studio('mirror');window.confirm=()=>true;studio('use');window.confirm=ask;
  assert(rooms()===7,'templatecount');
  studio('net');
  for(const [kind,id] of [['router',1],['switch',2],['ap',3]]){
    studio(kind);
    const target=pick('.rs-paper [data-r="'+id+'"] rect');
    const box=target.getBoundingClientRect();
    target.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,clientX:box.left+box.width/2,clientY:box.top+box.height/2,button:0}));
  }
  assert(document.querySelectorAll('.rs-paper [data-device]').length===3,'network');
  assert(!pick('.rs-net-cable'),'notrouted');
  const configure=(selector,v)=>{
    const el=pick('.rs '+selector);el.value=v;el.dispatchEvent(new Event('change',{bubbles:true}));
  };
  configure('[data-net-field=model]','610');
  assert(pick('.rs [data-net-field=cost]').value==='11690','modelprice');
  configure('[data-net-field=feed]','inject');
  configure('[data-rate=reserve]','15');
  assert(pick('.rs [data-rate=reserve]').value==='15','setting');
  studio('route');studio('orth');
  const bendTarget=pick('.rs-paper [data-r="2"] rect');
  const bounds=bendTarget.getBoundingClientRect();
  bendTarget.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,clientX:bounds.left+15,clientY:bounds.top+15,button:0}));
  studio('finish');
  assert(pick('.rs-net-cable polyline') && pick('[data-bend]'),'manualcable');
  document.body.dataset.stage="wired";
  for(const [kind,id] of [["jack",2],["pc",1]]){
    studio(kind);
    const target=pick('.rs-paper [data-r="'+id+'"] rect'),b=target.getBoundingClientRect();
    target.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,clientX:b.left+b.width*.2,clientY:b.top+b.height*.25,button:0}));
    assert(pick('.rs [data-net-field=uplink]').value===(kind==="pc"?"D4":"D2"),"autolink");
    studio('route');studio('finish');
  }
  assert(pick('.rs-net-jack')&&pick('.rs-net-pc')&&pick('.eng-panel').textContent.includes('Патч-корд'),'patch');
  document.body.dataset.stage="survey";
  studio('measure');studio('measurePoint');dot(.45,.45);
  const reading=pick('.rs-actions [data-rssi]');
  reading.value="50";studio('recordReading');
  assert(pick('.rs-survey [role=alert]').textContent.includes("RSSI"),"badreading");
  reading.value="-63";studio('recordReading');
  assert(pick('.rs-paper [data-sample]')&&pick('.rs-survey table').textContent.includes("-63"),"newreading");
  pick('.rs-survey [data-reading]').click();studio('removeReading');
  assert(!pick('.rs-paper [data-sample]'),"removedreading");
  pick('.rs-actions [data-a="dismissActions"]').click();
  studio('recommend');
  assert(pick('.rs-actions[open] .rs-suggestions').textContent.includes('дБм'),'suggestions');
  pick('.rs-actions [data-a="dismissActions"]').click();
  studio('layers');
  for(const key of ['devices','cables']){
    const input=pick('.rs-actions [data-visible="'+key+'"]');
    input.click();assert(paper.classList.contains('rs-no-'+key),'hide'+key);input.click();
  }
  pick('.rs-actions [data-a="dismissActions"]').click();
  studio('verified');studio('verified');
  studio('coverage');assert(pick('.rs-net-heat path'),'heat');
  assert(pick('.rs').scrollWidth<=innerWidth+1,'netoverflow');
  configure('[data-band]','2,4');
  assert(pick('.rs-net-heat path')&&pick('.rs [data-band]').value==='2,4','band');
  studio('rooms');assert(!pick('.rs-net-heat'),'roomsagain');
  const pcField=pick('[name=dev_pc]');
  pcField.value="";pcField.dispatchEvent(new Event("input",{bubbles:true}));
  studio('apply');
  assert(pcField.value==="1"&&!pick("#plan-clients").hidden,"pcsync");
  document.body.dataset.stage="installer";
  const set=pick('.mk-preview');assert(set&&set.querySelector('svg')&&set.textContent.includes("RJ01"),"installer");
  set.open=true;
  let kitPrinted=false;
  window.print=()=>{kitPrinted=!!pick('.wifi-report .mk-set svg')&&document.querySelectorAll('.wifi-report .mk-set table').length===3;window.dispatchEvent(new Event('afterprint'))};
  pick('[data-install]').click();window.print=nativePrint;
  assert(kitPrinted&&!pick('.wifi-report'),'printkit');set.open=false;
  pick('[data-studio-open]').click();studio('apply');
  assert(pcField.value==="1","pcstable");
  pick('.rs-start [data-reset]').click();
  assert(pcField.value===""&&pick("#plan-clients").hidden,"pcreset");
  pcField.value="1";pcField.dispatchEvent(new Event("change",{bubbles:true}));
  pick('#nc-lay details').open=true;
  pick('.nc-lay-b[data-act="open"]').click();
  assert(pick('.kq-cv svg') && pick('.kq-cv').clientHeight > 120, 'canvas');
  assert(pick('.kq').scrollWidth <= innerWidth+1, 'overflow');
  const count = () => document.querySelectorAll('.kq-rooms [data-act="pick"]').length;
  const before = count();
  assert(before > 0, 'rooms');
  act("pick").click(); act("cut").click();
  const off = pick('.kq-offset');
  off.value = '1.25';
  off.dispatchEvent(new Event('input',{bubbles:true}));
  assert(!act('applyCut').disabled, 'offset');
  act("applyCut").click();
  act("unsel").click();
  assert(count() === before+1, 'partition');
  act('undo').click();
  assert(count() === before, 'undo');
  if (getComputedStyle(act('fold')).display!=='none') {
    const height=pick('.kq-cv').clientHeight;
    act('fold').click();
    assert(pick('.kq-cv').clientHeight>height,'mobile');
  }
  act('done').click();
  const values = VALUES;
  const form = document.getElementById("nc-form");
  for (const [k,v] of Object.entries(values)) {
    const field = form.elements[k];
    field.value = v;
    field.dispatchEvent(new Event("change", {bubbles:true}));
  }
  pick('[data-step="5"]').click();
  document.getElementById("nc-run").click();
  const out = document.getElementById("nc-out");
  const text = out.querySelector(".nc-pv-out")?.textContent || "";
  const rank=[...out.querySelectorAll('summary')].find(t=>t.textContent.includes('Все подходящие варианты'));
  assert(rank&&getComputedStyle(rank,'::before').content==='none'&&parseFloat(getComputedStyle(rank).paddingRight)>=40,'summary');
  const ok = text.includes("EXPECTED") && out.querySelector("svg") &&
    !document.getElementById("nc-json").hidden && !/NaN|undefined/.test(text);
  document.body.dataset.smoke = ok ? "passed" : "failed";
});
</script>
"""
cases = [
    (1350, dict(rooms=2,dev_tv=2), "В-кабель"),
    (390, dict(rooms=3,dev_tv=2,dev_laptop=3,dev_phone=4,dev_iot=10,cable_ok="",pl_mbps=500,pl_cost=2500), "В-PL"),
    (1350, dict(rooms=0,level=3,tariff=1000,air160="",dev_console=0,dev_laptop=1,dev_phone=1,dev_pc=0,dev_iot=2), "5 ГГц: 80 МГц"),
]
with tempfile.TemporaryDirectory() as work:
    root = shutil.copytree(root, Path(work) / "offline")
    # Собираем переносимый HTML только во временной копии.
    scripts = root.parent / "scripts"
    scripts.mkdir()
    shutil.copyfile(Path(__file__).with_name("standalone.py"), scripts / "standalone.py")
    subprocess.run([sys.executable, str(scripts / "standalone.py")], check=True)
    standalone = root.parent / "WiFi_Calculator.html"
    quick = """<script>
    window.addEventListener("load",()=>{
      document.querySelector(".qg-demo")?.click();
      if(document.querySelector(".flow-result .flow-card, .flow-card") &&
         !document.getElementById("nc-json").hidden &&
         !document.querySelector('script[src],link[rel=stylesheet]'))
        document.body.dataset.portable="ok";
    });
    </script>"""
    standalone.write_text(standalone.read_text(encoding="utf-8").replace("</body>",quick+"</body>"),encoding="utf-8")
    portable = subprocess.run([browser, '--headless', '--disable-gpu', '--disable-background-networking',
                               '--virtual-time-budget=5000', '--dump-dom', standalone.as_uri()+'#calculator'],
                              capture_output=True, timeout=45,check=True)
    if b'data-portable="ok"' not in portable.stdout:
        raise SystemExit("Не прошла проверка переносимого HTML в Chrome")
    print("Переносимый HTML — учебный расчёт OK")
    for i, (width, fields, expected) in enumerate(cases):
        started = time.perf_counter()
        script = probe.replace('VALUES', json.dumps(fields)).replace('EXPECTED', expected).replace('VIEWPORT',str(width))
        page = root / ('test-%d.html' % i)
        page.write_text((root/'calculator.html').read_text(encoding='utf-8').replace('</body>',script+'</body>'), encoding='utf-8')
        if width < 500:
            # Chrome ограничивает ширину самого окна 500 px. Внутренний viewport проверяется в iframe.
            relay = """<script>
            new MutationObserver(()=>parent.postMessage({smoke:document.body.dataset.smoke,
              stage:document.body.dataset.stage,issue:document.body.dataset.issue,
              reason:document.body.dataset.reason,viewport:innerWidth},"*"))
              .observe(document.body,{attributes:true});
            </script>"""
            page.write_text(page.read_text(encoding="utf-8").replace("</body>",relay+"</body>"),encoding="utf-8")
            wrapper = root / ('mobile-%d.html' % i)
            wrapper.write_text("""<!doctype html><body style="margin:0">
              <script>window.onmessage=e=>{
                if(e.source!==document.querySelector("iframe").contentWindow)return;
                for(const k of ["stage","issue","reason","viewport","smoke"])
                  if(e.data[k])document.body.dataset[k]=e.data[k];
              }</script>
              <iframe style="border:0" width="%d" height="844" src="%s"></iframe>
              </body>""" % (width,page.name),encoding="utf-8")
            page = wrapper
        result = subprocess.run([browser, '--headless', '--disable-gpu', '--disable-background-networking',
                                 '--window-size=%d,900' % width, '--virtual-time-budget=5000', '--dump-dom', page.as_uri()],
                                capture_output=True, timeout=45)
        if result.returncode or b'data-smoke="passed"' not in result.stdout:
            print(result.stderr.decode(errors='replace')[-700:])
            import re
            print(re.findall(rb'data-(?:stage|reason|issue)="[^"]+"',result.stdout)[:8])
            raise SystemExit(f'Проверка Chrome не прошла для {expected}, ширина {width}')
        actual = re.search(rb'data-viewport="(\d+)"', result.stdout)
        print(f'Chrome, {width}px — {expected} OK, viewport {int(actual[1])}px, {time.perf_counter()-started:.2f} с')
