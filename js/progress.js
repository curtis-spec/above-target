/* Above Target — progress: today's plan, plan streaks, badges and focus areas. Shared by both apps.
   Progress.render(el, src, handlers)
   src: {log:[{t:ms,d:'people'|'process'|'be',n:taskNo,ok:bool,df:1-3,cs:bool}], exams:[{t:ms,kind:'diagnostic'|'mock'|'practice'|'import',n:int,pct:int}],
         authored:int, domainPct:{people,process,be} (optional), extraPlan:{label,done,total} (optional),
         taskName:fn(d,n), domainLabel:fn(d), load:fn()->obj, save:fn(obj)}
   handlers: {drill:fn(d,n), domain:fn(d), practice:fn(), cases:fn(), exam:fn(), changed:fn()} */
var Progress=(function(){
 var DOMS=['people','process','be'];
 function dk(t){var d=new Date(t);return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2);}
 function addDays(key,n){var p=key.split('-'),d=new Date(+p[0],+p[1]-1,+p[2]+n);return dk(d.getTime());}
 function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
 var BADGES=[
  {id:'first10',g:'Practice',i:'🌱',n:'First Steps',d:'Answer 10 questions',f:function(c){return [c.total,10];}},
  {id:'q100',g:'Practice',i:'💯',n:'Century',d:'Answer 100 questions',f:function(c){return [c.total,100];}},
  {id:'q500',g:'Practice',i:'📚',n:'Bookworm',d:'Answer 500 questions',f:function(c){return [c.total,500];}},
  {id:'q1000',g:'Practice',i:'🏔️',n:'Summit 1,000',d:'Answer 1,000 questions',f:function(c){return [c.total,1000];}},
  {id:'q2500',g:'Practice',i:'🚀',n:'Unstoppable',d:'Answer 2,500 questions',f:function(c){return [c.total,2500];}},
  {id:'plan1',g:'Plan',i:'✅',n:'Plan Starter',d:'Complete today’s plan once',f:function(c){return [c.planDaysTotal,1];}},
  {id:'s3',g:'Plan',i:'🔥',n:'On a Roll',d:'Keep a 3-day plan streak',f:function(c){return [c.best,3];}},
  {id:'s7',g:'Plan',i:'📅',n:'Full Week',d:'Keep a 7-day plan streak',f:function(c){return [c.best,7];}},
  {id:'s14',g:'Plan',i:'⚡',n:'Two Strong Weeks',d:'Keep a 14-day plan streak',f:function(c){return [c.best,14];}},
  {id:'s30',g:'Plan',i:'🏆',n:'Habit Locked In',d:'Keep a 30-day plan streak',f:function(c){return [c.best,30];}},
  {id:'plan25',g:'Plan',i:'🗓️',n:'Plan Keeper',d:'Complete the daily plan on 25 days',f:function(c){return [c.planDaysTotal,25];}},
  {id:'hard50',g:'Mastery',i:'🧗',n:'Hierarchy Climber',d:'Get 50 hard questions right',f:function(c){return [c.hardRight,50];}},
  {id:'case10',g:'Mastery',i:'🗂️',n:'Case Cracker',d:'Get 10 case-study questions right',f:function(c){return [c.caseRight,10];}},
  {id:'acc80',g:'Mastery',i:'🎯',n:'Sharpshooter',d:'Score 80% or more on your last 50 answers',f:function(c){return [c.last50>=80&&c.total>=50?1:0,1];}},
  {id:'people',g:'Mastery',i:'🤝',n:'People Pro',d:'Reach Target in People (last 40 answers)',f:function(c){return [c.domOk.people?1:0,1];}},
  {id:'process',g:'Mastery',i:'⚙️',n:'Process Pro',d:'Reach Target in Process (last 40 answers)',f:function(c){return [c.domOk.process?1:0,1];}},
  {id:'be',g:'Mastery',i:'🌐',n:'Business Pro',d:'Reach Target in Business Environment (last 40 answers)',f:function(c){return [c.domOk.be?1:0,1];}},
  {id:'diag',g:'Exams',i:'🩺',n:'Baseline Set',d:'Finish a diagnostic',f:function(c){return [c.diag,1];}},
  {id:'mock',g:'Exams',i:'⏱️',n:'Test Drive',d:'Finish a mock exam',f:function(c){return [c.mocks,1];}},
  {id:'full',g:'Exams',i:'🏁',n:'Marathoner',d:'Finish a full-length mock (150+ questions)',f:function(c){return [c.fullMocks,1];}},
  {id:'above',g:'Exams',i:'⭐',n:'Above Target',d:'Score 80% or more on a mock exam',f:function(c){return [c.bestMock>=80?1:0,1];}},
  {id:'author',g:'Bonus',i:'✍️',n:'Question Writer',d:'Add your own question or scenario',f:function(c){return [c.authored,1];}}
 ];
 function compute(src){
  var st=src.load()||{};st.planDays=st.planDays||{};st.badges=st.badges||{};st.goal=st.goal||20;
  var log=(src.log||[]).filter(function(e){return e&&e.t;}),today=dk(Date.now());
  var byDay={};log.forEach(function(e){var k=dk(e.t);(byDay[k]=byDay[k]||[]).push(e);});
  /* backfill once: days you already met the question goal count toward your streak */
  if(!st.backfilled){Object.keys(byDay).forEach(function(k){if(k<today&&byDay[k].length>=st.goal)st.planDays[k]=1;});st.backfilled=1;}
  /* focus: weakest domain and weakest ECO tasks */
  var recent=log.slice(-400),dacc={};DOMS.forEach(function(d){var a=recent.filter(function(e){return e.d===d;}).slice(-80);dacc[d]=a.length>=5?Math.round(a.filter(function(e){return e.ok;}).length/a.length*100):null;});
  var dp=src.domainPct||{};var dval=function(d){return dp[d]!=null?dp[d]:dacc[d];};
  var fd=DOMS.slice().sort(function(a,b){var x=dval(a),y=dval(b);if(x==null&&y==null)return 0;if(x==null)return 1;if(y==null)return -1;return x-y;})[0];
  if(dval(fd)==null)fd='process';
  var tk={};recent.forEach(function(e){if(!e.n)return;var k=e.d+':'+e.n,o=tk[k]||(tk[k]={d:e.d,n:e.n,c:0,t:0});o.t++;if(e.ok)o.c++;});
  var focus=Object.keys(tk).map(function(k){var o=tk[k];o.p=Math.round(o.c/o.t*100);return o;}).filter(function(o){return o.t>=4&&o.p<80;}).sort(function(a,b){return a.p-b.p||b.t-a.t;}).slice(0,3);
  /* today's plan */
  var td=byDay[today]||[],focusN=td.filter(function(e){return e.d===fd;}).length,hardOk=td.filter(function(e){return e.ok&&(e.df>=3||e.cs);}).length;
  var items=[
   {k:'goal',l:'Answer '+st.goal+' questions',v:Math.min(td.length,st.goal),of:st.goal,act:'practice'},
   {k:'focus',l:'Answer 10 in your focus area: '+src.domainLabel(fd),v:Math.min(focusN,10),of:10,act:'domain',d:fd},
   src.extraPlan&&src.extraPlan.total?{k:'plan',l:src.extraPlan.label,v:Math.min(src.extraPlan.done,src.extraPlan.total),of:src.extraPlan.total,act:'plan'}:{k:'hard',l:'Get 5 hard or case-study questions right',v:Math.min(hardOk,5),of:5,act:'cases'}
  ];
  var doneToday=items.every(function(x){return x.v>=x.of;});
  if(doneToday)st.planDays[today]=1;
  /* streaks */
  var cur=0,k=st.planDays[today]?today:addDays(today,-1);while(st.planDays[k]){cur++;k=addDays(k,-1);}
  var days=Object.keys(st.planDays).sort(),run=0,best=0,prev=null;days.forEach(function(d){run=prev&&addDays(prev,1)===d?run+1:1;best=Math.max(best,run);prev=d;});
  st.best=Math.max(st.best||0,best,cur);
  var week=[];for(var i=6;i>=0;i--){var dd=addDays(today,-i);week.push({k:dd,on:!!st.planDays[dd],today:i===0,n:(byDay[dd]||[]).length});}
  /* badge context */
  var exams=src.exams||[],last=function(a,n){return a.slice(-n);};
  var domOk={};DOMS.forEach(function(d){var a=log.filter(function(e){return e.d===d;}).slice(-40);domOk[d]=a.length>=40&&a.filter(function(e){return e.ok;}).length/a.length*100>=68;});
  var l50=last(log,50);
  var c={total:log.length,planDaysTotal:Object.keys(st.planDays).length,best:st.best,hardRight:log.filter(function(e){return e.ok&&e.df>=3;}).length,caseRight:log.filter(function(e){return e.ok&&e.cs;}).length,
   last50:l50.length?Math.round(l50.filter(function(e){return e.ok;}).length/l50.length*100):0,domOk:domOk,
   diag:exams.filter(function(x){return x.kind==='diagnostic';}).length,mocks:exams.filter(function(x){return x.kind==='mock';}).length,
   fullMocks:exams.filter(function(x){return x.kind==='mock'&&x.n>=150;}).length,bestMock:exams.filter(function(x){return x.kind==='mock'&&x.n>=40;}).reduce(function(m,x){return Math.max(m,x.pct||0);},0),authored:src.authored||0};
  var fresh=[],badges=BADGES.map(function(b){var r=b.f(c),earned=r[0]>=r[1];if(earned&&!st.badges[b.id]){st.badges[b.id]=Date.now();fresh.push(b);}return {b:b,cur:Math.min(r[0],r[1]),of:r[1],earned:!!st.badges[b.id],at:st.badges[b.id]};});
  st.planDaysTotal=c.planDaysTotal;src.save(st);
  return {st:st,items:items,doneToday:doneToday,cur:cur,best:st.best,week:week,badges:badges,fresh:fresh,focus:focus,fd:fd,fdPct:dval(fd),dacc:dacc,todayN:td.length};
 }
 var css='.pg-wrap{display:grid;grid-template-columns:1.1fr 1fr;gap:16px;margin:0 0 18px}.pg-wrap>.pg-c{min-width:0}@media(max-width:900px){.pg-wrap{grid-template-columns:1fr}}'+
 '.pg-c{background:var(--surface,#fff);border:1px solid var(--border,rgba(35,35,60,.1));border-radius:18px;padding:18px 20px;box-shadow:var(--shadow,none)}'+
 '.pg-k{display:block;font-size:11px;font-weight:700;letter-spacing:.09em;text-transform:uppercase;color:var(--red,#c91521);margin-bottom:6px}.pg-c h3{margin:0 0 4px;font-size:19px}'+
 '.pg-streak{display:flex;align-items:center;gap:14px;margin:6px 0 12px;flex-wrap:wrap}@media(max-width:560px){.pg-week{margin-left:0!important;width:100%;justify-content:space-between}.pg-c{padding:16px 14px}.pg-f{grid-template-columns:46px 1fr}.pg-f .pg-b{grid-column:2;justify-self:start}}.pg-fl{font-size:40px;line-height:1;filter:grayscale(0)}.pg-fl.off{filter:grayscale(1);opacity:.45}.pg-sn b{font-size:34px;line-height:1;display:block}.pg-sn span{font-size:13px;opacity:.75}'+
 '.pg-week{display:flex;gap:6px;margin-left:auto}.pg-d{width:30px;text-align:center;font-size:10.5px;opacity:.8}.pg-d i{display:block;width:26px;height:26px;margin:0 auto 3px;border-radius:50%;border:2px solid rgba(128,128,150,.35);box-sizing:border-box}.pg-d.on i{background:#0b98a5;border-color:#0b98a5}.pg-d.today i{border-color:#c91521}.pg-d.today.on i{background:#c91521;border-color:#c91521}'+
 '.pg-items{list-style:none;padding:0;margin:8px 0 0}.pg-items li{display:grid;grid-template-columns:24px 1fr auto;gap:10px;align-items:center;padding:9px 0;border-top:1px solid rgba(128,128,150,.18)}.pg-items li:first-child{border-top:0}'+
 '.pg-ck{width:22px;height:22px;border-radius:50%;border:2px solid rgba(128,128,150,.45);display:flex;align-items:center;justify-content:center;font-size:13px;color:#fff;box-sizing:border-box}.pg-ck.ok{background:#0b98a5;border-color:#0b98a5}'+
 '.pg-bar{height:6px;border-radius:6px;background:rgba(128,128,150,.18);margin-top:5px;overflow:hidden}.pg-bar i{display:block;height:100%;background:#0b98a5;border-radius:6px}.pg-items small{opacity:.7;font-size:12px}'+
 '.pg-b{border:0;border-radius:9px;padding:7px 12px;font:inherit;font-size:13px;font-weight:600;cursor:pointer;background:#23233c;color:#fff;white-space:nowrap}.pg-b.ghost{background:transparent;color:inherit;border:1px solid rgba(128,128,150,.45)}'+
 '.pg-done{background:#dcf1f3;color:#0b5f67;border-radius:10px;padding:8px 12px;font-size:14px;margin-top:10px}.pg-goal{font-size:12.5px;opacity:.85;margin-top:10px;display:flex;gap:6px;align-items:center}.pg-goal select{font:inherit;padding:3px 6px;border-radius:7px;border:1px solid rgba(128,128,150,.4);background:transparent;color:inherit}'+
 '.pg-f{display:grid;grid-template-columns:52px 1fr auto;gap:12px;align-items:center;padding:10px 0;border-top:1px solid rgba(128,128,150,.18)}.pg-f:first-of-type{border-top:0}.pg-f b.p{font-size:15px;border-radius:10px;padding:8px 0;text-align:center;color:#fff}.pg-f h4{margin:0;font-size:14.5px}.pg-f p{margin:2px 0 0;font-size:12.5px;opacity:.75}'+
 '.pg-badges{grid-column:1/-1}.pg-bg{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;margin-top:10px}.pg-bd{border:1px solid rgba(128,128,150,.22);border-radius:14px;padding:10px 12px;position:relative}.pg-bd .ic{font-size:26px;line-height:1}.pg-bd b{display:block;font-size:13.5px;margin-top:6px}.pg-bd span{display:block;font-size:12px;opacity:.75;line-height:1.35}'+
 '.pg-bd.lock .ic{filter:grayscale(1);opacity:.4}.pg-bd.lock b{opacity:.7}.pg-bd.got{background:linear-gradient(135deg,rgba(11,152,165,.12),rgba(201,21,33,.06));border-color:rgba(11,152,165,.45)}.pg-bd em{position:absolute;top:8px;right:10px;font-style:normal;font-size:10px;font-weight:700;background:#c91521;color:#fff;border-radius:999px;padding:2px 7px}'+
 '.pg-toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#23233c;color:#fff;padding:12px 18px;border-radius:14px;box-shadow:0 12px 30px rgba(0,0,0,.3);z-index:9998;font-size:14.5px;transition:opacity .5s}.pg-toast.out{opacity:0}'+
 '.pg-sum{display:flex;gap:18px;align-items:baseline;flex-wrap:wrap}.pg-sum b{font-size:22px}.pg-tabs{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}.pg-tabs button{border:1px solid rgba(128,128,150,.35);background:transparent;color:inherit;border-radius:999px;padding:4px 11px;font:inherit;font-size:12.5px;cursor:pointer}.pg-tabs button.on{background:#23233c;color:#fff;border-color:#23233c}';
 var bandCol=function(p){return p==null?'#8a8aa0':p>=80?'#0b8f7c':p>=68?'#0b98a5':p>=55?'#e0962b':'#c91521';};
 var filt='all';
 function badgeHtml(b){var isNew=b.earned&&Date.now()-b.at<2*864e5;return '<div class="pg-bd '+(b.earned?'got':'lock')+'" title="'+esc(b.b.d)+'">'+(isNew?'<em>NEW</em>':'')+'<div class="ic">'+b.b.i+'</div><b>'+esc(b.b.n)+'</b><span>'+esc(b.b.d)+'</span>'+(b.earned?'<span style="margin-top:4px;opacity:.6">Earned '+new Date(b.at).toLocaleDateString('en-US',{month:'short',day:'numeric'})+'</span>':(b.of>1?'<div class="pg-bar"><i style="width:'+Math.round(b.cur/b.of*100)+'%"></i></div><span style="margin-top:3px">'+b.cur.toLocaleString()+' / '+b.of.toLocaleString()+'</span>':'<span style="margin-top:4px;opacity:.6">Not yet</span>'))+'</div>';}
 function libraryHtml(r){var got=r.badges.filter(function(b){return b.earned;}).length,next=r.badges.filter(function(b){return !b.earned;}).sort(function(a,b){return b.cur/b.of-a.cur/a.of;}).slice(0,3),groups=['all','Plan','Practice','Mastery','Exams'];
  var x='<div class="pg-c pg-badges"><span class="pg-k">Badge library</span><div class="pg-sum"><span><b>'+got+'</b> of '+r.badges.length+' earned</span><span><b>'+r.cur+'</b> day streak</span><span><b>'+r.best+'</b> best streak</span><span><b>'+r.st.planDaysTotal+'</b> plan days completed</span></div>';
  if(next.length)x+='<p style="margin:10px 0 0;font-size:13.5px"><b>Closest next:</b> '+next.map(function(n){return n.b.i+' '+esc(n.b.n)+' ('+n.cur.toLocaleString()+' / '+n.of.toLocaleString()+')';}).join(' · ')+'</p>';
  x+='<div class="pg-tabs">'+groups.map(function(g){return '<button data-pgf="'+g+'" class="'+(filt===g?'on':'')+'">'+(g==='all'?'All':g)+'</button>';}).join('')+'</div>';
  return x+'<div class="pg-bg">'+r.badges.filter(function(b){return filt==='all'||b.b.g===filt||(filt==='Mastery'&&b.b.g==='Bonus');}).sort(function(a,b){return (b.earned?1:0)-(a.earned?1:0);}).map(badgeHtml).join('')+'</div></div>';}
 function render(el,src,h,opt){opt=opt||{};
  if(!el)return null;if(!document.getElementById('pg-css')){var s=document.createElement('style');s.id='pg-css';s.textContent=css;document.head.appendChild(s);}
  var r=compute(src);
  var x='<div class="pg-wrap">';
  /* today's plan + streak */
  if(opt.mode!=='full'){x+='<div class="pg-c"><span class="pg-k">Today’s plan</span><div class="pg-streak"><div class="pg-fl'+(r.cur?'':' off')+'">🔥</div><div class="pg-sn"><b>'+r.cur+'</b><span>day plan streak · best '+r.best+'</span></div><div class="pg-week">'+r.week.map(function(w){var dn=new Date(w.k+'T12:00:00').toLocaleDateString('en-US',{weekday:'short'}).slice(0,2);return '<div class="pg-d'+(w.on?' on':'')+(w.today?' today':'')+'" title="'+w.k+' · '+w.n+' answered"><i></i>'+dn+'</div>';}).join('')+'</div></div>';
  x+='<ul class="pg-items">'+r.items.map(function(it){var ok=it.v>=it.of;return '<li><span class="pg-ck'+(ok?' ok':'')+'">'+(ok?'✓':'')+'</span><div><div>'+esc(it.l)+'</div><div class="pg-bar"><i style="width:'+Math.round(it.v/it.of*100)+'%"></i></div><small>'+it.v+' of '+it.of+'</small></div>'+(ok?'<span></span>':'<button class="pg-b" data-pg="'+it.act+'"'+(it.d?' data-pgd="'+it.d+'"':'')+'>Go</button>')+'</li>';}).join('')+'</ul>';
  x+=r.doneToday?'<div class="pg-done">Plan complete for today. '+(r.cur>1?'That’s '+r.cur+' days in a row.':'Come back tomorrow to start a streak.')+'</div>':'<div class="pg-goal">'+(r.cur?'Finish today’s plan to keep your '+r.cur+'-day streak.':'Finish all three to start a streak.')+'</div>';
  x+='<div class="pg-goal">Daily question goal <select data-pggoal>'+[10,15,20,30,40,50].map(function(n){return '<option'+(n===r.st.goal?' selected':'')+'>'+n+'</option>';}).join('')+'</select></div></div>';
  }
  /* focus areas */
  if(opt.mode!=='full'){
  x+='<div class="pg-c"><span class="pg-k">Focus areas</span><h3>'+esc(src.domainLabel(r.fd))+(src.pctLabel&&src.pctLabel[r.fd]?' · '+esc(src.pctLabel[r.fd]):r.fdPct!=null?' · '+r.fdPct+'%':'')+'</h3><p style="margin:0 0 8px;font-size:13.5px;opacity:.8">Your weakest domain'+(r.fdPct==null?' (Process carries the most weight until you have results)':'')+'. Your plan sends 10 questions here every day.'+(src.pctLabel&&src.pctLabel[r.fd]?' Based on your official score report until you answer more questions here.':'')+'</p>';
  x+=r.focus.length?r.focus.map(function(f){return '<div class="pg-f"><b class="p" style="background:'+bandCol(f.p)+'">'+f.p+'%</b><div><h4>'+esc(src.taskName(f.d,f.n))+'</h4><p>'+esc(src.domainLabel(f.d))+' · '+f.c+' of '+f.t+' right</p></div><button class="pg-b ghost" data-pg="drill" data-pgd="'+f.d+'" data-pgn="'+f.n+'">Drill 10</button></div>';}).join(''):'<p style="font-size:13.5px;opacity:.8">Answer a few more questions and your three weakest ECO tasks will show here, each with a one-click drill.</p>';
  x+='<div class="pg-sum" style="margin-top:8px">'+DOMS.map(function(d){var p=src.domainPct&&src.domainPct[d]!=null?src.domainPct[d]:r.dacc[d];return '<span style="font-size:12.5px"><b style="font-size:15px;color:'+bandCol(p)+'">'+(src.pctLabel&&src.pctLabel[d]?esc(src.pctLabel[d]):p==null?'—':p+'%')+'</b> '+esc(src.domainLabel(d))+'</span>';}).join('')+'</div></div>';
  }
  /* badges: only the ones you have earned */
  var earned=r.badges.filter(function(b){return b.earned;}).sort(function(a,b){return b.at-a.at;});
  if(opt.mode==='full')x+=libraryHtml(r);
  else if(earned.length)x+='<div class="pg-c pg-badges"><span class="pg-k">Your badges</span><div class="pg-sum"><span><b>'+earned.length+'</b> earned</span>'+(h.library?'<button class="pg-b ghost" data-pg="library">See every badge in Progression</button>':'')+'</div><div class="pg-bg">'+earned.map(badgeHtml).join('')+'</div></div>';
  x+='</div>';
  el.innerHTML=x;
  el.querySelectorAll('[data-pg]').forEach(function(b){b.addEventListener('click',function(){var a=b.getAttribute('data-pg'),d=b.getAttribute('data-pgd'),n=+b.getAttribute('data-pgn');
   if(a==='drill'&&h.drill)h.drill(d,n);else if(a==='domain'&&h.domain)h.domain(d);else if(a==='cases'&&h.cases)h.cases();else if(a==='plan'&&h.plan)h.plan();else if(a==='library'&&h.library)h.library();else if(h.practice)h.practice();});});
  el.querySelectorAll('[data-pgf]').forEach(function(b){b.addEventListener('click',function(){filt=b.getAttribute('data-pgf');render(el,src,h,opt);});});
  var gs=el.querySelector('[data-pggoal]');if(gs)gs.addEventListener('change',function(){var st=src.load()||{};st.goal=+gs.value;src.save(st);render(el,src,h,opt);});
  if(r.fresh.length){var t=document.createElement('div');t.className='pg-toast';t.innerHTML=r.fresh.length===1?r.fresh[0].i+' <b>New badge:</b> '+esc(r.fresh[0].n):'🏅 <b>'+r.fresh.length+' new badges</b> — '+r.fresh.slice(0,3).map(function(b){return b.i+' '+esc(b.n);}).join(', ')+(r.fresh.length>3?'…':'');document.body.appendChild(t);setTimeout(function(){t.classList.add('out');},3800);setTimeout(function(){t.remove();},4400);}
  return r;
 }
 return {render:render,compute:compute,BADGES:BADGES};
})();
