/* Above Target — applies the user's own edits (Customize tab) on top of the built-in content. */
var CONTENT_KEY='above-target:content:v1';
var EDITABLE=[
 {k:'QUESTIONS',g:'Questions',l:'Question bank',special:'questions'},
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
 {k:'MATERIALS',g:'App',l:'Get Materials links'},
 {k:'APP',g:'App',l:'App name and tagline'}
];
var CONTENT_ORIG={};
(function(){
 function clone(v){return v===undefined?v:JSON.parse(JSON.stringify(v));}
 EDITABLE.forEach(function(e){if(e.special!=='questions')CONTENT_ORIG[e.k]=clone(window[e.k]);});
 window.QUESTIONS_ORIG=QUESTIONS.slice();
 var o={};try{o=JSON.parse(localStorage.getItem(CONTENT_KEY)||'{}')||{};}catch(e){o={};}
 window.contentOverrides=o;
 Object.keys(o).forEach(function(k){if(k!=='__questions'&&k in CONTENT_ORIG)window[k]=o[k];});
 window.applyQuestionEdits=function(){
  var q=o.__questions||{};var del=q.deleted||[],ed=q.edits||{},add=q.added||[];
  var out=[];
  QUESTIONS_ORIG.forEach(function(x){if(del.indexOf(x.id)>=0)return;if(ed[x.id]){var n={};for(var k in x)n[k]=x[k];var e=ed[x.id];for(var j in e)n[j]=e[j];if(e.prompt)delete n.__gen;out.push(n);}else out.push(x);});
  add.forEach(function(x){if(del.indexOf(x.id)<0)out.push(ed[x.id]?Object.assign({},x,ed[x.id]):x);});
  window.QUESTIONS=out;
 };
 applyQuestionEdits();
})();
