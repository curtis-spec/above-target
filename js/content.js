/* Above Target — original study content. The Decision Hierarchy wording and every flow here are written for Above Target,
   written from the public PMP Examination Content Outline and general project-management practice.
   Not affiliated with or endorsed by PMI. PMP, PMBOK and PMI are registered marks of the Project Management Institute, Inc. */

var APP={name:'Above Target',tagline:'Study studio for the PMP® exam',version:'1.0.0'};

var EXAM_FACTS=[
 ['180','questions — 170 scored, 10 unscored pretest'],
 ['240','minutes in total, with two optional 10-minute breaks'],
 ['33 · 41 · 26','% People · Process · Business Environment'],
 ['≈40 / 60','predictive vs. agile + hybrid scenarios'],
 ['4 bands','Above Target · Target · Below Target · Needs Improvement']
];
var DOMAINS={people:{label:'People',weight:33},process:{label:'Process',weight:41},be:{label:'Business Environment',short:'Bus. Env.',weight:26}};
var ECO_TASKS={
 people:['Develop a common vision','Manage conflicts','Lead the project team','Engage stakeholders','Align stakeholder expectations','Manage stakeholder expectations','Help ensure knowledge transfer','Plan and manage communication'],
 process:['Develop an integrated PM plan & plan delivery','Develop and manage project scope','Help ensure value-based delivery','Plan and manage resources','Plan and manage procurement','Plan and manage finance','Plan and optimize quality of deliverables','Plan and manage schedule','Evaluate project status','Manage project closure'],
 be:['Define and establish project governance','Plan and manage project compliance','Manage and control changes','Remove impediments and manage issues','Plan and manage risk','Continuous improvement','Support organizational change','Evaluate external business environment changes']
};
var BANDS=['Needs Improvement','Below Target','Target','Above Target'];
var BAND_COLORS={'Needs Improvement':'#c91521','Below Target':'#e8a33d','Target':'#5fb8b0','Above Target':'#0b98a5'};
var BAND_CUTS={above:80,target:68,below:55}; // self-study approximation; PMI does not publish its cut scores

/* ---------- The Decision Hierarchy: Assess → Collaborate → Act → Escalate → Document, plus Jump to Escalate ---------- */
var LADDER=[
 {n:'Assess',k:'assess',c:'#0b98a5',q:'What is actually happening?',d:'Get the facts before you move. Talk to the person, look at the data, check the plan, the register or the agreement, and size the impact.',cue:'Fresh problem, missing facts, a report you heard second-hand, or FIRST in the stem.',not:'Deciding, escalating or rewriting the plan before you know what happened.'},
 {n:'Collaborate',k:'collaborate',c:'#23233c',q:'Who needs to be in the room?',d:'Bring the people who own or feel the problem together: the team, the product owner, the affected stakeholder. Facilitate; don’t dictate.',cue:'Conflict, a blocked team, an estimate, a priority call that belongs to someone else.',not:'Solving it alone on the team’s behalf, or taking over another role’s decision.'},
 {n:'Act',k:'act',c:'#3b7d6e',q:'What can I do within my authority?',d:'Act using the tools you already have: the change process, the risk response, the agreed working rules, a coaching conversation, a re-plan.',cue:'You know the cause, the team is aligned, and the fix sits inside your role.',not:'Waiting, ignoring it, or hoping it sorts itself out.'},
 {n:'Escalate',k:'escalate',c:'#c91521',q:'Is this beyond me?',d:'Escalate when the decision exceeds your authority or threshold, or when you have truly run out of options, and bring analysis and choices with you.',cue:'Above your authority limit, a governance threshold crossed, or a decision only the sponsor or board can make.',not:'Raising a problem you can still solve yourself.'},
 {n:'Document',k:'document',c:'#6b6b80',q:'Who needs to know, and what changes on paper?',d:'Update the registers, plans and lessons learned, and tell the people who need to know. It always happens, but it is rarely the FIRST move.',cue:'The decision is made or the action is under way.',not:'Choosing “document it” as the first step.'}
];
var RED_LINES={t:'Jump to Escalate',d:'Safety, fraud, law, regulation, a contract obligation or a clear ethics breach. These skip the hierarchy: stop the harm and escalate at once, through the right channel.',items:['Someone could get hurt','Fraud, bribery or falsified data','A law, regulation or mandatory standard','A contract term you can’t meet','A request to hide or bend the truth']};

var SIGNALS=[
 {w:'FIRST',m:'The very first move',d:'Nothing has been done yet. You are at the start of the hierarchy, usually Assess.',good:'Meet, review, analyze, clarify.',bad:'Update the plan, document, escalate, approve.'},
 {w:'NEXT',m:'The step after the one described',d:'The stem tells you what is already done. Move exactly one rung up.',good:'The logical follow-on step.',bad:'Repeating a step, or jumping two ahead.'},
 {w:'BEST',m:'The most complete answer',d:'Several options are reasonable. Pick the one that solves the whole problem inside your role.',good:'Proactive, facilitating, value-focused.',bad:'True but partial, or overstepping your role.'},
 {w:'MOST likely',m:'Follow the evidence',d:'Pick the cause or outcome the scenario’s details actually support.',good:'The option the planted clues point at.',bad:'What usually happens in real life but isn’t in the stem.'},
 {w:'LEAST likely',m:'Rank in reverse',d:'Three options fit the facts; find the one that doesn’t.',good:'The option with no support in the stem.',bad:'Choosing the most likely one out of habit.'},
 {w:'EXCEPT / NOT',m:'Find the false one',d:'Three statements are true. Test each option as true or false.',good:'The single outlier.',bad:'Picking the first true statement you read.'}
];
var CONTEXT_CLUES=[
 ['Sprint, backlog, product owner, increment','Adaptive: changes go to the backlog and the product owner decides priority.'],
 ['Baseline, change control board, WBS','Predictive: formal change control applies.'],
 ['“Some workstreams agile, others not”','Hybrid: answer for the part of the project the question is about.'],
 ['“Your authority limit is $X”','Part of the decision may sit above you. Escalate only that part, through the process.'],
 ['“The sponsor insists…”','Pressure is never permission to skip governance, ethics or compliance.'],
 ['Safety, fraud, regulator, falsified, bribe','Jump to Escalate: raise it now.']
];

var FLOWS={
 change:{t:'A change is requested',steps:[
  {q:'Is the project predictive, adaptive or hybrid for this work?',a:[['Predictive','pred'],['Adaptive','agile']]},
  {id:'pred',q:'Has the request been submitted formally?',a:[['No — it was verbal or informal','Ask for it in writing through the change process first.'],['Yes','Analyze impact on scope, schedule, cost, quality, risk and resources, then take it to whoever has authority (often a change board). Implement and update the plan only after approval.']]},
  {id:'agile',q:'Who decides?',a:[['The product owner','Add it to the backlog; the product owner prioritizes it. The team doesn’t change the sprint goal mid-sprint without the product owner.']]}]},
 conflict:{t:'Team conflict',steps:[
  {q:'Is it the first time, or is it recurring?',a:[['First time','Encourage the people involved to work it out directly; step in to facilitate if they can’t.'],['Recurring','next']]},
  {q:'Recurring conflict: what is driving it?',a:[['Unclear roles or rules','Revisit the team agreement or charter together.'],['One person’s behavior','Talk to that person privately and reinforce the agreed rules.'],['A real disagreement on the work','Facilitate a problem-solving session focused on the work, not the personalities.']]}]},
 risk:{t:'A risk happens',steps:[
  {q:'Was the risk already identified?',a:[['Yes — it is in the register','Carry out the planned response with its owner, then adapt it if the situation differs.'],['No — it is new','Treat it as an issue: assess the impact, use reserves or a workaround, then add it to the register and look for similar risks.']]}]},
 raise:{t:'Should I escalate?',steps:[
  {q:'Is it a Jump to Escalate case (safety, fraud, law, contract, ethics)?',a:[['Yes','Raise it now through the right channel.'],['No','next']]},
  {q:'Is the decision within your authority and threshold?',a:[['Yes','Assess, Collaborate and Act on it yourself.'],['No','Analyze it, prepare options, and raise it to the person who owns the decision.']]}]},
 role:{t:'Whose call is it? (agile)',steps:[
  {q:'What is being decided?',a:[['Backlog priority or what gets built','The product owner.'],['How to build it, or how big it is','The development team.'],['How the team works and removes blockers','The team, facilitated by the scrum master or PM.'],['Funding or business case','The sponsor.']]}]},
 contract:{t:'Which contract type?',steps:[
  {q:'How certain is the scope?',a:[['Well defined and stable','Fixed price: the seller carries the most risk.'],['Unclear or evolving','Cost-reimbursable: the buyer carries the most risk.'],['Small, quick, or staff augmentation','Time and materials.'],['Delivered incrementally','Agile-friendly options: fixed price per increment, or a graduated fixed price.']]}]},
 develop:{t:'Train, coach or mentor?',steps:[
  {q:'What is missing?',a:[['Knowledge or a skill','Training.'],['Judgment in applying what they know','Coaching: questions, feedback, practice.'],['Career direction','Mentoring.']]}]}
};

var TRAPS=[
 ['Escalate too early','Raising a problem to the sponsor while it is still inside your authority.'],
 ['Document first','“Update the register” as the first move on a FIRST question.'],
 ['Do it for them','Re-prioritizing the backlog or re-estimating work that belongs to someone else.'],
 ['Wait and see','Any option to ignore, wait or let it play out. Some action is always expected.'],
 ['Fire, replace or remove','Swapping people out before understanding or coaching.'],
 ['Public correction','Calling someone out in front of the team.'],
 ['Absolutes','“Always”, “never”, “impossible” when the facts are a probability.'],
 ['Sunk cost','Finishing something because of time already spent rather than value still to come.'],
 ['Schedule over safety','Skipping a mandatory review to hit a date.'],
 ['Velocity as a target','Pushing the team to raise velocity instead of removing impediments.']
];

var PATTERN_COACH={
 'gather-info-first':{look:'Missing facts, a fresh report of a problem, or FIRST in the stem.',rule:'Assess before you act.',flow:'raise',pm:'Project management mindset; holistic view',apg:''},
 'root-cause':{look:'The same problem keeps returning, or a fix already failed.',rule:'A repeat problem means the cause is still there.',flow:'conflict',pm:'Resources performance domain',apg:'Retrospectives'},
 'escalation-trap':{look:'An option to escalate a problem still within your authority.',rule:'Collaborate and Act before you Escalate.',flow:'raise',pm:'Governance performance domain; accountable leadership',apg:'Servant leadership'},
 'do-not-decide-alone':{look:'The PM setting estimates, deadlines or decisions that belong to the people doing the work.',rule:'The people doing the work size the work.',flow:'role',pm:'Empowered culture; resources',apg:'Team composition and roles'},
 'agile-role-boundary':{look:'Who owns this decision? Product owner, team, or facilitator?',rule:'Support every role; take over none.',flow:'role',pm:'Project management roles',apg:'Team roles; backlog refinement'},
 'absolute-language-trap':{look:'Always, never, definitely, impossible.',rule:'Match your certainty to the data.',flow:'',pm:'Project management mindset',apg:''},
 'take-some-action':{look:'Options to wait, ignore or let it play out.',rule:'Something always happens next.',flow:'raise',pm:'Accountable leadership',apg:''},
 'integrity-first':{look:'Pressure to hide, delay or bend the truth or a mandatory rule.',rule:'Ethics, safety, fraud and law jump to Escalate.',flow:'raise',pm:'Accountable leadership; governance',apg:''},
 'prevention-over-inspection':{look:'Defects found late, or an option that only adds inspection at the end.',rule:'Build quality in early.',flow:'',pm:'Quality in processes and deliverables',apg:'Reviews and demonstrations'},
 'formula-calc':{look:'Label PV, EV and AC first. Below 1.0 is bad for CPI, SPI and TCPI.',rule:'Write the formula, then plug in.',flow:'',pm:'Finance and schedule performance domains',apg:'Measurements in agile projects'},
 'terminology-precision':{look:'Two terms that sound alike: review vs. retrospective, register vs. plan, lead vs. lag.',rule:'Close isn’t correct — pin the exact definition.',flow:'',pm:'Glossary and focus areas',apg:''},
 'sustainability-pyramid':{look:'Environmental or social impact.',rule:'Avoid → Minimize → Restore → Compensate.',flow:'',pm:'Sustainability',apg:''},
 'change-control-process':{look:'A verbal or urgent request, or a change bigger than your authority.',rule:'Changes go through the process, however urgent.',flow:'change',pm:'Governance and scope performance domains',apg:'Backlog refinement'},
 'stakeholder-continuous':{look:'A stakeholder who appears late, goes quiet or shifts.',rule:'Stakeholder identification never finishes.',flow:'',pm:'Stakeholders performance domain',apg:''},
 'private-correction':{look:'One person’s behavior or performance.',rule:'Correct in private, first.',flow:'conflict',pm:'Resources; team culture',apg:'Team agreements'},
 'servant-leadership':{look:'The team is stuck, overloaded or waiting on the PM.',rule:'Clear the path; don’t carry the load.',flow:'role',pm:'Accountable leadership; empowered culture',apg:'Servant leadership'},
 'value-focus':{look:'Sunk costs, big-bang releases or pressure on velocity.',rule:'Most value, soonest.',flow:'',pm:'Focus on value',apg:'Life cycles; measurements'},
 'risk-register-first':{look:'A known risk has now happened.',rule:'Use the planned response before inventing one.',flow:'risk',pm:'Risk performance domain',apg:''},
 'closure-required':{look:'A project ending early, or a receiver not ready.',rule:'Close formally, and only when the receiver is ready.',flow:'',pm:'Governance; closure',apg:''},
 'org-structure-authority':{look:'The structure or reporting line changed.',rule:'Your authority moves with the structure.',flow:'',pm:'Organizational structures',apg:'Organizational change'},
 'documentation-not-first':{look:'FIRST in the stem with an option to document or update the plan.',rule:'Document is the last step, not the first.',flow:'raise',pm:'Project management mindset',apg:''},
 'ethics-escalate':{look:'Fraud, falsified data, bribery or safety.',rule:'Ethics, safety, fraud and law jump to Escalate.',flow:'raise',pm:'Accountable leadership; governance',apg:''},
 'signal-word':{look:'EXCEPT or NOT: three options are true, you want the false one.',rule:'Circle the signal word before reading the options.',flow:'',pm:'',apg:''}
};

var GLOSSARY=[
 ['EV','The budgeted value of work actually completed.'],
 ['PV','The budgeted value of work scheduled to be done by now.'],
 ['AC','What the completed work actually cost.'],
 ['CPI','EV ÷ AC. Below 1.0 means over budget.'],
 ['SPI','EV ÷ PV. Below 1.0 means behind schedule.'],
 ['EAC','Typical case: BAC ÷ CPI.'],
 ['TCPI','(BAC − EV) ÷ (BAC − AC). The efficiency needed on the remaining work to hit budget.'],
 ['Communication channels','n(n − 1) ÷ 2.'],
 ['PERT','(O + 4M + P) ÷ 6.'],
 ['Little’s Law','WIP = throughput × cycle time.'],
 ['Critical path','The longest path through the network; it sets the shortest possible duration.'],
 ['Fast tracking','Running sequential work in parallel. Adds risk.'],
 ['Crashing','Adding resources to shorten the schedule. Adds cost.'],
 ['Lead / lag','Lead lets a successor start early; lag forces a delay.'],
 ['Risk register','The list of specific risks with owners and responses.'],
 ['Risk management plan','How risk will be managed. It holds no specific risks.'],
 ['Issue log','Problems that are happening now.'],
 ['Definition of done','The team’s shared checklist for when work is complete.'],
 ['MVP','The smallest thing that tests an idea.'],
 ['MMF','The smallest piece that delivers usable value to a customer.'],
 ['Sprint review','Inspect the product with stakeholders.'],
 ['Retrospective','Inspect how the team works and improve it.'],
 ['Burndown','Remaining work falling over time.'],
 ['Burnup','Completed work rising toward total scope.'],
 ['Velocity','Points completed per iteration. A forecasting tool, not a target.'],
 ['Tacit knowledge','Know-how in people’s heads; shared through mentoring and conversation.'],
 ['Explicit knowledge','Knowledge that can be written down.'],
 ['OPAs','The organization’s own plans, processes, templates and lessons.'],
 ['EEFs','Conditions outside the team’s control that shape the project.'],
 ['RACI','One Accountable person per item.'],
 ['Tuckman','Forming, Storming, Norming, Performing, Adjourning.'],
 ['Fixed price','Seller carries most of the risk. Fits stable scope.'],
 ['Cost-reimbursable','Buyer carries most of the risk. Fits uncertain scope.'],
 ['Sustainability order','Avoid, then Minimize, then Restore, then Compensate.']
];

var MATERIALS=[
 {g:'Official PMI publications',items:[
  {t:'PMBOK® Guide — Eighth Edition',u:'https://www.pmi.org/standards/pmbok',d:'The standard and guide the exam draws on. Free PDF for PMI members; print copies sold.'},
  {t:'Agile Practice Guide — Second Edition',u:'https://www.pmi.org/standards/agile',d:'PMI’s framework-neutral guide to agile and hybrid delivery, made with Agile Alliance.'},
  {t:'PMP certification page and Exam Content Outline',u:'https://www.pmi.org/certifications/project-management-pmp',d:'Eligibility, fees, the current outline and the official handbook.'},
  {t:'PMI membership',u:'https://www.pmi.org/membership',d:'Members get the standards as free downloads and a lower exam fee.'}]},
 {g:'Training',items:[
  {t:'Find a PMI Authorized Training Partner',u:'https://www.pmi.org/learning/authorized-training-partners',d:'PMI’s directory of approved course providers, online and in person.'},
  {t:'Your trainer’s own materials',u:'',d:'Workbooks, slides or question banks from any course you’ve bought. Upload them to My Library to keep them beside your practice.'}]}
];

/* ---------- PMP Mindset: themes, rules and drill (original to Above Target) ---------- */
var MINDSET_INTRO='The exam doesn’t test what your company does. It tests what a well-run project, led by a proactive, ethical, people-first project manager, would do. Answer every question from that world.';
var MINDSET_THEMES=[
 {t:'Lead by serving',d:'You clear the path, coach and protect the team’s focus. You don’t command, and you don’t do their work for them.',c:'#0b98a5'},
 {t:'Value over activity',d:'The goal is outcomes and benefits, not finishing tasks. Deliver the most valuable thing soonest and keep checking it still matters.',c:'#c91521'},
 {t:'Be proactive',d:'Problems are faced early. You look at leading indicators, act on trends and never wait to see what happens.',c:'#23233c'},
 {t:'Facts before decisions',d:'You find out what is really going on before you change anything. Assumptions are checked, not acted on.',c:'#3b7d6e'},
 {t:'Collaborate first',d:'The people closest to the work decide how to do it. You bring the right people together before you decide alone.',c:'#0b98a5'},
 {t:'Own it within your role',d:'If it’s inside your authority, you resolve it. You escalate only what truly sits above you, with options in hand.',c:'#c91521'},
 {t:'Follow the process — and tailor it',d:'Changes, risks and closure go through the agreed process. You tailor the approach to the work, never skip it.',c:'#23233c'},
 {t:'Integrity is non-negotiable',d:'Honesty, safety, law and contracts beat schedule, cost and pressure from anyone, including the sponsor.',c:'#3b7d6e'},
 {t:'Stakeholders never stop',d:'Identifying and engaging stakeholders runs the whole project. Silence, newcomers and shifting influence all need attention.',c:'#0b98a5'},
 {t:'Learn as you go',d:'Retrospectives and lessons learned happen throughout, and they change how the team works next.',c:'#c91521'}
];
var MINDSET_RULES=[
 {g:'Leading people',r:[
  ['Correct in private, praise in public.','One person’s behavior is handled one-to-one first.'],
  ['The people doing the work estimate the work.','A PM never overrides or “adjusts” a team estimate.'],
  ['Coach the product owner; never prioritize for them.','Backlog order belongs to the product owner alone.'],
  ['Match your style to the team’s maturity.','A new team needs direction; an experienced one needs room.'],
  ['Storming is normal.','A new team arguing is a stage to facilitate, not a reason to swap people out.'],
  ['Knowledge gap → train. Judgment gap → coach. Career → mentor.','Pick the development tool that fits the gap.'],
  ['Protect a sustainable pace.','Burnout is a risk even when velocity looks fine.']]},
 {g:'Problems and decisions',r:[
  ['Unsure? Assess before you act.','On FIRST questions, analysis beats action.'],
  ['A repeat problem means the cause is still there.','Look for root cause, not another patch.'],
  ['Something always happens next.','Waiting, ignoring or “letting it play out” is almost never right.'],
  ['Collaborate and Act before you Escalate.','Escalate only what’s beyond your authority, with options.'],
  ['Ethics, safety, fraud and law jump to Escalate.','Safety, fraud, law, contracts and ethics go up immediately.'],
  ['Document is the last step, not the first.','Documentation follows the decision.']]},
 {g:'Change, risk and value',r:[
  ['Every change goes through the process, however urgent or senior the requester.','Verbal requests get written up first.'],
  ['Predictive changes go to change control; agile changes go to the backlog.','Know which world the question is in.'],
  ['A risk that happens: use the planned response first.','A new, unplanned problem is an issue — assess it, then add it to the register.'],
  ['Time already spent is gone.','Decide on value still to come, not sunk cost.'],
  ['Velocity forecasts; it is never a target.','Raise throughput by removing impediments.'],
  ['Build quality in early.','Prevention costs less than inspection.']]},
 {g:'Stakeholders and closure',r:[
  ['Silence is not agreement.','A quiet stakeholder needs a direct conversation.'],
  ['A stakeholder found late still gets registered and engaged.','Identification never finishes.'],
  ['Tell the truth, especially when it’s bad news.','Bring a recovery plan with it.'],
  ['Close formally, even when cancelled.','Lessons learned and release of resources still happen.'],
  ['Hand over only when the receiver is ready.','Acceptance alone isn’t a finished transition.']]}
];
var RUNG_DRILL=[
 {s:'A team member tells you a key vendor “might” slip delivery by a month. Nothing is confirmed. What is your FIRST move?',a:0,w:'Nothing is confirmed, so get the facts: talk to the vendor and check the contract dates.'},
 {s:'Two developers keep arguing over the same design choice, slowing every review. You already know what is driving it. What NEXT?',a:1,w:'You know the cause; bring both together and facilitate a decision on the work.'},
 {s:'A risk in the register has just occurred and its owner has a planned response ready. What should you do?',a:2,w:'It’s inside your authority and planned for — carry out the response.'},
 {s:'Fixing a defect needs $60,000 more budget. Your authority limit is $25,000. You’ve analyzed the options. What now?',a:3,w:'You’ve done the analysis and it’s over your limit — raise it with options.'},
 {s:'The change board approved a scope change and the team has started the work. What is left for you?',a:4,w:'The decision is made and under way — update the plan and baselines and tell the people affected.'},
 {s:'A tester tells you a supervisor asked her to mark failed safety tests as passed. What do you do?',a:3,w:'A Jump to Escalate case: safety and ethics — escalate it at once through the proper channel.'},
 {s:'A stakeholder who used to answer within a day has gone silent for two weeks. What is your FIRST move?',a:0,w:'Find out why before you change anything: reach out directly.'},
 {s:'The team is blocked by an unclear API and can’t solve it alone. It is within the project’s control. What should you do?',a:1,w:'Bring the right people together to work the problem; don’t solve it for them or escalate yet.'}
];

/* ---------- Exams and imported scores ---------- */
var EXAM_TYPES={
 diagnostic:{t:'Diagnostic',n:30,min:40,d:'A balanced baseline across all three domains.'},
 mock60:{t:'60-question mock',n:60,min:80,d:'A third of the real exam, timed at the real pace.'},
 mock180:{t:'Full-length mock',n:180,min:240,d:'180 questions in 240 minutes. Plan a quiet morning.'}
};
/* When a report gives only a band, readiness uses these stand-in percentages. */
var BAND_VALUES={'Above Target':86,'Target':74,'Below Target':61,'Needs Improvement':45};
/* How much each source counts toward readiness, relative to one in-app result. */
var IMPORT_WEIGHTS={official:2,mock:1};
var DOMAIN_COACH={
 people:{focus:'Leading the team and working with stakeholders.',look:['Conflict, morale or a stuck team: Collaborate before you Escalate.','Estimates, priorities and decisions that belong to someone else.','A stakeholder who appears late, goes quiet or shifts.'],rules:['Correct in private, praise in public.','The people doing the work estimate the work.','Silence is not agreement.'],pm:'Stakeholders and Resources performance domains; accountable leadership; empowered culture',apg:'Servant leadership; team composition and roles; team agreements'},
 process:{focus:'Planning and delivering the work: scope, schedule, cost, quality, resources, procurement and closure.',look:['Formulas: label PV, EV and AC before you calculate.','Predictive vs. adaptive: which world is the question in?','Closure, acceptance and handover readiness.'],rules:['Velocity forecasts; it is never a target.','Build quality in early.','Close formally, even when cancelled.'],pm:'Scope, Schedule, Finance and Resources performance domains; tailoring; Appendix on procurement',apg:'Life cycles; backlog refinement; measurements in agile projects; contracts'},
 be:{focus:'Governance, compliance, change, risk and the world outside the project.',look:['A change request: formal process (predictive) or backlog (agile)?','A risk that has happened: use the planned response first.','Safety, law, fraud or ethics: Jump to Escalate.'],rules:['Every change goes through the process, however urgent.','A risk that happens: use the planned response first.','Ethics, safety, fraud and law jump to Escalate.'],pm:'Governance and Risk performance domains; sustainability; organizational structures',apg:'Organizational change; agile and the PMO'}
};

/* ---------- Help: guided tour and help center ---------- */
/* Each step: tab to open, sel = what to spotlight (CSS selector, optional), icon, title, text. */
var TOUR=[
 {tab:'dashboard',sel:'',icon:'wave',t:'Welcome to Above Target',d:'This quick tour shows every tab, button and feature. Use Next and Back, or press the arrow keys. You can leave at any time and restart it from the ? button.'},
 {tab:'dashboard',sel:'.nav',icon:'menu',t:'Your sidebar',d:'Every part of the app lives here: Dashboard, PMP Mindset, Exams, Practice, Progression, Calculator, Flashcards, My Library, Get Materials, Customize and Settings. On a phone it becomes a scrolling bar at the top.'},
 {tab:'dashboard',sel:'#searchWrap,.stoggle',icon:'search',t:'Search anything',d:'Type to find a tab, an action (like “back up” or “upload score”), a mindset rule, a formula, a question or a file in your library. Shortcut: press / or Ctrl+K (⌘K on a Mac).'},
 {tab:'dashboard',sel:'#helpBtn',icon:'help',t:'Help is always here',d:'The ? button opens the Help Center: guides for every tab, answers to common questions, and this tour.'},
 {tab:'dashboard',sel:'.hero',icon:'target',t:'Your readiness at a glance',d:'The ring is your overall readiness, weighted the way the exam is: People 33%, Process 41%, Business Environment 26%. The main button starts the right next exam for you.'},
 {tab:'dashboard',sel:'.strip',icon:'chart',t:'Your numbers',d:'Questions answered, overall accuracy, exams taken (including scores you import) and days left until your exam.'},
 {tab:'dashboard',sel:'.ticker',icon:'bolt',t:'Rules on repeat',d:'A slow scroll of the rules that win points. Hover over it to pause.'},
 {tab:'dashboard',sel:'[data-tour="readiness"]',icon:'bars',t:'Readiness by domain',d:'Each bar blends your answers here with your imported scores. Colors match PMI’s bands: Above Target, Target, Below Target, Needs Improvement.'},
 {tab:'dashboard',sel:'[data-tour="focus"],[data-tour="readiness"]',icon:'flag',t:'Area that needs the most work',d:'Once you have scores, a card here shows your weakest domain, what to look for in it, and a button that starts practice there.'},
 {tab:'dashboard',sel:'[data-tour="reports"]',icon:'doc',t:'Score reports',d:'Every exam, scored practice round and imported score. Tap one to open its PMI-style report.'},
 {tab:'dashboard',sel:'#pgDash',icon:'target',t:'Today’s plan, streaks and badges',d:'Each day you get three goals: your question goal, 10 questions in your focus area, and 5 hard or case-study questions right. Finish all three to grow your plan streak. Your weakest ECO tasks sit next to it with one-click drills. Badges you earn appear here.'},
 {tab:'method',sel:'.subnav',icon:'bulb',t:'PMP Mindset',d:'Eight sections: Mindset themes, the Decision Hierarchy, Mindset rules, the Hierarchy drill, Signal words, Decision flows, Traps, and Formulas & terms.'},
 {tab:'method',sel:'.themes',icon:'bulb',t:'Think like the exam thinks',d:'Ten themes that describe how a well-run project behaves. Read these first.'},
 {tab:'method',sel:'.mapgrid',icon:'steps',t:'The Decision Hierarchy',d:'Assess → Collaborate → Act → Escalate → Document, with Jump to Escalate for safety, fraud, law, contracts and ethics. Most situational questions come down to picking the right step.'},
 {tab:'exams',sel:'.examgrid',icon:'clock',t:'Exams',d:'A 30-question diagnostic, a 60-question mock and a full 180-question mock, each timed at the real pace. Untick Timed to go at your own speed.'},
 {tab:'exams',sel:'[data-tour="import"]',icon:'upload',t:'Add scores from elsewhere',d:'Upload your official PMP result, a mock exam from another site or a course assessment — PDF, screenshot or saved page. The app reads it, you check it, and it joins your readiness.'},
 {tab:'exams',sel:'[data-tour="how"]',icon:'doc',t:'Scored like PMI',d:'Every exam gets an overall band, a band per domain and a bar for every task, then a review of only the questions you missed: the signal word, the right step in the Decision Hierarchy, what to look for and where to read.'},
 {tab:'practice',sel:'.filters',icon:'check',t:'Practice with instant coaching',d:'Choose a domain, a question type and how many questions. You see the coaching the moment you miss one. “Score this round” gives you a report.'},
 {tab:'practice',sel:'.taskpick',icon:'list',t:'Drill one task',d:'Every task in the Exam Content Outline, with the number of questions available. Tap one to drill just that task.'},
 {tab:'progress',sel:'#pgLib',icon:'target',t:'Progression',d:'Your badge library: every badge, what it takes and how close you are. Badges show on your dashboard only once you earn them.'},
 {tab:'calc',sel:'#calcHost',icon:'check',t:'Formula calculator',d:'Every PMP formula in one place: earned value, three-point estimates, float, velocity, channels, EMV, NPV, PTA and more. Quiz me gives fresh numbers with the answer hidden. Pop out keeps it floating over any page.'},
 {tab:'flashcards',sel:'.fcard',icon:'cards',t:'Flashcards',d:'Tap the card to flip it. Decks: formulas and terms, mindset rules, the Decision Hierarchy, signal words, and spot-it rules.'},
 {tab:'library',sel:'#drop',icon:'book',t:'My Library',d:'Add the guides and course materials you own. They stay on this device, open right inside the app, and can be labelled.'},
 {tab:'materials',sel:'.mats',icon:'cart',t:'Get Materials',d:'Where to get the PMBOK® Guide, the Agile Practice Guide and PMI-approved training. Then upload them to My Library.'},
 {tab:'customize',sel:'.edlist',icon:'edit',t:'Customize everything',d:'Edit any question, rule, flow, coaching note, score setting, link — even this tour. Every section can be reset to the original.'},
 {tab:'settings',sel:'[data-tour="profile"]',icon:'user',t:'Your profile',d:'Your name, exam date and light or dark theme.'},
 {tab:'settings',sel:'[data-tour="install"]',icon:'phone',t:'Install the app',d:'Put Above Target on your home screen or desktop. Once installed it works offline.'},
 {tab:'settings',sel:'[data-tour="backup"]',icon:'cloud',t:'Back up and move devices',d:'Save a backup file to any cloud you use and load it on another device. Your progress never leaves your device otherwise.'},
 {tab:'dashboard',sel:'',icon:'target',t:'You’re ready to climb',d:'Start with the diagnostic, read the Decision Hierarchy, and add any scores you already have. The ? button brings this tour back any time.'}
];
var HELP_FAQ=[
 ['How do streaks and badges work?','Finish all three goals in Today’s plan on the dashboard to add a day to your streak. Miss a day and it starts again. Badges appear on your dashboard when you earn them; the Progression tab lists every badge and how close you are.'],
 ['Where is the formula calculator?','Calculator in the sidebar. It covers earned value, three-point estimates, float, velocity, communication channels, EMV, NPV, ROI, point of total assumption and control limits. Use Quiz me for practice problems, or Pop out to keep it floating over any page.'],
 ['How many questions are there, and where do they come from?','Over 17,000. About 190 are written one by one. The rest come from 125 original scenarios: each is set in 15 agile, predictive and hybrid projects and asked at different moments (FIRST, NEXT, beyond your authority, after it is fixed) and in PMI’s formats (multiple choice, Choose TWO, ordering, EXCEPT), plus case studies and calculation items. They follow the July 2026 Exam Content Outline and PMI’s published item types. Real exam questions are confidential, so no prep bank can copy them.'],
 ['How do I add my own questions?','Use “Add questions” on the Practice page, in Customize → Question bank, or from the search bar. You can type one question, paste or upload many (plain text, a CSV spreadsheet or JSON), build a scenario that turns into about 100 questions, or copy a ready-made prompt that turns your own notes into questions with an AI assistant.'],
 ['Where is my data stored?','Only on this device, in your browser. Nothing is sent to a server. Use Settings → Back up to copy it to a cloud folder or another device.'],
 ['How is my readiness calculated?','Your last 60 answers in each domain here, blended with your five most recent imported scores. Official PMI results count double. Domains are weighted 33 / 41 / 26 like the exam.'],
 ['How do score bands work?','Above Target, Target, Below Target and Needs Improvement, set at the cut-offs in Customize → Score band cut-offs. They are an estimate; PMI does not publish its passing standard.'],
 ['Can it read my official PMP score report?','Yes. Upload the PDF or a screenshot from Exams → Add a score from elsewhere. PMI shows domain results as colors, so the app reads the chart, then you confirm what it found.'],
 ['What feedback do I get after an exam?','Only the questions you missed, each with what you missed, the signal word, the right step in the Decision Hierarchy, how not to miss it on test day, and where to read in the PMBOK® Guide 8th ed. or the Agile Practice Guide.'],
 ['Why do my tests get harder?','Every test is drawn at random. Your level (Foundation, Building, Exam level, Above Target) rises with your readiness, and each level adds more hard questions that hinge on the Decision Hierarchy and signal words. In Adaptive practice, questions also get harder after two right in a row.'],
 ['What question formats are there?','The formats PMI uses: multiple choice, multiple response (choose two or three), matching (drag and drop), pull-down lists (fill in the blank), point-and-click on a chart, and graphic-based questions.'],
 ['Can I add my own questions?','Yes. Customize → Question bank → New question. You can edit or delete any built-in question too.'],
 ['How do I install it?','Settings → Install. On iPhone or iPad, use Safari’s Share button → Add to Home Screen.'],
 ['Does it work offline?','Yes, once it has loaded once (or been installed). Reading screenshots also works offline after the first use.'],
 ['Is this from PMI?','No. Above Target is an independent study tool. PMI, PMP and PMBOK are registered marks of the Project Management Institute, Inc.']
];

/* ---------- Acronyms: spelled out under the acronym on flashcards and in Formulas & terms ---------- */
var ACRONYMS={
 EV:'Earned Value',PV:'Planned Value',AC:'Actual Cost',BAC:'Budget at Completion',CPI:'Cost Performance Index',SPI:'Schedule Performance Index',
 CV:'Cost Variance',SV:'Schedule Variance',EAC:'Estimate at Completion',ETC:'Estimate to Complete',VAC:'Variance at Completion',TCPI:'To-Complete Performance Index',
 PERT:'Program Evaluation and Review Technique',WIP:'Work in Progress',MVP:'Minimum Viable Product',MMF:'Minimum Marketable Feature',
 OPA:'Organizational Process Asset',OPAs:'Organizational Process Assets',EEF:'Enterprise Environmental Factor',EEFs:'Enterprise Environmental Factors',
 RACI:'Responsible, Accountable, Consulted, Informed',WBS:'Work Breakdown Structure',CCB:'Change Control Board',PMO:'Project Management Office',
 PM:'Project Manager',PO:'Product Owner',PMI:'Project Management Institute',PMP:'Project Management Professional',ECO:'Exam Content Outline',
 PMBOK:'Project Management Body of Knowledge',KPI:'Key Performance Indicator',ROI:'Return on Investment',NPV:'Net Present Value',IRR:'Internal Rate of Return',
 SME:'Subject Matter Expert',CPM:'Critical Path Method',RFP:'Request for Proposal',SOW:'Statement of Work',FFP:'Firm Fixed Price',QA:'Quality Assurance',QC:'Quality Control'
};
