'use strict';
const fs=require('node:fs');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'..','app.js'),'utf8');
function extract(name){
  const start=source.indexOf(`  function ${name}(`);
  assert.ok(start>=0,`Function ${name} exists`);
  let i=source.indexOf('{',start),depth=1;
  for(i++;depth;i++){if(source[i]==='{')depth++;if(source[i]==='}')depth--;}
  return source.slice(start,i);
}
function classes(){const values=new Set();return {toggle(k,on){if(on)values.add(k);else values.delete(k);},remove(k){values.delete(k);},contains:k=>values.has(k)};}
function control(){return {attrs:{},focusCount:0,isConnected:true,setAttribute(k,v){this.attrs[k]=v;},removeAttribute(k){delete this.attrs[k];},focus(){this.focusCount++;},closest(){return null;},getClientRects(){return [{}];}};}
const sidebar=control(),toggle=control(),main=control(),app=control(),exit=control(),overlay={hidden:true};
sidebar.classList=classes();sidebar.querySelector=()=>exit;
const props={};
const context={window:{innerWidth:360,innerHeight:800,visualViewport:{height:800,offsetTop:0,scale:1}},document:{activeElement:{matches:()=>false},documentElement:{style:{setProperty:(k,v)=>props[k]=v}},body:{classList:classes()},getElementById:k=>({sidebar,'sidebar-overlay':overlay,app}[k]||null),querySelector:s=>s==='.main'?main:toggle},currentModal:null,modalReturnFocusV209:null};
vm.createContext(context);
vm.runInContext(['updateVisualViewportV202','setMobileMenuV209','trapFocusV209','closeModal'].map(extract).join('\n'),context);
let passed=0;
function test(name,fn){fn();passed++;console.log('PASS - '+name);}
test('normal viewport has no keyboard state',()=>{context.updateVisualViewportV202();assert.equal(props['--ar7-visible-height-v202'],'800px');assert.equal(context.document.body.classList.contains('keyboard-open-v202'),false);});
test('focused field with reduced viewport detects keyboard',()=>{context.document.activeElement={matches:()=>true};context.window.visualViewport.height=450;context.updateVisualViewportV202();assert.equal(context.document.body.classList.contains('keyboard-open-v202'),true);});
test('pinch zoom does not resize a modal or report a new keyboard',()=>{context.window.visualViewport.scale=2;context.window.visualViewport.height=225;context.updateVisualViewportV202();assert.equal(props['--ar7-visible-height-v202'],'450px');});
test('zoom with viewport offset also leaves layout unchanged',()=>{context.window.visualViewport.offsetTop=110;context.updateVisualViewportV202();assert.equal(props['--ar7-visible-height-v202'],'450px');});
test('zoom out restores useful height and clears keyboard',()=>{context.window.visualViewport={height:800,offsetTop:0,scale:1};context.updateVisualViewportV202();assert.equal(props['--ar7-visible-height-v202'],'800px');assert.equal(context.document.body.classList.contains('keyboard-open-v202'),false);});
test('reduced viewport without editing does not mark keyboard open',()=>{context.document.activeElement={matches:()=>false};context.window.visualViewport.height=500;context.updateVisualViewportV202();assert.equal(context.document.body.classList.contains('keyboard-open-v202'),false);});
test('opening mobile navigation locks background and exposes explicit exit',()=>{context.setMobileMenuV209(true);assert.equal(sidebar.classList.contains('open'),true);assert.equal(overlay.hidden,false);assert.equal(toggle.attrs['aria-expanded'],'true');assert.equal(main.attrs.inert,'');assert.equal(exit.focusCount,1);assert.equal(context.document.body.classList.contains('navigation-open-v209'),true);});
test('closing navigation restores trigger and removes background lock',()=>{context.setMobileMenuV209(false);assert.equal(sidebar.classList.contains('open'),false);assert.equal(overlay.hidden,true);assert.equal(toggle.attrs['aria-label'],'Abrir menu');assert.equal(main.attrs.inert,undefined);assert.equal(toggle.focusCount,1);assert.equal(context.document.body.classList.contains('navigation-open-v209'),false);});
test('navigation link can close without shifting focus to old trigger',()=>{context.setMobileMenuV209(true);context.setMobileMenuV209(false,false);assert.equal(toggle.focusCount,1);});
test('closed offscreen menu is excluded from keyboard navigation',()=>{assert.equal(sidebar.attrs.inert,'');});
test('desktop navigation remains interactive',()=>{context.window.innerWidth=1440;context.setMobileMenuV209(false,false);assert.equal(sidebar.attrs.inert,undefined);context.window.innerWidth=360;});
const first=control(),last=control(),outside=control();const root={querySelectorAll:()=>[first,last],contains:el=>[first,last].includes(el)};
function key(active,shiftKey=false){context.document.activeElement=active;const event={key:'Tab',shiftKey,preventDefault(){this.prevented=true;}};context.trapFocusV209(event,root);return event;}
test('Tab wraps from last control to first',()=>{assert.equal(key(last).prevented,true);assert.equal(first.focusCount,1);});
test('Shift+Tab wraps from first control to last',()=>{assert.equal(key(first,true).prevented,true);assert.equal(last.focusCount,1);});
test('focus outside an open dialog returns inside',()=>{assert.equal(key(outside).prevented,true);assert.equal(first.focusCount,2);});
test('ordinary Tab between controls keeps native behavior',()=>{assert.equal(key(first).prevented,undefined);});
test('closing dialog removes inert and restores its connected opener',()=>{let removed=false;context.currentModal={remove(){removed=true;}};context.modalReturnFocusV209=outside;app.attrs.inert='';context.closeModal();assert.equal(removed,true);assert.equal(app.attrs.inert,undefined);assert.equal(outside.focusCount,1);assert.equal(context.currentModal,null);});
test('replacing a dialog does not focus its old opener',()=>{context.modalReturnFocusV209=outside;context.closeModal(false);assert.equal(outside.focusCount,1);});
console.log(`\n${passed}/${passed} mobile interaction regressions passed.`);
require('./workflow-mobile-audit');
