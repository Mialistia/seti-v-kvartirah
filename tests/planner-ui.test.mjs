// Проверяем реальные обработчики и состояние редактора с минимальной заменой DOM.
// Вёрстку при этом не проверяем, для неё используется scripts/browser_smoke.py.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const read = path => readFileSync(new URL('../docs/assets/' + path, import.meta.url),'utf8');

function setup() {
  let dialog;
  const make = () => {
    const children = new Map(), events = {}, attr = new Map();
    return {
      events, dataset:{}, clientWidth:820, clientHeight:620, scrollTop:0, focus(){}, remove(){},
      classList:{toggle(){},add(){},remove(){}}, insertAdjacentHTML(){}, contains(){return true;},
      setAttribute(k,v){attr.set(k,v);},removeAttribute(k){attr.delete(k);},hasAttribute(k){return attr.has(k);},
      addEventListener(name,fn){(events[name]??=[]).push(fn);},
      querySelectorAll(){return [];},
      querySelector(s){
        if(!children.has(s)) children.set(s,make());
        return children.get(s);
      },
      getScreenCTM(){return {inverse(){return {};}};},
      createSVGPoint(){return {matrixTransform(){return this;}};}
    };
  };
  const ctx=vm.createContext({console,structuredClone,addEventListener(){}});
  ctx.window=ctx;
  const load = name=>vm.runInContext(read('js/'+name+'.js'),ctx,{filename:name+'.js'});
  for(const name of ['engine','glossary','plan','layout']) load(name);
  ctx.document={body:{children:[],appendChild(el){dialog=el;}},createElement:make,documentElement:make()};
  for(const name of ['layout-ui','layout-img','layout-tools','layout-network']) load(name);
  const plans=JSON.parse(read('data/plans.json'));
  const eng=ctx.NetEngine.create({plans,catalog:{items:[]}});
  const form=make(), host=make();
  form.elements=Object.fromEntries(['area','cls','rooms','constr','L_W1'].map(n=>[n,{value:n==='rooms'?'2':''}]));
  const editor=ctx.NetLayout.mount(host,{plans,form,eng});
  editor.open();
  const state=editor.state();
  const emit=(event,target,extra={})=>dialog.events[event].forEach(fn=>fn({target,preventDefault(){},...extra}));
  const click=(act,data={})=>emit('click',{dataset:{act,...data},closest(){return this;}});
  const pointer=(type,x,y)=>emit('pointer'+type,{closest(){return this;}},{clientX:x*100,clientY:y*100,pointerId:1,button:0});
  return {state,editor,click,emit,dialog,pointer};
}

test('Прямой вход, предпросмотр, точный отступ, отмена и повтор',()=>{
  const {state:s,editor,click,emit,dialog}=setup();
  assert.equal(s.view,'edit');
  assert.equal(s.pl.cls,'К3');
  assert.equal(editor.value(),null);
  const orig=JSON.stringify(s.pl);
  click('pick',{ri:'0'});click('cut');
  assert.ok(s.cut,s.knote);
  const field=dialog.querySelector('.kq-offset');
  field.matches=q=>q==='.kq-offset';
  field.value='-5';emit('input',field);
  assert.ok(field.hasAttribute('aria-invalid'));
  field.value='1.25';emit('input',field);
  assert.equal(s.cut.preview.at,1.25);
  assert.equal(JSON.stringify(s.pl),orig);
  click('applyCut');
  assert.equal(s.hist.length,1,s.knote);
  const changed=JSON.stringify(s.pl);
  assert.notEqual(changed,orig);
  click('undo');assert.equal(JSON.stringify(s.pl),orig);
  click('redo');assert.equal(JSON.stringify(s.pl),changed);
  click('cut');click('cancelCut');assert.equal(JSON.stringify(s.pl),changed);
  assert.equal(editor.errors().length,0);
});
test('Стена по касанию и перетаскивание, инструменты и мобильные свойства',()=>{
  const {state:s,click,dialog,pointer}=setup();
  click('restart');
  dialog.querySelector('.kq-nw').value='8';
  dialog.querySelector('.kq-nside').value='низ';
  click('create');
  assert.equal(s.pl.rooms.length,1,s.knote);
  click('tool',{t:'wall'});
  pointer('down',3,2);pointer('up',3,2);
  assert.equal(s.cut.preview.at,3);
  click('applyCut');
  assert.equal(s.pl.rooms.length,2,s.knote);
  click('tool',{t:'select'});
  pointer('down',3,1);pointer('move',3.5,1);pointer('up',3.5,1);
  assert.equal(s.pl.rooms[0][2][0][2],3.5,s.knote);
  click('undo');assert.equal(s.pl.rooms[0][2][0][2],3);
  click('tool',{t:'window'});pointer('down',2,0);pointer('up',2,0);
  assert.equal(s.pl.windows.length,1,s.knote);
  click('tool',{t:'select'});pointer('down',2,0);pointer('up',2,0);
  assert.equal(s.sel.k,'window');
  click('tool',{t:'door'});assert.equal(s.openTool,'door');
  click('tool',{t:'net'});assert.equal(s.tab,'net');
  assert.match(dialog.querySelector('.kq-side').innerHTML,/Сетевое оборудование/);
  click('fold');assert.equal(s.folded,true);
  click('tool',{t:'room'});assert.ok(s.draw && !s.folded);
});
