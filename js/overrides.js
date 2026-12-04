/* Above Target — applies the user's own edits (Customize tab) on top of the built-in content. */
var CONTENT_KEY='above-target:content:v1';
var EDITABLE=[
 {k:'QUESTIONS',g:'Questions',l:'Question bank',special:'questions'},
 {k:'SCENARIOS',g:'Questions',l:'Scenario library (builds the generated questions)'},
 {k:'SCN_CONTEXTS',g:'Questions',l:'Project settings used by scenarios'},
 {k:'MINDSET_INTRO',g:'PMP Mindset',l:'Mindset introduction'},
 {k:'MINDSET_THEMES',g:'PMP Mindset',l:'Mindset themes'},
 {k:'LADDER',g:'PMP Mindset',l:'Decision Hierarchy steps'},
 {k:'RED_LINES',g:'PMP Mindset',l:'Jump to Escalate'},
 {k:'MINDSET_RULES',g:'PMP Mindset',l:'Mindset rules'},
 {k:'RUNG_DRILL',g:'PMP Mindset',l:'Hierarchy drill scenarios'},
 {k:'SIGNALS',g:'PMP Mindset',l:'Signal words'},
 {k:'CONTEXT_CLUES',g:'PMP Mindset',l:'Context clues'},
 {k:'FLOWS',g:'PMP Mindset',l:'Decision flows'},
 {k:'TRAPS',g:'PMP Mindset',l:'Traps'},
 {k:'GLOSSARY',g:'PMP Mindset',l:'Formulas and terms'},
 {k:'ACRONYMS',g:'PMP Mindset',l:'Acronyms spelled out'},
 {k:'PATTERN_COACH',g:'Coaching',l:'Feedback on missed questions, by pattern'},
 {k:'DOMAIN_COACH',g:'Coaching',l:'Focus advice by domain'},
 {k:'EXAM_TYPES',g:'Exams and scoring',l:'Exam lengths and timing'},
 {k:'DOMAINS',g:'Exams and scoring',l:'Domains and weights'},
 {k:'ECO_TASKS',g:'Exams and scoring',l:'Exam Content Outline tasks'},
 {k:'BAND_CUTS',g:'Exams and scoring',l:'Score band cut-offs (%)'},
 {k:'BAND_COLORS',g:'Exams and scoring',l:'Score band colors'},
 {k:'BAND_VALUES',g:'Exams and scoring',l:'Band stand-in percentages (imported reports)'},
 {k:'IMPORT_WEIGHTS',g:'Exams and scoring',l:'Imported score weights'},
 {k:'EXAM_FACTS',g:'Exams and scoring',l:'Exam at a glance'},
 {k:'TOUR',g:'App',l:'Guided tour steps'},
 {k:'HELP_FAQ',g:'App',l:'Help Center questions'},
 {k:'MATERIALS',g:'App',l:'Get Materials links'},
 {k:'APP',g:'App',l:'App name and tagline'}
];
var CONTENT_ORIG={};
/* Clean anything that came from the user or a backup file so it can never become markup, script or a bad link. */
function cleanStr(s){return String(s).replace(/</g,'‹').replace(/>/g,'›');}
function cleanKey(k){return String(k).replace(/["'<>&`\\]/g,'').slice(0,80);}
function deepClean(v,key,parent){
 if(typeof v==='string'){
  if(key==='c'||parent==='BAND_COLORS')return /^#[0-9a-fA-F]{3,8}$/.test(v)?v:'#888888';
  if(key==='u')return /^https?:\/\/[^\s"'<>]+$/i.test(v)?v:'';
  if(/^(id|fileId|qid|base|tab|flow|domain|kind|type|result)$/.test(key||''))return v.replace(/[^\w:.\- ]/g,'');
  return cleanStr(v);
 }
 if(typeof v==='number')return isFinite(v)?v:0;
 if(Array.isArray(v))return v.map(function(x){return deepClean(x,key,parent);});
 if(v&&typeof v==='object'){var o={};Object.keys(v).forEach(function(k){if(k==='__proto__'||k==='constructor'||k==='prototype')return;o[cleanKey(k)]=deepClean(v[k],k,key);});return o;}
 return v;
}
(function(){
 function clone(v){return v===undefined?v:JSON.parse(JSON.stringify(v));}
 EDITABLE.forEach(function(e){if(e.special!=='questions')CONTENT_ORIG[e.k]=clone(window[e.k]);});
 var o={};try{o=JSON.parse(localStorage.getItem(CONTENT_KEY)||'{}')||{};}catch(e){o={};}
 var co={};Object.keys(o).forEach(function(k){co[k]=(k==="__questions"||k==="__scenarios")?deepClean(o[k],null,null):deepClean(o[k],k,null);});o=co;
 window.contentOverrides=o;
 Object.keys(o).forEach(function(k){if(k!=='__questions'&&k in CONTENT_ORIG)window[k]=o[k];});
 /* the scenario bank: built-in scenarios plus the user's own, generated into questions on load */
 var HAND=QUESTIONS.slice();
 window.bankTaskName=function(d,n){var t=(ECO_TASKS[d]||[]);return 'Task '+n+' — '+(t[n-1]||'');};
 window.rebuildBank=function(){window.USER_SCENARIOS=(o.__scenarios||[]).filter(function(c){return c&&c.i;});var B=[];try{B=bankBuild({scenarios:(Array.isArray(SCENARIOS)?SCENARIOS:[]).concat(USER_SCENARIOS),contexts:Array.isArray(SCN_CONTEXTS)&&SCN_CONTEXTS.length?SCN_CONTEXTS:undefined,taskName:bankTaskName});}catch(e){B=[];}window.BANK_SIZE=B.length;window.QUESTIONS_ORIG=HAND.concat(B);};
 rebuildBank();
 window.applyQuestionEdits=function(){
  var q=o.__questions||{};var del=q.deleted||[],ed=q.edits||{},add=q.added||[];
  var out=[];
  QUESTIONS_ORIG.forEach(function(x){if(del.indexOf(x.id)>=0)return;if(ed[x.id]){var n={};for(var k in x)n[k]=x[k];var e=ed[x.id];for(var j in e)n[j]=e[j];if(e.prompt)delete n.__gen;out.push(n);}else out.push(x);});
  add.forEach(function(x){if(del.indexOf(x.id)<0)out.push(ed[x.id]?Object.assign({},x,ed[x.id]):x);});
  window.QUESTIONS=out;
 };
 applyQuestionEdits();
 window.contentOverridesRef=o;
})();
