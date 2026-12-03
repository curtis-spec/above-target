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
function blank(){return {profile:{name:'',examDate:'',hoursPerWeek:8,onboarded:false},theme:'auto',attempts:[],log:[],flash:{},planDone:{},created:new Date().toISOString()};}
function load(){try{var raw=localStorage.getItem(KEY);S=raw?JSON.parse(raw):blank();}catch(e){S=blank();}var b=blank();for(var k in b){if(!(k in S))S[k]=b[k];}}
function save(){try{localStorage.setItem(KEY,JSON.stringify(S));}catch(e){toast('Couldn’t save: this browser’s storage is full or blocked.');}}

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
function prep(q){return shuffleChoices(withVariant(materialize(q)));}
function byDomain(d){return QUESTIONS.filter(function(q){return q.domain===d;});}
function buildExam(n){
 var out=[],used={};
 ['people','process','be'].forEach(function(d){
  var want=Math.round(n*DOMAINS[d].weight/100);
  var statics=shuffle(byDomain(d).filter(function(q){return !q.__gen;}));
  var gens=byDomain(d).filter(function(q){return q.__gen;});
  for(var i=0;i<want;i++){var q=statics[i]||(gens.length?gens[i%gens.length]:statics[i%statics.length]);out.push(prep(q));}
 });
 while(out.length>n)out.pop();
 return shuffle(out);
}
function taskNo(q){var tasks=ECO_TASKS[q.domain]||[];var m=String(q.task||'').match(/Task (\d+)/);return m?parseInt(m[1],10):0;}

/* ---------------- coaching ---------------- */
function rungOf(text){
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
function coachHtml(q,chosen){
 var c=coachFor(q),sig=signalOf(q.prompt),sigObj=SIGNALS.filter(function(s){return s.w===sig;})[0];
 var cR=q.type==='situational'?rungOf(q.choices[q.correct]):null,yR=(q.type==='situational'&&chosen!=null)?rungOf(q.choices[chosen]):null;
 var situ=cR!=null&&(cR!==2||(yR!=null&&yR!==2));
 var h='<div class="coach">';
 h+='<div class="cb"><span class="l">What you missed</span><p>'+(chosen!=null&&chosen!==q.correct?'You chose <b>'+esc(q.choices[chosen])+'</b>. ':'')+'The answer is <b>'+esc(q.choices[q.correct])+'</b>.</p><p class="dim">'+esc(q.explain)+'</p></div>';
 h+='<div class="cb"><span class="l">Signal word</span><p>'+(sig?'<span class="chip red">'+sig+'</span> '+esc(sigObj?sigObj.d:''):'No signal word in this stem: read it as “what should a project manager do here?”')+'</p></div>';
 if(situ){
  h+='<div class="cb"><span class="l">Decision Hierarchy</span><div class="rungs">'+LADDER.map(function(r,i){var cls=(i===cR?' best':'')+(yR===i&&yR!==cR?' you':'');return '<span class="rg'+cls+'">'+(i+1)+' '+r.n+(i===cR?' ✓':'')+(yR===i&&yR!==cR?' ← you':'')+'</span>';}).join('')+'</div>';
  h+='<p>'+(yR===-1?'Your pick took no action. Something always happens next, so options to wait or ignore are almost never right. ':'')+(cR!=null&&cR>=0?'The right answer sits on <b>'+LADDER[cR].n+'</b>: '+esc(LADDER[cR].q)+' ':'')+(yR!=null&&yR>=0&&yR!==cR?'Your pick jumped to <b>'+LADDER[yR].n+'</b>. '+esc(LADDER[yR].not):'')+'</p>';
  if(c&&c.flow&&FLOWS[c.flow])h+='<button class="btn sm" data-flow="'+c.flow+'">Walk the “'+esc(FLOWS[c.flow].t)+'” flow</button>';
  h+='</div>';
 } else if(c&&c.flow&&FLOWS[c.flow]){h+='<div class="cb"><span class="l">Decision flow</span><button class="btn sm" data-flow="'+c.flow+'">Walk the “'+esc(FLOWS[c.flow].t)+'” flow</button></div>';}
 h+='<div class="cb"><span class="l">How not to miss it on test day</span><p>'+(c?'<b>Look for:</b> '+esc(c.look)+'<br><b>Rule:</b> '+esc(c.rule):'')+(q.mnemonic?'<br><b>Remember:</b> '+esc(q.mnemonic):'')+'</p></div>';
 if(c&&(c.pm||c.apg))h+='<div class="cb"><span class="l">Where to read more</span><ul>'+(c.pm?'<li><i>PMBOK® Guide, 8th ed.</i> — '+esc(c.pm)+'</li>':'')+(c.apg?'<li><i>Agile Practice Guide</i> — '+esc(c.apg)+'</li>':'')+'</ul><button class="btn sm ghost" data-go="library">Open My Library</button></div>';
 return h+'</div>';
}

/* ---------------- scoring ---------------- */
function bandOf(p){if(p==null)return null;return p>=BAND_CUTS.above?'Above Target':p>=BAND_CUTS.target?'Target':p>=BAND_CUTS.below?'Below Target':'Needs Improvement';}
function score(items){
 var dom={},task={},c=0;
 items.forEach(function(it){var ok=it.chosen===it.correct;if(ok)c++;var d=dom[it.domain]||(dom[it.domain]={c:0,t:0});d.t++;if(ok)d.c++;var k=it.domain+':'+it.taskNo;var t=task[k]||(task[k]={c:0,t:0});t.t++;if(ok)t.c++;});
 var pct=items.length?Math.round(c/items.length*100):0;
 return {c:c,t:items.length,pct:pct,dom:dom,task:task,band:bandOf(pct)};
}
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
 var sc=score(att.items),missed=att.items.filter(function(it){return it.chosen!==it.correct;});
 var pass=['Target','Above Target'].indexOf(sc.band)>=0;
 var h='<div class="report">';
 h+='<div class="rhead"><div><span class="eyebrow">'+esc(att.title)+' · '+fmtDate(att.date)+'</span><h2>Your score report</h2></div><div class="verdict '+(pass?'ok':'no')+'"><small>Estimated result</small><b>'+(pass?'On track to pass':'Not yet')+'</b><span>Overall: '+sc.band+'</span></div></div>';
 h+='<div class="legend">'+BANDS.slice().reverse().map(function(b){return '<span><i style="background:'+BAND_COLORS[b]+'"></i>'+b+'</span>';}).join('')+'</div>';
 h+='<div class="rbreak">'+donut(sc)+'<div class="rdoms">'+['people','process','be'].map(function(k){var d=sc.dom[k];var p=d&&d.t?Math.round(d.c/d.t*100):null;var b=bandOf(p);return '<div class="rdom"><i style="background:'+(b?BAND_COLORS[b]:'#cfcfd6')+'"></i><b>'+DOMAINS[k].label+'</b><span>'+(b?b+' · '+d.c+'/'+d.t+' ('+p+'%)':'Not tested')+'</span></div>';}).join('')+'</div></div>';
 h+='<div class="rtasks">'+['people','process','be'].map(function(k){
  return '<div class="rtg"><h4>'+DOMAINS[k].label+' tasks</h4>'+ECO_TASKS[k].map(function(nm,i){var t=sc.task[k+':'+(i+1)];var p=t&&t.t?Math.round(t.c/t.t*100):null;var b=bandOf(p);
   return '<div class="rt"><span class="tn">Task '+(i+1)+'<small>'+esc(nm)+'</small></span><span class="tb">'+(p==null?'':'<i style="width:'+Math.max(4,p)+'%;background:'+BAND_COLORS[b]+'"></i>')+'</span><span class="tv">'+(p==null?'<em class="nt" title="Not tested">—</em>':t.c+'/'+t.t)+'</span></div>';}).join('')+'</div>';}).join('')+'</div>';
 h+='<p class="fine">Bands are a self-study estimate (Above Target ≥ '+BAND_CUTS.above+'%, Target ≥ '+BAND_CUTS.target+'%, Below Target ≥ '+BAND_CUTS.below+'%). PMI does not publish its passing standard, and this is not an official score.</p>';
 h+='<div class="missed"><h3>'+(missed.length?'Review the '+missed.length+' you missed':'Clean sheet — nothing to review')+'</h3>';
 missed.forEach(function(it,i){h+='<details class="mq"'+(i===0?' open':'')+'><summary><span class="chip">'+DOMAINS[it.domain].label+' · Task '+it.taskNo+'</span>'+esc(it.prompt)+'</summary>'+coachHtml(it,it.chosen)+'</details>';});
 h+='</div></div>';
 return h;
}
function recordAttempt(kind,title,qs,answers){
 var items=qs.map(function(q,i){return {qid:q.base||q.id,domain:q.domain,task:q.task,taskNo:taskNo(q),type:q.type,prompt:q.prompt,choices:q.choices,correct:q.correct,chosen:answers[i]==null?null:answers[i],explain:q.explain,patterns:q.patterns,mnemonic:q.mnemonic};});
 var att={id:uid(),kind:kind,title:title,date:new Date().toISOString(),items:items};
 S.attempts.push(att);if(S.attempts.length>60)S.attempts.shift();
 items.forEach(function(it){S.log.push({d:it.domain,t:it.taskNo,ok:it.chosen===it.correct,p:it.patterns,at:att.date});});
 if(S.log.length>3000)S.log=S.log.slice(-3000);
 save();return att;
}

/* ---------------- shell ---------------- */
var TITLES={dashboard:'Dashboard',method:'PMP Mindset',exams:'Exams',practice:'Practice',flashcards:'Flashcards',library:'My Library',materials:'Get Materials',settings:'Settings'};
var current='dashboard';
function go(tab){if(!TITLES[tab])tab='dashboard';current=tab;$$('.nav button').forEach(function(b){b.classList.toggle('active',b.dataset.tab===tab);});$$('.panel').forEach(function(p){p.classList.toggle('active',p.id==='p-'+tab);});$('#pageTitle').textContent=TITLES[tab];if(location.hash!=='#'+tab)history.replaceState(null,'','#'+tab);render(tab);window.scrollTo(0,0);}
function render(tab){({dashboard:rDash,method:rMethod,exams:rExams,practice:rPractice,flashcards:rFlash,library:rLibrary,materials:rMaterials,settings:rSettings}[tab])();}
function daysLeft(){if(!S.profile.examDate)return null;var d=Math.ceil((new Date(S.profile.examDate+'T09:00:00')-new Date())/864e5);return d;}
function updChrome(){var d=daysLeft();$('#topDays').textContent=d==null?'—':Math.max(0,d);$('#sideDays').textContent=d==null?'—':Math.max(0,d);$('#topSub').textContent=S.profile.examDate?'Exam on '+fmtDate(S.profile.examDate+'T09:00:00'):'Set your exam date in Settings';}
function toast(m){var t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(toast._t);toast._t=setTimeout(function(){t.classList.remove('on');},2600);}
function modal(html,cls){var m=$('#modal');$('#modalBody').innerHTML=html;m.className='modal on '+(cls||'');document.body.style.overflow='hidden';}
function closeModal(){var m=$('#modal');m.className='modal';$('#modalBody').innerHTML='';document.body.style.overflow='';if(viewerURL){URL.revokeObjectURL(viewerURL);viewerURL=null;}}
function applyTheme(){var t=S.theme;if(t==='auto')document.documentElement.removeAttribute('data-theme');else document.documentElement.setAttribute('data-theme',t);}

/* ---------------- dashboard ---------------- */
function stats(){
 var log=S.log,n=log.length,c=log.filter(function(x){return x.ok;}).length;
 var dom={};['people','process','be'].forEach(function(k){var r=log.filter(function(x){return x.d===k;}).slice(-60);dom[k]=r.length?Math.round(r.filter(function(x){return x.ok;}).length/r.length*100):null;});
 var pat={};log.slice(-300).forEach(function(x){(x.p||[]).forEach(function(p){var o=pat[p]||(pat[p]={c:0,t:0});o.t++;if(x.ok)o.c++;});});
 var weak=Object.keys(pat).filter(function(k){return pat[k].t>=3&&PATTERN_COACH[k];}).map(function(k){return {k:k,p:Math.round(pat[k].c/pat[k].t*100),t:pat[k].t};}).sort(function(a,b){return a.p-b.p;}).slice(0,4);
 var overall=null;if(dom.people!=null&&dom.process!=null&&dom.be!=null)overall=Math.round(dom.people*.33+dom.process*.41+dom.be*.26);
 return {n:n,acc:n?Math.round(c/n*100):null,dom:dom,weak:weak,overall:overall,exams:S.attempts.filter(function(a){return a.kind!=='practice';}).length};
}
function rDash(){
 var st=stats(),d=daysLeft(),name=S.profile.name;
 var rung=LADDER[new Date().getDate()%LADDER.length];
 var hasData=st.n>0;
 var h='<div class="hero"><div class="hcopy"><span class="eyebrow light">'+(name?'Welcome back, '+esc(name):'Welcome')+'</span><h1>'+(d==null?'Set the date.<br>Start the climb.':d<=0?'Exam day.<br>Trust the hierarchy.':d+' days.<br>One step at a time.')+'</h1><p>'+(hasData?'Your readiness is built from every question you answer here. Keep the weakest domain in front of you.':'Start with the 30-question diagnostic. It sets your baseline by domain and shows exactly what to study first.')+'</p><div class="hbtns"><button class="btn primary" data-start="'+(S.attempts.some(function(a){return a.kind==='diagnostic';})?'mock60':'diagnostic')+'">'+(S.attempts.some(function(a){return a.kind==='diagnostic';})?'Take a 60-question mock':'Start the diagnostic')+'</button><button class="btn light" data-go="method">Open PMP Mindset</button></div></div>';
 h+='<div class="hring"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" class="rt0"/>'+(st.overall==null?'':'<circle cx="60" cy="60" r="52" class="rt1" style="stroke-dasharray:'+st.overall*3.27+' 400"/>')+'</svg><div><b>'+(st.overall==null?'—':st.overall+'%')+'</b><span>'+(st.overall==null?'readiness after<br>all 3 domains':bandOf(st.overall))+'</span></div></div></div>';
 h+='<div class="strip">'+[[st.n,'questions answered'],[st.acc==null?'—':st.acc+'%','overall accuracy'],[st.exams,'exams taken'],[d==null?'—':Math.max(0,d),'days to exam']].map(function(x){return '<div><b>'+x[0]+'</b><span>'+x[1]+'</span></div>';}).join('')+'</div>';
 var tick=Object.keys(PATTERN_COACH).map(function(k){return PATTERN_COACH[k].rule;}).filter(function(v,i,a){return a.indexOf(v)===i;});
 h+='<div class="ticker" aria-label="Rules to remember"><div>'+tick.concat(tick).map(function(t){return '<span>'+esc(t)+'</span>';}).join('<i>✦</i>')+'</div></div>';
 h+='<div class="grid2">';
 h+='<div class="card"><span class="eyebrow">Step of the day</span><div class="rod"><b style="background:'+rung.c+'">'+rung.n+'</b><div><h3>'+esc(rung.q)+'</h3><p>'+esc(rung.d)+'</p><p class="dim"><b>Spot it:</b> '+esc(rung.cue)+'</p></div></div></div>';
 h+='<div class="card"><span class="eyebrow">Readiness by domain</span>'+['people','process','be'].map(function(k){var p=st.dom[k],b=bandOf(p);return '<div class="bar"><span>'+(DOMAINS[k].short||DOMAINS[k].label)+' <small>'+DOMAINS[k].weight+'%</small></span><div><i style="width:'+(p==null?0:Math.max(3,p))+'%;background:'+(b?BAND_COLORS[b]:'transparent')+'"></i></div><em>'+(p==null?'—':p+'%')+'</em></div>';}).join('')+'<p class="fine">Last 60 answers per domain.</p></div>';
 h+='</div>';
 h+='<div class="grid2">';
 h+='<div class="card"><span class="eyebrow">Score trend</span>'+trendSvg()+'</div>';
 h+='<div class="card"><span class="eyebrow">Patterns to fix</span>'+(st.weak.length?st.weak.map(function(w){var c=PATTERN_COACH[w.k];return '<div class="pat"><b>'+w.p+'%</b><div><h4>'+esc(c.rule)+'</h4><p>'+esc(c.look)+'</p></div></div>';}).join('')+'<button class="btn sm" data-start="weak">Drill these patterns</button>':'<p class="dim">Answer a few more questions and your weakest thinking patterns will show up here.</p>')+'</div>';
 h+='</div>';
 var reps=S.attempts.slice().reverse().slice(0,6);
 h+='<div class="card"><span class="eyebrow">Score reports</span>'+(reps.length?'<div class="reps">'+reps.map(function(a){var sc=score(a.items);return '<button class="rep" data-report="'+a.id+'"><b style="background:'+BAND_COLORS[sc.band]+'">'+sc.pct+'%</b><span>'+esc(a.title)+'<small>'+fmtDate(a.date)+' · '+sc.t+' questions</small></span></button>';}).join('')+'</div>':'<p class="dim">Every exam and scored practice round produces a report in the same format as PMI’s, by domain and task.</p>')+'</div>';
 $('#p-dashboard').innerHTML=h;
}
function trendSvg(){
 var pts=S.attempts.filter(function(a){return a.items.length>=10;}).slice(-12).map(function(a){return score(a.items).pct;});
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
  h+='<div class="themes">'+MINDSET_THEMES.map(function(t,i){return '<div class="card theme" style="--c:'+t.c+'"><b>'+String(i+1).padStart(2,'0')+'</b><h3>'+esc(t.t)+'</h3><p>'+esc(t.d)+'</p></div>';}).join('')+'</div>';
  h+='<div class="card"><span class="eyebrow">How it fits together</span><div class="mapgrid"><button class="mapc" data-mtab="ladder"><b>Decision Hierarchy</b><span>The order of moves for “what should the PM do?”</span></button><button class="mapc" data-mtab="signals"><b>Signal words</b><span>FIRST, NEXT, BEST, EXCEPT — what each one asks for</span></button><button class="mapc" data-mtab="flows"><b>Decision flows</b><span>Step-by-step answers for change, risk, conflict and more</span></button><button class="mapc" data-mtab="traps"><b>Traps</b><span>The wrong answers that look right</span></button></div></div>';
 }
 if(methodTab==='rules'){
  h+=MINDSET_RULES.map(function(g){return '<div class="card"><span class="eyebrow">'+esc(g.g)+'</span><div class="mrules">'+g.r.map(function(r){return '<div class="mr"><b>'+esc(r[0])+'</b><span>'+esc(r[1])+'</span></div>';}).join('')+'</div></div>';}).join('');
 }
 if(methodTab==='drill'){
  var dq=RUNG_DRILL[drill.i];
  h+='<div class="card"><span class="eyebrow">Hierarchy drill · '+(drill.i+1)+' of '+RUNG_DRILL.length+(drill.done?' · '+drill.score+'/'+drill.done+' right':'')+'</span><p class="qp">'+esc(dq.s)+'</p><p class="dim">Which step of the Decision Hierarchy is the right move?</p><div class="drungs">'+LADDER.map(function(r,i){var cls='';if(drill.pick!=null){if(i===dq.a)cls=' right';else if(i===drill.pick)cls=' wrong';}return '<button class="drung'+cls+'" data-rung="'+i+'" style="--c:'+r.c+'"><b>'+(i+1)+'</b>'+r.n+'</button>';}).join('')+'</div>';
  if(drill.pick!=null)h+='<div class="'+(drill.pick===dq.a?'good':'cb')+'" style="margin-top:12px"><b>'+(drill.pick===dq.a?'Right — ':'It’s '+LADDER[dq.a].n+'. ')+'</b>'+esc(dq.w)+'</div><div class="runnav"><button class="btn primary" data-dnext>Next scenario →</button></div>';
  h+='</div>';
 }
 if(methodTab==='ladder'){
  h+='<div class="card intro"><span class="eyebrow">The Decision Hierarchy</span><h2>Assess · Collaborate · Act · Escalate · Document</h2><p>Most situational questions ask what a project manager should do. The hierarchy puts the reasonable moves in order, and Jump to Escalate covers the cases that skip it. Start at the bottom; the right answer is usually the lowest step that hasn’t been done yet.</p></div>';
  h+='<div class="ladder">'+LADDER.map(function(r,i){return '<div class="rung" style="--c:'+r.c+'"><div class="rn"><b>'+(i+1)+'</b><span>'+r.n+'</span></div><div class="rb"><h3>'+esc(r.q)+'</h3><p>'+esc(r.d)+'</p><div class="rx"><span><b>Spot it</b>'+esc(r.cue)+'</span><span><b>Trap</b>'+esc(r.not)+'</span></div></div></div>';}).reverse().join('')+'</div>';
  h+='<div class="card redline"><span class="eyebrow">The exception</span><h3>'+esc(RED_LINES.t)+'</h3><p>'+esc(RED_LINES.d)+'</p><div class="chips">'+RED_LINES.items.map(function(x){return '<span class="chip red">'+esc(x)+'</span>';}).join('')+'</div></div>';
  h+='<div class="card"><span class="eyebrow">Exam at a glance</span><div class="facts">'+EXAM_FACTS.map(function(f){return '<div><b>'+esc(f[0])+'</b><span>'+esc(f[1])+'</span></div>';}).join('')+'</div><p class="fine">Check PMI’s current exam handbook before test day; details can change.</p></div>';
 }
 if(methodTab==='signals'){
  h+='<div class="sigs">'+SIGNALS.map(function(s){return '<div class="card sig"><b class="sw">'+s.w+'</b><h4>'+esc(s.m)+'</h4><p>'+esc(s.d)+'</p><p class="ok">✓ '+esc(s.good)+'</p><p class="no">✕ '+esc(s.bad)+'</p></div>';}).join('')+'</div>';
  h+='<div class="card"><span class="eyebrow">Context clues</span><table class="tbl"><tbody>'+CONTEXT_CLUES.map(function(c){return '<tr><th>'+esc(c[0])+'</th><td>'+esc(c[1])+'</td></tr>';}).join('')+'</tbody></table></div>';
 }
 if(methodTab==='flows'){
  h+='<p class="dim">Pick a flow and answer each question. It ends on the move that fits.</p><div class="flowgrid">'+Object.keys(FLOWS).map(function(k){return '<button class="card flowbtn" data-flow="'+k+'"><b>'+esc(FLOWS[k].t)+'</b><span>Walk it →</span></button>';}).join('')+'</div>';
 }
 if(methodTab==='traps'){
  h+='<div class="traps">'+TRAPS.map(function(t){return '<div class="card trap"><b>✕ '+esc(t[0])+'</b><p>'+esc(t[1])+'</p></div>';}).join('')+'</div>';
 }
 if(methodTab==='glossary'){
  h+='<div class="card"><table class="tbl"><tbody>'+GLOSSARY.map(function(g){return '<tr><th>'+esc(g[0])+'</th><td>'+esc(g[1])+'</td></tr>';}).join('')+'</tbody></table></div>';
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
var EXAM_TYPES={
 diagnostic:{t:'Diagnostic',n:30,min:40,d:'A balanced baseline across all three domains.'},
 mock60:{t:'60-question mock',n:60,min:80,d:'A third of the real exam, timed at the real pace.'},
 mock180:{t:'Full-length mock',n:180,min:240,d:'180 questions in 240 minutes. Plan a quiet morning.'}
};
function rExams(){
 if(run&&!run.done){drawRun();return;}
 var h='<div class="examgrid">'+Object.keys(EXAM_TYPES).map(function(k){var e=EXAM_TYPES[k];return '<div class="card exam"><span class="eyebrow">'+e.n+' questions · '+e.min+' min</span><h3>'+e.t+'</h3><p>'+e.d+'</p><label class="tog"><input type="checkbox" id="tm-'+k+'" checked> Timed</label><button class="btn primary" data-start="'+k+'">Start</button></div>';}).join('')+'</div>';
 h+='<div class="card"><span class="eyebrow">How scoring works</span><p>Each exam is scored like PMI’s report: an overall band, a band for each domain, and a bar for every task in the Exam Content Outline. After you submit, you only review what you missed, with the signal word, the hierarchy step, what to look for next time and where to read more.</p></div>';
 $('#p-exams').innerHTML=h;
}
function startExam(kind){
 if(kind==='weak'){var st=stats();var pats=st.weak.map(function(w){return w.k;});var pool=QUESTIONS.filter(function(q){return (q.patterns||[]).some(function(p){return pats.indexOf(p)>=0;});});startRun('practice','Pattern drill',shuffle(pool).slice(0,15).map(prep),null,true);return;}
 var e=EXAM_TYPES[kind];if(!e)return;var timed=$('#tm-'+kind)?$('#tm-'+kind).checked:true;
 startRun(kind==='diagnostic'?'diagnostic':'mock',e.t,buildExam(e.n),timed?e.min*60:null,false);
}
function startRun(kind,title,qs,secs,instant){
 run={kind:kind,title:title,qs:qs,ans:qs.map(function(){return null;}),flag:{},i:0,secs:secs,left:secs,instant:instant,done:false,shown:{}};
 go(instant?'practice':'exams');
 if(secs){clearInterval(run.timer);run.timer=setInterval(function(){if(!run||run.done)return;run.left--;var t=$('#clock');if(t)t.textContent=clock(run.left);if(run.left<=0){toast('Time’s up — submitting.');submitRun();}},1000);}
}
function clock(s){s=Math.max(0,s);var h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60;return (h?h+':':'')+String(m).padStart(2,'0')+':'+String(x).padStart(2,'0');}
function drawRun(){
 var r=run,q=r.qs[r.i],panel=$(r.instant?'#p-practice':'#p-exams');
 var answered=r.ans.filter(function(a){return a!=null;}).length;
 var h='<div class="runbar"><div><span class="eyebrow">'+esc(r.title)+'</span><b>Question '+(r.i+1)+' of '+r.qs.length+'</b></div>'+(r.secs?'<div class="clock" id="clock">'+clock(r.left)+'</div>':'')+'<button class="btn sm ghost" data-quit>Quit</button></div>';
 h+='<div class="prog"><i style="width:'+(answered/r.qs.length*100)+'%"></i></div>';
 h+='<div class="card qcard"><div class="qmeta"><span class="chip">'+DOMAINS[q.domain].label+'</span><span class="chip ghost">'+esc(q.task.replace(/^Task \d+ — /,''))+'</span></div><p class="qp">'+esc(q.prompt)+'</p><div class="opts">'+q.choices.map(function(c,i){
  var cls='';if(r.instant&&r.shown[r.i]){if(i===q.correct)cls=' right';else if(i===r.ans[r.i])cls=' wrong';}else if(r.ans[r.i]===i)cls=' sel';
  return '<button class="opt'+cls+'" data-opt="'+i+'"><b>'+'ABCD'[i]+'</b><span>'+esc(c)+'</span></button>';}).join('')+'</div>';
 if(r.instant&&r.shown[r.i]){h+=r.ans[r.i]===q.correct?'<div class="good"><b>Correct.</b> '+esc(q.explain)+(q.mnemonic?'<br><small>'+esc(q.mnemonic)+'</small>':'')+'</div>':coachHtml(q,r.ans[r.i]);}
 h+='</div>';
 h+='<div class="runnav"><button class="btn" data-prev '+(r.i===0?'disabled':'')+'>← Back</button>'+(r.instant?'':'<button class="btn ghost" data-flag>'+(r.flag[r.i]?'★ Flagged':'☆ Flag')+'</button>')+(r.i<r.qs.length-1?'<button class="btn primary" data-next>Next →</button>':'')+'<button class="btn '+(r.i===r.qs.length-1?'primary':'')+'" data-submit>'+(r.instant?'Score this round':'Submit exam')+'</button></div>';
 if(!r.instant)h+='<div class="dots">'+r.qs.map(function(_,i){return '<button class="dot'+(r.ans[i]!=null?' a':'')+(r.flag[i]?' f':'')+(i===r.i?' c':'')+'" data-jump="'+i+'">'+(i+1)+'</button>';}).join('')+'</div>';
 panel.innerHTML=h;
}
function submitRun(){
 var r=run;if(!r||r.done)return;
 var un=r.ans.filter(function(a){return a==null;}).length;
 if(un&&!(r.secs&&r.left<=0)&&!confirm(un+' unanswered. Submit anyway?'))return;
 r.done=true;clearInterval(r.timer);
 var att=recordAttempt(r.kind,r.title,r.qs,r.ans);
 run=null;render(current);showReport(att.id);
}
function showReport(id){var a=S.attempts.filter(function(x){return x.id===id;})[0];if(!a)return;modal('<div class="mtop"><button class="btn sm" data-print>Print / save PDF</button></div>'+reportHtml(a),'wide');}

/* ---------------- practice ---------------- */
var pf={domain:'all',type:'all',n:10};
function rPractice(){
 if(run&&!run.done&&run.instant){drawRun();return;}
 var h='<div class="card"><span class="eyebrow">Build a round</span><h2>Practice with instant coaching</h2><p class="dim">Every answer is checked as you go. Miss one and you get the full breakdown on the spot. Score the round at any time for a report.</p><div class="filters">';
 h+='<label>Domain<select id="pfD"><option value="all">All domains</option>'+Object.keys(DOMAINS).map(function(k){return '<option value="'+k+'"'+(pf.domain===k?' selected':'')+'>'+DOMAINS[k].label+'</option>';}).join('')+'</select></label>';
 h+='<label>Type<select id="pfT">'+[['all','All types'],['situational','Situational'],['knowledge','Knowledge'],['formula','Formulas']].map(function(o){return '<option value="'+o[0]+'"'+(pf.type===o[0]?' selected':'')+'>'+o[1]+'</option>';}).join('')+'</select></label>';
 h+='<label>Questions<select id="pfN">'+[10,20,30].map(function(n){return '<option'+(pf.n===n?' selected':'')+'>'+n+'</option>';}).join('')+'</select></label>';
 h+='<button class="btn primary" data-practice>Start round</button></div></div>';
 h+='<div class="card"><span class="eyebrow">By ECO task</span><div class="taskpick">'+Object.keys(ECO_TASKS).map(function(d){return '<div><h4>'+DOMAINS[d].label+'</h4>'+ECO_TASKS[d].map(function(t,i){var n=QUESTIONS.filter(function(q){return q.domain===d&&taskNo(q)===i+1;}).length;return n?'<button class="tp" data-task="'+d+':'+(i+1)+'"><span>'+(i+1)+'. '+esc(t)+'</span><small>'+n+'</small></button>':'';}).join('')+'</div>';}).join('')+'</div></div>';
 $('#p-practice').innerHTML=h;
}
function startPractice(task){
 var pool=QUESTIONS.filter(function(q){if(task){var p=task.split(':');return q.domain===p[0]&&taskNo(q)===+p[1];}return (pf.domain==='all'||q.domain===pf.domain)&&(pf.type==='all'||q.type===pf.type);});
 if(!pool.length){toast('No questions match those filters.');return;}
 var picks=shuffle(pool).slice(0,task?Math.min(pool.length,15):pf.n);
 startRun('practice',task?'Task drill':'Practice round',picks.map(prep),null,true);
}

/* ---------------- flashcards ---------------- */
var fdeck='terms',fi=0,fflip=false;
function deck(){
 if(fdeck==='terms')return GLOSSARY.map(function(g){return {f:g[0],b:g[1]};});
 if(fdeck==='ladder')return LADDER.map(function(r,i){return {f:'Step '+(i+1)+': '+r.n,b:r.q+' '+r.d};});
 if(fdeck==='signals')return SIGNALS.map(function(s){return {f:s.w,b:s.m+'. '+s.d};});
 if(fdeck==='mindset'){var o=[];MINDSET_RULES.forEach(function(g){g.r.forEach(function(r){o.push({f:r[0],b:r[1]});});});return o;}
 return Object.keys(PATTERN_COACH).map(function(k){return {f:PATTERN_COACH[k].look,b:PATTERN_COACH[k].rule};});
}
function rFlash(){
 var d=deck();if(fi>=d.length)fi=0;var c=d[fi];
 var h='<div class="subnav">'+[['terms','Formulas & terms'],['mindset','Mindset rules'],['ladder','Decision Hierarchy'],['signals','Signal words'],['rules','Spot it → rule']].map(function(t){return '<button class="'+(fdeck===t[0]?'on':'')+'" data-deck="'+t[0]+'">'+t[1]+'</button>';}).join('')+'</div>';
 h+='<button class="fcard'+(fflip?' flip':'')+'" data-fflip><span class="eyebrow">'+(fi+1)+' / '+d.length+(fflip?' · back':' · tap to flip')+'</span><p>'+esc(fflip?c.b:c.f)+'</p></button>';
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
 if(navigator.storage&&navigator.storage.persist)navigator.storage.persist();
 Promise.all(arr.map(function(f){return libPut({id:uid(),name:f.name,type:f.type||'',size:f.size,added:new Date().toISOString(),tag:'',blob:f});})).then(function(){toast(arr.length+' file'+(arr.length>1?'s':'')+' added to your library');drawLib();}).catch(function(e){toast('Couldn’t save: '+(e&&e.message||'storage error'));});
}
function drawLib(){
 var el=$('#libList');if(!el)return;
 libAll().then(function(list){
  if(!list.length){el.innerHTML='<div class="card empty"><p>Your library is empty. Need the guides? <button class="link" data-go="materials">See where to get them →</button></p></div>';return;}
  el.innerHTML=list.map(function(f){var ext=(f.name.split('.').pop()||'').toUpperCase().slice(0,4);return '<div class="card lf"><span class="ext">'+esc(ext)+'</span><div class="lm"><b>'+esc(f.name)+'</b><small>'+fmtSize(f.size)+' · added '+fmtDate(f.added)+(f.tag?' · '+esc(f.tag):'')+'</small></div><div class="la"><button class="btn sm primary" data-open="'+f.id+'">Open</button><button class="btn sm ghost" data-tag="'+f.id+'">Label</button><button class="btn sm ghost" data-del="'+f.id+'" aria-label="Delete">✕</button></div></div>';}).join('');
 }).catch(function(){el.innerHTML='<div class="card"><p>This browser is blocking on-device storage (private browsing can do this), so the library is unavailable here.</p></div>';});
 if(navigator.storage&&navigator.storage.estimate)navigator.storage.estimate().then(function(e){var q=$('#quota');if(q&&e.quota)q.textContent='Using '+fmtSize(e.usage||0)+' of about '+fmtSize(e.quota)+' available to this app.';});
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
 MATERIALS.forEach(function(g){h+='<h3 class="gh">'+esc(g.g)+'</h3><div class="mats">'+g.items.map(function(m){return '<div class="card mat"><h4>'+esc(m.t)+'</h4><p>'+esc(m.d)+'</p>'+(m.u?'<a class="btn sm" href="'+m.u+'" target="_blank" rel="noopener">Visit ↗</a>':'<button class="btn sm" data-go="library">Upload yours</button>')+'</div>';}).join('')+'</div>';});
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
 var h='<div class="grid2"><div class="card"><span class="eyebrow">Profile</span><label class="fld">Your first name<input id="sName" value="'+esc(p.name)+'" maxlength="40"></label><label class="fld">Exam date<input id="sDate" type="date" value="'+esc(p.examDate)+'"></label><label class="fld">Theme<select id="sTheme">'+[['auto','Match my device'],['light','Light'],['dark','Dark']].map(function(o){return '<option value="'+o[0]+'"'+(S.theme===o[0]?' selected':'')+'>'+o[1]+'</option>';}).join('')+'</select></label><button class="btn primary" data-saveprof>Save</button></div>';
 h+='<div class="card"><span class="eyebrow">Install</span><h3>'+(standalone?'Installed ✓':'Put Above Target on your home screen')+'</h3>'+(standalone?'<p>You’re using the installed app. It works offline.</p>':installEvt?'<p>Install it like any app. It opens in its own window and works offline.</p><button class="btn primary" data-install>Install app</button>':ios?'<p>In Safari, tap <b>Share</b>, then <b>Add to Home Screen</b>.</p>':'<p>In Chrome or Edge, use the install icon in the address bar, or the browser menu → <b>Install app</b>. On Android: menu → <b>Add to Home screen</b>.</p>')+'</div></div>';
 h+='<div class="card"><span class="eyebrow">Your data</span><h3>Back up and move between devices</h3><p>Your progress and library live on this device. Save a backup file to any cloud you use (Google Drive, iCloud, Dropbox, OneDrive) and load it on another device.</p><div class="row"><button class="btn primary" data-export="lite">Back up progress</button><button class="btn" data-export="full">Back up progress + library</button><label class="btn ghost">Load a backup<input type="file" id="impIn" accept=".json,application/json" hidden></label></div><p class="fine">Library backups include your files, so they can be large.</p></div>';
 h+='<div class="card danger"><span class="eyebrow">Start over</span><p>Erase all progress on this device. Your library stays unless you delete it there.</p><button class="btn" data-reset>Erase progress</button></div>';
 h+='<div class="card"><span class="eyebrow">About</span><p><b>'+APP.name+'</b> '+APP.version+' · '+APP.tagline+'</p><p class="fine">An independent study tool. Not affiliated with, endorsed by or sponsored by the Project Management Institute. PMI, PMP and PMBOK are registered marks of the Project Management Institute, Inc. Practice questions and all coaching are original to Above Target. Score bands are an estimate, not an official result.</p></div>';
 $('#p-settings').innerHTML=h;
 $('#impIn').onchange=function(e){importBackup(e.target.files[0]);};
}
function blobToB64(b){return new Promise(function(res){var r=new FileReader();r.onload=function(){res(r.result);};r.readAsDataURL(b);});}
function b64ToBlob(u){var p=u.split(','),m=(p[0].match(/:(.*?);/)||[])[1]||'',bin=atob(p[1]),a=new Uint8Array(bin.length);for(var i=0;i<bin.length;i++)a[i]=bin.charCodeAt(i);return new Blob([a],{type:m});}
function exportBackup(full){
 var out={app:'above-target',v:1,exported:new Date().toISOString(),state:S,library:[]};
 var p=full?libAll().then(function(list){return Promise.all(list.map(function(f){return blobToB64(f.blob).then(function(d){return {id:f.id,name:f.name,type:f.type,size:f.size,added:f.added,tag:f.tag,data:d};});}));}).catch(function(){return [];}):Promise.resolve([]);
 p.then(function(lib){out.library=lib;var blob=new Blob([JSON.stringify(out)],{type:'application/json'});var a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='above-target-backup-'+todayStr()+'.json';document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);a.remove();},1500);toast('Backup saved. Put it in your cloud folder to use it elsewhere.');});
}
function importBackup(file){
 if(!file)return;var r=new FileReader();
 r.onload=function(){try{var o=JSON.parse(r.result);if(o.app!=='above-target'||!o.state)throw new Error('not an Above Target backup');
  if(!confirm('Replace the progress on this device with this backup?'))return;
  S=o.state;load2();save();
  Promise.all((o.library||[]).map(function(f){return libPut({id:f.id,name:f.name,type:f.type,size:f.size,added:f.added,tag:f.tag||'',blob:b64ToBlob(f.data)});})).then(function(){toast('Backup loaded');applyTheme();updChrome();render(current);});
 }catch(e){toast('That file isn’t a valid backup.');}};
 r.readAsText(file);
}
function load2(){var b=blank();for(var k in b){if(!(k in S))S[k]=b[k];}}

/* ---------------- onboarding ---------------- */
function onboard(){
 modal('<div class="onb"><div class="mark big">AT</div><span class="eyebrow">Welcome to</span><h2>Above Target</h2><p>Your study studio for the PMP® exam: a decision method, practice with coaching on every miss, PMI-style score reports and a private library for your own guides.</p><label class="fld">First name (optional)<input id="oName" maxlength="40"></label><label class="fld">Exam date (optional)<input id="oDate" type="date"></label><p class="fine">Everything stays on this device. No account, no tracking. Back up any time from Settings.</p><button class="btn primary" data-onb>Let’s go</button></div>','narrow');
}

/* ---------------- events ---------------- */
document.addEventListener('click',function(e){
 var t=e.target.closest('button,a,label');if(!t)return;var ds=t.dataset;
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
 if(run&&!run.done){
  if(ds.opt!=null){var i=+ds.opt;if(run.instant&&run.shown[run.i])return;run.ans[run.i]=i;if(run.instant)run.shown[run.i]=true;drawRun();return;}
  if('next' in ds){run.i=Math.min(run.qs.length-1,run.i+1);drawRun();window.scrollTo(0,0);return;}
  if('prev' in ds){run.i=Math.max(0,run.i-1);drawRun();return;}
  if('flag' in ds){run.flag[run.i]=!run.flag[run.i];drawRun();return;}
  if(ds.jump!=null){run.i=+ds.jump;drawRun();return;}
  if('submit' in ds){submitRun();return;}
  if('quit' in ds){if(confirm('Quit without scoring?')){clearInterval(run.timer);run=null;render(current);}return;}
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
 if('reset' in ds){if(confirm('Erase all progress on this device? This can’t be undone.')){var th=S.theme;S=blank();S.theme=th;S.profile.onboarded=true;save();updChrome();render(current);toast('Progress erased');}return;}
 if('onb' in ds){S.profile.name=($('#oName').value||'').trim();S.profile.examDate=$('#oDate').value||'';S.profile.onboarded=true;save();closeModal();updChrome();render(current);return;}
});
document.addEventListener('keydown',function(e){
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
go(location.hash.slice(1)||'dashboard');
if(!S.profile.onboarded)onboard();
if('serviceWorker' in navigator&&location.protocol==='https:'){navigator.serviceWorker.register('sw.js').catch(function(){});}
window.__AT={S:function(){return S;},startExam:startExam,stats:stats};
})();
