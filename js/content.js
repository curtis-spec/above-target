/* Above Target — original study content. The 5R Ladder and every flow here are Above Target's own method,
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

/* ---------- The 5R Ladder (Above Target's own decision method) ---------- */
var LADDER=[
 {n:'Read',k:'read',c:'#0b98a5',q:'What is actually happening?',d:'Get the facts before you move. Talk to the person, look at the data, check the plan, the register or the agreement, and size the impact.',cue:'Fresh problem, missing facts, a report you heard second-hand, or FIRST in the stem.',not:'Deciding, escalating or rewriting the plan before you know what happened.'},
 {n:'Rally',k:'rally',c:'#23233c',q:'Who needs to be in the room?',d:'Bring the people who own or feel the problem together: the team, the product owner, the affected stakeholder. Facilitate; don’t dictate.',cue:'Conflict, a blocked team, an estimate, a priority call that belongs to someone else.',not:'Solving it alone on the team’s behalf, or taking over another role’s decision.'},
 {n:'Resolve',k:'resolve',c:'#3b7d6e',q:'What can I do within my authority?',d:'Act using the tools you already have: the change process, the risk response, the agreed working rules, a coaching conversation, a re-plan.',cue:'You know the cause, the team is aligned, and the fix sits inside your role.',not:'Waiting, ignoring it, or hoping it sorts itself out.'},
 {n:'Raise',k:'raise',c:'#c91521',q:'Is this beyond me?',d:'Escalate when the decision exceeds your authority or threshold, or when you have truly run out of options, and bring analysis and choices with you.',cue:'Above your authority limit, a governance threshold crossed, or a decision only the sponsor or board can make.',not:'Raising a problem you can still solve yourself.'},
 {n:'Record',k:'record',c:'#6b6b80',q:'Who needs to know, and what changes on paper?',d:'Update the registers, plans and lessons learned, and tell the people who need to know. It always happens, but it is rarely the FIRST move.',cue:'The decision is made or the action is under way.',not:'Choosing “document it” as the first step.'}
];
var RED_LINES={t:'Red lines skip the ladder',d:'Safety, fraud, law, regulation, a contract obligation or a clear ethics breach. Stop the harm and raise it at once, through the right channel.',items:['Someone could get hurt','Fraud, bribery or falsified data','A law, regulation or mandatory standard','A contract term you can’t meet','A request to hide or bend the truth']};

var SIGNALS=[
 {w:'FIRST',m:'The very first move',d:'Nothing has been done yet. You are at the bottom of the ladder, usually Read.',good:'Meet, review, analyze, clarify.',bad:'Update the plan, document, escalate, approve.'},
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
 ['“Your authority limit is $X”','Part of the decision may sit above you. Raise only that part, through the process.'],
 ['“The sponsor insists…”','Pressure is never permission to skip governance, ethics or compliance.'],
 ['Safety, fraud, regulator, falsified, bribe','Red line: raise it now.']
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
  {q:'Does it cross a red line (safety, fraud, law, contract, ethics)?',a:[['Yes','Raise it now through the right channel.'],['No','next']]},
  {q:'Is the decision within your authority and threshold?',a:[['Yes','Read, Rally and Resolve it yourself.'],['No','Analyze it, prepare options, and raise it to the person who owns the decision.']]}]},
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
 'gather-info-first':{look:'Missing facts, a fresh report of a problem, or FIRST in the stem.',rule:'Read before you move.',flow:'raise',pm:'Project management mindset; holistic view',apg:''},
 'root-cause':{look:'The same problem keeps returning, or a fix already failed.',rule:'A repeat problem means the cause is still there.',flow:'conflict',pm:'Resources performance domain',apg:'Retrospectives'},
 'escalation-trap':{look:'An option to escalate a problem still within your authority.',rule:'Rally and Resolve before you Raise.',flow:'raise',pm:'Governance performance domain; accountable leadership',apg:'Servant leadership'},
 'do-not-decide-alone':{look:'The PM setting estimates, deadlines or decisions that belong to the people doing the work.',rule:'The people doing the work size the work.',flow:'role',pm:'Empowered culture; resources',apg:'Team composition and roles'},
 'agile-role-boundary':{look:'Who owns this decision? Product owner, team, or facilitator?',rule:'Support every role; take over none.',flow:'role',pm:'Project management roles',apg:'Team roles; backlog refinement'},
 'absolute-language-trap':{look:'Always, never, definitely, impossible.',rule:'Match your certainty to the data.',flow:'',pm:'Project management mindset',apg:''},
 'take-some-action':{look:'Options to wait, ignore or let it play out.',rule:'Something always happens next.',flow:'raise',pm:'Accountable leadership',apg:''},
 'integrity-first':{look:'Pressure to hide, delay or bend the truth or a mandatory rule.',rule:'Red lines skip the ladder.',flow:'raise',pm:'Accountable leadership; governance',apg:''},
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
 'documentation-not-first':{look:'FIRST in the stem with an option to document or update the plan.',rule:'Record is the top rung, not the first.',flow:'raise',pm:'Project management mindset',apg:''},
 'ethics-escalate':{look:'Fraud, falsified data, bribery or safety.',rule:'Red lines skip the ladder.',flow:'raise',pm:'Accountable leadership; governance',apg:''},
 'signal-word':{look:'EXCEPT or NOT: three options are true, you want the false one.',rule:'Circle the signal word before reading the options.',flow:'',pm:'',apg:''}
};

var GLOSSARY=[
 ['Earned value (EV)','The budgeted value of work actually completed.'],
 ['Planned value (PV)','The budgeted value of work scheduled to be done by now.'],
 ['Actual cost (AC)','What the completed work actually cost.'],
 ['CPI','EV ÷ AC. Below 1.0 means over budget.'],
 ['SPI','EV ÷ PV. Below 1.0 means behind schedule.'],
 ['EAC','Estimate at completion. Typical case: BAC ÷ CPI.'],
 ['TCPI','(BAC − EV) ÷ (BAC − AC). The efficiency needed on the remaining work to hit budget.'],
 ['Communication channels','n(n − 1) ÷ 2.'],
 ['PERT estimate','(O + 4M + P) ÷ 6.'],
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
 ['RACI','Responsible, Accountable, Consulted, Informed — one Accountable per item.'],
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
