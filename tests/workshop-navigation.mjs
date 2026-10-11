import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
const js=await fs.readFile(new URL('../public/experience.js',import.meta.url),'utf8');
const css=await fs.readFile(new URL('../public/styles.css',import.meta.url),'utf8');
const start=js.indexOf('function eventNav()'),end=js.indexOf('function welcomePage()');
assert.ok(start>0&&end>start);
let focused=false;const attrs={'aria-expanded':'false'},classes=new Set();
const menu={getAttribute:k=>attrs[k],setAttribute:(k,v)=>attrs[k]=v,focus:()=>focused=true,textContent:'Menu'};
const nav={classList:{toggle:(key,on)=>on?classes.add(key):classes.delete(key)}};
const context=vm.createContext({view:'welcome',$:s=>s==='#nav-toggle'?menu:s==='.side-nav'?nav:null});
vm.runInContext(js.slice(start,end),context);
const run=s=>vm.runInContext(s,context);
const routes=['welcome','audiences','lead-sources','templates','agent-knowledge','website','leads','agenda','attendees','resources'];
for(const route of routes){context.view=route;const html=run('eventNav()'),navs=[...html.matchAll(/<nav\b[^>]*>([\s\S]*?)<\/nav>/g)];assert.equal(navs.length,2);assert.deepEqual([...navs[0][1].matchAll(/href="#([^"]+)"/g)].map(x=>x[1]),routes.slice(0,7));assert.deepEqual([...navs[0][1].matchAll(/<span>(\d+)<\/span>/g)].map(x=>x[1]),['00','01','02','03','04','05','06']);assert.deepEqual([...navs[1][1].matchAll(/href="#([^"]+)"/g)].map(x=>x[1]),routes.slice(7));assert.doesNotMatch(navs[1][1],/<span>\d+<\/span>/);assert.equal([...html.matchAll(/aria-current="page"/g)].length,1);assert.match(html,new RegExp('href="#'+route+'" aria-current="page"'));assert.ok(html.indexOf('side-utility-group')<html.indexOf('Build with purpose.'));}
context.view='persona';assert.match(run('eventNav()'),/href="#audiences" aria-current="page"/);
run('bindMobileNavigation()');menu.onclick();assert.equal(attrs['aria-expanded'],'true');assert.equal(menu.textContent,'Close menu');assert.equal(classes.has('is-open'),true);let prevented=false;nav.onkeydown({key:'Escape',preventDefault:()=>prevented=true});assert.equal(attrs['aria-expanded'],'false');assert.equal(menu.textContent,'Menu');assert.ok(focused&&prevented);menu.onclick();menu.onclick();assert.equal(attrs['aria-expanded'],'false');assert.equal(classes.has('is-open'),false);
assert.match(css,/\.side-utilities\{border-top:1px solid #4b789d/);assert.match(css,/\.nav-toggle,\.side-links a\{min-height:44px/);assert.match(css,/\.side-nav\.is-open \.side-body\{display:block;overscroll-behavior:contain/);assert.match(css,/\.website-modal-close\{width:44px;height:44px/);assert.match(css,/@media\(min-width:651px\) and \(max-width:850px\)\{\.website-calculator-layout\{grid-template-columns:1fr/);
console.log(JSON.stringify({routes:10,workshopSteps:7,utilityLinks:3,unnumberedUtilities:true,activeRouteAndPersona:true,mobileOpenCloseEscape:true,menuFocusRestored:true,phoneControls44px:true,calculatorTabletSingleColumn:true,renderedQa:false}));
