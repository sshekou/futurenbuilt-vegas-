import assert from 'node:assert/strict';import fs from 'node:fs/promises';import vm from 'node:vm';
const ui=await fs.readFile(new URL('../public/leads.js',import.meta.url),'utf8');
const leadSources=await fs.readFile(new URL('../public/lead-sources.js',import.meta.url),'utf8');
function makeVisitor(width){let activeElement=null;const listeners=new Map(),timers=new Map();let timerId=0;class Element{constructor(tag,attrs={}){this.tagName=tag;this.attrs={...attrs};this.children=[];this.parentNode=null;this.value=attrs.value||'';this.name=attrs.name||'';this.open=false;this.scrollTop=0;this._html='';this.textContent='';this.className=attrs.class||'';this.style={};this.clientWidth=width;this.scrollWidth=850;const classes=new Set(this.className.split(/\s+/).filter(Boolean));this.classList={add:x=>classes.add(x),remove:x=>classes.delete(x),contains:x=>classes.has(x),toggle:(x,on)=>on?classes.add(x):classes.delete(x)};this.elements={namedItem:n=>this.querySelectorAll('[name]').find(x=>x.name===n)};}
 get id(){return this.attrs.id||''}get dataset(){const result={};for(const [k,v]of Object.entries(this.attrs))if(k.startsWith('data-'))result[k.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]=v;return result;}set innerHTML(html){this._html=html;this.children=[];const stack=[this];for(const m of html.matchAll(/<\/?[a-zA-Z][^>]*>/g)){const t=m[0];if(t.startsWith('</')){const tag=t.match(/^<\/([^ >]+)/)[1];for(let i=stack.length-1;i>0;i--)if(stack[i].tagName===tag){stack.length=i;break;}continue;}const tag=t.match(/^<([^ >]+)/)[1],attrs={};for(const a of t.matchAll(/([\w:-]+)="([^"]*)"/g))attrs[a[1]]=a[2];if(/\sopen(?:\s|>)/.test(t))attrs.open='';const node=new Element(tag,attrs);node.open=Object.hasOwn(attrs,'open');stack.at(-1).append(node);if(!/\/$/.test(tag)&&!t.endsWith('/>')&&!['input','img','br','meta','link','hr'].includes(tag))stack.push(node);}}get innerHTML(){return this._html;}
 append(node){if(node.parentNode){const old=node.parentNode.children;old.splice(old.indexOf(node),1);}this.children.push(node);node.parentNode=this;}insertAdjacentElement(where,node){assert.equal(where,'afterend');if(node.parentNode){const old=node.parentNode.children;old.splice(old.indexOf(node),1);}const p=this.parentNode;node.parentNode=p;p.children.splice(p.children.indexOf(this)+1,0,node);}
 hasAttribute(k){return Object.hasOwn(this.attrs,k);}addEventListener(type,fn){this['on'+type]=fn;}scrollTo(options){this.lastScroll=options;}matches(selector){if(selector.startsWith('#'))return this.id===selector.slice(1);if(selector.startsWith('.'))return this.className.split(/\s+/).includes(selector.slice(1));if(selector.startsWith('[')){return [...selector.matchAll(/\[([^=\]]+)(?:=["']?([^\]"']+)["']?)?\]/g)].every(([,k,v])=>Object.hasOwn(this.attrs,k)&&(v===undefined||this.attrs[k]===v));}return this.tagName===selector;}
 querySelectorAll(selector){if(selector.includes(','))return [...new Set(selector.split(',').flatMap(s=>this.querySelectorAll(s)))];const found=[];for(const n of this.children){if(n.matches(selector))found.push(n);found.push(...n.querySelectorAll(selector));}return found;}querySelector(selector){return this.querySelectorAll(selector)[0]||null;}closest(selector){for(let n=this;n;n=n.parentNode)if(n.matches(selector))return n;return null;}setAttribute(k,v){this.attrs[k]=String(v);}getAttribute(k){return this.attrs[k]??null;}focus(){activeElement=this;}scrollIntoView(){this.scrolled=true;}showModal(){assert.equal(this.open,false);this.open=true;}close(){this.open=false;this.onclose?.();}getBoundingClientRect(){return {left:0,right:850,top:0,bottom:800,width:850};}}
 const body=new Element('body'),root=new Element('main');body.append(root);const document={body,hidden:false,getElementById:id=>body.querySelector('#'+id),querySelectorAll:s=>body.querySelectorAll(s),querySelector:s=>body.querySelector(s),addEventListener(type,fn){listeners.set('document:'+type,new Set([fn]));},get activeElement(){return activeElement;}};
 const context=vm.createContext({console,document,innerWidth:width,Intl,URL,Math,Number,personaDetails:[{name:"Moving to another home"},{name:"A home that has not sold"},{name:"Inherited home"},{name:"Tired of self-managing"},{name:"Changing manager"},{name:"Life events"}],matchMedia:()=>({matches:width===390}),setTimeout:fn=>{timers.set(++timerId,fn);return timerId;},clearTimeout:id=>timers.delete(id),escapeHtml:v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;'),websiteUiIcon:id=>`<svg data-icon="${id}" aria-hidden="true"></svg>`,fetch(){throw Error('Wireframes and calculators must not send network requests')},localStorage:{setItem(){throw Error('No shared or durable demo state')},getItem(){throw Error('No stored demo state')}},addEventListener(type,fn){if(!listeners.has(type))listeners.set(type,new Set());listeners.get(type).add(fn);},removeEventListener(type,fn){listeners.get(type)?.delete(fn);}});context.window=context;vm.runInContext(leadSources,context,{filename:'lead-sources.js'});vm.runInContext(ui,context,{filename:'leads.js'});assert.equal(vm.runInContext('leadPanel',context),'playbooks');const run=code=>vm.runInContext(code,context);root.innerHTML=run("leadsPage()");run("bindLeads()");return {context,root,document,listeners,run,timers,tick(){const [id,fn]=timers.entries().next().value||[];if(fn){timers.delete(id);fn();}}};}


let checks=0;
for(const width of [1440,390]){
 const v=makeVisitor(width);
 for(const route of ['passive','active']){
  v.run(`selectLeadRoute('${route}')`);
  const sequence=JSON.parse(v.run('JSON.stringify(leadSequence())'));
  assert.deepEqual(sequence,route==='passive'?[0,1,2,3,6,7,8,9,10]:[0,4,5,6,7,8,9,10]);
  v.run('playLeadJourney()');
  for(const stage of sequence.slice(1)){v.tick();assert.equal(v.run('leadJourney.stage'),stage);checks++;}
  assert.equal(v.run('leadJourney.playing'),false);assert.equal(v.timers.size,0);
 }
 for(let i=0;i<11;i++){
  v.document.getElementById('journey-node-'+i).onclick();
  assert.equal(v.document.getElementById('lead-detail-dialog').open,true);
  assert.equal(v.document.activeElement.id,'lead-detail-title');
  assert.match(v.document.getElementById('lead-detail-dialog').innerHTML,/Illustrative workflow view/);
  v.document.getElementById('lead-detail-close').onclick();
  assert.equal(v.document.activeElement.id,'journey-node-'+i);checks++;
 }
 v.run("showLeadDetail(3,'journey-node-3')");v.document.getElementById('lead-detail-next').onclick();assert.equal(v.run('leadJourney.stage'),6);v.document.getElementById('lead-detail-back').onclick();assert.equal(v.run('leadJourney.stage'),3);v.run('closeLeadDetail()');
 v.run('setLeadStage(0);playLeadJourney()');v.tick();v.run('playLeadJourney()');assert.equal(v.timers.size,0);v.document.getElementById('lead-replay').onclick();assert.equal(v.run('leadJourney.stage'),0);v.run('stopLeadJourney()');
 v.run("openLeadCma('lead-open-cma')");for(let i=0;i<5;i++){v.run(`setCmaStep(${i},true)`);assert.equal(v.run('leadCmaStep'),i);}v.document.getElementById('lead-cma-dialog').close();assert.equal(v.document.activeElement.id,'lead-open-cma');
 v.run("showLeadDetail(0,'journey-node-0')");for(const fn of v.listeners.get('hashchange'))fn();assert.equal(v.document.getElementById('lead-detail-dialog').open,false);
 v.run('playLeadJourney()');v.document.hidden=true;for(const fn of v.listeners.get('document:visibilitychange'))fn();assert.equal(v.timers.size,0);
}
assert.doesNotMatch(ui,/\b(fetch|XMLHttpRequest|localStorage|sendBeacon)\s*\(/);
const a=makeVisitor(390),b=makeVisitor(390);a.run("selectLeadRoute('active')");assert.equal(b.run('leadJourney.route'),'passive');
console.log(JSON.stringify({sharedScriptScope:true,stageChecks:checks,passiveAndActivePaths:true,elevenDrilldowns:true,focusRestoration:true,laneAwareBackNext:true,playPauseReplay:true,cmaFiveSteps:true,navigationCleanup:true,visitorIsolation:true,renderedQa:false}));
