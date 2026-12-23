"""После build.py --offline собрать один переносимый HTML без сервера."""
import base64
import re
from pathlib import Path

root = Path(__file__).resolve().parents[1]
src = root / 'offline'
out = root / 'WiFi_Calculator.html'
pages = {'index':'Главная','calculator':'Калькулятор','oborudovanie':'Каталог',
         'practice':'Практикум','chek-list':'Чек-лист','klassifikaciya':'Классы квартир','algoritm':'Алгоритм',
         'router-format':'JSON и XML','o-proekte':'О проекте'}
def read(path):
    return (src/path).read_text(encoding="utf-8")
def data(path,mime):
    return 'data:'+mime+';base64,'+base64.b64encode((src/path).read_bytes()).decode()
calc=read("calculator.html")
styles=re.findall(r'<link rel="stylesheet" href="(assets/[^"]+)"',calc)
css="\n".join(read(path) for path in styles)
css=re.sub(r'/\*# sourceMappingURL=.*?\*/','',css)
css+="""
#nw-shell{background:#123d3e;color:white;display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:4px;padding:12px}
#nw-shell a,#nw-shell button{display:inline-flex;color:white;padding:8px 11px;font:550 14px system-ui;border-radius:8px;cursor:pointer}
#nw-shell a:hover,#nw-shell a[aria-current]{background:#d4f4e9;color:#154840}
#nw-shell button{border:1px solid #ffffff60}
.md-main article[data-page]{max-width:1070px;margin:32px auto;padding:0 18px}
.md-main article[hidden]{display:none!important}
@media print{#nw-shell{display:none}}
"""
header=''.join(f'<a href="#{key}">{text}</a>' for key,text in pages.items() if key!="router-format")
header=header.replace('<a href="#oborudovanie">','<a href="#planner">Планировщик</a><a href="#oborudovanie">')
html='''<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Сети в квартирах</title><style>'''+css+'''</style></head>
<body data-md-color-scheme="default" data-md-color-primary="indigo" data-md-color-accent="indigo"><nav id="nw-shell">'''+header+'''<button type="button" id="theme">Тёмная тема</button></nav><main class="md-main">'''
def anchor(match):
    page,fragment=match.groups()
    return 'href="#'+(fragment if fragment and page=="calculator" else page+'-'+fragment if fragment else page)+'"'
for key in pages:
    body=read(key+".html").split('<article class="md-content__inner md-typeset">',1)[1].split('</article>',1)[0]
    body=re.sub(r'<script src="[^"]+"></script>|<link rel="stylesheet" href="[^"]+">','',body)
    if key!="calculator":
        body=re.sub(r'(\bid="|href="#)([^"]+)"',lambda m:m[1]+key+'-'+m[2]+'"',body)
    body=re.sub(r'href="([a-z-]+)\.html(?:#([^"]+))?"',anchor,body)
    body=body.replace('src="assets/apartment.svg"','src="'+data("assets/apartment.svg","image/svg+xml")+'"')
    for ext in ['json','xml']:
        name='routers.'+ext
        body=body.replace('href="assets/examples/'+name+'"','download="'+name+'" href="'+data("assets/examples/"+name,"application/"+ext)+'"')
    hide="" if key=="index" else " hidden"
    html+=f'<article class="md-content__inner md-typeset" data-page="{key}" id="{key}"{hide}>{body}</article>'
html+='''</main><script>
(function(){
const sections=[...document.querySelectorAll("article[data-page]")];
function show(){
 const anchor=document.getElementById(decodeURIComponent(location.hash.slice(1)));
 const next=anchor?.closest("article[data-page]")||sections[0];
 const entering=next.hidden;
 for(const el of sections)el.hidden=el!==next;
 for(const a of document.querySelectorAll("#nw-shell a")){
  if(a.hash===(location.hash==="#planner"?"#planner":"#"+next.id))a.setAttribute("aria-current","page");
  else a.removeAttribute("aria-current");
 }
 if(entering||!anchor||anchor===next)window.scrollTo(0,0);
 if(anchor&&anchor!==next)anchor.scrollIntoView();
 if(entering){window.dispatchEvent(new Event("resize"));if(next.id==="calculator")document.dispatchEvent(new Event("nw-enter"))}
}
window.addEventListener("hashchange",show);show();
document.getElementById("theme").onclick=function(){
 const dark=document.body.dataset.mdColorScheme!=="slate";
 document.body.dataset.mdColorScheme=dark?"slate":"default";this.textContent=dark?"Светлая тема":"Тёмная тема";
};
})();
</script>'''
for path in re.findall(r'<script src="(assets/js/[^"]+)"',calc):
    js=read(path)
    assert '</script>' not in js
    html+='\n<script>\n'+js+'\n</script>'
out.write_text(html+'</body></html>',encoding='utf-8')
print(out.name,out.stat().st_size)

