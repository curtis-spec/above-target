/* Above Target — "Add questions" tool. One component used by both apps.
   QAdd.open(cfg) shows a window with four ways to add to the question bank:
   1 type one question · 2 paste or upload many (text, CSV or JSON) · 3 build a scenario that becomes many
   questions · 4 copy a ready-made prompt to turn your own notes into questions with an AI assistant.
   cfg: {tasks:fn(domain)->[names], saveQuestions:fn(list)->void, saveScenario:fn(core)->void,
         scenarioCount:fn(core)->number, counts:fn()->{total,user,scenarios}, listUser:fn()->[{id,label}], removeUser:fn(id)} */
var QAdd=(function(){
 var DOM={people:'People',process:'Process',be:'Business Environment'};
 var css='.qa-ov{position:fixed;inset:0;background:rgba(20,20,35,.55);z-index:9999;display:flex;align-items:flex-start;justify-content:center;padding:4vh 12px;overflow:auto}'+
 '.qa-w{background:var(--surface,#fff);color:var(--text,#23233c);width:min(860px,100%);border-radius:18px;box-shadow:0 20px 60px rgba(0,0,0,.3);font:15px/1.5 inherit;font-family:inherit}'+
 '.qa-h{display:flex;justify-content:space-between;align-items:center;padding:18px 22px 6px}.qa-h h2{margin:0;font-size:22px}.qa-x{border:0;background:transparent;font-size:26px;cursor:pointer;color:inherit;line-height:1}'+
 '.qa-sub{padding:0 22px;margin:0;opacity:.75;font-size:14px}.qa-tabs{display:flex;gap:6px;flex-wrap:wrap;padding:12px 22px;border-bottom:1px solid rgba(128,128,150,.25)}'+
 '.qa-tabs button{border:1px solid rgba(128,128,150,.35);background:transparent;color:inherit;border-radius:999px;padding:7px 14px;cursor:pointer;font:inherit;font-size:14px}.qa-tabs button.on{background:#23233c;color:#fff;border-color:#23233c}'+
 '.qa-b{padding:18px 22px 22px}.qa-b label{display:block;font-size:13px;font-weight:600;margin:12px 0 4px}.qa-b input[type=text],.qa-b select,.qa-b textarea{width:100%;box-sizing:border-box;border:1px solid rgba(128,128,150,.4);border-radius:10px;padding:9px 11px;font:inherit;font-size:14px;background:var(--surface,#fff);color:inherit}'+
 '.qa-b textarea{min-height:70px;resize:vertical}.qa-row{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px}.qa-opt{display:flex;gap:8px;align-items:center;margin:6px 0}.qa-opt input[type=text]{flex:1}'+
 '.qa-btns{display:flex;gap:8px;flex-wrap:wrap;margin-top:16px}.qa-btn{border:0;border-radius:10px;padding:10px 16px;font:inherit;font-size:14px;font-weight:600;cursor:pointer;background:#c91521;color:#fff}.qa-btn.ghost{background:transparent;color:inherit;border:1px solid rgba(128,128,150,.45)}'+
 '.qa-note{font-size:13px;opacity:.8;margin:8px 0}.qa-msg{margin-top:12px;padding:10px 12px;border-radius:10px;font-size:14px}.qa-msg.ok{background:#e3f5f6;color:#0b5f67}.qa-msg.bad{background:#fbe3e5;color:#8b0f18}'+
 '.qa-pre{background:rgba(128,128,150,.12);border-radius:10px;padding:10px 12px;font:12.5px/1.45 ui-monospace,Menlo,Consolas,monospace;white-space:pre-wrap;margin:6px 0}'+
 '.qa-list{max-height:260px;overflow:auto;border:1px solid rgba(128,128,150,.25);border-radius:10px;margin-top:10px}.qa-li{padding:8px 12px;border-bottom:1px solid rgba(128,128,150,.18);font-size:13.5px;display:flex;gap:10px;justify-content:space-between;align-items:flex-start}.qa-li:last-child{border-bottom:0}.qa-li.err{color:#8b0f18}'+
 '.qa-stat{display:flex;gap:18px;flex-wrap:wrap;padding:0 22px;font-size:13px}.qa-stat b{font-size:18px;display:block}'+
 '@media (prefers-color-scheme:dark){.qa-tabs button.on{background:#e6e6e7;color:#23233c}}';
 function el(tag,attrs,html){var e=document.createElement(tag);for(var k in (attrs||{}))e.setAttribute(k,attrs[k]);if(html!=null)e.innerHTML=html;return e;}
 function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
 function clean(s){return String(s==null?'':s).replace(/</g,'‹').replace(/>/g,'›').replace(/\r/g,'').trim();}
 function domOf(v){v=String(v||'').toLowerCase().trim();if(/^p(eople)?$/.test(v))return 'people';if(/^(pr|process)/.test(v))return 'process';if(/^(b|be|business)/.test(v))return 'be';return null;}
 var cfg=null,ov=null,tab='one',parsed=[];
 function taskLabel(d,n){var t=(cfg.tasks(d)||[]);n=parseInt(n,10);if(!(n>=1&&n<=t.length))n=1;return 'Task '+n+' — '+t[n-1];}
 function taskOptions(d){return (cfg.tasks(d)||[]).map(function(t,i){return '<option value="'+(i+1)+'">'+(i+1)+'. '+esc(t)+'</option>';}).join('');}
 function mkQ(o,i){
  var d=domOf(o.domain);if(!d)throw new Error('domain must be People, Process or Business Environment');
  var choices=(o.choices||[]).map(clean).filter(Boolean);if(choices.length<2)throw new Error('needs at least two answer choices');
  var corr=o.correct;if(!Array.isArray(corr))corr=[corr];corr=corr.map(function(c){return typeof c==='number'?c:'ABCDEFG'.indexOf(String(c).trim().toUpperCase());}).filter(function(c){return c>=0&&c<choices.length;});
  if(!corr.length)throw new Error('mark which answer is correct');
  var prompt=clean(o.prompt);if(prompt.length<10)throw new Error('the question text is missing or too short');
  var diff=parseInt(o.difficulty,10);if(!(diff>=1&&diff<=3))diff=2;
  var q={id:'u'+Date.now().toString(36)+'-'+(i||0)+'-'+Math.floor(Math.random()*1e4),domain:d,task:taskLabel(d,o.task),type:/should|project manager|team|stakeholder|sponsor/i.test(prompt)?'situational':'knowledge',difficulty:diff,prompt:prompt,choices:choices,correct:corr.length>1?corr.sort():corr[0],explain:clean(o.explain)||'Answer: '+corr.map(function(c){return choices[c];}).join(' + '),patterns:[],user:1};
  if(o.ref)q.ref=clean(o.ref);
  if(corr.length>1){q.format='multi';q.pick=corr.length;if(!/choose/i.test(prompt))q.prompt+=' (Choose '+['','one','two','three','four','five'][corr.length]+'.)';}
  return q;}
 /* ---------- parsers ---------- */
 function parseText(txt){
  var blocks=String(txt).replace(/\r/g,'').split(/\n\s*(?:---+|===+)?\s*\n(?=\s*(?:\d+[.)]\s*|Q(?:uestion)?\s*[:.)]))/i),out=[];
  if(blocks.length===1)blocks=String(txt).split(/\n\s*---+\s*\n/);
  blocks.forEach(function(b,bi){
   b=b.trim();if(!b)return;var lines=b.split('\n'),o={choices:[],correct:[]},cur='prompt',buf=[];
   function flush(){var t=buf.join(' ').trim();buf=[];if(!t)return;if(cur==='prompt')o.prompt=(o.prompt?o.prompt+' ':'')+t;else if(cur==='explain')o.explain=(o.explain?o.explain+' ':'')+t;else if(cur==='opt')o.choices[o.choices.length-1]+=' '+t;}
   lines.forEach(function(l){var m;l=l.trim();if(!l)return;
    if((m=l.match(/^(?:\d+[.)]\s*)?Q(?:uestion)?\s*[:.)]\s*(.*)$/i))){flush();cur='prompt';buf.push(m[1]);return;}
    if((m=l.match(/^(\*?)\s*\(?([A-Ga-g])[).:]\s+(.*?)(\s*\[(?:correct|x|✓)\]|\s*\*)?$/))){flush();cur='opt';o.choices.push(m[3]);if(m[1]||m[4])o.correct.push(o.choices.length-1);return;}
    if((m=l.match(/^(?:answer|correct|key)\s*[:=]\s*([A-Ga-g](?:\s*[,&+ ]\s*[A-Ga-g])*)/i))){flush();m[1].toUpperCase().replace(/[A-G]/g,function(c){o.correct.push('ABCDEFG'.indexOf(c));});cur='none';return;}
    if((m=l.match(/^domain\s*[:=]\s*(.+)$/i))){flush();o.domain=m[1];cur='none';return;}
    if((m=l.match(/^task\s*[:=]\s*(\d+)/i))){flush();o.task=m[1];cur='none';return;}
    if((m=l.match(/^difficulty\s*[:=]\s*(\d)/i))){flush();o.difficulty=m[1];cur='none';return;}
    if((m=l.match(/^(?:ref|reference|source)\s*[:=]\s*(.+)$/i))){flush();o.ref=m[1];cur='none';return;}
    if((m=l.match(/^(?:explain|explanation|why|rationale)\s*[:=]\s*(.*)$/i))){flush();cur='explain';buf.push(m[1]);return;}
    buf.push(l);});
   flush();o.domain=o.domain||cfg.defaultDomain||'process';
   var uniq=[];o.correct.forEach(function(c){if(uniq.indexOf(c)<0)uniq.push(c);});o.correct=uniq;
   out.push(o);});
  return out;}
 function csvRows(t){var rows=[],row=[],f='',q=false;t=String(t).replace(/\r/g,'');for(var i=0;i<t.length;i++){var c=t[i];if(q){if(c==='"'){if(t[i+1]==='"'){f+='"';i++;}else q=false;}else f+=c;}else if(c==='"')q=true;else if(c===','||c==='\t'){row.push(f);f='';}else if(c==='\n'){row.push(f);rows.push(row);row=[];f='';}else f+=c;}if(f!==''||row.length){row.push(f);rows.push(row);}return rows.filter(function(r){return r.some(function(x){return String(x).trim();});});}
 function parseCSV(t){
  var rows=csvRows(t);if(!rows.length)return [];var h=rows[0].map(function(x){return x.toLowerCase().trim().replace(/[^a-z_]/g,'');}),out=[];
  var ix=function(names){for(var i=0;i<names.length;i++){var k=h.indexOf(names[i]);if(k>=0)return k;}return -1;};
  var cD=ix(['domain']),cT=ix(['task','eco_task','ecotask']),cF=ix(['difficulty','level']),cQ=ix(['question','prompt','stem']),cC=ix(['correct','answer','correct_answer','key']),cE=ix(['explanation','explain','rationale','why']),cR=ix(['reference','ref','source']);
  var opts=[];h.forEach(function(x,i){if(/^(option|choice|answer)_?[a-g]$/.test(x)||/^[a-g]$/.test(x))opts.push(i);});
  if(cQ<0||!opts.length)throw new Error('The first row must be the header: domain, task, difficulty, question, option_a … option_e, correct, explanation, reference.');
  rows.slice(1).forEach(function(r){out.push({domain:r[cD]||cfg.defaultDomain||'process',task:r[cT],difficulty:r[cF],prompt:r[cQ],choices:opts.map(function(i){return r[i]||'';}).filter(function(x){return String(x).trim();}),correct:String(cC>=0?r[cC]:'').toUpperCase().match(/[A-G]/g)||[],explain:cE>=0?r[cE]:'',ref:cR>=0?r[cR]:''});});
  return out;}
 function parseAny(t){t=String(t||'').trim();if(!t)return [];
  if(/^[\[{]/.test(t)){var j=JSON.parse(t);if(!Array.isArray(j))j=j.questions||[j];return j.map(function(o){return {domain:o.domain,task:o.task&&String(o.task).match(/\d+/)?String(o.task).match(/\d+/)[0]:o.task,difficulty:o.difficulty,prompt:o.prompt||o.question,choices:o.choices||o.options,correct:o.correct!=null?o.correct:o.answer,explain:o.explain||o.explanation,ref:o.ref||o.reference};});}
  var first=t.split('\n')[0].toLowerCase();if(/question|prompt|stem/.test(first)&&/[,\t]/.test(first))return parseCSV(t);
  return parseText(t);}
 var TEMPLATE='domain,task,difficulty,question,option_a,option_b,option_c,option_d,option_e,correct,explanation,reference\n'+
  'Process,6,2,"Your project has a CPI of 0.80 and an SPI of 1.10. What does this tell you?","Over budget and ahead of schedule","Under budget and behind schedule","Over budget and behind schedule","Under budget and ahead of schedule",,A,"CPI below 1.0 means over budget; SPI above 1.0 means ahead of schedule.","PMBOK Guide 8th ed. — Finance performance domain"\n'+
  'People,2,3,"Two team members keep clashing in meetings. What should the project manager do FIRST?","Talk with each of them privately to understand the cause","Escalate to their functional managers","Ask the team to vote on who is right","Record the conflict in the issue log",,A,"FIRST = Assess. Understand the cause before acting.",""\n'+
  'Business Environment,5,3,"Which TWO are risk responses for threats? (Choose two.)","Avoid","Exploit","Mitigate","Enhance","Share","A,C","Avoid and mitigate are threat responses; exploit, enhance and share are for opportunities.",""\n';
 var TEXT_EX='Q: A key stakeholder stops coming to meetings. What should the project manager do FIRST?\nA) Escalate to the sponsor\n*B) Meet with the stakeholder to understand what changed\nC) Remove them from the invitation list\nD) Note it in the issue log\nDomain: People\nTask: 4\nDifficulty: 2\nExplain: FIRST = Assess. Find out why before doing anything else.\n---\nQ: Next question…';
 var AI_PROMPT=function(){return 'You are writing practice questions for the PMP® exam (July 2026 Exam Content Outline: People 33%, Process 41%, Business Environment 26%).\n\n'+
 'Using ONLY the study notes I paste below, write 20 original scenario-based questions in the style of the PMP exam:\n'+
 '- Each question describes a realistic project situation (2–4 sentences) and ends with a signal word: FIRST, NEXT, BEST, MOST, LEAST or EXCEPT.\n'+
 '- Four answer choices. Every choice must be something a project manager might really do; only one is right at this moment.\n'+
 '- Mix agile, predictive and hybrid settings. Include a few “Choose TWO” questions with five choices.\n'+
 '- The right answer follows this order: Assess → Collaborate → Act → Escalate → Document. Ethics, safety, fraud and legal issues go straight to Escalate.\n'+
 '- Do not copy questions from any book or course; write new ones.\n\n'+
 'Return ONLY this format, with a line containing --- between questions:\n\n'+TEXT_EX.replace('\n---\nQ: Next question…','')+'\n\n'+
 'Domain is People, Process or Business Environment. Task is the ECO task number. Difficulty: 1 easy, 2 exam level, 3 hard. Mark the correct answer with * before the letter (for Choose TWO, mark both).\n\nMY STUDY NOTES:\n[paste your notes here]';};
 /* ---------- views ---------- */
 function stats(){var c=cfg.counts?cfg.counts():{};return '<div class="qa-stat"><span><b>'+(c.total||0).toLocaleString()+'</b>questions in the bank</span><span><b>'+(c.user||0)+'</b>added by you</span><span><b>'+(c.scenarios||0)+'</b>your scenarios</span></div>';}
 function viewOne(){return '<div class="qa-row"><div><label>Domain</label><select id="qa1d">'+Object.keys(DOM).map(function(k){return '<option value="'+k+'"'+(k==='process'?' selected':'')+'>'+DOM[k]+'</option>';}).join('')+'</select></div><div><label>ECO task</label><select id="qa1t">'+taskOptions('process')+'</select></div><div><label>Difficulty</label><select id="qa1f"><option value="1">1 · Foundation</option><option value="2" selected>2 · Exam level</option><option value="3">3 · Hard</option></select></div></div>'+
  '<label for="qa1q">Question</label><textarea id="qa1q" placeholder="Describe the situation, then ask the question with a signal word, e.g. “What should the project manager do FIRST?”"></textarea>'+
  '<label>Answer choices <span style="font-weight:400;opacity:.75">· tick the right one (tick two or more for a “Choose” question)</span></label><div id="qa1o">'+['A','B','C','D'].map(optRow).join('')+'</div><button class="qa-btn ghost" id="qa1add" type="button" style="padding:6px 12px;font-size:13px">+ Add a choice</button>'+
  '<label for="qa1e">Why the answer is right</label><textarea id="qa1e" placeholder="The signal word, the step on the Decision Hierarchy, and why the others are wrong."></textarea>'+
  '<label for="qa1r">Where to read more (optional)</label><input type="text" id="qa1r" placeholder="e.g. PMBOK Guide 8th ed. — Stakeholders performance domain">'+
  '<div class="qa-btns"><button class="qa-btn" id="qa1s">Add to question bank</button></div><div id="qa1m"></div>';}
 function optRow(L){return '<div class="qa-opt"><input type="checkbox" aria-label="Correct answer '+L+'"><b>'+L+'</b><input type="text" placeholder="Answer choice"></div>';}
 function viewMany(){return '<p class="qa-note">Paste questions below or choose a file. Three formats work: plain text (easiest), a spreadsheet saved as CSV, or JSON. Mark the right answer with * before its letter.</p>'+
  '<details><summary style="cursor:pointer;font-weight:600;font-size:14px">Plain text format</summary><div class="qa-pre">'+esc(TEXT_EX)+'</div></details>'+
  '<details><summary style="cursor:pointer;font-weight:600;font-size:14px">Spreadsheet (CSV) format</summary><p class="qa-note">One question per row. Columns: domain, task, difficulty, question, option_a … option_e, correct (A, or A,C for Choose two), explanation, reference.</p><button class="qa-btn ghost" id="qa2tpl" type="button">Download the CSV template</button></details>'+
  '<label for="qa2x">Your questions</label><textarea id="qa2x" style="min-height:180px" placeholder="Paste here…"></textarea>'+
  '<div class="qa-row" style="margin-top:8px"><div><label>Or choose a file (.txt, .csv or .json)</label><input type="file" id="qa2f" accept=".txt,.csv,.tsv,.json,text/plain,text/csv,application/json"></div><div><label>Default domain (if a question has none)</label><select id="qa2d">'+Object.keys(DOM).map(function(k){return '<option value="'+k+'"'+(k==='process'?' selected':'')+'>'+DOM[k]+'</option>';}).join('')+'</select></div></div>'+
  '<div class="qa-btns"><button class="qa-btn ghost" id="qa2p">Check my questions</button><button class="qa-btn" id="qa2s" disabled>Add them</button></div><div id="qa2m"></div><div id="qa2l"></div>';}
 function viewScen(){var f=function(id,lab,ph,ta){return '<label for="'+id+'">'+lab+'</label>'+(ta?'<textarea id="'+id+'" placeholder="'+esc(ph)+'"></textarea>':'<input type="text" id="'+id+'" placeholder="'+esc(ph)+'">');};
  return '<p class="qa-note">Write one situation and the five things a project manager could do about it. The app turns it into about 100 questions: asked at different moments (FIRST, NEXT, when it is beyond your authority, after it is fixed), as EXCEPT, Choose TWO and ordering questions, and in 15 agile, predictive and hybrid projects. Use “the team”, “the sponsor” and “the vendor”: the app swaps in each project’s names.</p>'+
  '<div class="qa-row"><div><label>Domain</label><select id="qa3d">'+Object.keys(DOM).map(function(k){return '<option value="'+k+'">'+DOM[k]+'</option>';}).join('')+'</select></div><div><label>ECO task</label><select id="qa3t">'+taskOptions('people')+'</select></div><div><label>Kind of issue</label><select id="qa3red"><option value="0">Normal — work up the hierarchy</option><option value="1">Ethics, safety, fraud or law — Jump to Escalate</option></select></div></div>'+
  f('qa3s','The situation','e.g. Two senior engineers on the team have argued in the last three stand-ups about a design decision, and others are taking sides.',1)+
  f('qa3f','What you find when you look into it','e.g. Both say the disagreement is really about who will own the component after delivery.',1)+
  f('qa3a','What the people involved agree to','e.g. Both agree on criteria for the decision and on shared ownership.',0)+
  f('qa3b','Why it could become bigger than your authority','e.g. Ownership changes their reporting lines, which only their managers can approve.',0)+
  '<div class="qa-row">'+f('qa3A','1 · Assess — the fact-finding action','Talk with each engineer privately to understand the cause')+f('qa3C','2 · Collaborate — the bring-people-together action','Facilitate a session to agree on decision criteria')+'</div>'+
  '<div class="qa-row">'+f('qa3X','3 · Act — the action within your authority','Apply the agreed criteria and confirm ownership')+f('qa3E','4 · Escalate — who you take it to','Take the ownership question to the functional managers')+'</div>'+
  '<div class="qa-row">'+f('qa3D','5 · Document — the record or update','Record the decision in the decision log')+f('qa3w','The lesson in one sentence','Conflict that keeps returning has a cause you have not found yet')+'</div>'+
  '<div class="qa-row">'+f('qa3t1','A tempting wrong answer','Tell them to settle it offline')+f('qa3t2','Another tempting wrong answer','Give the decision to a third person')+'</div>'+
  '<div class="qa-btns"><button class="qa-btn" id="qa3s">Create questions from this scenario</button></div><div id="qa3m"></div>';}
 function viewAI(){return '<p class="qa-note">Turn your own notes, or notes from a course you have bought, into practice questions. Copy this prompt into Claude or another AI assistant, paste your notes where it says, then bring the answer back to <b>Paste or upload</b>. Only use material you have the right to use.</p><div class="qa-pre" id="qa4p">'+esc(AI_PROMPT())+'</div><div class="qa-btns"><button class="qa-btn" id="qa4c">Copy the prompt</button><button class="qa-btn ghost" id="qa4g">Go to Paste or upload</button></div><div id="qa4m"></div>';}
 function viewMine(){var l=cfg.listUser?cfg.listUser():[];return '<p class="qa-note">Questions and scenarios you added. They are saved on this device and included in backups.</p>'+(l.length?'<div class="qa-list">'+l.map(function(x){return '<div class="qa-li"><span>'+esc(x.label)+'</span><button class="qa-btn ghost" style="padding:4px 10px;font-size:12px" data-qadel="'+esc(x.id)+'">Remove</button></div>';}).join('')+'</div>':'<p class="qa-note"><i>Nothing added yet.</i></p>');}
 function draw(){var b=ov.querySelector('.qa-b');ov.querySelector('.qa-st').innerHTML=stats();
  [].forEach.call(ov.querySelectorAll('.qa-tabs button'),function(x){x.className=x.getAttribute('data-t')===tab?'on':'';});
  b.innerHTML=tab==='one'?viewOne():tab==='many'?viewMany():tab==='scen'?viewScen():tab==='ai'?viewAI():viewMine();wire();}
 function msg(id,t,ok){var m=ov.querySelector('#'+id);if(m)m.innerHTML='<div class="qa-msg '+(ok?'ok':'bad')+'">'+t+'</div>';}
 function wire(){var $=function(s){return ov.querySelector(s);};
  if(tab==='one'){
   $('#qa1d').addEventListener('change',function(){$('#qa1t').innerHTML=taskOptions(this.value);});
   $('#qa1add').addEventListener('click',function(){var n=$('#qa1o').children.length;if(n>=6)return;$('#qa1o').insertAdjacentHTML('beforeend',optRow('ABCDEF'[n]));});
   $('#qa1s').addEventListener('click',function(){
    var rows=[].slice.call($('#qa1o').children),ch=[],cor=[];rows.forEach(function(r){var t=r.querySelector('input[type=text]').value.trim();if(!t)return;if(r.querySelector('input[type=checkbox]').checked)cor.push(ch.length);ch.push(t);});
    try{var q=mkQ({domain:$('#qa1d').value,task:$('#qa1t').value,difficulty:$('#qa1f').value,prompt:$('#qa1q').value,choices:ch,correct:cor,explain:$('#qa1e').value,ref:$('#qa1r').value});cfg.saveQuestions([q]);
     ['#qa1q','#qa1e','#qa1r'].forEach(function(s){$(s).value='';});rows.forEach(function(r){r.querySelector('input[type=text]').value='';r.querySelector('input[type=checkbox]').checked=false;});ov.querySelector('.qa-st').innerHTML=stats();msg('qa1m','Added. It is now in practice, exams and the Customize list.',true);}
    catch(e){msg('qa1m','Not added: '+esc(e.message)+'.',false);}});}
  if(tab==='many'){
   $('#qa2tpl').addEventListener('click',function(){if(cfg.inlineTemplate){var box=$('#qa2tb');if(!box){this.insertAdjacentHTML('afterend','<p class="qa-note">Copy this into a new spreadsheet file and save it as CSV, or paste rows straight into the box below.</p><div class="qa-pre" id="qa2tb">'+esc(TEMPLATE)+'</div>');}return;}var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([TEMPLATE],{type:'text/csv'}));a.download='question-template.csv';document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);a.remove();},500);});
   $('#qa2f').addEventListener('change',function(){var f=this.files&&this.files[0];if(!f)return;if(f.size>5e6){msg('qa2m','That file is over 5 MB.',false);return;}var r=new FileReader();r.onload=function(){$('#qa2x').value=r.result;check();};r.readAsText(f);});
   $('#qa2p').addEventListener('click',check);
   $('#qa2s').addEventListener('click',function(){var good=parsed.filter(function(p){return p.q;}).map(function(p){return p.q;});if(!good.length)return;cfg.saveQuestions(good);msg('qa2m','Added '+good.length+' question'+(good.length>1?'s':'')+'.',true);$('#qa2s').disabled=true;$('#qa2x').value='';$('#qa2l').innerHTML='';parsed=[];ov.querySelector('.qa-st').innerHTML=stats();});
   function check(){cfg.defaultDomain=$('#qa2d').value;var raw;try{raw=parseAny($('#qa2x').value);}catch(e){msg('qa2m','Could not read that: '+esc(e.message),false);return;}
    parsed=raw.map(function(o,i){try{return {q:mkQ(o,i)};}catch(e){return {err:e.message,o:o};}});var ok=parsed.filter(function(p){return p.q;}).length,bad=parsed.length-ok;
    $('#qa2l').innerHTML=parsed.length?'<div class="qa-list">'+parsed.map(function(p,i){return p.q?'<div class="qa-li"><span><b>'+(i+1)+'.</b> '+esc(p.q.prompt.slice(0,140))+(p.q.prompt.length>140?'…':'')+'</span><small>'+DOM[p.q.domain]+(p.q.format==='multi'?' · Choose '+p.q.pick:'')+'</small></div>':'<div class="qa-li err"><span><b>'+(i+1)+'.</b> '+esc(String(p.o.prompt||'(no question text)').slice(0,90))+'</span><small>'+esc(p.err)+'</small></div>';}).join('')+'</div>':'';
    $('#qa2s').disabled=!ok;$('#qa2s').textContent=ok?'Add '+ok+' question'+(ok>1?'s':''):'Add them';
    msg('qa2m',parsed.length?(ok+' ready to add'+(bad?', '+bad+' need fixing (shown in red)':'')+'.'):'No questions found. Check the format examples above.',ok>0);}}
  if(tab==='scen'){
   $('#qa3d').addEventListener('change',function(){$('#qa3t').innerHTML=taskOptions(this.value);});
   $('#qa3s').addEventListener('click',function(){var v=function(id){return clean($('#'+id).value);};
    var core={i:'us'+Date.now().toString(36),d:$('#qa3d').value,t:+$('#qa3t').value,ap:'',p:[],r:[],g:[],s:v('qa3s'),f:v('qa3f'),a:v('qa3a'),b:v('qa3b'),A:v('qa3A'),C:v('qa3C'),X:v('qa3X'),E:v('qa3E'),D:v('qa3D'),T:[v('qa3t1'),v('qa3t2')].filter(Boolean),w:v('qa3w'),red:$('#qa3red').value==='1'?1:0,user:1};
    var miss=['s','f','a','b','A','C','X','E','D'].filter(function(k){return !core[k];});if(miss.length||!core.T.length){msg('qa3m','Please fill in every box (at least one wrong answer).',false);return;}
    [/\bthe team\b/gi,'{team}',/\bthe sponsor\b/gi,'{sponsor}',/\bthe vendor\b/gi,'{vendor}',/\bthe customer\b/gi,'{client}'].forEach(function(x,i,a){if(i%2)return;['s','f','a','b','A','C','X','E','D'].forEach(function(k){core[k]=core[k].replace(x,a[i+1]);});core.T=core.T.map(function(t){return t.replace(x,a[i+1]);});});
    [/[.!?]?$/].forEach(function(){['s','f','a','b'].forEach(function(k){if(!/[.!?]$/.test(core[k]))core[k]+='.';});});
    var n=cfg.scenarioCount?cfg.scenarioCount(core):0;cfg.saveScenario(core);ov.querySelector('.qa-st').innerHTML=stats();msg('qa3m','Scenario saved. It created '+n+' questions across 15 projects and every question format.',true);
    [].forEach.call(ov.querySelectorAll('.qa-b input[type=text],.qa-b textarea'),function(x){x.value='';});});}
  if(tab==='ai'){
   $('#qa4c').addEventListener('click',function(){var t=$('#qa4p').textContent;var done=function(){msg('qa4m','Copied. Paste it into your AI assistant.',true);};try{navigator.clipboard.writeText(t).then(done,function(){sel();});}catch(e){sel();}
    function sel(){var r=document.createRange();r.selectNodeContents($('#qa4p'));var s=getSelection();s.removeAllRanges();s.addRange(r);msg('qa4m','Selected — press Ctrl+C (or ⌘C) to copy.',true);}});
   $('#qa4g').addEventListener('click',function(){tab='many';draw();});}
  if(tab==='mine'){[].forEach.call(ov.querySelectorAll('[data-qadel]'),function(b){b.addEventListener('click',function(){if(!b.getAttribute('data-armed')){b.setAttribute('data-armed','1');b.textContent='Click again to remove';b.style.background='#c91521';b.style.color='#fff';setTimeout(function(){if(document.body.contains(b)){b.removeAttribute('data-armed');b.textContent='Remove';b.style.background='';b.style.color='';}},3500);return;}cfg.removeUser(b.getAttribute('data-qadel'));draw();});});}
 }
 function open(c,startTab){cfg=c;tab=startTab||'one';
  if(!document.getElementById('qa-css')){var st=el('style',{id:'qa-css'});st.textContent=css;document.head.appendChild(st);}
  close();ov=el('div',{class:'qa-ov',role:'dialog','aria-modal':'true','aria-label':'Add questions'});
  ov.innerHTML='<div class="qa-w"><div class="qa-h"><h2>Add questions</h2><button class="qa-x" aria-label="Close">×</button></div><p class="qa-sub">Grow your question bank. Everything you add stays on this device and shows up in practice, exams and Customize.</p><div class="qa-st" style="margin-top:12px"></div>'+
   '<div class="qa-tabs"><button data-t="one">Type a question</button><button data-t="many">Paste or upload many</button><button data-t="scen">Build a scenario</button><button data-t="ai">Write them with AI</button><button data-t="mine">My additions</button></div><div class="qa-b"></div></div>';
  document.body.appendChild(ov);
  ov.addEventListener('click',function(e){if(e.target===ov||e.target.classList.contains('qa-x'))close();var t=e.target.getAttribute&&e.target.getAttribute('data-t');if(t){tab=t;draw();}});
  document.addEventListener('keydown',escKey);draw();}
 function escKey(e){if(e.key==='Escape')close();}
 function close(){if(ov){ov.remove();ov=null;document.removeEventListener('keydown',escKey);if(cfg&&cfg.onClose)cfg.onClose();}}
 return {open:open,close:close,parse:parseAny,make:function(o){return mkQ(o,0);},_setCfg:function(c){cfg=c;}};
})();
