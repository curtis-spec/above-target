/* Above Target — app logic. Everything is stored on this device (localStorage + IndexedDB). */
(function(){
'use strict';
var $=function(s,r){return (r||document).querySelector(s);};
var $$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s));};
function esc(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
function shuffle(a){a=a.slice();for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1));var t=a[i];a[i]=a[j];a[j]=t;}return a;}
function todayStr(){var d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function fmtDate(s){try{return new Date(s).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'});}catch(e){return s;}}
function uid(){return Date.now().toString(36)+Math.random().toString(36).slice(2,7);}

/* ---------------- storage ---------------- */
var KEY='above-target:v1';
var S;
function blank(){return {profile:{name:'',examDate:'',hoursPerWeek:8,onboarded:false},theme:'auto',attempts:[],imports:[],log:[],flash:{},planDone:{},created:new Date().toISOString()};}
function load(){try{var raw=localStorage.getItem(KEY);S=raw?JSON.parse(raw):blank();}catch(e){S=blank();}var b=blank();for(var k in b){if(!(k in S))S[k]=b[k];}}
var saveWarned=false;
function save(){try{localStorage.setItem(KEY,JSON.stringify(S));}catch(e){if(!saveWarned){saveWarned=true;toast('This preview can’t save progress. Open the app in a browser to keep your progress.');}}}

/* IndexedDB for the personal library */
var DB=null;
function db(){return new Promise(function(res,rej){if(DB)return res(DB);if(!('indexedDB' in window))return rej(new Error('IndexedDB unavailable'));var r=indexedDB.open('above-target-library',1);r.onupgradeneeded=function(){r.result.createObjectStore('files',{keyPath:'id'});};r.onsuccess=function(){DB=r.result;res(DB);};r.onerror=function(){rej(r.error);};});}
function tx(mode,fn){return db().then(function(d){return new Promise(function(res,rej){var t=d.transaction('files',mode);var st=t.objectStore('files');var out=fn(st);t.oncomplete=function(){res(out&&out.result!==undefined?out.result:out);};t.onerror=function(){rej(t.error);};});});}
function libAll(){return tx('readonly',function(st){return st.getAll();}).then(function(r){return (r||[]).sort(function(a,b){return b.added.localeCompare(a.added);});});}
function libPut(rec){return tx('readwrite',function(st){st.put(rec);});}
function libDel(id){return tx('readwrite',function(st){st.delete(id);});}
function libGet(id){return tx('readonly',function(st){return st.get(id);});}

/* ---------------- questions ---------------- */
function materialize(q){if(!q.__gen)return q;var b=q.__gen();return {id:q.id+'-'+uid(),base:q.id,domain:q.domain,task:q.task,type:q.type,patterns:q.patterns,mnemonic:q.mnemonic,prompt:b.prompt,choices:b.choices,correct:b.correct,explain:b.explain};}
function withVariant(q){if(q.variants&&q.variants.length&&Math.random()<.5){var v=q.variants[Math.floor(Math.random()*q.variants.length)];return {id:q.id,domain:q.domain,task:q.task,type:q.type,patterns:q.patterns,mnemonic:q.mnemonic,prompt:v.prompt,choices:v.choices,correct:v.correct,explain:v.explain};}return q;}
function shuffleChoices(q){var idx=shuffle(q.choices.map(function(_,i){return i;}));var o={};for(var k in q)o[k]=q[k];o.choices=idx.map(function(i){return q.choices[i];});o.correct=idx.indexOf(q.correct);return o;}
function byDomain(d){return QUESTIONS.filter(function(q){return q.domain===d;});}
function taskNo(q){var tasks=ECO_TASKS[q.domain]||[];var m=String(q.task||'').match(/Task (\d+)/);return m?parseInt(m[1],10):0;}

/* ---------------- coaching ---------------- */
function rungOf(text){
 if(window.BANK_RUNG&&BANK_RUNG[text]!==undefined)return BANK_RUNG[text];
 var s=String(text||'').toLowerCase();
 if(/\b(ignore|do nothing|take no (further )?action|wait (to see|until)|let (it|them|the team) (play|sort|handle|pass)|say nothing|leave it alone|push the ambiguity aside|proceed as planned)/.test(s))return -1;
 if(/escalat|notify the sponsor|inform the sponsor|to the sponsor|ask (the )?(sponsor|hr|pmo|management|leadership)|to (hr|legal|management|leadership)|management and (the )?legal|forward the recommendation/.test(s))return 3;
 if(/^(document|record|log|note|update the (plan|schedule|baseline|register|log|lessons)|add (it|them|this) to the|file )/.test(s)||/\b(document the|log it|record the|in the issue log|in the project files)\b/.test(s))return 4;
 if(/understand|analy[sz]e|assess|review|investigate|gather|meet (with|privately)|check (the|with)|evaluate|find out|identify|clarify|confirm|root cause|conversation/.test(s))return 0;
 if(/facilitat|collaborat|bring .* together|coach|consult|engage|discuss|negotiat|align|work with|support (the|them)|empower|convene/.test(s))return 1;
 return 2;
}
function signalOf(p){p=String(p||'');
 if(/\bEXCEPT\b/.test(p)||/\bNOT\b/.test(p))return 'EXCEPT / NOT';
 if(/\bFIRST\b/.test(p))return 'FIRST';
 if(/\bNEXT\b/.test(p)||/do next\b/i.test(p))return 'NEXT';
 if(/\bLEAST\b/i.test(p))return 'LEAST likely';
 if(/\bMOST\b/.test(p)||/most (likely|appropriate|effective|preferred|accurate)/i.test(p))return 'MOST likely';
 if(/\bBEST\b/.test(p)||/best (approach|response|fits|way|reflects)/i.test(p))return 'BEST';
 return '';}
function coachFor(q){var c=null;(q.patterns||[]).some(function(p){if(PATTERN_COACH[p]){c=PATTERN_COACH[p];return true;}return false;});return c;}
/* ---------------- scoring ---------------- */
function col(c){return /^#[0-9a-fA-F]{3,8}$/.test(String(c))?c:'#888888';}
function bandOf(p){if(p==null)return null;return p>=BAND_CUTS.above?'Above Target':p>=BAND_CUTS.target?'Target':p>=BAND_CUTS.below?'Below Target':'Needs Improvement';}
function donut(sc){
 var cx=210,cy=130,r=100,a0=-Math.PI/2,g='';
 ['people','process','be'].forEach(function(k){var w=DOMAINS[k].weight/100,a1=a0+w*2*Math.PI,large=w>.5?1:0;
  var d=sc.dom[k],b=d&&d.t?bandOf(Math.round(d.c/d.t*100)):null,col=b?BAND_COLORS[b]:'#cfcfd6';
  var x0=cx+r*Math.cos(a0),y0=cy+r*Math.sin(a0),x1=cx+r*Math.cos(a1),y1=cy+r*Math.sin(a1);
  g+='<path d="M'+cx+','+cy+' L'+x0.toFixed(1)+','+y0.toFixed(1)+' A'+r+','+r+' 0 '+large+' 1 '+x1.toFixed(1)+','+y1.toFixed(1)+' Z" fill="'+col+'" stroke="var(--surface)" stroke-width="3"/>';
  var am=(a0+a1)/2,lx=cx+(r+22)*Math.cos(am),ly=cy+(r+22)*Math.sin(am);
  g+='<text x="'+lx.toFixed(0)+'" y="'+ly.toFixed(0)+'" text-anchor="'+(Math.cos(am)>0.2?'start':Math.cos(am)<-0.2?'end':'middle')+'" class="dl">'+(DOMAINS[k].short||DOMAINS[k].label)+' '+DOMAINS[k].weight+'%</text>';
  a0=a1;});
 return '<svg viewBox="0 0 420 260" class="donut" role="img" aria-label="Domain breakdown">'+g+'<circle cx="'+cx+'" cy="'+cy+'" r="52" fill="var(--surface)"/><text x="'+cx+'" y="'+(cy+2)+'" text-anchor="middle" class="dc">'+sc.pct+'%</text><text x="'+cx+'" y="'+(cy+22)+'" text-anchor="middle" class="ds">'+sc.c+' / '+sc.t+'</text></svg>';
}
function reportHtml(att){
 var sc=score(att.items),missed=att.items.filter(function(it){return !isCorrect(it,it.chosen);});
 var pass=['Target','Above Target'].indexOf(sc.band)>=0;
 var h='<div class="report">';
 h+='<div class="rhead"><div><span class="eyebrow">'+esc(att.title)+' · '+fmtDate(att.date)+'</span><h2>Your score report</h2></div><div class="verdict '+(pass?'ok':'no')+'"><small>Estimated result</small><b>'+(pass?'On track to pass':'Not yet')+'</b><span>Overall: '+sc.band+'</span></div></div>';
 h+='<div class="legend">'+BANDS.slice().reverse().map(function(b){return '<span><i style="background:'+BAND_COLORS[b]+'"></i>'+b+'</span>';}).join('')+'</div>';
 h+='<div class="rbreak">'+donut(sc)+'<div class="rdoms">'+['people','process','be'].map(function(k){var d=sc.dom[k];var p=d&&d.t?Math.round(d.c/d.t*100):null;var b=bandOf(p);return '<div class="rdom"><i style="background:'+(b?BAND_COLORS[b]:'#cfcfd6')+'"></i><b>'+esc(DOMAINS[k].label)+'</b><span>'+(b?b+' · '+d.c+'/'+d.t+' ('+p+'%)':'Not tested')+'</span></div>';}).join('')+'</div></div>';
 h+='<div class="rtasks">'+['people','process','be'].map(function(k){
  return '<div class="rtg"><h4>'+esc(DOMAINS[k].label)+' tasks</h4>'+ECO_TASKS[k].map(function(nm,i){var t=sc.task[k+':'+(i+1)];var p=t&&t.t?Math.round(t.c/t.t*100):null;var b=bandOf(p);
   return '<div class="rt"><span class="tn">Task '+(i+1)+'<small>'+esc(nm)+'</small></span><span class="tb">'+(p==null?'':'<i style="width:'+Math.max(4,p)+'%;background:'+BAND_COLORS[b]+'"></i>')+'</span><span class="tv">'+(p==null?'<em class="nt" title="Not tested">—</em>':t.c+'/'+t.t)+'</span></div>';}).join('')+'</div>';}).join('')+'</div>';
 h+='<p class="fine">Bands are a self-study estimate (Above Target ≥ '+BAND_CUTS.above+'%, Target ≥ '+BAND_CUTS.target+'%, Below Target ≥ '+BAND_CUTS.below+'%). PMI does not publish its passing standard, and this is not an official score.</p>';
 h+='<div class="missed"><h3>'+(missed.length?'Review the '+missed.length+' you missed':'Clean sheet — nothing to review')+'</h3>';
 missed.forEach(function(it,i){h+='<details class="mq"'+(i===0?' open':'')+'><summary><span class="chip">'+DOMAINS[it.domain].label+' · Task '+it.taskNo+'</span>'+(it.format&&it.format!=='single'?'<span class="chip red">'+FORMAT_LABELS[it.format]+'</span>':'')+esc(promptText(it))+'</summary>'+(it.graphic?'<div class="qgw">'+graphicSvg(it,it.chosen,true)+'</div>':'')+coachHtml(it,it.chosen)+'</details>';});
 h+='</div></div>';
 return h;
}
/* ---------------- shell ---------------- */
var TITLES={dashboard:'Dashboard',method:'PMP Mindset',exams:'Exams',practice:'Practice',calc:'Calculator',progress:'Progression',flashcards:'Flashcards',library:'My Library',materials:'Get Materials',customize:'Customize',settings:'Settings'};
var current='dashboard';
function go(tab){if(!TITLES[tab])tab='dashboard';current=tab;$$('.nav button').forEach(function(b){b.classList.toggle('active',b.dataset.tab===tab);});$$('.panel').forEach(function(p){p.classList.toggle('active',p.id==='p-'+tab);});$('#pageTitle').textContent=TITLES[tab];if(location.hash!=='#'+tab){try{history.replaceState(null,'','#'+tab);}catch(e){}}render(tab);window.scrollTo(0,0);}
function render(tab){({dashboard:rDash,method:rMethod,exams:rExams,practice:rPractice,calc:rCalc,progress:rProgress,flashcards:rFlash,library:rLibrary,materials:rMaterials,customize:rCustomize,settings:rSettings}[tab])();}
function daysLeft(){if(!S.profile.examDate)return null;var d=Math.ceil((new Date(S.profile.examDate+'T09:00:00')-new Date())/864e5);return d;}
function updChrome(){var d=daysLeft();$('#topDays').textContent=d==null?'—':Math.max(0,d);$('#sideDays').textContent=d==null?'—':Math.max(0,d);$('#topSub').textContent=S.profile.examDate?'Exam on '+fmtDate(S.profile.examDate+'T09:00:00'):'Set your exam date in Settings';}
function toast(m){var t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(toast._t);toast._t=setTimeout(function(){t.classList.remove('on');},2600);}
function modal(html,cls){var m=$('#modal');$('#modalBody').innerHTML=html;m.className='modal on '+(cls||'');document.body.style.overflow='hidden';}
function closeModal(){var m=$('#modal');m.className='modal';$('#modalBody').innerHTML='';document.body.style.overflow='';if(viewerURL){URL.revokeObjectURL(viewerURL);viewerURL=null;}}
function applyTheme(){var t=S.theme;if(t==='auto')document.documentElement.removeAttribute('data-theme');else document.documentElement.setAttribute('data-theme',t);}

/* ---------------- dashboard ---------------- */
function stats(){
 var log=S.log,n=log.length,c=log.filter(function(x){return x.ok;}).length;
 var dom=blendedDomains();
 var pat={};log.slice(-300).forEach(function(x){(x.p||[]).forEach(function(p){var o=pat[p]||(pat[p]={c:0,t:0});o.t++;if(x.ok)o.c++;});});
 var weak=Object.keys(pat).filter(function(k){return pat[k].t>=3&&PATTERN_COACH[k];}).map(function(k){return {k:k,p:Math.round(pat[k].c/pat[k].t*100),t:pat[k].t};}).sort(function(a,b){return a.p-b.p;}).slice(0,4);
 var overall=null;if(dom.people!=null&&dom.process!=null&&dom.be!=null)overall=Math.round(dom.people*.33+dom.process*.41+dom.be*.26);
 return {n:n,acc:n?Math.round(c/n*100):null,dom:dom,weak:weak,overall:overall,exams:S.attempts.filter(function(a){return a.kind!=='practice';}).length+(S.imports||[]).length};
}
function rDash(){
 var st=stats(),d=daysLeft(),name=S.profile.name;
 var rung=LADDER[new Date().getDate()%LADDER.length];
 var hasData=st.n>0||(S.imports||[]).length>0;
 var h='<div class="hero"><div class="hcopy"><span class="eyebrow light">'+(name?'Welcome back, '+esc(name):'Welcome')+'</span><h1>'+(d==null?'Set the date.<br>Start the climb.':d<=0?'Exam day.<br>Trust the hierarchy.':d+' days.<br>One step at a time.')+'</h1><p>'+(hasData?'Your readiness blends every question you answer here with the scores you import. Keep the weakest domain in front of you.':'Start with the 30-question diagnostic. It sets your baseline by domain and shows exactly what to study first.')+'</p><div class="hbtns"><button class="btn primary" data-start="'+(S.attempts.some(function(a){return a.kind==='diagnostic';})?'mock60':'diagnostic')+'">'+(S.attempts.some(function(a){return a.kind==='diagnostic';})?'Take a 60-question mock':'Start the diagnostic')+'</button><button class="btn light" data-go="method">Open PMP Mindset</button></div></div>';
 h+='<div class="hring"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" class="rt0"/>'+(st.overall==null?'':'<circle cx="60" cy="60" r="52" class="rt1" style="stroke-dasharray:'+st.overall*3.27+' 400"/>')+'</svg><div><b>'+(st.overall==null?'—':st.overall+'%')+'</b><span>'+(st.overall==null?'readiness after<br>all 3 domains':bandOf(st.overall))+'</span></div></div></div>';
 h+='<div id="pgDash"></div>';
 h+='<div class="strip">'+[[st.n,'questions answered'],[st.acc==null?'—':st.acc+'%','overall accuracy'],[st.exams,'exams taken'],[d==null?'—':Math.max(0,d),'days to exam']].map(function(x){return '<div><b>'+x[0]+'</b><span>'+x[1]+'</span></div>';}).join('')+'</div>';
 var tick=Object.keys(PATTERN_COACH).map(function(k){return PATTERN_COACH[k].rule;}).filter(function(v,i,a){return a.indexOf(v)===i;});
 h+='<div class="ticker" aria-label="Rules to remember"><div>'+tick.concat(tick).map(function(t){return '<span>'+esc(t)+'</span>';}).join('<i>✦</i>')+'</div></div>';
 h+='<div class="grid2">';
 h+='<div class="card"><span class="eyebrow">Step of the day</span><div class="rod"><b style="background:'+col(rung.c)+'">'+esc(rung.n)+'</b><div><h3>'+esc(rung.q)+'</h3><p>'+esc(rung.d)+'</p><p class="dim"><b>Spot it:</b> '+esc(rung.cue)+'</p></div></div></div>';
 h+='<div class="card" data-tour="readiness"><span class="eyebrow">Readiness by domain</span>'+['people','process','be'].map(function(k){var p=st.dom[k],b=bandOf(p);return '<div class="bar"><span>'+(DOMAINS[k].short||DOMAINS[k].label)+' <small>'+DOMAINS[k].weight+'%</small></span><div><i style="width:'+(p==null?0:Math.max(3,p))+'%;background:'+(b?BAND_COLORS[b]:'transparent')+'"></i></div><em>'+(p==null?'—':p+'%')+'</em></div>';}).join('')+'<p class="fine">Your last 60 answers per domain here'+((S.imports||[]).length?', blended with your '+Math.min(5,S.imports.length)+' most recent imported score'+(S.imports.length>1?'s':'')+' (official results count double)':'')+'.</p><button class="btn sm ghost" data-impopen>+ Add a score from elsewhere</button></div>';
 h+='</div>';
 h+='<div class="grid2">';
 h+='<div class="card"><span class="eyebrow">Score trend</span>'+trendSvg()+'</div>';
 h+='<div class="card"><span class="eyebrow">Patterns to fix</span>'+(st.weak.length?st.weak.map(function(w){var c=PATTERN_COACH[w.k];return '<div class="pat"><b>'+w.p+'%</b><div><h4>'+esc(c.rule)+'</h4><p>'+esc(c.look)+'</p></div></div>';}).join('')+'<button class="btn sm" data-start="weak">Drill these patterns</button>':'<p class="dim">Answer a few more questions and your weakest thinking patterns will show up here.</p>')+'</div>';
 h+='</div>';
 var focus=['people','process','be'].filter(function(k){return st.dom[k]!=null;}).sort(function(a,b){return st.dom[a]-st.dom[b];});
 if(focus.length){var fk=focus[0],fb=bandOf(st.dom[fk]);h+='<div class="card focus" data-tour="focus"><span class="eyebrow">Area that needs the most work</span><div class="fhead"><b style="background:'+BAND_COLORS[fb]+'">'+st.dom[fk]+'%</b><div><h3>'+esc(DOMAINS[fk].label)+' · '+fb+'</h3><p class="dim">'+esc(DOMAIN_COACH[fk]?DOMAIN_COACH[fk].focus:'')+'</p></div></div>'+(DOMAIN_COACH[fk]?'<ul>'+DOMAIN_COACH[fk].look.map(function(x){return '<li>'+esc(x)+'</li>';}).join('')+'</ul>':'')+'<button class="btn sm primary" data-pdom="'+fk+'">Practice '+esc(DOMAINS[fk].label)+'</button></div>';}
 var reps=S.attempts.map(function(a){return {d:a.date,a:a};}).concat((S.imports||[]).map(function(im){return {d:im.date+'T12:00:00',im:im};})).sort(function(x,y){return String(y.d).localeCompare(String(x.d));}).slice(0,8);
 h+='<div class="card" data-tour="reports"><span class="eyebrow">Score reports</span>'+(reps.length?'<div class="reps">'+reps.map(function(r){if(r.im){var im=r.im,ov=impOverall(im),b=impBand(im);var big=im.kind==='official'&&im.result?(im.result==='pass'?'PASS':'FAIL'):(ov==null?'—':ov+'%');return '<button class="rep" data-impreport="'+im.id+'"><b style="background:'+(im.kind==='official'&&im.result?(im.result==='pass'?BAND_COLORS['Above Target']:BAND_COLORS['Needs Improvement']):(b?BAND_COLORS[b]:'#8a8aa0'))+'">'+big+'</b><span>'+esc(im.source)+'<small>'+fmtDate(r.d)+' · '+impKindLabel(im.kind)+'</small></span></button>';}var a=r.a,sc=score(a.items);return '<button class="rep" data-report="'+a.id+'"><b style="background:'+BAND_COLORS[sc.band]+'">'+sc.pct+'%</b><span>'+esc(a.title)+'<small>'+fmtDate(a.date)+' · '+sc.t+' questions</small></span></button>';}).join('')+'</div>':'<p class="dim">Every exam and scored practice round produces a report in the same format as PMI’s, by domain and task. You can also add scores from other sites and your official result.</p>')+'<button class="btn sm" data-impopen style="margin-top:12px">+ Add a score from elsewhere</button></div>';
 $('#p-dashboard').innerHTML=h;
 renderProgress();
}
function trendSvg(){
 var pts=S.attempts.filter(function(a){return a.items.length>=10;}).map(function(a){return {d:a.date,v:score(a.items).pct};}).concat((S.imports||[]).map(function(im){return {d:im.date+'T12:00:00',v:impOverall(im)};}).filter(function(x){return x.v!=null;})).sort(function(a,b){return String(a.d).localeCompare(String(b.d));}).slice(-12).map(function(x){return x.v;});
 if(pts.length<2)return '<p class="dim">Two or more scored rounds draw your trend line here.</p>';
 var W=480,H=150,p=18,xs=function(i){return p+i*(W-2*p)/(pts.length-1);},ys=function(v){return H-p-(v/100)*(H-2*p);};
 var line=pts.map(function(v,i){return (i?'L':'M')+xs(i).toFixed(1)+','+ys(v).toFixed(1);}).join(' ');
 return '<svg viewBox="0 0 '+W+' '+H+'" class="trend"><line x1="'+p+'" x2="'+(W-p)+'" y1="'+ys(BAND_CUTS.target)+'" y2="'+ys(BAND_CUTS.target)+'" class="tg"/><text x="'+(W-p)+'" y="'+(ys(BAND_CUTS.target)-5)+'" text-anchor="end" class="tl">Target '+BAND_CUTS.target+'%</text><path d="'+line+'" class="tp"/>'+pts.map(function(v,i){return '<circle cx="'+xs(i)+'" cy="'+ys(v)+'" r="4.5" class="td"/>';}).join('')+'</svg>';
}

/* ---------------- method ---------------- */
var methodTab='overview',drill={i:0,pick:null,score:0,done:0};
function rMethod(){
 var tabs=[['overview','Mindset'],['ladder','Decision Hierarchy'],['rules','Mindset rules'],['drill','Hierarchy drill'],['signals','Signal words'],['flows','Decision flows'],['traps','Traps'],['glossary','Formulas & terms']];
 var h='<div class="subnav">'+tabs.map(function(t){return '<button class="'+(t[0]===methodTab?'on':'')+'" data-mtab="'+t[0]+'">'+t[1]+'</button>';}).join('')+'</div>';
 if(methodTab==='overview'){
  h+='<div class="card intro"><span class="eyebrow">PMP Mindset</span><h2>Think like the exam thinks</h2><p>'+esc(MINDSET_INTRO)+'</p><div class="row"><button class="btn primary" data-mtab="ladder">The Decision Hierarchy →</button><button class="btn" data-mtab="drill">Try the hierarchy drill</button></div></div>';
  h+='<div class="themes">'+MINDSET_THEMES.map(function(t,i){return '<div class="card theme" style="--c:'+col(t.c)+'"><b>'+String(i+1).padStart(2,'0')+'</b><h3>'+esc(t.t)+'</h3><p>'+esc(t.d)+'</p></div>';}).join('')+'</div>';
  h+='<div class="card"><span class="eyebrow">How it fits together</span><div class="mapgrid"><button class="mapc" data-mtab="ladder"><b>Decision Hierarchy</b><span>The order of moves for “what should the PM do?”</span></button><button class="mapc" data-mtab="signals"><b>Signal words</b><span>FIRST, NEXT, BEST, EXCEPT — what each one asks for</span></button><button class="mapc" data-mtab="flows"><b>Decision flows</b><span>Step-by-step answers for change, risk, conflict and more</span></button><button class="mapc" data-mtab="traps"><b>Traps</b><span>The wrong answers that look right</span></button></div></div>';
 }
 if(methodTab==='rules'){
  h+=MINDSET_RULES.map(function(g){return '<div class="card"><span class="eyebrow">'+esc(g.g)+'</span><div class="mrules">'+g.r.map(function(r){return '<div class="mr"><b>'+esc(r[0])+'</b><span>'+esc(r[1])+'</span></div>';}).join('')+'</div></div>';}).join('');
 }
 if(methodTab==='drill'){
  var dq=RUNG_DRILL[drill.i];
  h+='<div class="card"><span class="eyebrow">Hierarchy drill · '+(drill.i+1)+' of '+RUNG_DRILL.length+(drill.done?' · '+drill.score+'/'+drill.done+' right':'')+'</span><p class="qp">'+esc(dq.s)+'</p><p class="dim">Which step of the Decision Hierarchy is the right move?</p><div class="drungs">'+LADDER.map(function(r,i){var cls='';if(drill.pick!=null){if(i===dq.a)cls=' right';else if(i===drill.pick)cls=' wrong';}return '<button class="drung'+cls+'" data-rung="'+i+'" style="--c:'+col(r.c)+'"><b>'+(i+1)+'</b>'+esc(r.n)+'</button>';}).join('')+'</div>';
  if(drill.pick!=null)h+='<div class="'+(drill.pick===dq.a?'good':'cb')+'" style="margin-top:12px"><b>'+(drill.pick===dq.a?'Right — ':'It’s '+LADDER[dq.a].n+'. ')+'</b>'+esc(dq.w)+'</div><div class="runnav"><button class="btn primary" data-dnext>Next scenario →</button></div>';
  h+='</div>';
 }
 if(methodTab==='ladder'){
  h+='<div class="card intro"><span class="eyebrow">The Decision Hierarchy</span><h2>Assess · Collaborate · Act · Escalate · Document</h2><p>Most situational questions ask what a project manager should do. The hierarchy puts the reasonable moves in order, and Jump to Escalate covers the cases that skip it. Work from step 1 down; the right answer is usually the earliest step that hasn’t been done yet.</p></div>';
  h+='<div class="ladder">'+LADDER.map(function(r,i){return '<div class="rung" style="--c:'+col(r.c)+'"><div class="rn"><b>'+(i+1)+'</b><span>'+esc(r.n)+'</span></div><div class="rb"><h3>'+esc(r.q)+'</h3><p>'+esc(r.d)+'</p><div class="rx"><span><b>Spot it</b>'+esc(r.cue)+'</span><span><b>Trap</b>'+esc(r.not)+'</span></div></div></div>';}).join('')+'</div>';
  h+='<div class="card redline"><span class="eyebrow">The exception</span><h3>'+esc(RED_LINES.t)+'</h3><p>'+esc(RED_LINES.d)+'</p><div class="chips">'+RED_LINES.items.map(function(x){return '<span class="chip red">'+esc(x)+'</span>';}).join('')+'</div></div>';
  h+='<div class="card"><span class="eyebrow">Exam at a glance</span><div class="facts">'+EXAM_FACTS.map(function(f){return '<div><b>'+esc(f[0])+'</b><span>'+esc(f[1])+'</span></div>';}).join('')+'</div><p class="fine">Check PMI’s current exam handbook before test day; details can change.</p></div>';
 }
 if(methodTab==='signals'){
  h+='<div class="sigs">'+SIGNALS.map(function(s){return '<div class="card sig"><b class="sw">'+esc(s.w)+'</b><h4>'+esc(s.m)+'</h4><p>'+esc(s.d)+'</p><p class="ok">✓ '+esc(s.good)+'</p><p class="no">✕ '+esc(s.bad)+'</p></div>';}).join('')+'</div>';
  h+='<div class="card"><span class="eyebrow">Context clues</span><table class="tbl"><tbody>'+CONTEXT_CLUES.map(function(c){return '<tr><th>'+esc(c[0])+'</th><td>'+esc(c[1])+'</td></tr>';}).join('')+'</tbody></table></div>';
 }
 if(methodTab==='flows'){
  h+='<p class="dim">Pick a flow and answer each question. It ends on the move that fits.</p><div class="flowgrid">'+Object.keys(FLOWS).map(function(k){return '<button class="card flowbtn" data-flow="'+k+'"><b>'+esc(FLOWS[k].t)+'</b><span>Walk it →</span></button>';}).join('')+'</div>';
 }
 if(methodTab==='traps'){
  h+='<div class="traps">'+TRAPS.map(function(t){return '<div class="card trap"><b>✕ '+esc(t[0])+'</b><p>'+esc(t[1])+'</p></div>';}).join('')+'</div>';
 }
 if(methodTab==='glossary'){
  h+='<div class="card"><table class="tbl"><tbody>'+GLOSSARY.map(function(g){return '<tr><th>'+esc(g[0])+acrHtml(g[0])+'</th><td>'+esc(g[1])+'</td></tr>';}).join('')+'</tbody></table></div>';
 }
 $('#p-method').innerHTML=h;
}
function walkFlow(k){
 var f=FLOWS[k],step=0,trail=[];
 function draw(){
  var s=f.steps[step];
  var h='<span class="eyebrow">Decision flow</span><h2>'+esc(f.t)+'</h2>'+(trail.length?'<ol class="trail">'+trail.map(function(t){return '<li><span>'+esc(t[0])+'</span><b>'+esc(t[1])+'</b></li>';}).join('')+'</ol>':'');
  if(s&&typeof s==='object'&&s.q){h+='<div class="fq"><h3>'+esc(s.q)+'</h3><div class="fa">'+s.a.map(function(a,i){return '<button class="btn" data-fa="'+i+'">'+esc(a[0])+'</button>';}).join('')+'</div></div>';}
  else h+='<div class="fend"><span class="eyebrow">Your move</span><p>'+esc(s)+'</p></div><button class="btn" data-frestart>Start over</button>';
  modal(h,'flow');
  $$('[data-fa]',$('#modalBody')).forEach(function(b){b.onclick=function(){var a=s.a[+b.dataset.fa];trail.push([s.q,a[0]]);
   if(a[1]==='next'){step++;draw();}
   else{var idx=-1;f.steps.forEach(function(x,i){if(x.id===a[1])idx=i;});if(idx>=0){step=idx;draw();}else{step=a[1];draw();}}};});
  var r=$('[data-frestart]',$('#modalBody'));if(r)r.onclick=function(){step=0;trail=[];draw();};
 }
 draw();
}

/* ---------------- exams (runner) ---------------- */
var run=null;
function rExams(){
 if(run&&!run.done){drawRun();return;}
 var L=userLevel();
 var h='<div class="card lvl"><div class="lvlb">'+[1,2,3,4].map(function(n){return '<i class="'+(n<=L.n?'on':'')+'"></i>';}).join('')+'</div><div><span class="eyebrow">Your difficulty level</span><h3>Level '+L.n+' · '+esc(L.name)+'</h3><p class="dim">Every exam is drawn at random, with PMI’s mix of question formats. As your scores rise, more questions are hard ones built around the Decision Hierarchy and signal words. Questions you’ve seen recently are held back.</p></div></div>';
 h+='<div class="examgrid">'+Object.keys(EXAM_TYPES).map(function(k){var e=EXAM_TYPES[k];return '<div class="card exam"><span class="eyebrow">'+e.n+' questions · '+e.min+' min</span><h3>'+e.t+'</h3><p>'+e.d+'</p><label class="tog"><input type="checkbox" id="tm-'+k+'" checked> Timed</label><button class="btn primary" data-start="'+k+'">Start</button></div>';}).join('')+'</div>';
 var ims=imports().slice().reverse();
 h+='<div class="card" data-tour="import"><span class="eyebrow">Scores from elsewhere</span><h3>Add your other results</h3><p class="dim">Upload a score report from another site’s mock exam, a course assessment, or your official PMP result. Above Target reads it, scores it in the same PMI format, and adds it to your readiness.</p><div class="row"><button class="btn primary" data-impopen>Upload a score report</button><button class="btn" data-impmanual>Enter scores by hand</button></div>'+(ims.length?'<div class="reps" style="margin-top:14px">'+ims.map(function(im){var ov=impOverall(im),b=impBand(im);var big=im.kind==='official'&&im.result?(im.result==='pass'?'PASS':'FAIL'):(ov==null?'—':ov+'%');return '<button class="rep" data-impreport="'+im.id+'"><b style="background:'+(im.kind==='official'&&im.result?(im.result==='pass'?BAND_COLORS['Above Target']:BAND_COLORS['Needs Improvement']):(b?BAND_COLORS[b]:'#8a8aa0'))+'">'+big+'</b><span>'+esc(im.source)+'<small>'+fmtDate(im.date+'T12:00:00')+' · '+impKindLabel(im.kind)+'</small></span></button>';}).join('')+'</div>':'')+'</div>';
 h+='<div class="card" data-tour="how"><span class="eyebrow">How scoring works</span><p>Each exam is scored like PMI’s report: an overall band, a band for each domain, and a bar for every task in the Exam Content Outline. After you submit, you only review what you missed, with the signal word, the hierarchy step, what to look for next time and where to read more.</p></div>';
 $('#p-exams').innerHTML=h;
}
function clock(s){s=Math.max(0,s);var h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60;return (h?h+':':'')+String(m).padStart(2,'0')+':'+String(x).padStart(2,'0');}
function submitRun(){
 var r=run;if(!r||r.done)return;
 var un=r.ans.filter(function(a){return a==null;}).length;
 if(r.quiet){var ix=r.ans.map(function(a,i){return answered(r.qs[i],a)?i:-1;}).filter(function(i){return i>=0;});if(!ix.length){toast('Answer at least one question first.');return;}r.done=true;clearInterval(r.timer);var at=recordAttempt(r.kind,r.title,ix.map(function(i){return r.qs[i];}),ix.map(function(i){return r.ans[i];}));run=null;render(current);showReport(at.id);return;}
 if(un&&!(r.secs&&r.left<=0)&&!confirm(un+' unanswered. Submit anyway?'))return;
 r.done=true;clearInterval(r.timer);
 var att=recordAttempt(r.kind,r.title,r.qs,r.ans);
 run=null;render(current);showReport(att.id);
}
function showReport(id){var a=S.attempts.filter(function(x){return x.id===id;})[0];if(!a)return;modal('<div class="mtop"><button class="btn sm" data-print>Print / save PDF</button></div>'+reportHtml(a),'wide');}

/* ---------------- practice ---------------- */
var pf={domain:'all',type:'all',n:10};
/* ---------------- flashcards ---------------- */
var fdeck='terms',fi=0,fflip=false;
function deck(){
 if(fdeck==='terms')return GLOSSARY.map(function(g){return {f:g[0],b:g[1]};});
 if(fdeck==='ladder')return LADDER.map(function(r,i){return {f:'Step '+(i+1)+': '+r.n,b:r.q+' '+r.d};});
 if(fdeck==='signals')return SIGNALS.map(function(s){return {f:s.w,b:s.m+'. '+s.d};});
 if(fdeck==='mindset'){var o=[];MINDSET_RULES.forEach(function(g){g.r.forEach(function(r){o.push({f:r[0],b:r[1]});});});return o;}
 return Object.keys(PATTERN_COACH).map(function(k){return {f:PATTERN_COACH[k].look,b:PATTERN_COACH[k].rule};});
}
/* acronyms in a text, spelled out: [{a:'CPI',x:'Cost Performance Index'}] */
function acronymsIn(t){var seen={},out=[];String(t||'').replace(/\b[A-Z][A-Za-z]*[A-Z]s?\b/g,function(w){var k=ACRONYMS[w]?w:(ACRONYMS[w.replace(/s$/,'')]?w.replace(/s$/,''):null);if(k&&!seen[k]&&ACRONYMS[k]){seen[k]=1;out.push({a:k,x:ACRONYMS[k]});}return w;});return out;}
function acrHtml(t){var l=acronymsIn(t);return l.length?'<span class="acr">'+l.map(function(x){return l.length===1&&String(t).trim()===x.a?esc(x.x):'<b>'+esc(x.a)+'</b> '+esc(x.x);}).join('<br>')+'</span>':'';}
function rFlash(){
 var d=deck();if(fi>=d.length)fi=0;var c=d[fi];
 var h='<div class="subnav">'+[['terms','Formulas & terms'],['mindset','Mindset rules'],['ladder','Decision Hierarchy'],['signals','Signal words'],['rules','Spot it → rule']].map(function(t){return '<button class="'+(fdeck===t[0]?'on':'')+'" data-deck="'+t[0]+'">'+t[1]+'</button>';}).join('')+'</div>';
 h+='<button class="fcard'+(fflip?' flip':'')+'" data-fflip><span class="eyebrow">'+(fi+1)+' / '+d.length+(fflip?' · back':' · tap to flip')+'</span><p>'+esc(fflip?c.b:c.f)+'</p>'+acrHtml(fflip?c.b:c.f)+'</button>';
 h+='<div class="runnav"><button class="btn" data-fprev>← Prev</button><button class="btn" data-fshuf>Shuffle</button><button class="btn primary" data-fnext>Next →</button></div>';
 $('#p-flashcards').innerHTML=h;
}

/* ---------------- library ---------------- */
var viewerURL=null;
function fmtSize(b){return b>1073741824?(b/1073741824).toFixed(1)+' GB':b>1048576?(b/1048576).toFixed(1)+' MB':Math.max(1,Math.round(b/1024))+' KB';}
function rLibrary(){
 var p=$('#p-library');
 p.innerHTML='<div class="card"><span class="eyebrow">Private to this device</span><h2>My Library</h2><p>Keep the guides and study materials you’ve bought next to your practice. Files are saved inside this app on this device only. Nothing is uploaded to us or anyone else.</p><label class="drop" id="drop"><input type="file" id="libIn" multiple accept=".pdf,.epub,.docx,.doc,.pptx,.xlsx,.txt,.md,.png,.jpg,.jpeg,.webp,application/pdf,image/*"><b>Drop files here or tap to choose</b><span>PDF, EPUB, Word, PowerPoint, images</span></label><p class="fine">Only add files you are licensed to use. Your library isn’t shared or synced; to move it to another device, use Settings → Back up.</p><div id="quota" class="fine"></div></div><div id="libList" class="lib"></div>';
 var inp=$('#libIn'),drop=$('#drop');
 inp.onchange=function(){addFiles(inp.files);inp.value='';};
 ['dragenter','dragover'].forEach(function(e){drop.addEventListener(e,function(ev){ev.preventDefault();drop.classList.add('over');});});
 ['dragleave','drop'].forEach(function(e){drop.addEventListener(e,function(ev){ev.preventDefault();drop.classList.remove('over');});});
 drop.addEventListener('drop',function(ev){addFiles(ev.dataTransfer.files);});
 drawLib();
}
function addFiles(files){
 var arr=Array.prototype.slice.call(files||[]);if(!arr.length)return;
 try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(function(){});}catch(e){}
 Promise.all(arr.map(function(f){return libPut({id:uid(),name:f.name,type:f.type||'',size:f.size,added:new Date().toISOString(),tag:'',blob:f});})).then(function(){toast(arr.length+' file'+(arr.length>1?'s':'')+' added to your library');drawLib();}).catch(function(e){toast('Couldn’t save: '+(e&&e.message||'storage error'));});
}
function drawLib(){
 var el=$('#libList');if(!el)return;
 libAll().then(function(list){
  if(!list.length){el.innerHTML='<div class="card empty"><p>Your library is empty. Need the guides? <button class="link" data-go="materials">See where to get them →</button></p></div>';return;}
  el.innerHTML=list.map(function(f){var ext=(f.name.split('.').pop()||'').toUpperCase().slice(0,4);return '<div class="card lf"><span class="ext">'+esc(ext)+'</span><div class="lm"><b>'+esc(f.name)+'</b><small>'+fmtSize(f.size)+' · added '+fmtDate(f.added)+(f.tag?' · '+esc(f.tag):'')+'</small></div><div class="la"><button class="btn sm primary" data-open="'+f.id+'">Open</button><button class="btn sm ghost" data-tag="'+f.id+'">Label</button><button class="btn sm ghost" data-del="'+f.id+'" aria-label="Delete">✕</button></div></div>';}).join('');
 }).catch(function(){el.innerHTML='<div class="card"><p>This browser is blocking on-device storage (private browsing can do this), so the library is unavailable here.</p></div>';});
 try{if(navigator.storage&&navigator.storage.estimate)navigator.storage.estimate().then(function(e){var q=$('#quota');if(q&&e.quota)q.textContent='Using '+fmtSize(e.usage||0)+' of about '+fmtSize(e.quota)+' available to this app.';}).catch(function(){});}catch(e){}
}
function openFile(id){
 libGet(id).then(function(f){if(!f)return;viewerURL=URL.createObjectURL(f.blob);
  var isPdf=/pdf/i.test(f.type)||/\.pdf$/i.test(f.name),isImg=/^image\//.test(f.type);
  var body=isPdf?'<iframe src="'+viewerURL+'" title="'+esc(f.name)+'"></iframe>':isImg?'<img src="'+viewerURL+'" alt="'+esc(f.name)+'">':'<div class="card"><p>This file type opens in another app on your device.</p></div>';
  modal('<div class="vbar"><b>'+esc(f.name)+'</b><a class="btn sm" href="'+viewerURL+'" target="_blank" rel="noopener">Open in new tab</a><a class="btn sm ghost" href="'+viewerURL+'" download="'+esc(f.name)+'">Download</a></div><div class="viewer">'+body+'</div>','viewer');
 });
}

/* ---------------- materials ---------------- */
function rMaterials(){
 var h='<div class="card intro"><span class="eyebrow">Get your study materials</span><h2>Buy from the source, keep it in your library</h2><p>Above Target doesn’t include or resell any publisher’s books or course content. Get the official guides from PMI and prep materials from the trainer you choose, then add the files to <b>My Library</b> so they sit beside your practice.</p><button class="btn primary" data-go="library">Open My Library</button></div>';
 MATERIALS.forEach(function(g){h+='<h3 class="gh">'+esc(g.g)+'</h3><div class="mats">'+g.items.map(function(m){return '<div class="card mat"><h4>'+esc(m.t)+'</h4><p>'+esc(m.d)+'</p>'+(/^https?:\/\//i.test(m.u||'')?'<a class="btn sm" href="'+esc(m.u)+'" target="_blank" rel="noopener">Visit ↗</a>':'<button class="btn sm" data-go="library">Upload yours</button>')+'</div>';}).join('')+'</div>';});
 h+='<p class="fine">Links go to third-party sites. Above Target isn’t affiliated with PMI or any training provider. PMI, PMP and PMBOK are registered marks of the Project Management Institute, Inc.</p>';
 $('#p-materials').innerHTML=h;
}

/* ---------------- settings ---------------- */
var installEvt=null;
window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();installEvt=e;if(current==='settings')rSettings();});
function rSettings(){
 var p=S.profile;
 var ios=/iphone|ipad|ipod/i.test(navigator.userAgent);
 var standalone=window.matchMedia('(display-mode: standalone)').matches||navigator.standalone;
 var h='<div class="grid2"><div class="card" data-tour="profile"><span class="eyebrow">Profile</span><label class="fld">Your first name<input id="sName" value="'+esc(p.name)+'" maxlength="40"></label><label class="fld">Exam date<input id="sDate" type="date" value="'+esc(p.examDate)+'"></label><label class="fld">Theme<select id="sTheme">'+[['auto','Match my device'],['light','Light'],['dark','Dark']].map(function(o){return '<option value="'+o[0]+'"'+(S.theme===o[0]?' selected':'')+'>'+o[1]+'</option>';}).join('')+'</select></label><button class="btn primary" data-saveprof>Save</button></div>';
 h+='<div class="card" data-tour="install"><span class="eyebrow">Install</span><h3>'+(standalone?'Installed ✓':'Put Above Target on your home screen')+'</h3>'+(standalone?'<p>You’re using the installed app. It works offline.</p>':installEvt?'<p>Install it like any app. It opens in its own window and works offline.</p><button class="btn primary" data-install>Install app</button>':ios?'<p>In Safari, tap <b>Share</b>, then <b>Add to Home Screen</b>.</p>':'<p>In Chrome or Edge, use the install icon in the address bar, or the browser menu → <b>Install app</b>. On Android: menu → <b>Add to Home screen</b>.</p>')+'</div></div>';
 h+='<div class="card" data-tour="backup"><span class="eyebrow">Your data</span><h3>Back up and move between devices</h3><p>Your progress and library live on this device. Save a backup file to any cloud you use (Google Drive, iCloud, Dropbox, OneDrive) and load it on another device.</p><div class="row"><button class="btn primary" data-export="lite">Back up progress</button><button class="btn" data-export="full">Back up progress + library</button><label class="btn ghost">Load a backup<input type="file" id="impIn" accept=".json,application/json" hidden></label></div><p class="fine">Library backups include your files, so they can be large.</p></div>';
 h+='<div class="card danger"><span class="eyebrow">Start over</span><p>Erase all progress on this device. Your library stays unless you delete it there.</p><button class="btn" data-reset>Erase progress</button></div>';
 h+='<div class="card"><span class="eyebrow">About</span><p><b>'+APP.name+'</b> '+APP.version+' · '+APP.tagline+'</p><p class="fine">An independent study tool. Not affiliated with, endorsed by or sponsored by the Project Management Institute. PMI, PMP and PMBOK are registered marks of the Project Management Institute, Inc. Practice questions and all coaching are original to Above Target. Score bands are an estimate, not an official result.</p></div>';
 $('#p-settings').innerHTML=h;
 $('#impIn').onchange=function(e){importBackup(e.target.files[0]);};
}
function blobToB64(b){return new Promise(function(res){var r=new FileReader();r.onload=function(){res(r.result);};r.readAsDataURL(b);});}
function b64ToBlob(u){var p=u.split(','),m=(p[0].match(/:(.*?);/)||[])[1]||'',bin=atob(p[1]),a=new Uint8Array(bin.length);for(var i=0;i<bin.length;i++)a[i]=bin.charCodeAt(i);return new Blob([a],{type:m});}
function exportBackup(full){
 var out={app:'above-target',v:1,exported:new Date().toISOString(),state:S,content:contentOverrides,library:[]};
 var p=full?libAll().then(function(list){return Promise.all(list.map(function(f){return blobToB64(f.blob).then(function(d){return {id:f.id,name:f.name,type:f.type,size:f.size,added:f.added,tag:f.tag,data:d};});}));}).catch(function(){return [];}):Promise.resolve([]);
 p.then(function(lib){out.library=lib;var blob=new Blob([JSON.stringify(out)],{type:'application/json'});var a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='above-target-backup-'+todayStr()+'.json';document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);a.remove();},1500);toast('Backup saved. Put it in your cloud folder to use it elsewhere.');});
}
function importBackup(file){
 if(!file)return;var r=new FileReader();
 r.onload=function(){try{var o=JSON.parse(r.result);if(o.app!=='above-target'||!o.state)throw new Error('not an Above Target backup');
  if(!confirm('Replace the progress on this device with this backup?'))return;
  S=deepClean(o.state,null,null);load2();save();if(o.content){try{localStorage.setItem(CONTENT_KEY,JSON.stringify(deepClean(o.content,null,null)));}catch(e){}}
  Promise.all((o.library||[]).map(function(f){return libPut({id:String(f.id).replace(/[^\w-]/g,''),name:cleanStr(f.name),type:String(f.type||'').replace(/[^\w\/.+-]/g,''),size:+f.size||0,added:String(f.added||''),tag:cleanStr(f.tag||''),blob:b64ToBlob(f.data)});})).then(function(){toast('Backup loaded');setTimeout(function(){location.reload();},700);});
 }catch(e){toast('That file isn’t a valid backup.');}};
 r.readAsText(file);
}
function load2(){var b=blank();for(var k in b){if(!(k in S))S[k]=b[k];}}

/* ---------------- onboarding ---------------- */
function onboard(){
 modal('<div class="onb"><div class="mark big">AT</div><span class="eyebrow">Welcome to</span><h2>Above Target</h2><p>Your study studio for the PMP® exam: a decision method, practice with coaching on every miss, PMI-style score reports and a private library for your own guides.</p><label class="fld">First name (optional)<input id="oName" maxlength="40"></label><label class="fld">Exam date (optional)<input id="oDate" type="date"></label><p class="fine">Everything stays on this device. No account, no tracking. Back up any time from Settings.</p><button class="btn primary" data-onb="tour">▶ Show me around</button><button class="btn ghost" data-onb>Skip the tour</button></div>','narrow');
}

/* Above Target — imported scores (read from uploaded reports or typed in) and the Customize editor.
   Spliced into app.js's scope by the build step (see the marker in app.js). */

/* ================= imported scores ================= */
function impDomPct(d){if(!d)return null;if(d.pct!=null&&d.pct!=='')return +d.pct;if(d.band&&BAND_VALUES[d.band]!=null)return BAND_VALUES[d.band];return null;}
function impOverall(im){
 if(im.pct!=null&&im.pct!=='')return +im.pct;
 if(im.correct!=null&&im.total)return Math.round(im.correct/im.total*100);
 var s=0,w=0;['people','process','be'].forEach(function(k){var p=impDomPct(im.domains&&im.domains[k]);if(p!=null){s+=p*DOMAINS[k].weight;w+=DOMAINS[k].weight;}});
 if(w)return Math.round(s/w);
 if(im.band&&BAND_VALUES[im.band]!=null)return BAND_VALUES[im.band];
 return null;
}
function impBand(im){if(im.band)return im.band;var p=impOverall(im);return bandOf(p);}
function impKindLabel(k){return k==='official'?'Official PMP exam':k==='training'?'Course assessment':'Mock exam';}
function imports(){return (S.imports||[]).slice().sort(function(a,b){return String(a.date).localeCompare(String(b.date));});}

/* blended readiness per domain: in-app answers + recent imported reports */
function blendedDomains(){
 var out={},src={};
 ['people','process','be'].forEach(function(k){
  var parts=[];
  var r=S.log.filter(function(x){return x.d===k;}).slice(-60);
  if(r.length)parts.push({v:r.filter(function(x){return x.ok;}).length/r.length*100,w:Math.min(r.length,60)/30});
  imports().slice(-5).forEach(function(im){var p=impDomPct(im.domains&&im.domains[k]);if(p!=null)parts.push({v:p,w:IMPORT_WEIGHTS[im.kind]||1});});
  var sw=parts.reduce(function(a,b){return a+b.w;},0);
  out[k]=sw?Math.round(parts.reduce(function(a,b){return a+b.v*b.w;},0)/sw):null;
  src[k]=parts.length;
 });
 return out;
}

/* ---------- reading an uploaded report ---------- */
function loadScript(src){return new Promise(function(res,rej){var s=document.createElement('script');s.src=src;s.onload=res;s.onerror=function(){rej(new Error('Couldn’t load the reader. Check your connection.'));};document.head.appendChild(s);});}
var LIBS={pdf:'vendor/pdfjs/',tess:'vendor/tesseract/tesseract.min.js',tessOpts:{workerPath:'vendor/tesseract/worker.min.js',corePath:'vendor/tesseract/',langPath:'vendor/tesseract/lang',workerBlobURL:false,gzip:true}};
/* PMI's report shows domain and task bands as colors, not words, so we read the picture too. */
var CHART_COLORS={'Needs Improvement':[229,69,91],'Below Target':[246,176,28],'Target':[108,196,181],'Above Target':[19,154,144]};
function colorBand(r,g,b){var best=null,bd=60;for(var k in CHART_COLORS){var c=CHART_COLORS[k],d=Math.sqrt((r-c[0])*(r-c[0])+(g-c[1])*(g-c[1])+(b-c[2])*(b-c[2]));if(d<bd){bd=d;best=k;}}return best;}
function readChart(canvas,labels){
 /* labels: [{t:text,x,y,w,h}] in canvas pixels. Returns {domains:{k:band},tasks:{'k:n':band}} */
 var W=canvas.width,H=canvas.height,ctx=canvas.getContext('2d'),px=ctx.getImageData(0,0,W,H).data,out={domains:{},tasks:{}};
 function at(x,y){x=Math.round(x);y=Math.round(y);if(x<0||y<0||x>=W||y>=H)return null;var i=(y*W+x)*4;return colorBand(px[i],px[i+1],px[i+2]);}
 /* 1. pie: biggest block of band-colored pixels */
 var G=6,gw=Math.ceil(W/G),gh=Math.ceil(H/G),cell=new Uint16Array(gw*gh);
 for(var y=0;y<H;y+=2)for(var x=0;x<W;x+=2){var i=(y*W+x)*4;if(colorBand(px[i],px[i+1],px[i+2]))cell[Math.floor(y/G)*gw+Math.floor(x/G)]++;}
 var seen=new Uint8Array(gw*gh),best=null,NB=[];for(var ox=-2;ox<=2;ox++)for(var oy=-2;oy<=2;oy++)if(ox||oy)NB.push([ox,oy]);/* bridge the thin white lines between slices */
 for(var c=0;c<cell.length;c++){if(cell[c]<3||seen[c])continue;var st=[c],comp=[];seen[c]=1;while(st.length){var q=st.pop();comp.push(q);var cx=q%gw,cy=(q-cx)/gw;NB.forEach(function(dd){var nx=cx+dd[0],ny=cy+dd[1];if(nx<0||ny<0||nx>=gw||ny>=gh)return;var n=ny*gw+nx;if(!seen[n]&&cell[n]>=3){seen[n]=1;st.push(n);}});}
  if(!best||comp.length>best.length)best=comp;}
 var doms=labels.filter(function(l){return /^(people|process|business)/i.test(l.t)&&!/:$/.test(l.t.trim());});
 if(best&&best.length>40){
  var sx=0,sy=0;best.forEach(function(q){var cx=q%gw,cy=(q-cx)/gw;sx+=cx;sy+=cy;});
  var pcx=(sx/best.length+.5)*G,pcy=(sy/best.length+.5)*G,R=Math.sqrt(best.length*G*G/Math.PI);
  doms.forEach(function(l){var k=/^people/i.test(l.t)?'people':/^process/i.test(l.t)?'process':'be';if(out.domains[k])return;
   var lx=l.x+l.w/2,ly=l.y+l.h/2,dx=lx-pcx,dy=ly-pcy,dist=Math.sqrt(dx*dx+dy*dy);if(dist<R*0.9||dist>R*4)return;
   var votes={};[0.35,0.5,0.65,0.8].forEach(function(f){[-0.08,0,0.08].forEach(function(da){var a=Math.atan2(dy,dx)+da;var b=at(pcx+Math.cos(a)*R*f,pcy+Math.sin(a)*R*f);if(b)votes[b]=(votes[b]||0)+1;});});
   var top=Object.keys(votes).sort(function(a,b){return votes[b]-votes[a];})[0];if(top)out.domains[k]=top;});

  /* a label we couldn't read: identify its slice by size (slices are drawn in proportion to each domain's share of the exam) */
  var missing=['people','process','be'].filter(function(k){return !out.domains[k];});
  if(missing.length&&missing.length<3||(missing.length===3&&!doms.length)){
   var seq=[];for(var a=0;a<360;a++){var t=a*Math.PI/180;seq.push(at(pcx+Math.cos(t)*R*0.6,pcy+Math.sin(t)*R*0.6));}
   var runs=[],cur=null;seq.forEach(function(c){if(cur&&cur.c===c)cur.n++;else{cur={c:c,n:1};runs.push(cur);}});
   if(runs.length>1&&runs[0].c===runs[runs.length-1].c){runs[0].n+=runs.pop().n;}
   runs=runs.filter(function(r){return r.c&&r.n>=4;});var tot=runs.reduce(function(x,r){return x+r.n;},0);
   runs.forEach(function(r){r.f=r.n/tot;});
   var schemes=[{people:.33,process:.41,be:.26},{people:.42,process:.50,be:.08}];
   var bestS=null,bestE=9;
   schemes.forEach(function(sch){if(runs.length===3){var fs=runs.map(function(r){return r.f;}).sort(),ws=[sch.people,sch.process,sch.be].sort(),e=0;for(var i=0;i<3;i++)e+=Math.abs(fs[i]-ws[i]);if(e<bestE){bestE=e;bestS=sch;}}
    else{var e2=0;Object.keys(out.domains).forEach(function(k){var m=runs.filter(function(r){return r.c===out.domains[k];})[0];e2+=m?0:1;});if(e2<bestE){bestE=e2;bestS=sch;}}});
   if(bestS)missing.forEach(function(k){var w=bestS[k],pick=null,pe=0.08;
    runs.forEach(function(r){var others=Object.keys(out.domains).filter(function(o){return out.domains[o]===r.c;}).reduce(function(x,o){return x+bestS[o];},0);var e=Math.abs(r.f-(w+others));if(e<pe){pe=e;pick=r;}});
    if(pick)out.domains[k]=pick.c;});
  }
 }
 /* 2. task bars: color to the right of each "Task n" label, grouped under the latest domain heading */
 var heads=labels.filter(function(l){return /^(people|process|business\s*environment)\s*:/i.test(l.t);}).map(function(l){return {k:/^people/i.test(l.t)?'people':/^process/i.test(l.t)?'process':'be',y:l.y};});
 labels.forEach(function(l){var m=l.t.match(/^task\s*(\d{1,2})\b/i);if(!m)return;var hd=heads.filter(function(h){return h.y<l.y;}).sort(function(a,b){return b.y-a.y;})[0];if(!hd)return;
  var votes={},y0=l.y+l.h/2;for(var x=l.x+l.w;x<Math.min(W,l.x+l.w+W*0.7);x+=3){var b=at(x,y0);if(b)votes[b]=(votes[b]||0)+1;}
  var top=Object.keys(votes).sort(function(a,b){return votes[b]-votes[a];})[0];if(top&&votes[top]>4)out.tasks[hd.k+':'+m[1]]=top;});
 return out;
}
function mergeChart(acc,ch,off){if(ch.band&&!acc.band)acc.band=ch.band;Object.keys(ch.domains).forEach(function(k){if(!acc.domains[k])acc.domains[k]=ch.domains[k];});Object.keys(ch.tasks).forEach(function(k){acc.tasks[k]=ch.tasks[k];});}
function loadPdf(){
 if(window.pdfjsLib&&window.pdfjsWorker)return Promise.resolve();
 /* load the PDF engine and its worker code on the page itself, so it works even where background workers are blocked */
 return loadScript(LIBS.pdf+'pdf.min.js').then(function(){return window.pdfjsWorker?null:loadScript(LIBS.pdf+'pdf.worker.min.js');}).then(function(){pdfjsLib.GlobalWorkerOptions.workerSrc=LIBS.pdf+'pdf.worker.min.js';});
}
function pdfRead(file,onp){
 return loadPdf().then(function(){return file.arrayBuffer();}).then(function(buf){return pdfjsLib.getDocument({data:new Uint8Array(buf),isEvalSupported:false}).promise;}).then(function(doc){
  var n=Math.min(doc.numPages,8),texts=[],chart={domains:{},tasks:{}},heads=[],ocrPages=0;
  var chain=Promise.resolve();
  for(var i=1;i<=n;i++)(function(i){chain=chain.then(function(){return doc.getPage(i);}).then(function(pg){
   var base=pg.getViewport({scale:1}),sc=Math.min(4,Math.max(2,2400/base.width)),vp=pg.getViewport({scale:sc}),cv=document.createElement('canvas');cv.width=Math.floor(vp.width);cv.height=Math.floor(vp.height);
   return pg.render({canvasContext:cv.getContext('2d'),viewport:vp}).promise.then(function(){return pg.getTextContent();}).then(function(tc){
    var txt='',lastY=null;tc.items.forEach(function(it){var y=Math.round(it.transform[5]);txt+=(lastY!==null&&Math.abs(y-lastY)>2?'\n':' ')+it.str;lastY=y;});
    var labels=[];tc.items.forEach(function(it){if(!it.str.trim())return;var p=vp.convertToViewportPoint(it.transform[4],it.transform[5]);var h=(it.height||10)*sc,w=(it.width||it.str.length*5)*sc;labels.push({t:it.str.trim(),x:p[0],y:p[1]-h,w:w,h:h});});
    /* a page that is only a picture (scan, phone "Save as PDF"): read it like a screenshot */
    var need=txt.replace(/\s+/g,'').length<40&&i<=4;
    return (need?(ocrPages++,ocrCanvas(cv,onp).then(function(o){return {txt:o.text,labels:o.labels};})):Promise.resolve({txt:txt,labels:labels}));
   }).then(function(r){
    texts.push(r.txt);
    var labels=heads.concat(r.labels);
    var rc=readChart(cv,labels),mb=window.SR&&SR.markedBand(cv,r.labels.slice());if(mb)rc.band=mb;mergeChart(chart,rc);
    var hs=labels.filter(function(l){return /^(people|process|business\s*environment)\s*:/i.test(l.t);});if(hs.length){var last=hs[hs.length-1];heads=[{t:last.t,x:0,y:-1,w:0,h:0}];}
    cv.width=cv.height=0;
   });});})(i);
  return chain.then(function(){return {text:texts.join('\n'),chart:chart,how:ocrPages?'pdf-ocr':'pdf',pages:doc.numPages};});
 });
}
function loadTess(){return window.Tesseract?Promise.resolve():loadScript(LIBS.tess);}
function ocrCanvas(cv,onp){
 return loadTess().then(function(){return Tesseract.recognize(cv,'eng',Object.assign({},{logger:function(m){if(m.status==='recognizing text'&&onp)onp(Math.round(m.progress*100));}},LIBS.tessOpts||{}));}).then(function(r){
  var data=r.data,labels=[];
  (data.lines||[]).forEach(function(ln){var ws=ln.words||[];ws.forEach(function(w,i){var t=w.text;if(/^task$/i.test(t)&&ws[i+1])t='Task '+ws[i+1].text;if(/^business/i.test(t)&&ws[i+1]&&/^environment/i.test(ws[i+1].text))t='Business Environment'+(/:/.test(ws[i+1].text)?':':'');labels.push({t:t,x:w.bbox.x0,y:w.bbox.y0,w:w.bbox.x1-w.bbox.x0,h:w.bbox.y1-w.bbox.y0});});});
  return {text:data.text||'',labels:labels};
 });
}
function enlarge(src,w,h){var k=Math.min(4,Math.max(1,2400/Math.max(w,1))),cv=document.createElement('canvas');cv.width=Math.round(w*k);cv.height=Math.round(h*k);var cx=cv.getContext('2d');cx.imageSmoothingQuality='high';cx.drawImage(src,0,0,cv.width,cv.height);return cv;}
function imageRead(file,onp){
 return createImageBitmap(file).then(function(bmp){
  var cv=enlarge(bmp,bmp.width,bmp.height);
  return ocrCanvas(cv,onp).then(function(o){var rc=readChart(cv,o.labels),mb=window.SR&&SR.markedBand(cv,o.labels.slice());if(mb)rc.band=mb;return {text:o.text,chart:rc,how:'image'};});
 });
}
function fileRead(file,onp){
 var n=file.name.toLowerCase();
 if(/pdf/.test(file.type)||/\.pdf$/.test(n))return pdfRead(file,onp);
 if(/^image\//.test(file.type))return imageRead(file,onp);
 return file.text().then(function(t){return {text:/<html|<body/i.test(t)?t.replace(/<[^>]+>/g,' '):t,chart:{domains:{},tasks:{}}};});
}
var BAND_RE=/(above\s+target|below\s+target|needs\s+improvement|target)/i;
function normBand(s){s=String(s||'').toLowerCase().replace(/\s+/g,' ');return s==='above target'?'Above Target':s==='below target'?'Below Target':s==='needs improvement'?'Needs Improvement':s==='target'?'Target':'';}
var DOM_RE={people:/\bpeople\b/gi,process:/\bprocess\b/gi,be:/business\s*environment|bus(?:iness)?\.?\s*env\.?/gi};
function parseReport(raw,fname){
 if(window.SR){var r=SR.parse(/<html|<body/i.test(String(raw||''))?SR.htmlToText(raw):raw,fname);r.notes='';return r;}
 return parseReportOld(raw,fname);
}
function parseReportOld(raw,fname){
 var t=String(raw||'').replace(/\s+/g,' ');
 var d={source:'',kind:'mock',date:'',pct:'',correct:'',total:'',result:'',band:'',domains:{people:{},process:{},be:{}},notes:'',tasks:{}};
 var found=0;
 Object.keys(DOM_RE).forEach(function(k){
  var re=DOM_RE[k],m;re.lastIndex=0;
  while((m=re.exec(t))){
   var win=t.slice(m.index+m[0].length,m.index+m[0].length+170);
   var stop=win.search(/\bpeople\b|\bprocess\b|business\s*environment/i);if(stop>0)win=win.slice(0,stop);
   var b=win.match(BAND_RE),pm=win.match(/(\d{1,3}(?:\.\d+)?)\s*%/),fr=win.match(/\b(\d{1,3})\s*(?:\/|out of|of)\s*(\d{1,3})\b/i);
   var pct=null;
   if(fr&&+fr[2]>=5&&+fr[2]<=200&&+fr[1]<=+fr[2])pct=Math.round(+fr[1]/+fr[2]*100);
   else if(pm&&+pm[1]<=100&&+pm[1]!==DOMAINS[k].weight)pct=Math.round(+pm[1]);
   if(b||pct!=null){if(b)d.domains[k].band=normBand(b[1]);if(pct!=null)d.domains[k].pct=pct;found++;break;}
  }
 });
 var ov=t.match(/(?:overall|total|your|final)\s*(?:score|result|performance|percentage)?\s*(?:is|was|:|-)?\s*(\d{1,3}(?:\.\d+)?)\s*%/i)||t.match(/(?:score|result)\s*(?:of|:)?\s*(\d{1,3}(?:\.\d+)?)\s*%/i);
 if(ov&&+ov[1]<=100)d.pct=Math.round(+ov[1]);
 var fr2=t.match(/\b(\d{1,3})\s*(?:\/|out of)\s*(\d{2,3})\b\s*(?:questions|correct|points)?/i);
 if(fr2&&+fr2[2]>=10&&+fr2[1]<=+fr2[2]){d.correct=+fr2[1];d.total=+fr2[2];if(d.pct==='')d.pct=Math.round(d.correct/d.total*100);}
 var ob=t.match(/overall[^.]{0,80}?(above\s+target|below\s+target|needs\s+improvement|target)/i);if(ob)d.band=normBand(ob[1]);
 if(/\bPASS(ED)?\b|congratulations/i.test(t)&&!/\bFAIL/i.test(t))d.result='pass';else if(/\bFAIL(ED)?\b|did not pass/i.test(t))d.result='fail';
 var isPMI=(/project management institute|\bPMI\b/i.test(t)&&/\bPMP\b|project management professional/i.test(t))||(/exam analysis/i.test(t)&&/overall performance/i.test(t));
 if(isPMI&&(/ccrs\.pmi\.org|exam analysis|overall performance|exam breakdown/i.test(t)||((d.result||found)&&!/mock exam|practice exam|simulat/i.test(t)))){d.kind='official';d.source='PMI — PMP exam';}
 var srcs=[['PrepCast','PM PrepCast'],['Prepcore','Prepcore'],['Study Hall','PMI Study Hall'],['TIA','TIA Education'],['Udemy','Udemy'],['Simplilearn','Simplilearn'],['PMTraining','PMTraining'],['Brain Sensei','Brain Sensei'],['Talent Triangle','Talent Triangle'],['Coursera','Coursera'],['Velociteach','Velociteach'],['Exam Simulator','Exam simulator']];
 if(!d.source)srcs.some(function(s){if(t.toLowerCase().indexOf(s[0].toLowerCase())>=0){d.source=s[1];return true;}return false;});
 if(!d.source&&fname)d.source=fname.replace(/\.[a-z0-9]+$/i,'').replace(/[_-]+/g,' ').slice(0,40);
 var dm=t.match(/\b(\d{4}-\d{2}-\d{2})\b/)||t.match(/\b((?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{1,2},?\s+\d{4})\b/i)||t.match(/\b(\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{4})\b/i)||t.match(/\b(\d{1,2}\/\d{1,2}\/\d{2,4})\b/);
 if(dm){var dt=new Date(dm[1]);if(!isNaN(dt))d.date=dt.toISOString().slice(0,10);}
 if(d.kind==='official'){/* PMI reports bands, never percentages */['people','process','be'].forEach(function(k){delete d.domains[k].pct;});d.pct='';d.correct='';d.total='';}
 d.found=found+(d.pct!==''?1:0)+(d.result?1:0);
 return d;
}

/* ---------- import UI ---------- */
var pendingFile=null;
function openImport(){
 modal('<span class="eyebrow">Add a score from elsewhere</span><h2>Upload a score report</h2><p>A PDF, screenshot or saved page from your official PMP result, another site’s mock exam, or a course assessment. Above Target reads it on this device and fills in what it finds. You check it before it’s saved.</p><label class="drop" id="impDrop"><input type="file" id="impFile" accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.csv,.html,.htm,application/pdf,image/*,text/*"><b>Drop a report here or tap to choose</b><span>PDF, image, text or web page</span></label><div id="impStatus" class="fine"></div><div class="row" style="margin-top:12px"><button class="btn" data-impmanual>Enter scores by hand instead</button></div><p class="fine">Your file never leaves this device. Screenshots are read with on-device text recognition, which loads once from the web.</p>','');
 var inp=$('#impFile'),drop=$('#impDrop');
 inp.onchange=function(){if(inp.files[0])readImport(inp.files[0]);};
 ['dragenter','dragover'].forEach(function(e){drop.addEventListener(e,function(ev){ev.preventDefault();drop.classList.add('over');});});
 ['dragleave','drop'].forEach(function(e){drop.addEventListener(e,function(ev){ev.preventDefault();drop.classList.remove('over');});});
 drop.addEventListener('drop',function(ev){if(ev.dataTransfer.files[0])readImport(ev.dataTransfer.files[0]);});
}
function readImport(file){
 pendingFile=file;var st=$('#impStatus');st.innerHTML='<span class="spin"></span> Reading '+esc(file.name)+'… this can take up to a minute for a scanned page.';
 fileRead(file,function(p){st.innerHTML='<span class="spin"></span> Reading the page as an image… '+p+'%';}).then(function(res){
  var txt=res.text,d=parseReport(txt,file.name);d.text=String(txt||'').slice(0,4000);
  var ch=res.chart||{domains:{},tasks:{}},nT=0;if(ch.band&&!d.band){d.band=ch.band;d.found++;}
  ['people','process','be'].forEach(function(k){if(ch.domains[k]&&!d.domains[k].band){d.domains[k].band=ch.domains[k];d.found++;}});
  Object.keys(ch.tasks).forEach(function(id){var p=id.split(':');if(+p[1]<=ECO_TASKS[p[0]].length){d.tasks[id]=ch.tasks[id];nT++;}});
  if(nT)d.found++;
  importForm(d,d.found?'Here’s what I found. Check every number against your report, fix anything that’s off, then save.':'I couldn’t find scores in that file. Fill them in below — the file will still be kept with this result if you like.');
 }).catch(function(e){var why=(e&&e.message)||String(e);if(window.console)console.error('Above Target import:',e);importForm(parseReport('',file.name),'I couldn’t read that file automatically ('+why+'). Fill in the scores below — and tell us which file it was so we can fix the reader.');});
}
function bandSel(id,v){return '<select id="'+id+'"><option value="">—</option>'+BANDS.slice().reverse().map(function(b){return '<option'+(v===b?' selected':'')+'>'+b+'</option>';}).join('')+'</select>';}
function importForm(d,msg,editId){
 d=d||{kind:'mock',domains:{people:{},process:{},be:{}},tasks:{}};d.domains=d.domains||{people:{},process:{},be:{}};d.tasks=d.tasks||{};
 var h='<span class="eyebrow">'+(editId?'Edit imported score':'Check and save')+'</span><h2>'+(editId?'Edit score':'Your imported score')+'</h2>'+(msg?'<p class="dim">'+esc(msg)+'</p>':'');
 h+='<div class="iform"><label class="fld">Type<select id="iKind">'+[['official','Official PMP exam result'],['mock','Mock exam from another site'],['training','Course or training assessment']].map(function(o){return '<option value="'+o[0]+'"'+(d.kind===o[0]?' selected':'')+'>'+o[1]+'</option>';}).join('')+'</select></label>';
 h+='<label class="fld">Source<input id="iSource" value="'+esc(d.source||'')+'" placeholder="e.g. PMI, a prep site, your course"></label>';
 h+='<label class="fld">Date taken<input id="iDate" type="date" value="'+esc(d.date||todayStr())+'"></label>';
 h+='<label class="fld">Overall %<input id="iPct" type="number" min="0" max="100" value="'+esc(d.pct)+'" placeholder="if shown"></label>';
 h+='<label class="fld">Correct<input id="iCorrect" type="number" min="0" value="'+esc(d.correct)+'"></label>';
 h+='<label class="fld">Out of<input id="iTotal" type="number" min="0" value="'+esc(d.total)+'"></label>';
 h+='<label class="fld">Overall band'+bandSel('iBand',d.band)+'</label>';
 h+='<label class="fld">Result<select id="iResult"><option value="">—</option><option value="pass"'+(d.result==='pass'?' selected':'')+'>Pass</option><option value="fail"'+(d.result==='fail'?' selected':'')+'>Fail</option></select></label></div>';
 h+='<h4 style="margin-top:8px">By domain</h4><div class="idoms">'+['people','process','be'].map(function(k){var x=d.domains[k]||{};return '<div class="idom"><b>'+esc(DOMAINS[k].label)+'</b><label class="fld">%<input id="iP-'+k+'" type="number" min="0" max="100" value="'+esc(x.pct!=null?x.pct:'')+'"></label><label class="fld">Band'+bandSel('iB-'+k,x.band)+'</label></div>';}).join('')+'</div>';
 h+='<details class="itasks"><summary>Task detail (optional — official reports show a band for each task)</summary>'+['people','process','be'].map(function(k){return '<h4>'+esc(DOMAINS[k].label)+'</h4>'+ECO_TASKS[k].map(function(t,i){var id=k+':'+(i+1);return '<label class="trow"><span>Task '+(i+1)+' · '+esc(t)+'</span>'+bandSel('iT-'+k+'-'+(i+1),d.tasks[id])+'</label>';}).join('');}).join('')+'</details>';
 h+='<label class="fld">Notes<textarea id="iNotes" rows="2" placeholder="Anything to remember about this attempt">'+esc(d.notes||'')+'</textarea></label>';
 if(pendingFile&&!editId)h+='<label class="tog"><input type="checkbox" id="iKeep" checked> Keep the report file in My Library</label>';
 h+='<div class="row" style="margin-top:14px"><button class="btn primary" data-impsave="'+(editId||'')+'">Save score</button><button class="btn ghost" data-close>Cancel</button></div>';
 modal(h,'');
}
function numOrNull(v){return v===''||v==null||isNaN(+v)?null:+v;}
function saveImport(editId){
 var im={id:editId||uid(),kind:$('#iKind').value,source:$('#iSource').value.trim()||impKindLabel($('#iKind').value),date:$('#iDate').value||todayStr(),pct:numOrNull($('#iPct').value),correct:numOrNull($('#iCorrect').value),total:numOrNull($('#iTotal').value),band:$('#iBand').value,result:$('#iResult').value,notes:$('#iNotes').value.trim(),domains:{},tasks:{}};
 ['people','process','be'].forEach(function(k){im.domains[k]={pct:numOrNull($('#iP-'+k).value),band:$('#iB-'+k).value};});
 ['people','process','be'].forEach(function(k){ECO_TASKS[k].forEach(function(_,i){var el=$('#iT-'+k+'-'+(i+1));if(el&&el.value)im.tasks[k+':'+(i+1)]=el.value;});});
 var any=impOverall(im)!=null||im.result||['people','process','be'].some(function(k){return impDomPct(im.domains[k])!=null;});
 if(!any){toast('Add at least an overall score, a result or one domain.');return;}
 im=deepClean(im,null,null);
 S.imports=S.imports||[];
 var i=S.imports.findIndex(function(x){return x.id===im.id;});
 if(i>=0){im.fileId=S.imports[i].fileId;S.imports[i]=im;}else S.imports.push(im);
 var keep=$('#iKeep');
 var done=function(){save();pendingFile=null;closeModal();render(current);showImportReport(im.id);toast('Score added to your readiness');};
 if(keep&&keep.checked&&pendingFile){var fid=uid();libPut({id:fid,name:pendingFile.name,type:pendingFile.type||'',size:pendingFile.size,added:new Date().toISOString(),tag:'Score report',blob:pendingFile}).then(function(){im.fileId=fid;done();}).catch(done);}
 else done();
}
function domainCoachHtml(k){var c=DOMAIN_COACH[k];if(!c)return '';
 return '<div class="cb"><span class="l">'+esc(DOMAINS[k].label)+': what to work on</span><p>'+esc(c.focus)+'</p><p><b>What to look for</b></p><ul>'+c.look.map(function(x){return '<li>'+esc(x)+'</li>';}).join('')+'</ul><p><b>Rules to keep</b></p><ul>'+c.rules.map(function(x){return '<li>'+esc(x)+'</li>';}).join('')+'</ul><p><b>Where to read more</b></p><ul><li><i>PMBOK® Guide, 8th ed.</i> — '+esc(c.pm)+'</li><li><i>Agile Practice Guide</i> — '+esc(c.apg)+'</li></ul><button class="btn sm primary" data-pdom="'+k+'">Practice '+esc(DOMAINS[k].label)+'</button></div>';}
function importReportHtml(im){
 var ov=impOverall(im),band=impBand(im);
 var sc={dom:{},pct:ov==null?'—':ov,c:im.correct!=null?im.correct:'',t:im.total||''};
 var bands={};['people','process','be'].forEach(function(k){var x=im.domains&&im.domains[k]||{};bands[k]=x.band||bandOf(impDomPct(x));});
 var pass=im.kind==='official'&&im.result?im.result==='pass':['Target','Above Target'].indexOf(band)>=0;
 var h='<div class="report"><div class="rhead"><div><span class="eyebrow">'+esc(impKindLabel(im.kind))+' · '+esc(im.source)+' · '+fmtDate(im.date+'T12:00:00')+'</span><h2>'+(im.kind==='official'?'Official score report':'Imported score report')+'</h2></div><div class="verdict '+(pass?'ok':'no')+'"><small>'+(im.kind==='official'&&im.result?'Result':'Estimated result')+'</small><b>'+(im.kind==='official'&&im.result?(im.result==='pass'?'Pass':'Fail'):(band?(pass?'On track to pass':'Not yet'):'—'))+'</b><span>Overall: '+(band||'not reported')+'</span></div></div>';
 h+='<div class="legend">'+BANDS.slice().reverse().map(function(b){return '<span><i style="background:'+BAND_COLORS[b]+'"></i>'+b+'</span>';}).join('')+'</div>';
 h+='<div class="rbreak">'+donutBands(bands,ov,im)+'<div class="rdoms">'+['people','process','be'].map(function(k){var x=im.domains&&im.domains[k]||{},b=bands[k];return '<div class="rdom"><i style="background:'+(b?BAND_COLORS[b]:'#cfcfd6')+'"></i><b>'+esc(DOMAINS[k].label)+'</b><span>'+(b||'Not reported')+(x.pct!=null?' · '+x.pct+'%':'')+'</span></div>';}).join('')+'</div></div>';
 var hasTasks=im.tasks&&Object.keys(im.tasks).length;
 if(hasTasks){h+='<div class="rtasks">'+['people','process','be'].map(function(k){return '<div class="rtg"><h4>'+esc(DOMAINS[k].label)+' tasks</h4>'+ECO_TASKS[k].map(function(nm,i){var b=im.tasks[k+':'+(i+1)];var p=b?BAND_VALUES[b]:null;return '<div class="rt"><span class="tn">Task '+(i+1)+'<small>'+esc(nm)+'</small></span><span class="tb">'+(b?'<i style="width:'+p+'%;background:'+BAND_COLORS[b]+'"></i>':'')+'</span><span class="tv">'+(b?'<em class="nt" title="'+b+'">'+b.split(' ').map(function(w){return w[0];}).join('')+'</em>':'<em class="nt">—</em>')+'</span></div>';}).join('')+'</div>';}).join('')+'</div>';}
 else h+='<p class="fine">No task detail on this report. Use Edit to add task bands if your report shows them.</p>';
 if(im.notes)h+='<p><b>Notes:</b> '+esc(im.notes)+'</p>';
 var weak=['people','process','be'].filter(function(k){var b=bands[k];return b==='Below Target'||b==='Needs Improvement';});
 if(!weak.length){var vals=['people','process','be'].map(function(k){return {k:k,v:impDomPct(im.domains&&im.domains[k])};}).filter(function(x){return x.v!=null;}).sort(function(a,b){return a.v-b.v;});if(vals.length&&vals[0].v<BAND_VALUES['Above Target'])weak=[vals[0].k];}
 h+='<div class="missed"><h3>'+(weak.length?'Where to focus next':'Above Target in every domain reported')+'</h3><p class="dim">Imported reports don’t include the questions themselves, so this coaching is by domain. Your missed-question coaching appears after exams you take here.</p><div class="coach">'+weak.map(domainCoachHtml).join('')+'</div></div>';
 h+='<div class="row" style="margin-top:14px">'+(im.fileId?'<button class="btn sm" data-open="'+im.fileId+'">Open the original report</button>':'')+'<button class="btn sm" data-impedit="'+im.id+'">Edit</button><button class="btn sm ghost" data-impdel="'+im.id+'">Delete</button></div>';
 return h+'</div>';
}
function donutBands(bands,ov,im){
 var cx=210,cy=130,r=100,a0=-Math.PI/2,g='';
 ['people','process','be'].forEach(function(k){var w=DOMAINS[k].weight/100,a1=a0+w*2*Math.PI,large=w>.5?1:0,col=bands[k]?BAND_COLORS[bands[k]]:'#cfcfd6';
  var x0=cx+r*Math.cos(a0),y0=cy+r*Math.sin(a0),x1=cx+r*Math.cos(a1),y1=cy+r*Math.sin(a1);
  g+='<path d="M'+cx+','+cy+' L'+x0.toFixed(1)+','+y0.toFixed(1)+' A'+r+','+r+' 0 '+large+' 1 '+x1.toFixed(1)+','+y1.toFixed(1)+' Z" fill="'+col+'" stroke="var(--surface)" stroke-width="3"/>';
  var am=(a0+a1)/2,lx=cx+(r+22)*Math.cos(am),ly=cy+(r+22)*Math.sin(am);
  g+='<text x="'+lx.toFixed(0)+'" y="'+ly.toFixed(0)+'" text-anchor="'+(Math.cos(am)>0.2?'start':Math.cos(am)<-0.2?'end':'middle')+'" class="dl">'+(DOMAINS[k].short||DOMAINS[k].label)+' '+DOMAINS[k].weight+'%</text>';a0=a1;});
 var big=im.kind==='official'&&im.result?(im.result==='pass'?'PASS':'FAIL'):(ov==null?'—':ov+'%');
 return '<svg viewBox="0 0 420 260" class="donut" role="img" aria-label="Domain breakdown">'+g+'<circle cx="'+cx+'" cy="'+cy+'" r="52" fill="var(--surface)"/><text x="'+cx+'" y="'+(cy+2)+'" text-anchor="middle" class="dc">'+big+'</text><text x="'+cx+'" y="'+(cy+22)+'" text-anchor="middle" class="ds">'+(im.correct!=null&&im.total?im.correct+' / '+im.total:(im.kind==='official'?'PMI result':'imported'))+'</text></svg>';
}
function showImportReport(id){var im=(S.imports||[]).filter(function(x){return x.id===id;})[0];if(!im)return;modal('<div class="mtop"><button class="btn sm" data-print>Print / save PDF</button></div>'+importReportHtml(im),'wide');}

/* ================= Customize (edit everything) ================= */
var edKey='QUESTIONS',edItem=null,edQ={search:'',domain:'all'};
function saveOverrides(){try{localStorage.setItem(CONTENT_KEY,JSON.stringify(contentOverrides));}catch(e){toast('Couldn’t save your edits: storage is full.');}}
function setContent(k,v){v=deepClean(v,k,null);contentOverrides[k]=v;window[k]=v;saveOverrides();if(k==='SCENARIOS'||k==='SCN_CONTEXTS'){rebuildBank();applyQuestionEdits();}}
function resetContent(k){delete contentOverrides[k];window[k]=JSON.parse(JSON.stringify(CONTENT_ORIG[k]));saveOverrides();if(k==='SCENARIOS'||k==='SCN_CONTEXTS'){rebuildBank();applyQuestionEdits();}}
function edMeta(){return EDITABLE.filter(function(e){return e.k===edKey;})[0];}
function isMap(v){return v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length&&Object.keys(v).every(function(k){return v[k]&&typeof v[k]==='object';});}
function itemLabel(v,key){if(key!=null&&typeof key==='string')return key;if(typeof v==='string')return v;if(Array.isArray(v)){var s=v.filter(function(x){return typeof x==='string';})[0];return s||JSON.stringify(v).slice(0,60);}if(v&&typeof v==='object'){var keys=['t','n','w','g','s','title','name','label'];for(var i=0;i<keys.length;i++)if(typeof v[keys[i]]==='string')return v[keys[i]];var f=Object.keys(v).filter(function(k){return typeof v[k]==='string';})[0];return f?v[f]:'(item)';}return String(v);}
function fieldKind(v){if(typeof v==='string')return 'str';if(typeof v==='number')return 'num';if(typeof v==='boolean')return 'bool';if(Array.isArray(v)&&v.every(function(x){return typeof x==='string';}))return 'lines';return 'json';}
function fieldHtml(name,v,label){var k=fieldKind(v),id='f-'+name;
 var l='<span>'+esc(label!=null?label:name)+'</span>';
 if(k==='str')return '<label class="fld">'+l+'<textarea id="'+id+'" rows="'+Math.min(6,Math.max(1,Math.ceil(v.length/70)))+'">'+esc(v)+'</textarea></label>';
 if(k==='num')return '<label class="fld">'+l+'<input id="'+id+'" type="number" step="any" value="'+v+'"></label>';
 if(k==='bool')return '<label class="tog"><input id="'+id+'" type="checkbox"'+(v?' checked':'')+'> '+esc(label||name)+'</label>';
 if(k==='lines')return '<label class="fld">'+l+' <small>(one per line)</small><textarea id="'+id+'" rows="'+Math.min(10,v.length+1)+'">'+esc(v.join('\n'))+'</textarea></label>';
 return '<label class="fld">'+l+' <small>(advanced: JSON)</small><textarea id="'+id+'" rows="8" class="mono">'+esc(JSON.stringify(v,null,1))+'</textarea></label>';}
function readField(name,orig){var el=$('#f-'+name),k=fieldKind(orig);if(!el)return orig;
 if(k==='str')return el.value;if(k==='num')return el.value===''?0:+el.value;if(k==='bool')return el.checked;
 if(k==='lines')return el.value.split('\n').map(function(s){return s.trim();}).filter(Boolean);
 return JSON.parse(el.value);}
function itemFormHtml(v){
 if(v===null||typeof v!=='object')return fieldHtml('v',v,'Value');
 if(Array.isArray(v)){if(v.every(function(x){return typeof x!=='object';}))return v.map(function(x,i){return fieldHtml('i'+i,x,'Part '+(i+1));}).join('');return fieldHtml('v',v,'Value');}
 return Object.keys(v).map(function(k){return fieldHtml('k_'+k,v[k],fieldName(k));}).join('');
}
var FIELD_NAMES={t:'Title',d:'Description',n:'Name',q:'Question',c:'Color',k:'Key',cue:'Spot it',not:'Trap',w:'Word / answer',m:'Meaning',good:'Good answers',bad:'Bad answers',s:'Scenario',a:'Correct step (0 = first)',g:'Group',r:'Rules',u:'Link',look:'What to look for',rule:'Rule',flow:'Flow to open',pm:'PMBOK 8 pointer',apg:'Agile Practice Guide pointer',focus:'Focus',rules:'Rules',label:'Label',short:'Short label',weight:'Weight (%)',min:'Minutes',items:'Items',steps:'Steps'};
function fieldName(k){return FIELD_NAMES[k]||k;}
function readItem(v){
 if(v===null||typeof v!=='object')return readField('v',v);
 if(Array.isArray(v)){if(v.every(function(x){return typeof x!=='object';}))return v.map(function(x,i){return readField('i'+i,x);});return readField('v',v);}
 var o={};Object.keys(v).forEach(function(k){o[k]=readField('k_'+k,v[k]);});return o;
}
function blankLike(v){if(typeof v==='string')return '';if(typeof v==='number')return 0;if(typeof v==='boolean')return false;if(Array.isArray(v))return v.length&&v.every(function(x){return typeof x!=='object';})?v.map(blankLike):[];if(v&&typeof v==='object'){var o={};for(var k in v)o[k]=blankLike(v[k]);return o;}return '';}
function rCustomize(){
 var groups={};EDITABLE.forEach(function(e){(groups[e.g]=groups[e.g]||[]).push(e);});
 var h='<div class="card intro"><span class="eyebrow">Customize</span><h2>Make it yours</h2><p>Every question, rule, flow, coaching note, score setting and link in Above Target can be edited here. Your edits are saved on this device and included in your backups. Reset any section to bring back the original.</p></div>';
 h+='<div class="edwrap"><nav class="edlist">'+Object.keys(groups).map(function(g){return '<h4>'+esc(g)+'</h4>'+groups[g].map(function(e){var mod=e.special?!!contentOverrides.__questions:(e.k in contentOverrides);return '<button class="'+(e.k===edKey?'on':'')+'" data-edk="'+e.k+'">'+esc(e.l)+(mod?' <i>edited</i>':'')+'</button>';}).join('');}).join('')+'<button class="btn sm ghost" data-edresetall style="margin-top:12px">Reset all edits</button></nav><div class="edmain" id="edMain"></div></div>';
 $('#p-customize').innerHTML=h;drawEditor();
}
function drawEditor(){
 var m=edMeta(),el=$('#edMain');if(!el)return;
 if(m.special==='questions'){drawQEditor();return;}
 var v=window[m.k],h='<div class="card"><div class="edhead"><div><span class="eyebrow">'+esc(m.g)+'</span><h3>'+esc(m.l)+'</h3></div>'+((m.k in contentOverrides)?'<button class="btn sm ghost" data-edreset>Reset to original</button>':'')+'</div>';
 if(typeof v==='string'){h+=fieldHtml('v',v,'Text')+'<button class="btn primary" data-edsave="__whole">Save</button>';}
 else if(Array.isArray(v)){
  h+='<div class="edrows">'+v.map(function(it,i){return '<div class="edrow"><span>'+esc(itemLabel(it)).slice(0,90)+'</span><div><button class="btn sm" data-edopen="'+i+'">Edit</button><button class="btn sm ghost" data-edmove="'+i+':-1" '+(i===0?'disabled':'')+'>↑</button><button class="btn sm ghost" data-edmove="'+i+':1" '+(i===v.length-1?'disabled':'')+'>↓</button><button class="btn sm ghost" data-eddel="'+i+'">✕</button></div></div>';}).join('')+'</div><button class="btn" data-edadd>+ Add item</button>';
 } else if(isMap(v)){
  h+='<div class="edrows">'+Object.keys(v).map(function(k){return '<div class="edrow"><span><b>'+esc(k)+'</b> · '+esc(itemLabel(v[k])).slice(0,70)+'</span><div><button class="btn sm" data-edopen="'+esc(k)+'">Edit</button><button class="btn sm ghost" data-eddel="'+esc(k)+'">✕</button></div></div>';}).join('')+'</div><button class="btn" data-edadd>+ Add entry</button>';
 } else {h+=itemFormHtml(v)+'<button class="btn primary" data-edsave="__whole">Save</button>';}
 h+='</div>';
 if(edItem!=null&&!(typeof v==='string')&&(Array.isArray(v)||isMap(v))){var it=v[edItem];if(it!==undefined)h+='<div class="card edform"><span class="eyebrow">Editing</span><h3>'+esc(itemLabel(it,isMap(v)?edItem:null)).slice(0,90)+'</h3>'+itemFormHtml(it)+'<div class="row"><button class="btn primary" data-edsave="'+esc(edItem)+'">Save</button><button class="btn ghost" data-edcancel>Close</button></div></div>';}
 el.innerHTML=h;
}
function edSave(which){
 var m=edMeta(),v=JSON.parse(JSON.stringify(window[m.k]));
 try{
  if(which==='__whole')v=typeof v==='string'?readField('v',v):readItem(v);
  else if(Array.isArray(v))v[+which]=readItem(v[+which]);
  else v[which]=readItem(v[which]);
 }catch(e){toast('Check the JSON field: '+e.message);return;}
 setContent(m.k,v);toast('Saved');rCustomize();
}
/* question editor */
function qById(id){return QUESTIONS.filter(function(q){return q.id===id;})[0];}
function qEdits(){var o=contentOverrides.__questions||(contentOverrides.__questions={edits:{},deleted:[],added:[]});o.edits=o.edits||{};o.deleted=o.deleted||[];o.added=o.added||[];return o;}
function drawQEditor(){
 var list=QUESTIONS.filter(function(q){return (edQ.domain==='all'||q.domain===edQ.domain)&&(!edQ.search||(q.prompt+' '+q.task+' '+q.id).toLowerCase().indexOf(edQ.search.toLowerCase())>=0);});
 var h='<div class="card"><div class="edhead"><div><span class="eyebrow">Questions</span><h3>Question bank · '+QUESTIONS.length.toLocaleString()+' questions</h3></div><button class="btn sm primary" data-addq>+ Add questions</button>'+(contentOverrides.__questions?'<button class="btn sm ghost" data-edreset>Reset to original</button>':'')+'</div>';
 h+='<div class="filters"><label>Search<input id="qSearch" value="'+esc(edQ.search)+'" placeholder="words in the question"></label><label>Domain<select id="qDom"><option value="all">All</option>'+Object.keys(DOMAINS).map(function(k){return '<option value="'+k+'"'+(edQ.domain===k?' selected':'')+'>'+esc(DOMAINS[k].label)+'</option>';}).join('')+'</select></label><button class="btn primary" data-qnew>+ New question</button></div>';
 h+='<div class="edrows" style="margin-top:12px">'+list.slice(0,40).map(function(q){return '<div class="edrow"><span><small class="chip">'+esc(DOMAINS[q.domain].label)+'</small>'+(q.__gen?'<small class="chip ghost">auto-generated</small>':q.__bank?'<small class="chip ghost">'+(q.caseId?'case study':'scenario '+esc(q.fam))+'</small>':q.user?'<small class="chip ghost">added by you</small>':'')+esc(q.__gen?(q.mnemonic||q.id)+' (numbers change each time)':q.prompt).slice(0,120)+'</span><div><button class="btn sm" data-qedit="'+q.id+'">Edit</button><button class="btn sm ghost" data-qdel="'+q.id+'">✕</button></div></div>';}).join('')+(list.length>40?'<p class="fine">Showing 40 of '+list.length+'. Search to narrow it down.</p>':'')+'</div></div>';
 if(edItem)h+=qFormHtml(edItem==='__new'?null:qById(edItem));
 $('#edMain').innerHTML=h;
 $('#qSearch').oninput=function(e){edQ.search=e.target.value;var pos=e.target.selectionStart;drawQEditor();var s=$('#qSearch');s.focus();s.setSelectionRange(pos,pos);};
 $('#qDom').onchange=function(e){edQ.domain=e.target.value;drawQEditor();};
 var fd=$('#qfDomain');if(fd)fd.onchange=function(){var t=$('#qfTask');t.innerHTML=ECO_TASKS[fd.value].map(function(n,i){return '<option>Task '+(i+1)+' — '+esc(n)+'</option>';}).join('');};
}
function qFormHtml(q){
 if(q&&(q.format&&q.format!=='single'||q.graphic)&&!q.__gen){var cp={};['domain','task','type','format','difficulty','prompt','choices','correct','pick','left','right','blanks','graphic','zones','explain','mnemonic','patterns'].forEach(function(k){if(q[k]!==undefined)cp[k]=q[k];});
  return '<div class="card edform"><span class="eyebrow">Edit question · '+esc(FORMAT_LABELS[fmtOf(q)])+'</span><p class="fine">This question uses the '+esc(FORMAT_LABELS[fmtOf(q)])+' format, so it is edited as structured text. Keep the same fields; “correct” uses positions counted from 0.</p><label class="fld"><textarea id="qfJson" rows="16" class="mono">'+esc(JSON.stringify(cp,null,1))+'</textarea></label><div class="row"><button class="btn primary" data-qsavejson="'+esc(q.id)+'">Save question</button><button class="btn ghost" data-edcancel>Close</button></div></div>';}
 var gen=q&&q.__gen;var x=q&&!gen?q:{domain:q?q.domain:'people',task:q?q.task:'',type:q?q.type:'situational',prompt:'',choices:['','','',''],correct:0,explain:'',mnemonic:q?q.mnemonic||'':'',patterns:q?q.patterns||[]:[]};
 var h='<div class="card edform"><span class="eyebrow">'+(q?'Edit question':'New question')+'</span>'+(gen?'<p class="fine">This is an auto-generated question whose numbers change each time. Saving here replaces it with one fixed question.</p>':'');
 h+='<div class="iform"><label class="fld">Domain<select id="qfDomain">'+Object.keys(DOMAINS).map(function(k){return '<option value="'+k+'"'+(x.domain===k?' selected':'')+'>'+esc(DOMAINS[k].label)+'</option>';}).join('')+'</select></label>';
 h+='<label class="fld">ECO task<select id="qfTask">'+ECO_TASKS[x.domain].map(function(n,i){var v='Task '+(i+1)+' — '+n;return '<option'+(String(x.task).indexOf('Task '+(i+1)+' ')===0?' selected':'')+'>'+esc(v)+'</option>';}).join('')+'</select></label>';
 h+='<label class="fld">Type<select id="qfType">'+['situational','knowledge','formula'].map(function(t){return '<option'+(x.type===t?' selected':'')+'>'+t+'</option>';}).join('')+'</select></label></div>';
 h+='<label class="fld">Question<textarea id="qfPrompt" rows="3">'+esc(x.prompt)+'</textarea></label>';
 h+=x.choices.map(function(c,i){return '<label class="fld chrow"><span><input type="radio" name="qfCorrect" value="'+i+'"'+(x.correct===i?' checked':'')+'> Choice '+'ABCD'[i]+(x.correct===i?' (correct)':'')+'</span><textarea id="qfC'+i+'" rows="2">'+esc(c)+'</textarea></label>';}).join('');
 h+='<p class="fine">Select the correct choice with its circle. Choices are shuffled when shown.</p>';
 h+='<label class="fld">Explanation<textarea id="qfExplain" rows="3">'+esc(x.explain)+'</textarea></label>';
 h+='<label class="fld">Memory line<input id="qfMnemonic" value="'+esc(x.mnemonic||'')+'"></label>';
 h+='<div class="fld"><span>Thinking patterns (drive the coaching)</span><div class="pchecks">'+Object.keys(PATTERN_COACH).map(function(p){return '<label><input type="checkbox" class="qfPat" value="'+p+'"'+((x.patterns||[]).indexOf(p)>=0?' checked':'')+'> '+esc(PATTERN_COACH[p].rule)+'</label>';}).join('')+'</div></div>';
 h+='<div class="row"><button class="btn primary" data-qsave="'+(q?q.id:'__new')+'">Save question</button><button class="btn ghost" data-edcancel>Close</button></div></div>';
 return h;
}
function qSave(id){
 var choices=[0,1,2,3].map(function(i){return $('#qfC'+i).value.trim();});
 var c=$$('input[name="qfCorrect"]').filter(function(r){return r.checked;})[0];
 var nq={domain:$('#qfDomain').value,task:$('#qfTask').value,type:$('#qfType').value,prompt:$('#qfPrompt').value.trim(),choices:choices,correct:c?+c.value:0,explain:$('#qfExplain').value.trim(),mnemonic:$('#qfMnemonic').value.trim(),patterns:$$('.qfPat').filter(function(x){return x.checked;}).map(function(x){return x.value;})};
 if(!nq.prompt||choices.some(function(x){return !x;})){toast('Add the question and all four choices.');return;}
 var o=qEdits();
 if(id==='__new'){nq.id='u'+uid();o.added.push(nq);}
 else{var added=o.added.filter(function(a){return a.id===id;})[0];if(added){Object.assign(added,nq);}else o.edits[id]=nq;}
 saveOverrides();applyQuestionEdits();edItem=null;toast('Question saved');drawQEditor();
}
function qDelete(id){if(!confirm('Delete this question?'))return;var o=qEdits();var i=o.added.findIndex(function(a){return a.id===id;});if(i>=0)o.added.splice(i,1);else if(o.deleted.indexOf(id)<0)o.deleted.push(id);saveOverrides();applyQuestionEdits();drawQEditor();}

function extraClick(t,ds){
 if('impopen' in ds){openImport();return true;}
 if('impmanual' in ds){pendingFile=null;importForm(null,'Copy the numbers from your report. Fill in what it shows; leave the rest blank.');return true;}
 if(ds.impsave!=null){saveImport(ds.impsave||null);return true;}
 if(ds.impedit){var im=(S.imports||[]).filter(function(x){return x.id===ds.impedit;})[0];if(im){pendingFile=null;importForm(JSON.parse(JSON.stringify(im)),'',im.id);}return true;}
 if(ds.impdel){if(confirm('Delete this imported score?')){S.imports=(S.imports||[]).filter(function(x){return x.id!==ds.impdel;});save();closeModal();render(current);}return true;}
 if(ds.impreport){showImportReport(ds.impreport);return true;}
 if(ds.pdom){closeModal();pf.domain=ds.pdom;pf.type='all';pf.n=20;startPractice();return true;}
 if(ds.edk){edKey=ds.edk;edItem=null;rCustomize();return true;}
 if(ds.edopen!=null){edItem=ds.edopen;drawEditor();var f=$('.edform');if(f)f.scrollIntoView({behavior:'smooth',block:'start'});return true;}
 if('edcancel' in ds){edItem=null;drawEditor();return true;}
 if(ds.edsave!=null){edSave(ds.edsave);return true;}
 if('edadd' in ds){var m=edMeta(),v=JSON.parse(JSON.stringify(window[m.k]));
  if(Array.isArray(v)){v.push(v.length?blankLike(v[0]):'');setContent(m.k,v);edItem=String(v.length-1);rCustomize();}
  else{var key=prompt('Name for the new entry (letters, numbers, dashes):');if(!key)return true;key=key.trim().replace(/[^\w-]/g,'-');if(v[key]){toast('That name is taken.');return true;}var first=v[Object.keys(v)[0]];v[key]=first?blankLike(first):{};setContent(m.k,v);edItem=key;rCustomize();}
  return true;}
 if(ds.eddel!=null){if(!confirm('Delete this item?'))return true;var m2=edMeta(),v2=JSON.parse(JSON.stringify(window[m2.k]));if(Array.isArray(v2))v2.splice(+ds.eddel,1);else delete v2[ds.eddel];setContent(m2.k,v2);edItem=null;rCustomize();return true;}
 if(ds.edmove){var m3=edMeta(),v3=JSON.parse(JSON.stringify(window[m3.k])),p=ds.edmove.split(':'),i=+p[0],j=i+(+p[1]);var tmp=v3[i];v3[i]=v3[j];v3[j]=tmp;setContent(m3.k,v3);rCustomize();return true;}
 if('edreset' in ds){if(!confirm('Reset this section to the original?'))return true;var m4=edMeta();if(m4.special){delete contentOverrides.__questions;saveOverrides();location.reload();return true;}resetContent(m4.k);edItem=null;rCustomize();return true;}
 if('edresetall' in ds){if(confirm('Remove every edit you’ve made to the app’s content?')){localStorage.removeItem(CONTENT_KEY);location.reload();}return true;}
 if(ds.qedit){edItem=ds.qedit;drawQEditor();var f2=$('.edform');if(f2)f2.scrollIntoView({behavior:'smooth',block:'start'});return true;}
 if('qnew' in ds){edItem='__new';drawQEditor();var f3=$('.edform');if(f3)f3.scrollIntoView({behavior:'smooth',block:'start'});return true;}
 if(ds.qsave){qSave(ds.qsave);return true;}
 if(ds.qsavejson){var nq;try{nq=JSON.parse($('#qfJson').value);}catch(er){toast('Check the text: '+er.message);return true;}var o=qEdits(),id=ds.qsavejson,ad=o.added.filter(function(x){return x.id===id;})[0];if(ad)Object.assign(ad,nq);else o.edits[id]=nq;saveOverrides();applyQuestionEdits();edItem=null;toast('Question saved');drawQEditor();return true;}
 if(ds.qdel){qDelete(ds.qdel);return true;}
 return false;
}

/* ================= Help Center, guided tour, search ================= */
var ICONS={
 wave:'<path d="M7 11V6a1.5 1.5 0 0 1 3 0v5M10 10V4.5a1.5 1.5 0 0 1 3 0V10M13 10V5.5a1.5 1.5 0 0 1 3 0V12M16 11a1.5 1.5 0 0 1 3 0v3a7 7 0 0 1-7 7h-1a6 6 0 0 1-5-2.7L3.5 14a1.6 1.6 0 0 1 2.6-1.8L7 13.5"/>',
 menu:'<path d="M4 6h16M4 12h16M4 18h10"/>',search:'<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',help:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7M12 17h.01"/>',
 target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',chart:'<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',bolt:'<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
 bars:'<path d="M4 6h10M4 12h16M4 18h7"/>',flag:'<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',doc:'<path d="M6 2h9l5 5v15H6z"/><path d="M14 2v6h6M9 13h6M9 17h6"/>',
 bulb:'<path d="M12 3a6 6 0 0 0-4 10.5V17h8v-3.5A6 6 0 0 0 12 3z"/><path d="M10 21h4"/>',steps:'<path d="M4 20h4v-4h4v-4h4V8h4"/>',clock:'<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M9 2h6"/>',
 upload:'<path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>',check:'<path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9"/>',list:'<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>',
 cards:'<rect x="3" y="6" width="14" height="14" rx="2"/><path d="M7 3h12a2 2 0 0 1 2 2v12"/>',book:'<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5"/>',cart:'<path d="M6 2h9l5 5v15H6z"/><path d="M14 2v6h6M12 12v6M9 15l3 3 3-3"/>',
 edit:'<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',user:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',phone:'<rect x="6" y="2" width="12" height="20" rx="3"/><path d="M11 18h2"/>',cloud:'<path d="M7 18a5 5 0 1 1 1-9.9A6 6 0 0 1 19.5 10 4 4 0 0 1 18 18z"/>'
};
function icon(n,cls){return '<svg viewBox="0 0 24 24" class="'+(cls||'')+'">'+(ICONS[n]||ICONS.help)+'</svg>';}
var TAB_GUIDE=[
 {tab:'dashboard',icon:'target',t:'Dashboard',d:'Readiness ring, your numbers, the weakest area, score trend and every report.'},
 {tab:'method',icon:'bulb',t:'PMP Mindset',d:'Mindset themes, the Decision Hierarchy, rules, the drill, signal words, flows, traps and formulas.'},
 {tab:'exams',icon:'clock',t:'Exams',d:'Diagnostic and timed mocks scored like PMI, plus scores you import from anywhere.'},
 {tab:'practice',icon:'check',t:'Practice',d:'Rounds by domain, type or task with coaching on every miss.'},
 {tab:'progress',icon:'target',t:'Progression',d:'Your badge library, streaks and how close you are to the next badge.'},
 {tab:'calc',icon:'check',t:'Calculator',d:'Every PMP formula with live results, quiz mode and a floating window.'},
 {tab:'flashcards',icon:'cards',t:'Flashcards',d:'Five decks to flip through, from formulas to the Decision Hierarchy.'},
 {tab:'library',icon:'book',t:'My Library',d:'Your own guides and course files, stored on this device.'},
 {tab:'materials',icon:'cart',t:'Get Materials',d:'Where to get the official guides and approved training.'},
 {tab:'customize',icon:'edit',t:'Customize',d:'Edit every question, rule, flow, setting and link.'},
 {tab:'settings',icon:'user',t:'Settings',d:'Profile, theme, install, backup and reset.'}
];
function openHelp(){
 var h='<div class="help"><div class="hhero"><div class="hhicon">'+icon('help')+'</div><div><span class="eyebrow">Help Center</span><h2>How can we help?</h2><p>Take the full tour, jump into a guide for any tab, or search for anything.</p></div></div>';
 h+='<div class="row"><button class="btn primary" data-tour-start="0">▶ Take the full tour</button><button class="btn" data-help-search>Search the app</button></div>';
 h+='<h3 class="gh">Guides for every tab</h3><div class="hgrid">'+TAB_GUIDE.map(function(g){return '<button class="hcard" data-tour-tab="'+g.tab+'"><span class="hci">'+icon(g.icon)+'</span><b>'+esc(g.t)+'</b><span>'+esc(g.d)+'</span><em>Show me →</em></button>';}).join('')+'</div>';
 h+='<h3 class="gh">The Decision Hierarchy in one picture</h3><div class="hlad">'+LADDER.map(function(r,i){return '<div style="--c:'+col(r.c)+'"><b>'+(i+1)+'</b><span>'+esc(r.n)+'</span></div>';}).join('<i>→</i>')+'<div class="jump"><b>!</b><span>'+esc(RED_LINES.t)+'</span></div></div>';
 h+='<h3 class="gh">Common questions</h3>'+HELP_FAQ.map(function(f,i){return '<details class="mq"'+(i===0?' open':'')+'><summary>'+esc(f[0])+'</summary><p class="dim" style="margin:8px 0 0">'+esc(f[1])+'</p></details>';}).join('');
 h+='<p class="fine">Keyboard: / or Ctrl+K to search · ? for help · arrow keys move through the tour · Esc closes.</p></div>';
 modal(h,'wide');
}
/* ---------- guided tour ---------- */
var tour=null;
function startTour(i,only){
 closeModal();
 var steps=TOUR.map(function(s,ix){return {s:s,ix:ix};});
 if(only)steps=steps.filter(function(x){return x.s.tab===only;});
 if(!steps.length)return;
 tour={steps:steps,i:Math.max(0,Math.min(i||0,steps.length-1))};drawTour();
}
function endTour(){tour=null;var o=$('#tour');if(o)o.remove();window.removeEventListener('resize',drawTour);}
function drawTour(){
 if(!tour)return;var st=tour.steps[tour.i].s;
 if(current!==st.tab)go(st.tab);
 var o=$('#tour');if(!o){o=document.createElement('div');o.id='tour';o.setAttribute('role','dialog');o.setAttribute('aria-modal','true');document.body.appendChild(o);window.addEventListener('resize',drawTour);}
 var el=null;if(st.sel)$$(st.sel).some(function(x){if(x.offsetParent||getComputedStyle(x).position==='fixed'){el=x;return true;}return false;});
 var spot='',r=null,pad=8;
 if(el){el.scrollIntoView({block:'center',behavior:'instant'});r=el.getBoundingClientRect();
  spot='<div class="tspot" style="top:'+(r.top-pad)+'px;left:'+(r.left-pad)+'px;width:'+(r.width+pad*2)+'px;height:'+(r.height+pad*2)+'px"></div>';}
 var n=tour.steps.length,ix=tour.i;
 var card='<div class="tcard '+(el?'placed':'center')+'">';
 card+='<div class="tci">'+icon(st.icon)+'<span>'+(ix+1)+' / '+n+'</span></div><h3>'+esc(st.t)+'</h3><p>'+esc(st.d)+'</p>';
 card+='<div class="tdots">'+tour.steps.map(function(_,k){return '<i class="'+(k===ix?'on':k<ix?'done':'')+'"></i>';}).join('')+'</div>';
 card+='<div class="tnav"><button class="btn sm ghost" data-tour-end>Skip tour</button><span></span><button class="btn sm" data-tour-prev '+(ix===0?'disabled':'')+'>← Back</button><button class="btn sm primary" data-tour-next>'+(ix===n-1?'Finish ✓':'Next →')+'</button></div></div>';
 o.innerHTML='<div class="tshade'+(el?' has':'')+'"></div>'+spot+card;
 if(el){/* place the card where it fits: below, above, or the far corner — always fully on screen */
  var c=$('.tcard',o),ch=c.offsetHeight,cw=c.offsetWidth,W=window.innerWidth,H=window.innerHeight,top;
  if(r.bottom+pad+12+ch<=H-8)top=r.bottom+pad+12;else if(r.top-pad-12-ch>=8)top=r.top-pad-12-ch;else top=(r.top+r.height/2<H/2)?H-ch-12:12;
  var left=Math.max(12,Math.min(W-cw-12,r.left));
  c.style.top=top+'px';c.style.left=left+'px';
 }
 var nb=$('[data-tour-next]',o);if(nb)nb.focus({preventScroll:true});
}
/* ---------- search ---------- */
var libCache=[];
function refreshLibCache(){libAll().then(function(l){libCache=l.map(function(f){return {id:f.id,name:f.name,tag:f.tag};});}).catch(function(){});}
var ACTIONS=[
 ['Start the diagnostic','baseline first exam test 30',function(){startExam('diagnostic');}],
 ['Take a 60-question mock','mock exam timed practice test',function(){startExam('mock60');}],
 ['Take a full-length 180-question mock','full mock exam 240 minutes',function(){startExam('mock180');}],
 ['Upload a score report','import score official pmp result pdf screenshot mock other site',function(){openImport();}],
 ['Enter a score by hand','import manual score add result',function(){pendingFile=null;importForm(null,'Copy the numbers from your report.');}],
 ['Start a practice round','practice questions quiz drill',function(){go('practice');}],
 ['Drill my weakest patterns','weak patterns drill fix',function(){startExam('weak');}],
 ['Add a file to My Library','upload pdf book guide document library',function(){go('library');setTimeout(function(){var i=$('#libIn');if(i)i.click();},50);}],
 ['Back up my progress','backup export save cloud move device',function(){go('settings');}],
 ['Load a backup','restore import backup device',function(){go('settings');}],
 ['Install the app','install home screen offline pwa desktop',function(){go('settings');}],
 ['Set my exam date','exam date countdown profile',function(){go('settings');}],
 ['Switch to dark mode','theme dark light',function(){go('settings');}],
 ['See my badges and streaks','progression badges streak achievements rewards',function(){go('progress');}],
 ['Open the formula calculator','calculator formula evm cpi spi eac pert float npv emv communication channels',function(){go('calc');}],
 ['Pop out the calculator','floating calculator window formula',function(){if(typeof PMCalc!=='undefined')PMCalc.float();}],
 ['Add questions','add new question bank import upload paste csv scenario ai generate',function(){openAddQuestions();}],
 ['Add my own question','new question custom edit bank',function(){edKey='QUESTIONS';edItem='__new';go('customize');}],
 ['Practice case studies','case study scenario linked questions',function(){startCasePractice(2);}],
 ['Edit app content','customize edit change rules flows settings',function(){go('customize');}],
 ['Take the guided tour','tour help walkthrough guide wizard',function(){startTour(0);}],
 ['Open the Help Center','help faq questions support',function(){openHelp();}],
 ['Try the Hierarchy drill','drill decision hierarchy practice steps',function(){methodTab='drill';go('method');}],
 ['Erase my progress','reset start over clear',function(){go('settings');}]
];
function searchIndex(){
 var r=[];
 Object.keys(TITLES).forEach(function(k){r.push({g:'Go to',t:TITLES[k],h:TITLES[k]+' tab page',run:function(){go(k);}});});
 ACTIONS.forEach(function(a){r.push({g:'Do',t:a[0],h:a[0]+' '+a[1],run:a[2]});});
 libCache.forEach(function(f){r.push({g:'My Library',t:f.name,s:f.tag||'',h:f.name+' '+(f.tag||'')+' file document pdf',run:function(){go('library');openFile(f.id);}});});
 S.attempts.forEach(function(a){var sc=score(a.items);r.push({g:'Score reports',t:a.title+' · '+sc.pct+'%',s:fmtDate(a.date),h:a.title+' report score '+fmtDate(a.date),run:function(){showReport(a.id);}});});
 (S.imports||[]).forEach(function(im){r.push({g:'Score reports',t:im.source+' · '+impKindLabel(im.kind),s:fmtDate(im.date+'T12:00:00'),h:im.source+' '+impKindLabel(im.kind)+' imported official report',run:function(){showImportReport(im.id);}});});
 var mt=function(t,sub){return function(){methodTab=sub;go('method');};};
 LADDER.forEach(function(x,i){r.push({g:'PMP Mindset',t:'Step '+(i+1)+': '+x.n,s:x.q,h:'decision hierarchy step '+x.n+' '+x.q+' '+x.d,run:mt('','ladder')});});
 r.push({g:'PMP Mindset',t:RED_LINES.t,s:RED_LINES.d,h:RED_LINES.t+' '+RED_LINES.d+' escalate ethics safety fraud',run:mt('','ladder')});
 MINDSET_THEMES.forEach(function(x){r.push({g:'PMP Mindset',t:x.t,s:x.d,h:'theme '+x.t+' '+x.d,run:mt('','overview')});});
 MINDSET_RULES.forEach(function(g){g.r.forEach(function(x){r.push({g:'Mindset rules',t:x[0],s:x[1],h:x[0]+' '+x[1]+' '+g.g,run:mt('','rules')});});});
 SIGNALS.forEach(function(x){r.push({g:'Signal words',t:x.w,s:x.m,h:'signal word '+x.w+' '+x.m+' '+x.d,run:mt('','signals')});});
 Object.keys(FLOWS).forEach(function(k){r.push({g:'Decision flows',t:FLOWS[k].t,h:'flow flowchart decision tree '+FLOWS[k].t,run:function(){walkFlow(k);}});});
 TRAPS.forEach(function(x){r.push({g:'Traps',t:x[0],s:x[1],h:'trap '+x[0]+' '+x[1],run:mt('','traps')});});
 GLOSSARY.forEach(function(x){var ex=acronymsIn(x[0]).map(function(y){return y.x;}).join(', ');r.push({g:'Formulas & terms',t:x[0]+(ex?' ('+ex+')':''),s:x[1],h:'formula term glossary '+x[0]+' '+ex+' '+x[1],run:mt('','glossary')});});
 Object.keys(ACRONYMS).forEach(function(k){if(!GLOSSARY.some(function(g){return g[0]===k;}))r.push({g:'Acronyms',t:k+' ('+ACRONYMS[k]+')',h:'acronym '+k+' '+ACRONYMS[k],run:function(){fdeck='terms';go('flashcards');}});});
 Object.keys(ECO_TASKS).forEach(function(d){ECO_TASKS[d].forEach(function(t,i){r.push({g:'Practice a task',t:DOMAINS[d].label+' Task '+(i+1)+': '+t,h:'eco task '+t+' '+DOMAINS[d].label,run:function(){go('practice');startPractice(d+':'+(i+1));}});});});
 QUESTIONS.forEach(function(q){if(q.__gen||q.__bank)return;var pt=promptText(q);r.push({g:'Questions',t:pt.slice(0,90)+(pt.length>90?'…':''),s:DOMAINS[q.domain].label+(q.format?' · '+FORMAT_LABELS[fmtOf(q)]:''),h:pt+' '+(q.choices||q.left||[]).join(' '),run:function(){edKey='QUESTIONS';edItem=q.id;go('customize');}});});
 TOUR.forEach(function(x,i){r.push({g:'Help',t:x.t,s:x.d,h:'help how '+x.t+' '+x.d,run:function(){startTour(i);}});});
 HELP_FAQ.forEach(function(x){r.push({g:'Help',t:x[0],s:x[1],h:'faq help '+x[0]+' '+x[1],run:function(){openHelp();}});});
 return r;
}
var srch={items:[],sel:0};
function doSearch(q){
 var box=$('#searchRes');q=String(q||'').trim().toLowerCase();
 if(!q){box.innerHTML='';box.classList.remove('on');srch.items=[];return;}
 var terms=q.split(/\s+/);
 var hits=searchIndex().map(function(x){var hay=(x.t+' '+(x.s||'')+' '+x.h).toLowerCase();if(!terms.every(function(t){return hay.indexOf(t)>=0;}))return null;var sc=0,tl=x.t.toLowerCase();if(tl.indexOf(q)===0)sc+=10;else if(tl.indexOf(q)>=0)sc+=6;terms.forEach(function(t){if(tl.indexOf(t)>=0)sc+=2;});if(x.g==='Go to'||x.g==='Do')sc+=3;if(x.g==='Questions')sc-=2;return {x:x,sc:sc};}).filter(Boolean).sort(function(a,b){return b.sc-a.sc;}).slice(0,14).map(function(h){return h.x;});
 srch.items=hits;srch.sel=0;
 if(!hits.length){box.innerHTML='<div class="sempty">No matches for “'+esc(q)+'”.</div>';box.classList.add('on');return;}
 var last='';box.innerHTML=hits.map(function(x,i){var hd=x.g!==last?'<div class="sg">'+esc(x.g)+'</div>':'';last=x.g;return hd+'<button class="sr'+(i===0?' on':'')+'" data-sr="'+i+'"><b>'+esc(x.t)+'</b>'+(x.s?'<span>'+esc(String(x.s).slice(0,110))+'</span>':'')+'</button>';}).join('');
 box.classList.add('on');
}
function runSearch(i){var x=srch.items[i];if(!x)return;var inp=$('#searchBox');inp.value='';doSearch('');inp.blur();document.body.classList.remove('searching');closeModal();x.run();}
function helpClick(t,ds){
 if('helpOpen' in ds){openHelp();return true;}
 if(ds.tourStart!=null){startTour(+ds.tourStart);return true;}
 if(ds.tourTab){startTour(0,ds.tourTab);return true;}
 if('tourNext' in ds){if(tour.i<tour.steps.length-1){tour.i++;drawTour();}else{endTour();toast('Tour complete. The ? button brings it back.');}return true;}
 if('tourPrev' in ds){if(tour.i>0){tour.i--;drawTour();}return true;}
 if('tourEnd' in ds){endTour();return true;}
 if(ds.sr!=null){runSearch(+ds.sr);return true;}
 if('helpSearch' in ds){closeModal();var b=$('#searchBox');document.body.classList.add('searching');b.focus();return true;}
 if('searchToggle' in ds){document.body.classList.add('searching');$('#searchBox').focus();return true;}
 return false;
}

/* ================= Exam engine v2: adaptive, randomized, PMI question formats ================= */
var FORMAT_LABELS={single:'Multiple choice',multi:'Multiple response',match:'Matching',dropdown:'Pull-down list',hotspot:'Point and click',graphic:'Graphic'};
function fmtOf(q){return q.format||(q.graphic?'graphic':'single');}
function same(a,b){if(!Array.isArray(a)||!Array.isArray(b)||a.length!==b.length)return false;for(var i=0;i<a.length;i++)if(a[i]!==b[i])return false;return true;}
function isCorrect(q,a){if(a==null)return false;var f=fmtOf(q);
 if(f==='multi')return Array.isArray(a)&&same(a.slice().sort(),q.correct.slice().sort());
 if(f==='match'||f==='dropdown')return same(a,q.correct);
 return a===q.correct;}
function answered(q,a){var f=fmtOf(q);if(a==null)return false;if(f==='multi')return a.length===q.pick;if(f==='match'||f==='dropdown')return a.every(function(x){return x!=null&&x!==-1;});return true;}
/* randomize answers without changing what is right */
function prep(q){
 q=withVariant(materialize(q));var o={};for(var k in q)o[k]=q[k];var f=fmtOf(q);
 if(f==='single'||f==='graphic'){if(q.choices&&!q.graphic){var idx=shuffle(q.choices.map(function(_,i){return i;}));o.choices=idx.map(function(i){return q.choices[i];});o.correct=idx.indexOf(q.correct);}}
 else if(f==='multi'){var ix=shuffle(q.choices.map(function(_,i){return i;}));o.choices=ix.map(function(i){return q.choices[i];});o.correct=q.correct.map(function(c){return ix.indexOf(c);}).sort();}
 else if(f==='match'){var ri=shuffle(q.right.map(function(_,i){return i;}));o.right=ri.map(function(i){return q.right[i];});o.correct=q.correct.map(function(c){return ri.indexOf(c);});var li=shuffle(q.left.map(function(_,i){return i;}));o.left=li.map(function(i){return q.left[i];});o.correct=li.map(function(i){return o.correct[i];});}
 else if(f==='dropdown'){o.blanks=q.blanks.map(function(b){var bi=shuffle(b.o.map(function(_,i){return i;}));return {o:bi.map(function(i){return b.o[i];}),c:bi.indexOf(b.c)};});o.correct=o.blanks.map(function(b){return b.c;});}
 return o;
}
/* difficulty level from your blended readiness: higher scores → harder tests */
var LEVELS=[
 {n:1,name:'Foundation',min:0,mix:{1:.55,2:.35,3:.10}},
 {n:2,name:'Building',min:55,mix:{1:.30,2:.45,3:.25}},
 {n:3,name:'Exam level',min:68,mix:{1:.12,2:.40,3:.48}},
 {n:4,name:'Above Target',min:78,mix:{1:.05,2:.25,3:.70}}
];
function userLevel(){var st=stats(),p=st.overall;if(p==null){var a=st.acc;p=a==null?null:a;}if(p==null)return LEVELS[1];var L=LEVELS[0];LEVELS.forEach(function(l){if(p>=l.min)L=l;});return L;}
function recency(id){var t=S.seen&&S.seen[id];if(!t)return 1;var days=(Date.now()-t)/864e5;return days<1?.12:days<3?.3:days<7?.55:.85;}
/* weighted random pick without replacement: favors your level's difficulty mix and questions you haven't seen lately */
function pickWeighted(pool,n,mix){
 var ranked=pool.map(function(q){var w=(mix[q.difficulty||1]||.1)*recency(q.base||q.id);return {q:q,k:Math.pow(Math.random(),1/Math.max(w,1e-4))};}).sort(function(a,b){return b.k-a.k;});
 /* one question per scenario family, so the same situation never appears twice in a set */
 var fam={},out=[],rest=[];ranked.forEach(function(x){var f=x.q.fam||x.q.base||x.q.id;if(out.length<n&&!fam[f]){fam[f]=1;out.push(x.q);}else rest.push(x.q);});
 for(var i=0;out.length<n&&i<rest.length;i++)out.push(rest[i]);
 return out;
}
function buildExam(n,mix){
 mix=mix||userLevel().mix;var out=[];
 ['people','process','be'].forEach(function(d){
  var want=Math.round(n*DOMAINS[d].weight/100),pool=QUESTIONS.filter(function(q){return q.domain===d&&!q.caseId;});
  var got=pickWeighted(pool,Math.min(want,pool.length),mix);
  while(got.length<want){var extra=pickWeighted(pool.filter(function(q){return q.__gen||q.variants;}).concat(pool),want-got.length,mix);got=got.concat(extra);}
  out=out.concat(got.slice(0,want).map(prep));
 });
 while(out.length>n)out.pop();
 out=shuffle(out);
 var sets=n>=150?2:n>=50?1:0;if(sets)out=withCaseSets(out,sets,mix);
 return out;
}
/* case studies: a shared background with four linked questions, kept together in order */
function caseGroups(pool){var g={};pool.forEach(function(q){if(q.caseId)(g[q.caseId]=g[q.caseId]||[]).push(q);});return Object.keys(g).map(function(k){return g[k].sort(function(a,b){return a.caseN-b.caseN;});});}
function pickCases(groups,k){var seenT=function(gr){return gr.reduce(function(m,q){var t=S.seen&&S.seen[q.id];return Math.max(m,t||0);},0);};
 return groups.map(function(gr){var t=seenT(gr),age=t?(Date.now()-t)/864e5:99;return {g:gr,k:Math.random()*(age<3?.2:1)};}).sort(function(a,b){return b.k-a.k;}).reduce(function(acc,x){if(acc.length>=k)return acc;var clash=x.g.some(function(q){return acc.some(function(g){return g.some(function(z){return z.fam===q.fam;});});});if(!clash)acc.push(x.g);return acc;},[]);}
function withCaseSets(out,sets,mix){
 var picked=pickCases(caseGroups(QUESTIONS),sets);if(!picked.length)return out;
 picked.forEach(function(gr){
  var gf={};gr.forEach(function(q){if(q.fam)gf[q.fam]=1;});
  var drop=0;out=out.filter(function(q){if(!q.caseId&&q.fam&&gf[q.fam]){drop++;return false;}return true;});
  gr.forEach(function(q){if(drop>0){drop--;return;}var i=-1;for(var j=out.length-1;j>=0;j--){if(out[j].domain===q.domain&&!out[j].caseId){i=j;break;}}if(i<0)for(var j2=out.length-1;j2>=0;j2--){if(!out[j2].caseId){i=j2;break;}}if(i>=0)out.splice(i,1);});
  var at=Math.floor(Math.random()*(out.length+1));out.splice.apply(out,[at,0].concat(gr.map(prep)));});
 return out;}
function startCasePractice(k){var gs=pickCases(caseGroups(QUESTIONS),k||2);if(!gs.length){toast('No case studies found.');return;}startRun('practice','Case studies',[].concat.apply([],gs).map(prep),null,true,null);}
function startExam(kind){
 if(kind==='weak'){var st=stats();var pats=st.weak.map(function(w){return w.k;});var pool=QUESTIONS.filter(function(q){return (q.patterns||[]).some(function(p){return pats.indexOf(p)>=0;});});startRun('practice','Pattern drill',pickWeighted(pool,15,userLevel().mix).map(prep),null,true,pool);return;}
 var e=EXAM_TYPES[kind];if(!e)return;var timed=$('#tm-'+kind)?$('#tm-'+kind).checked:true;
 startRun(kind==='diagnostic'?'diagnostic':'mock',e.t,buildExam(e.n,kind==='diagnostic'?LEVELS[1].mix:null),timed?e.min*60:null,false);
}
function startRun(kind,title,qs,secs,instant,pool){
 var from=current;
 run={from:from,quiet:kind==='practice',kind:kind,title:title,qs:qs,ans:qs.map(function(){return null;}),flag:{},i:0,secs:secs,left:secs,instant:instant,done:false,shown:{},pool:pool||null,streak:0,level:userLevel().n};
 go(instant?'practice':'exams');
 if(secs){clearInterval(run.timer);run.timer=setInterval(function(){if(!run||run.done)return;run.left--;var t=$('#clock');if(t)t.textContent=clock(run.left);if(run.left<=0){toast('Time’s up — submitting.');submitRun();}},1000);}
}
/* in practice, the next question gets harder after two right in a row and easier after two misses */
function adaptNext(ok){
 var r=run;if(!r||!r.instant||!r.pool)return;
 r.streak=ok?Math.max(1,r.streak+1):Math.min(-1,r.streak-1);
 var j=r.i+1;if(j>=r.qs.length||r.ans[j]!=null)return;
 var cur=r.qs[r.i].difficulty||1,target=r.streak>=2?Math.min(3,cur+1):r.streak<=-2?Math.max(1,cur-1):null;if(target==null)return;
 var used={};r.qs.forEach(function(q){used[q.base||q.id]=1;if(q.fam)used['f:'+q.fam]=1;});
 var cand=r.pool.filter(function(q){return (q.difficulty||1)===target&&!used[q.id]&&!(q.fam&&used['f:'+q.fam])&&!q.caseId;});
 if(cand.length){var mix={};mix[target]=1;r.qs[j]=prep(pickWeighted(cand,1,mix)[0]);r.adapted=(r.adapted||0)+1;}
}
/* ---- graphics for graphic-based and point-and-click questions (built from data, never from markup) ---- */
function graphicSvg(q,sel,reveal){
 var g=q.graphic||{},W=520,H=300,s='',zones=[];var pick=function(i){return (sel===i?' sel':'')+(reveal&&i===q.correct?' ok':'')+(reveal&&sel===i&&i!==q.correct?' bad':'');};
 if(g.kind==='burndown'){var L=50,T=20,R=500,B=260,mx=g.total,n=g.days;var X=function(d){return L+(R-L)*d/n;},Y=function(v){return B-(B-T)*v/mx;};
  s+='<line x1="'+L+'" y1="'+B+'" x2="'+R+'" y2="'+B+'" class="ax"/><line x1="'+L+'" y1="'+T+'" x2="'+L+'" y2="'+B+'" class="ax"/>';
  for(var d=0;d<=n;d++)s+='<text x="'+X(d)+'" y="'+(B+18)+'" class="gt" text-anchor="middle">'+d+'</text>';
  s+='<text x="'+((L+R)/2)+'" y="'+(H-2)+'" class="gt" text-anchor="middle">Sprint day</text><text x="14" y="'+((T+B)/2)+'" class="gt" transform="rotate(-90 14 '+((T+B)/2)+')" text-anchor="middle">Work remaining (points)</text>';
  s+='<line x1="'+X(0)+'" y1="'+Y(mx)+'" x2="'+X(n)+'" y2="'+Y(0)+'" class="ideal"/>';
  s+='<polyline points="'+g.actual.map(function(v,i){return X(i)+','+Y(v);}).join(' ')+'" class="act"/>';
  g.actual.forEach(function(v,i){zones.push(i);s+='<circle cx="'+X(i)+'" cy="'+Y(v)+'" r="9" class="hz'+pick(i)+'" data-hz="'+i+'"><title>Day '+i+': '+v+' points</title></circle>';});
  s+='<text x="'+(R-4)+'" y="'+(T+12)+'" class="gt" text-anchor="end">— ideal · ● actual</text>';}
 else if(g.kind==='pimatrix'){var L2=70,T2=10,cs=44;s+='<text x="14" y="'+(T2+cs*2.5)+'" class="gt" transform="rotate(-90 14 '+(T2+cs*2.5)+')" text-anchor="middle">Probability →</text>';
  for(var r=0;r<5;r++)for(var c=0;c<5;c++){var sc=(5-r)*(c+1),fill=sc>=15?'#c91521':sc>=8?'#e8a33d':'#5fb8b0';s+='<rect x="'+(L2+c*cs)+'" y="'+(T2+r*cs)+'" width="'+(cs-2)+'" height="'+(cs-2)+'" rx="5" fill="'+fill+'" opacity=".28"/>';}
  s+='<text x="'+(L2+cs*2.5)+'" y="'+(T2+cs*5+20)+'" class="gt" text-anchor="middle">Impact →</text>';
  g.risks.forEach(function(k,i){var cx=L2+k.i*cs+cs/2-1,cy=T2+(4-k.p)*cs+cs/2-1;zones.push(i);s+='<g class="hz'+pick(i)+'" data-hz="'+i+'"><circle cx="'+cx+'" cy="'+cy+'" r="16"/><text x="'+cx+'" y="'+(cy+4)+'" text-anchor="middle" class="gl">'+esc(k.n)+'</text></g>';});
  W=360;H=270;}
 else if(g.kind==='grid2'){var L3=60,T3=10,w=200,h=110;
  g.cells.forEach(function(t,i){var c=i%2,r=Math.floor(i/2);zones.push(i);s+='<g class="hz'+pick(i)+'" data-hz="'+i+'"><rect x="'+(L3+c*w)+'" y="'+(T3+r*h)+'" width="'+(w-4)+'" height="'+(h-4)+'" rx="10"/><text x="'+(L3+c*w+w/2-2)+'" y="'+(T3+r*h+h/2+2)+'" text-anchor="middle" class="gl2">?</text></g>';});
  s+='<text x="'+(L3+w)+'" y="'+(T3+2*h+20)+'" class="gt" text-anchor="middle">'+esc(g.x)+' (low → high)</text><text x="22" y="'+(T3+h)+'" class="gt" transform="rotate(-90 22 '+(T3+h)+')" text-anchor="middle">'+esc(g.y)+' (low → high)</text>';
  W=480;H=260;}
 else if(g.kind==='evm'){var L4=50,T4=20,R4=500,B4=250,mx4=70,n4=g.pv.length-1;var X4=function(d){return L4+(R4-L4)*d/n4;},Y4=function(v){return B4-(B4-T4)*v/mx4;};
  s+='<line x1="'+L4+'" y1="'+B4+'" x2="'+R4+'" y2="'+B4+'" class="ax"/><line x1="'+L4+'" y1="'+T4+'" x2="'+L4+'" y2="'+B4+'" class="ax"/>';
  [['pv','PV','#23233c'],['ev','EV','#0b98a5'],['ac','AC','#c91521']].forEach(function(l){s+='<polyline points="'+g[l[0]].map(function(v,i){return X4(i)+','+Y4(v);}).join(' ')+'" fill="none" stroke="'+l[2]+'" stroke-width="3"/><text x="'+(X4(n4)+6)+'" y="'+(Y4(g[l[0]][n4])+4)+'" class="gl3" fill="'+l[2]+'">'+l[1]+' '+g[l[0]][n4]+'</text>';});
  for(var m=0;m<=n4;m++)s+='<text x="'+X4(m)+'" y="'+(B4+18)+'" class="gt" text-anchor="middle">M'+m+'</text>';
  s+='<text x="14" y="'+((T4+B4)/2)+'" class="gt" transform="rotate(-90 14 '+((T4+B4)/2)+')" text-anchor="middle">Cost ($K)</text>';W=560;}
 else if(g.kind==='network'){var pos=g.acts.map(function(a){return {x:40+a[2]*140,y:a[0]==='Start'||a[0]==='End'?130:(a[0]==='A'||a[0]==='C'?70:190)};});
  g.links.forEach(function(l){var a=pos[l[0]],b=pos[l[1]];s+='<line x1="'+(a.x+50)+'" y1="'+a.y+'" x2="'+(b.x-6)+'" y2="'+b.y+'" class="ax" marker-end="url(#arr)"/>';});
  g.acts.forEach(function(a,i){var p=pos[i];s+='<rect x="'+(p.x-4)+'" y="'+(p.y-22)+'" width="58" height="44" rx="10" class="nbox"/><text x="'+(p.x+25)+'" y="'+(p.y-3)+'" text-anchor="middle" class="gl">'+esc(a[0])+'</text>'+(a[1]?'<text x="'+(p.x+25)+'" y="'+(p.y+14)+'" text-anchor="middle" class="gt">'+a[1]+' d</text>':'');});
  s='<defs><marker id="arr" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="currentColor"/></marker></defs>'+s;W=520;H=260;}
 return '<svg viewBox="0 0 '+W+' '+H+'" class="qg'+(q.format==='hotspot'?' hot':'')+'" role="img" aria-label="Question graphic">'+s+'</svg>';
}
function hotLabel(q,i){var g=q.graphic||{};if(i==null)return '—';if(g.kind==='burndown')return 'Day '+i;if(g.kind==='pimatrix')return g.risks[i]?g.risks[i].n:'—';if(g.kind==='grid2')return g.cells[i];return String(i);}
function promptText(q){return String(q.prompt||'').replace(/\{(\d+)\}/g,'____');}
function answerText(q,a){var f=fmtOf(q);if(a==null||(Array.isArray(a)&&!a.length))return 'no answer';
 if(f==='multi')return a.map(function(i){return q.choices[i];}).join(' + ');
 if(f==='match')return q.left.map(function(l,i){return l+' → '+(a[i]!=null&&a[i]>=0?q.right[a[i]]:'?');}).join('; ');
 if(f==='dropdown')return String(q.prompt).replace(/\{(\d+)\}/g,function(_,k){var v=a[+k];return '['+(v!=null&&v>=0?q.blanks[+k].o[v]:'?')+']';});
 if(f==='hotspot')return hotLabel(q,a);
 return q.choices[a];}
/* coaching on a miss, for every format */
function coachHtml(q,chosen){
 var f=fmtOf(q),c=coachFor(q),sig=signalOf(q.prompt),sigObj=SIGNALS.filter(function(s){return s.w===sig;})[0];
 if(!sig&&f==='multi')sig='Choose '+q.pick;
 var single=(f==='single'||f==='graphic')&&q.type==='situational';
 var cR=single?rungOf(q.choices[q.correct]):null,yR=(single&&chosen!=null)?rungOf(q.choices[chosen]):null;
 var situ=cR!=null&&(cR!==2||(yR!=null&&yR!==2));
 var h='<div class="coach">';
 var whatMissed;
 if(f==='match')whatMissed='<ul class="mlist">'+q.left.map(function(l,i){var v=chosen?chosen[i]:null,ok=v===q.correct[i];return '<li class="'+(ok?'ok':'no')+'">'+(ok?'✓ ':'✕ ')+'<b>'+esc(l)+'</b> → '+esc(q.right[q.correct[i]])+(ok?'':' <span class="dim">(you chose '+esc(v!=null&&v>=0?q.right[v]:'nothing')+')</span>')+'</li>';}).join('')+'</ul>';
 else if(f==='dropdown')whatMissed='<ul class="mlist">'+q.blanks.map(function(b,i){var v=chosen?chosen[i]:null,ok=v===b.c;return '<li class="'+(ok?'ok':'no')+'">'+(ok?'✓ ':'✕ ')+'Blank '+(i+1)+': <b>'+esc(b.o[b.c])+'</b>'+(ok?'':' <span class="dim">(you chose '+esc(v!=null&&v>=0?b.o[v]:'nothing')+')</span>')+'</li>';}).join('')+'</ul>';
 else whatMissed='<p>'+(chosen!=null&&!isCorrect(q,chosen)?'You answered <b>'+esc(answerText(q,chosen))+'</b>. ':'')+'The answer is <b>'+esc(answerText(q,q.correct))+'</b>.</p>';
 h+='<div class="cb"><span class="l">What you missed</span>'+whatMissed+'<p class="dim">'+esc(q.explain)+'</p></div>';
 if(f==='multi'){var wrong=(chosen||[]).filter(function(i){return q.correct.indexOf(i)<0;}),missed=q.correct.filter(function(i){return (chosen||[]).indexOf(i)<0;});
  h+='<div class="cb"><span class="l">Option by option</span><ul>'+missed.map(function(i){var rr=q.type==='situational'?rungOf(q.choices[i]):null;return '<li>✓ You missed <b>'+esc(q.choices[i])+'</b>'+(rr!=null&&rr>=0?' — a '+LADDER[rr].n+' step':'')+'</li>';}).join('')+wrong.map(function(i){var rr=q.type==='situational'?rungOf(q.choices[i]):null;return '<li>✕ <b>'+esc(q.choices[i])+'</b> isn’t one of them'+(rr!=null&&rr>=0?' — it’s a '+LADDER[rr].n+' step, which doesn’t fit this signal':'')+'</li>';}).join('')+'</ul></div>';}
 h+='<div class="cb"><span class="l">Signal word</span><p>'+(sig?'<span class="chip red">'+esc(sig)+'</span> '+esc(sigObj?sigObj.d:f==='multi'?'Multiple response: every correct option must be picked and none of the wrong ones. Read each option against the signal word on its own.':''):'No signal word in this stem: read it as “what should a project manager do here?”')+'</p></div>';
 if(situ){
  h+='<div class="cb"><span class="l">Decision Hierarchy</span><div class="rungs">'+LADDER.map(function(r,i){var cls=(i===cR?' best':'')+(yR===i&&yR!==cR?' you':'');return '<span class="rg'+cls+'">'+(i+1)+' '+esc(r.n)+(i===cR?' ✓':'')+(yR===i&&yR!==cR?' ← you':'')+'</span>';}).join('')+'</div>';
  h+='<p>'+(yR===-1?'Your pick took no action. Something always happens next, so options to wait or ignore are almost never right. ':'')+(cR!=null&&cR>=0?'The right answer sits on <b>'+esc(LADDER[cR].n)+'</b>: '+esc(LADDER[cR].q)+' ':'')+(yR!=null&&yR>=0&&yR!==cR?'Your pick jumped to <b>'+esc(LADDER[yR].n)+'</b>. '+esc(LADDER[yR].not):'')+'</p>';
  if(sig==='NEXT')h+='<p class="dim">With NEXT, find what the stem says is already done, then move exactly one step.</p>';
  if(sig==='FIRST')h+='<p class="dim">With FIRST, nothing has been done yet — start at the bottom of the hierarchy.</p>';
  if(c&&c.flow&&FLOWS[c.flow])h+='<button class="btn sm" data-flow="'+esc(c.flow)+'">Walk the “'+esc(FLOWS[c.flow].t)+'” flow</button>';
  h+='</div>';
 } else if(c&&c.flow&&FLOWS[c.flow]){h+='<div class="cb"><span class="l">Decision flow</span><button class="btn sm" data-flow="'+esc(c.flow)+'">Walk the “'+esc(FLOWS[c.flow].t)+'” flow</button></div>';}
 h+='<div class="cb"><span class="l">How not to miss it on test day</span><p>'+(c?'<b>Look for:</b> '+esc(c.look)+'<br><b>Rule:</b> '+esc(c.rule):'')+(q.mnemonic?'<br><b>Remember:</b> '+esc(q.mnemonic):'')+'</p></div>';
 var rpm=[],rapg=[];if(q.rk&&window.BANK_REFS){(q.rk.pm||[]).forEach(function(k){if(BANK_REFS.pm[k])rpm.push(BANK_REFS.pm[k]);});(q.rk.apg||[]).forEach(function(k){if(BANK_REFS.apg[k])rapg.push(BANK_REFS.apg[k]);});}
 if(!rpm.length&&c&&c.pm)rpm.push(c.pm);if(!rapg.length&&c&&c.apg)rapg.push(c.apg);
 if(rpm.length||rapg.length||q.ref)h+='<div class="cb"><span class="l">Where to read more</span><ul>'+rpm.map(function(x){return '<li><i>PMBOK® Guide, 8th ed.</i> — '+esc(x)+'</li>';}).join('')+rapg.map(function(x){return '<li><i>Agile Practice Guide</i> — '+esc(x)+'</li>';}).join('')+(q.ref?'<li>'+esc(q.ref)+'</li>':'')+'</ul><button class="btn sm ghost" data-go="library">Open My Library</button></div>';
 return h+'</div>';
}
function score(items){
 var dom={},task={},c=0;
 items.forEach(function(it){var ok=isCorrect(it,it.chosen);if(ok)c++;var d=dom[it.domain]||(dom[it.domain]={c:0,t:0});d.t++;if(ok)d.c++;var k=it.domain+':'+it.taskNo;var t=task[k]||(task[k]={c:0,t:0});t.t++;if(ok)t.c++;});
 var pct=items.length?Math.round(c/items.length*100):0;
 return {c:c,t:items.length,pct:pct,dom:dom,task:task,band:bandOf(pct)};
}
function recordAttempt(kind,title,qs,answers){
 var KEEP=['format','choices','left','right','blanks','pick','graphic','difficulty','rk','ref','caseTitle'];
 var items=qs.map(function(q,i){var it={qid:q.base||q.id,domain:q.domain,task:q.task,taskNo:taskNo(q),type:q.type,prompt:q.prompt,correct:q.correct,chosen:answers[i]==null?null:answers[i],explain:q.explain,patterns:q.patterns,mnemonic:q.mnemonic};KEEP.forEach(function(k){if(q[k]!=null)it[k]=q[k];});return it;});
 var att={id:uid(),kind:kind,title:title,date:new Date().toISOString(),items:items,level:run?run.level:null};
 S.attempts.push(att);if(S.attempts.length>60)S.attempts.shift();
 S.seen=S.seen||{};items.forEach(function(it){S.seen[it.qid]=Date.now();S.log.push({d:it.domain,t:it.taskNo,ok:isCorrect(it,it.chosen),p:it.patterns,df:it.difficulty||1,cs:it.caseTitle?1:0,at:att.date});});
 if(S.log.length>3000)S.log=S.log.slice(-3000);
 save();return att;
}
/* ---- question view for every format ---- */
function qBody(q,a,show){
 var f=fmtOf(q),h='';
 if(q.caseText)h+='<div class="casebox"><span class="eyebrow">Case study · question '+q.caseN+' of '+q.caseOf+'</span><b>'+esc(q.caseTitle||'')+'</b><p>'+esc(q.caseText)+'</p></div>';
 if(q.graphic&&f!=='hotspot')h+='<div class="qgw">'+graphicSvg(q)+'</div>';
 if(f==='dropdown'){var parts=String(q.prompt).split(/\{(\d+)\}/);h+='<p class="qp">'+parts.map(function(p,i){if(i%2===0)return esc(p);var k=+p,b=q.blanks[k],v=a?a[k]:null;var cls=show?(v===b.c?' right':' wrong'):'';return '<select class="ddsel'+cls+'" data-dd="'+k+'"'+(show?' disabled':'')+'><option value="">Select…</option>'+b.o.map(function(o,j){return '<option value="'+j+'"'+(v===j?' selected':'')+'>'+esc(o)+'</option>';}).join('')+'</select>'+(show&&v!==b.c?' <b class="okv">'+esc(b.o[b.c])+'</b>':'');}).join('')+'</p>';return h;}
 h+='<p class="qp">'+esc(q.prompt)+'</p>';
 if(f==='single'||f==='graphic'){h+='<div class="opts">'+q.choices.map(function(c,i){var cls='';if(show){if(i===q.correct)cls=' right';else if(i===a)cls=' wrong';}else if(a===i)cls=' sel';return '<button class="opt'+cls+'" data-opt="'+i+'"><b>'+'ABCDEFG'[i]+'</b><span>'+esc(c)+'</span></button>';}).join('')+'</div>';}
 else if(f==='multi'){var sel=a||[];h+='<p class="mnote">Choose '+q.pick+'. Selected: '+sel.length+' of '+q.pick+'</p><div class="opts">'+q.choices.map(function(c,i){var on=sel.indexOf(i)>=0,cls=on?' sel':'';if(show){if(q.correct.indexOf(i)>=0)cls=' right';else if(on)cls=' wrong';}return '<button class="opt chk'+cls+'" data-mopt="'+i+'" aria-pressed="'+on+'"><b>'+(on?'✓':'')+'</b><span>'+esc(c)+'</span></button>';}).join('')+'</div>';}
 else if(f==='match'){var used={};(a||[]).forEach(function(x){if(x!=null&&x>=0)used[x]=1;});
  h+='<p class="mnote">Drag each answer onto its match, or pick it from the list.</p><div class="mchips">'+q.right.map(function(t,j){return '<span class="mchip'+(used[j]?' used':'')+'" draggable="'+(!show)+'" data-mchip="'+j+'">'+esc(t)+'</span>';}).join('')+'</div>';
  h+='<div class="mrows">'+q.left.map(function(l,i){var v=a?a[i]:null,cls=show?(v===q.correct[i]?' right':' wrong'):'';return '<div class="mrow'+cls+'" data-mslot="'+i+'"><span class="ml">'+esc(l)+'</span><select data-msel="'+i+'"'+(show?' disabled':'')+'><option value="">Drop or choose…</option>'+q.right.map(function(t,j){return '<option value="'+j+'"'+(v===j?' selected':'')+'>'+esc(t)+'</option>';}).join('')+'</select>'+(show&&v!==q.correct[i]?'<b class="okv">'+esc(q.right[q.correct[i]])+'</b>':'')+'</div>';}).join('')+'</div>';}
 else if(f==='hotspot'){h+='<p class="mnote">Click your answer on the graphic.'+(a!=null?' Selected: <b>'+esc(hotLabel(q,a))+'</b>':'')+'</p><div class="qgw">'+graphicSvg(q,a,show)+'</div>';}
 return h;
}
function drawRun(){
 var r=run,q=r.qs[r.i],panel=$(r.instant?'#p-practice':'#p-exams'),f=fmtOf(q),a=r.ans[r.i],show=r.instant&&r.shown[r.i];
 var done=r.qs.filter(function(qq,i){return answered(qq,r.ans[i]);}).length;
 var h='<div class="runbar"><div><span class="eyebrow">'+esc(r.title)+'</span><b>Question '+(r.i+1)+' of '+r.qs.length+'</b></div>'+(r.secs?'<div class="clock" id="clock">'+clock(r.left)+'</div>':'')+'<button class="btn sm ghost" data-quit>Quit</button></div>';
 h+='<div class="prog"><i style="width:'+(done/r.qs.length*100)+'%"></i></div>';
 h+='<div class="card qcard"><div class="qmeta"><span class="chip">'+esc(DOMAINS[q.domain].label)+'</span>'+(f!=='single'?'<span class="chip red">'+FORMAT_LABELS[f]+'</span>':'')+(r.instant?'<span class="chip ghost">Level '+(q.difficulty||1)+'</span>':'')+'</div>'+qBody(q,a,show);
 if(r.instant&&!r.quiet&&!show&&f!=='single'&&f!=='graphic'&&f!=='hotspot')h+='<button class="btn primary" data-check '+(answered(q,a)?'':'disabled')+'>Check answer</button>';
 if(show){h+=isCorrect(q,a)?'<div class="good"><b>Correct.</b> '+esc(q.explain)+(q.mnemonic?'<br><small>'+esc(q.mnemonic)+'</small>':'')+'</div>':coachHtml(q,a);}
 h+='</div>';
 h+='<div class="runnav"><button class="btn" data-prev '+(r.i===0?'disabled':'')+'>← Back</button>'+(r.instant?'':'<button class="btn ghost" data-flag>'+(r.flag[r.i]?'★ Flagged':'☆ Flag')+'</button>')+(r.i<r.qs.length-1?'<button class="btn primary" data-next>Next →</button>':'')+'<button class="btn '+(r.i===r.qs.length-1?'primary':'')+'" data-submit>'+(r.instant?'Score this round':'Submit exam')+'</button></div>';
 if(!r.instant)h+='<div class="dots">'+r.qs.map(function(qq,i){return '<button class="dot'+(answered(qq,r.ans[i])?' a':'')+(r.flag[i]?' f':'')+(i===r.i?' c':'')+'" data-jump="'+i+'">'+(i+1)+'</button>';}).join('')+'</div>';
 panel.innerHTML=h;wireRun();
}
/* practice rounds: no coaching until the round is scored; difficulty still adapts quietly */
function prAdapt(){var r=run;if(!r||!r.quiet)return;r.ad=r.ad||{};var q=r.qs[r.i];if(!r.ad[r.i]&&answered(q,r.ans[r.i])){r.ad[r.i]=1;adaptNext(isCorrect(q,r.ans[r.i]));}}
function setAns(v,reveal){var r=run;r.ans[r.i]=v;if(r.quiet){prAdapt();drawRun();return;}if(reveal&&r.instant){r.shown[r.i]=true;adaptNext(isCorrect(r.qs[r.i],v));}drawRun();}
function wireRun(){
 var r=run,q=r.qs[r.i];if(r.instant&&r.shown[r.i])return;
 $$('[data-dd]').forEach(function(s){s.onchange=function(){var a=(r.ans[r.i]||q.blanks.map(function(){return null;})).slice();a[+s.dataset.dd]=s.value===''?null:+s.value;r.ans[r.i]=a;drawRun();};});
 $$('[data-msel]').forEach(function(s){s.onchange=function(){placeMatch(+s.dataset.msel,s.value===''?null:+s.value);};});
 $$('[data-mchip]').forEach(function(c){c.addEventListener('dragstart',function(e){e.dataTransfer.setData('text/plain',c.dataset.mchip);});});
 $$('[data-mslot]').forEach(function(s){s.addEventListener('dragover',function(e){e.preventDefault();s.classList.add('over');});s.addEventListener('dragleave',function(){s.classList.remove('over');});s.addEventListener('drop',function(e){e.preventDefault();placeMatch(+s.dataset.mslot,+e.dataTransfer.getData('text/plain'));});});
}
function placeMatch(i,j){var r=run,q=r.qs[r.i];var a=(r.ans[r.i]||q.left.map(function(){return null;})).slice();if(j!=null)a=a.map(function(x){return x===j?null:x;});a[i]=j;r.ans[r.i]=a;drawRun();}
function engineClick(t,ds){
 if(!run||run.done)return false;var r=run,q=r.qs[r.i],f=fmtOf(q);
 if(r.instant&&r.shown[r.i]&&(ds.opt!=null||ds.mopt!=null||ds.hz!=null))return true;
 if(ds.opt!=null){setAns(+ds.opt,true);return true;}
 if(ds.mopt!=null){var a=(r.ans[r.i]||[]).slice(),i=+ds.mopt,k=a.indexOf(i);if(k>=0)a.splice(k,1);else{a.push(i);if(a.length>q.pick)a.shift();}r.ans[r.i]=a;drawRun();return true;}
 if('check' in ds){if(answered(q,r.ans[r.i]))setAns(r.ans[r.i],true);return true;}
 return false;
}
document.addEventListener('click',function(e){var z=e.target.closest('[data-hz]');if(!z||!run||run.done)return;var r=run;if(r.instant&&r.shown[r.i])return;setAns(+z.getAttribute('data-hz'),true);});
/* ---- practice with format, difficulty and adaptive options ---- */
pf.format='all';pf.diff='adaptive';
function rPractice(){
 if(run&&!run.done&&run.instant){drawRun();return;}
 var L=userLevel();
 var h='<div class="card"><span class="eyebrow">Build a round</span><h2>Practice rounds</h2><p class="dim">Answer every question like you would on the exam, then score the round: the report coaches you only on the ones you missed. Questions are picked at random, favoring ones you haven’t seen lately. On Adaptive, they get harder after two right in a row and easier after two misses. Your level right now: <b>Level '+L.n+' · '+L.name+'</b>.</p><div class="filters">';
 h+='<label>Domain<select id="pfD"><option value="all">All domains</option>'+Object.keys(DOMAINS).map(function(k){return '<option value="'+k+'"'+(pf.domain===k?' selected':'')+'>'+esc(DOMAINS[k].label)+'</option>';}).join('')+'</select></label>';
 h+='<label>Type<select id="pfT">'+[['all','All types'],['situational','Situational'],['knowledge','Knowledge'],['formula','Formulas']].map(function(o){return '<option value="'+o[0]+'"'+(pf.type===o[0]?' selected':'')+'>'+o[1]+'</option>';}).join('')+'</select></label>';
 h+='<label>Format<select id="pfF"><option value="all">All PMI formats</option>'+Object.keys(FORMAT_LABELS).map(function(k){return '<option value="'+k+'"'+(pf.format===k?' selected':'')+'>'+FORMAT_LABELS[k]+'</option>';}).join('')+'<option value="case"'+(pf.format==='case'?' selected':'')+'>Case studies (linked sets)</option></select></label>';
 h+='<label>Difficulty<select id="pfX">'+[['adaptive','Adaptive (recommended)'],['1','Foundation'],['2','Exam level'],['3','Hard: hierarchy and signal words']].map(function(o){return '<option value="'+o[0]+'"'+(pf.diff===o[0]?' selected':'')+'>'+o[1]+'</option>';}).join('')+'</select></label>';
 h+='<label>Questions<select id="pfN">'+[5,10,20,30,50,75,100,150,180,200,230].map(function(n){return '<option'+(pf.n===n?' selected':'')+'>'+n+'</option>';}).join('')+'</select></label>';
 h+='<button class="btn primary" data-practice>Start round</button></div><div class="pquick"><span>Quick start</span><button class="btn" data-quick="mixed">Mixed round (20)</button><button class="btn" data-quick="cases">Case study set</button><button class="btn" data-addq>+ Add questions</button></div><p class="fine">'+QUESTIONS.length.toLocaleString()+' questions in the bank, including '+caseGroups(QUESTIONS).length+' case studies.</p></div>';
 h+='<div class="card"><span class="eyebrow">By ECO task</span><div class="taskpick">'+Object.keys(ECO_TASKS).map(function(d){return '<div><h4>'+esc(DOMAINS[d].label)+'</h4>'+ECO_TASKS[d].map(function(t,i){var n=QUESTIONS.filter(function(q){return q.domain===d&&taskNo(q)===i+1;}).length;return n?'<button class="tp" data-task="'+d+':'+(i+1)+'"><span>'+(i+1)+'. '+esc(t)+'</span><small>'+n+'</small></button>':'';}).join('')+'</div>';}).join('')+'</div></div>';
 $('#p-practice').innerHTML=h;
}
function startPractice(task){
 var fx=$('#pfF'),xx=$('#pfX');if(fx)pf.format=fx.value;if(xx)pf.diff=xx.value;
 if(!task&&pf.format==='case'){var dsel=$('#pfD');if(dsel)pf.domain=dsel.value;startCasePractice(Math.max(1,Math.round(pf.n/4)));return;}
 var pool=QUESTIONS.filter(function(q){if(task){var p=task.split(':');return q.domain===p[0]&&taskNo(q)===+p[1];}return !q.caseId&&(pf.domain==='all'||q.domain===pf.domain)&&(pf.type==='all'||q.type===pf.type)&&(pf.format==='all'||fmtOf(q)===pf.format);});
 if(!pool.length){toast('No questions match those filters.');return;}
 var adaptive=task||pf.diff==='adaptive',mix;
 if(adaptive)mix=userLevel().mix;else{mix={1:.02,2:.02,3:.02};mix[pf.diff]=1;}
 var n=task?Math.min(pool.length,15):Math.min(pf.n,pool.length);
 startRun('practice',task?'Task drill':'Practice round',pickWeighted(pool,n,mix).map(prep),null,true,adaptive?pool:null);
}

/* ---------------- events ---------------- */
document.addEventListener('click',function(e){
 var t=e.target.closest('button,a,label');if(!t)return;var ds=t.dataset;
 if(helpClick(t,ds))return;
 if(extraClick(t,ds))return;
 if(t.closest('.nav')&&ds.tab){go(ds.tab);return;}
 if(ds.go){closeModal();go(ds.go);return;}
 if(ds.start){startExam(ds.start);return;}
 if(ds.report){showReport(ds.report);return;}
 if(ds.flow){closeModal();walkFlow(ds.flow);return;}
 if(ds.mtab){methodTab=ds.mtab;if(current!=='method')go('method');else rMethod();window.scrollTo(0,0);return;}
 if(ds.rung!=null){if(drill.pick==null){drill.pick=+ds.rung;drill.done++;if(drill.pick===RUNG_DRILL[drill.i].a)drill.score++;rMethod();}return;}
 if('dnext' in ds){drill.i=(drill.i+1)%RUNG_DRILL.length;drill.pick=null;rMethod();return;}
 if('close' in ds){closeModal();return;}
 if('print' in ds){window.print();return;}
 if(engineClick(t,ds))return;
 if(run&&!run.done){
  if('next' in ds){prAdapt();run.i=Math.min(run.qs.length-1,run.i+1);drawRun();window.scrollTo(0,0);return;}
  if('prev' in ds){run.i=Math.max(0,run.i-1);drawRun();return;}
  if('flag' in ds){run.flag[run.i]=!run.flag[run.i];drawRun();return;}
  if(ds.jump!=null){run.i=+ds.jump;drawRun();return;}
  if('submit' in ds){submitRun();return;}
  if('quit' in ds){var r0=run;
   if(!r0.instant&&!r0.quitArm){r0.quitArm=true;t.textContent='Tap again to quit';t.classList.add('armed');setTimeout(function(){if(run===r0){r0.quitArm=false;var b=$('[data-quit]');if(b){b.textContent='Quit';b.classList.remove('armed');}}},3500);return;}
   var ix=r0.instant?r0.ans.map(function(a,i){return a==null?-1:i;}).filter(function(i){return i>=0;}):[];clearInterval(r0.timer);
   if(ix.length){recordAttempt(r0.kind,r0.title,ix.map(function(i){return r0.qs[i];}),ix.map(function(i){return r0.ans[i];}));toast(ix.length+' answer'+(ix.length>1?'s':'')+' saved toward today’s plan.');}
   run=null;go(r0.from&&TITLES[r0.from]?r0.from:current);return;}
 }
 if('practice' in ds){pf.domain=$('#pfD').value;pf.type=$('#pfT').value;pf.n=+$('#pfN').value;startPractice();return;}
 if(ds.task){startPractice(ds.task);return;}
 if(ds.deck){fdeck=ds.deck;fi=0;fflip=false;rFlash();return;}
 if('fflip' in ds){fflip=!fflip;rFlash();return;}
 if('fnext' in ds){fi=(fi+1)%deck().length;fflip=false;rFlash();return;}
 if('fprev' in ds){var n=deck().length;fi=(fi-1+n)%n;fflip=false;rFlash();return;}
 if('fshuf' in ds){fi=Math.floor(Math.random()*deck().length);fflip=false;rFlash();return;}
 if(ds.open){openFile(ds.open);return;}
 if(ds.del){if(confirm('Delete this file from your library?'))libDel(ds.del).then(drawLib);return;}
 if(ds.tag){var l=prompt('Label for this file (e.g. “PMBOK 8”, “Course workbook”):');if(l!=null)libGet(ds.tag).then(function(f){f.tag=l.slice(0,40);return libPut(f);}).then(drawLib);return;}
 if('saveprof' in ds){S.profile.name=$('#sName').value.trim();S.profile.examDate=$('#sDate').value;S.theme=$('#sTheme').value;save();applyTheme();updChrome();toast('Saved');return;}
 if('install' in ds&&installEvt){installEvt.prompt();installEvt.userChoice.then(function(){installEvt=null;rSettings();});return;}
 if(ds.export){exportBackup(ds.export==='full');return;}
 if('addq' in ds){openAddQuestions();return;}
 if(ds.quick){if(ds.quick==='cases')startCasePractice(1);else{var pool=QUESTIONS.filter(function(q){return !q.caseId;}),c={people:7,process:8,be:5},all=[];['people','process','be'].forEach(function(d){all=all.concat(pickWeighted(pool.filter(function(q){return q.domain===d;}),c[d],userLevel().mix));});startRun('practice','Mixed round',shuffle(all).map(prep),null,true,pool);}return;}
 if('reset' in ds){if(confirm('Erase all progress on this device? This can’t be undone.')){var th=S.theme;S=blank();S.theme=th;S.profile.onboarded=true;save();updChrome();render(current);toast('Progress erased');}return;}
 if('onb' in ds){S.profile.name=($('#oName').value||'').trim();S.profile.examDate=$('#oDate').value||'';S.profile.onboarded=true;save();closeModal();updChrome();render(current);if(ds.onb==='tour')startTour(0);return;}
});
document.addEventListener('keydown',function(e){
 var typing=/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName);
 if(tour){if(e.key==='Escape'){endTour();}else if(e.key==='ArrowRight'){var nb=$('[data-tour-next]');if(nb)nb.click();e.preventDefault();}else if(e.key==='ArrowLeft'){var pb=$('[data-tour-prev]');if(pb&&!pb.disabled)pb.click();e.preventDefault();}return;}
 if(document.activeElement&&document.activeElement.id==='searchBox'){
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(!srch.items.length)return;srch.sel=(srch.sel+(e.key==='ArrowDown'?1:-1)+srch.items.length)%srch.items.length;$$('.sr').forEach(function(b,i){b.classList.toggle('on',i===srch.sel);});var on=$('.sr.on');if(on)on.scrollIntoView({block:'nearest'});return;}
  if(e.key==='Enter'){e.preventDefault();runSearch(srch.sel);return;}
  if(e.key==='Escape'){e.target.value='';doSearch('');e.target.blur();document.body.classList.remove('searching');return;}
  return;
 }
 if((e.key==='k'&&(e.ctrlKey||e.metaKey))||(e.key==='/'&&!typing)){e.preventDefault();document.body.classList.add('searching');$('#searchBox').focus();return;}
 if(e.key==='?'&&!typing&&!(run&&!run.done)){e.preventDefault();openHelp();return;}
 if(e.key==='Escape'&&$('#modal').classList.contains('on')){closeModal();return;}
 if(run&&!run.done&&!$('#modal').classList.contains('on')&&!/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)){
  var k=e.key.toLowerCase();var map={a:0,b:1,c:2,d:3,'1':0,'2':1,'3':2,'4':3};
  if(k in map){var b=$('[data-opt="'+map[k]+'"]');if(b)b.click();}
  else if(e.key==='ArrowRight'){var n=$('[data-next]');if(n)n.click();}
  else if(e.key==='ArrowLeft'){var p=$('[data-prev]');if(p&&!p.disabled)p.click();}
 }
});
$('#modal').addEventListener('click',function(e){if(e.target.id==='modal')closeModal();});
window.addEventListener('hashchange',function(){var h=location.hash.slice(1);if(h&&h!==current)go(h);});

/* ---------------- boot ---------------- */
load();applyTheme();updChrome();
(function(){var sb=$('#searchBox');sb.addEventListener('input',function(){doSearch(sb.value);});sb.addEventListener('focus',function(){refreshLibCache();if(sb.value)doSearch(sb.value);});
 document.addEventListener('click',function(e){if(!e.target.closest('#searchWrap')){var r=$('#searchRes');if(r)r.classList.remove('on');if(!sb.value)document.body.classList.remove('searching');}});refreshLibCache();})();
go(location.hash.slice(1)||'dashboard');
if(!S.profile.onboarded)onboard();
if('serviceWorker' in navigator&&location.protocol==='https:'){navigator.serviceWorker.register('sw.js').catch(function(){});}
function rCalc(){var p=$('#p-calc');p.innerHTML='<div class="card intro"><span class="eyebrow">Formula calculator</span><h2>Calculator and formula helper</h2><p>A calculator that works like the basic one on the exam, next to every PMP formula. Press <b>Quiz me</b> for practice problems, click a result to send it to the calculator, or pop the calculator out so it floats over any page.</p></div><div class="card" id="calcHost"></div>';if(typeof PMCalc!=='undefined')PMCalc.mount($('#calcHost'));}
/* ---- progress: today's plan, streaks, badges, focus areas (shared, js/progress.js) ---- */
function renderProgress(){
 var el=$('#pgDash');if(!el||typeof Progress==='undefined')return;
 Progress.render(el,progSrc(),progHandlers());
}
function rProgress(){$('#p-progress').innerHTML='<div class="card intro"><span class="eyebrow">Progression</span><h2>Your badges and streaks</h2><p>Every badge you can earn, what it takes and how close you are. Earned badges also show on your dashboard.</p></div><div id="pgLib"></div>';if(typeof Progress!=='undefined')Progress.render($('#pgLib'),progSrc(),progHandlers(),{mode:'full'});}
function progSrc(){
 var co=contentOverrides,st=stats();
 return {
  log:S.log.map(function(e){return {t:Date.parse(e.at)||0,d:e.d,n:e.t,ok:e.ok,df:e.df||1,cs:!!e.cs};}),
  exams:S.attempts.map(function(a){return {t:Date.parse(a.date),kind:a.kind,n:a.items.length,pct:score(a.items).pct};}).concat((S.imports||[]).map(function(im){return {t:Date.parse(im.date),kind:'import',n:0,pct:impOverall(im)||0};})),
  authored:((co.__questions&&co.__questions.added)||[]).length+(co.__scenarios||[]).length,
  domainPct:st.dom,taskName:function(d,n){return 'Task '+n+' — '+((ECO_TASKS[d]||[])[n-1]||'');},domainLabel:function(d){return DOMAINS[d]?DOMAINS[d].label:d;},
  load:function(){return S.prog||{};},save:function(o){S.prog=o;save();}
 };
}
function progHandlers(){
 return {library:function(){go('progress');},
  drill:function(d,n){startPractice(d+':'+n);},
  domain:function(d){var pool=QUESTIONS.filter(function(q){return q.domain===d&&!q.caseId;});startRun('practice','Focus: '+DOMAINS[d].label,pickWeighted(pool,10,userLevel().mix).map(prep),null,true,pool);},
  cases:function(){startCasePractice(1);},
  practice:function(){var pool=QUESTIONS.filter(function(q){return !q.caseId;});startRun('practice','Mixed round',pickWeighted(pool,(S.prog&&S.prog.goal)||20,userLevel().mix).map(prep),null,true,pool);}
 };
}
/* ---- Add questions (shared tool in js/qadd.js) ---- */
function openAddQuestions(tab){
 if(typeof QAdd==='undefined'){toast('The add-questions tool did not load.');return;}
 var co=contentOverrides;
 QAdd.open({tasks:function(d){return ECO_TASKS[d]||[];},
  saveQuestions:function(list){var o=qEdits();list.forEach(function(q){o.added.push(deepClean(q,null,null));});saveOverrides();applyQuestionEdits();},
  saveScenario:function(core){(co.__scenarios=co.__scenarios||[]).push(deepClean(core,null,null));saveOverrides();rebuildBank();applyQuestionEdits();},
  scenarioCount:function(core){try{return bankBuild({scenarios:[core],cases:false,calc:false,taskName:bankTaskName}).length;}catch(e){return 0;}},
  counts:function(){return {total:QUESTIONS.length,user:(co.__questions&&co.__questions.added||[]).length,scenarios:(co.__scenarios||[]).length};},
  listUser:function(){return (co.__scenarios||[]).map(function(c){return {id:'s:'+c.i,label:'Scenario · '+String(c.s).slice(0,110)};}).concat(((co.__questions&&co.__questions.added)||[]).map(function(q){return {id:'q:'+q.id,label:String(q.prompt).slice(0,120)};}));},
  removeUser:function(id){if(id.indexOf('s:')===0){co.__scenarios=(co.__scenarios||[]).filter(function(c){return 's:'+c.i!==id;});rebuildBank();}else{var o=qEdits();o.added=o.added.filter(function(q){return 'q:'+q.id!==id;});}saveOverrides();applyQuestionEdits();},
  onClose:function(){if(current==='practice'||current==='customize')go(current);}},tab);
}
window.__AT={S:function(){return S;},startExam:startExam,stats:stats,userLevel:userLevel,buildExam:buildExam};
})();
