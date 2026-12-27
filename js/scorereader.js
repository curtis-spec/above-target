/* Above Target — score-report reader, shared by both apps.
   Reads a PDF, a screenshot or pasted text from any practice-exam site or PMI's own report,
   and returns what it finds: overall %, correct/total, each domain's % and/or band, ECO task bands.
   SR.config({pdf:'vendor/pdfjs/', tess:'vendor/tesseract/tesseract.min.js', tessOpts:{...}})
   SR.read(file, onProgress) -> Promise<{text, chart, how}>      SR.parse(text, fileName) -> result */
var SR=(function(){
 var LIB={pdf:'vendor/pdfjs/',tess:'vendor/tesseract/tesseract.min.js',tessOpts:{workerPath:'vendor/tesseract/worker.min.js',corePath:'vendor/tesseract/',langPath:'vendor/tesseract/lang',workerBlobURL:false,gzip:true}};
 var WEIGHTS={people:[33,42],process:[41,50],be:[26,8]};
 function config(o){for(var k in o)LIB[k]=o[k];}
 function loadScript(src){return new Promise(function(res,rej){var s=document.createElement('script');s.src=src;s.onload=res;s.onerror=function(){rej(new Error('the reader could not load'));};document.head.appendChild(s);});}
 /* ---------- PMI chart colours (domain pie and task bars show bands as colour, not words) ---------- */
 var CHART_COLORS={'Needs Improvement':[229,69,91],'Below Target':[246,176,28],'Target':[108,196,181],'Above Target':[19,154,144]};
 function colorBand(r,g,b){var best=null,bd=60;for(var k in CHART_COLORS){var c=CHART_COLORS[k],d=Math.sqrt((r-c[0])*(r-c[0])+(g-c[1])*(g-c[1])+(b-c[2])*(b-c[2]));if(d<bd){bd=d;best=k;}}return best;}
 function readChart(canvas,labels){
  var W=canvas.width,H=canvas.height,ctx=canvas.getContext('2d'),px=ctx.getImageData(0,0,W,H).data,out={domains:{},tasks:{}};
  function at(x,y){x=Math.round(x);y=Math.round(y);if(x<0||y<0||x>=W||y>=H)return null;var i=(y*W+x)*4;return colorBand(px[i],px[i+1],px[i+2]);}
  var G=6,gw=Math.ceil(W/G),gh=Math.ceil(H/G),cell=new Uint16Array(gw*gh);
  for(var y=0;y<H;y+=2)for(var x=0;x<W;x+=2){var i=(y*W+x)*4;if(colorBand(px[i],px[i+1],px[i+2]))cell[Math.floor(y/G)*gw+Math.floor(x/G)]++;}
  var seen=new Uint8Array(gw*gh),best=null,NB=[];for(var ox=-2;ox<=2;ox++)for(var oy=-2;oy<=2;oy++)if(ox||oy)NB.push([ox,oy]);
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
   var missing=['people','process','be'].filter(function(k){return !out.domains[k];});
   if(missing.length&&missing.length<3||(missing.length===3&&!doms.length)){
    var seq=[];for(var a=0;a<360;a++){var t=a*Math.PI/180;seq.push(at(pcx+Math.cos(t)*R*0.6,pcy+Math.sin(t)*R*0.6));}
    var runs=[],cur=null;seq.forEach(function(c){if(cur&&cur.c===c)cur.n++;else{cur={c:c,n:1};runs.push(cur);}});
    if(runs.length>1&&runs[0].c===runs[runs.length-1].c){runs[0].n+=runs.pop().n;}
    runs=runs.filter(function(r){return r.c&&r.n>=4;});var tot=runs.reduce(function(x,r){return x+r.n;},0);runs.forEach(function(r){r.f=r.n/tot;});
    var schemes=[{people:.33,process:.41,be:.26},{people:.42,process:.50,be:.08}],bestS=null,bestE=9;
    schemes.forEach(function(sch){if(runs.length===3){var fs=runs.map(function(r){return r.f;}).sort(),ws=[sch.people,sch.process,sch.be].sort(),e=0;for(var i=0;i<3;i++)e+=Math.abs(fs[i]-ws[i]);if(e<bestE){bestE=e;bestS=sch;}}
     else{var e2=0;Object.keys(out.domains).forEach(function(k){var m=runs.filter(function(r){return r.c===out.domains[k];})[0];e2+=m?0:1;});if(e2<bestE){bestE=e2;bestS=sch;}}});
    if(bestS)missing.forEach(function(k){var w=bestS[k],pick=null,pe=0.08;runs.forEach(function(r){var others=Object.keys(out.domains).filter(function(o){return out.domains[o]===r.c;}).reduce(function(x,o){return x+bestS[o];},0);var e=Math.abs(r.f-(w+others));if(e<pe){pe=e;pick=r;}});if(pick)out.domains[k]=pick.c;});
   }
  }
  var heads=labels.filter(function(l){return /^(people|process|business\s*environment)\s*:/i.test(l.t);}).map(function(l){return {k:/^people/i.test(l.t)?'people':/^process/i.test(l.t)?'process':'be',y:l.y};});
  labels.forEach(function(l){var m=l.t.match(/^task\s*(\d{1,2})\b/i);if(!m)return;var hd=heads.filter(function(h){return h.y<l.y;}).sort(function(a,b){return b.y-a.y;})[0];if(!hd)return;
   var votes={},y0=l.y+l.h/2;for(var x=l.x+l.w;x<Math.min(W,l.x+l.w+W*0.7);x+=3){var b=at(x,y0);if(b)votes[b]=(votes[b]||0)+1;}
   var top=Object.keys(votes).sort(function(a,b){return votes[b]-votes[a];})[0];if(top&&votes[top]>4)out.tasks[hd.k+':'+m[1]]=top;});
  return out;
 }
 /* PMI's overall diagram prints all four band names in a row and darkens only the one you earned */
 function markedBand(cv,labels){
  var joined=[];labels.forEach(function(l,i){var n=labels[i+1];if(n&&/^(needs|below|above)$/i.test(l.t)&&/^(improvement|target)$/i.test(n.t)&&Math.abs(n.y-l.y)<l.h){joined.push({t:l.t+' '+n.t,x:l.x,y:Math.min(l.y,n.y),w:n.x+n.w-l.x,h:Math.max(l.h,n.h)});labels[i+1]={t:''};}else if(l.t)joined.push(l);});labels=joined;
  var names=['needs improvement','below target','target','above target'],row=labels.filter(function(l){return names.indexOf(l.t.toLowerCase().replace(/\s+/g,' '))>=0;});
  var byY={};row.forEach(function(l){var k=Math.round(l.y/6);(byY[k]=byY[k]||[]).push(l);});
  var ctx=cv.getContext('2d'),best=null;
  Object.keys(byY).forEach(function(k){var g=byY[k];var set={};g.forEach(function(l){set[l.t.toLowerCase().replace(/\s+/g,' ')]=l;});if(Object.keys(set).length<4)return;
   var ink=names.map(function(n){var l=set[n],x=Math.max(0,Math.floor(l.x)),y=Math.max(0,Math.floor(l.y)),w=Math.max(1,Math.ceil(l.w)),h=Math.max(1,Math.ceil(l.h));var px=ctx.getImageData(x,y,Math.min(w,cv.width-x),Math.min(h,cv.height-y)).data,dark=255;for(var i=0;i<px.length;i+=4){var v=0.3*px[i]+0.59*px[i+1]+0.11*px[i+2];if(v<dark)dark=v;}return dark;});
   var sorted=ink.slice().sort(function(a,b){return a-b;});if(sorted[1]-sorted[0]>45)best=['Needs Improvement','Below Target','Target','Above Target'][ink.indexOf(sorted[0])];});
  return best;
 }
 function mergeChart(acc,ch){if(ch.band&&!acc.band)acc.band=ch.band;Object.keys(ch.domains).forEach(function(k){if(!acc.domains[k])acc.domains[k]=ch.domains[k];});Object.keys(ch.tasks).forEach(function(k){acc.tasks[k]=ch.tasks[k];});}
 /* ---------- readers ---------- */
 function loadPdf(){
  if(window.pdfjsLib&&window.pdfjsWorker)return Promise.resolve();
  /* the worker code runs on the page itself, so it works where background workers are blocked */
  return (window.pdfjsLib?Promise.resolve():loadScript(LIB.pdf+'pdf.min.js')).then(function(){return window.pdfjsWorker?null:loadScript(LIB.pdf+'pdf.worker.min.js');}).then(function(){try{pdfjsLib.GlobalWorkerOptions.workerSrc=LIB.pdf+'pdf.worker.min.js';}catch(e){}});
 }
 function loadTess(){return window.Tesseract?Promise.resolve():loadScript(LIB.tess);}
 function ocrCanvas(cv,onp){
  return loadTess().then(function(){return Tesseract.recognize(cv,'eng',Object.assign({},{logger:function(m){if(m.status==='recognizing text'&&onp)onp(Math.round(m.progress*100));}},LIB.tessOpts||{}));}).then(function(r){
   var data=r.data,labels=[];
   (data.lines||[]).forEach(function(ln){var ws=ln.words||[];ws.forEach(function(w,i){var t=w.text;if(/^task$/i.test(t)&&ws[i+1])t='Task '+ws[i+1].text;if(/^business/i.test(t)&&ws[i+1]&&/^environment/i.test(ws[i+1].text))t='Business Environment'+(/:/.test(ws[i+1].text)?':':'');labels.push({t:t,x:w.bbox.x0,y:w.bbox.y0,w:w.bbox.x1-w.bbox.x0,h:w.bbox.y1-w.bbox.y0});});});
   return {text:data.text||'',labels:labels};
  });
 }
 function pdfRead(file,onp){
  return loadPdf().then(function(){return file.arrayBuffer();}).then(function(buf){return pdfjsLib.getDocument({data:new Uint8Array(buf),isEvalSupported:false}).promise;}).then(function(doc){
   var n=Math.min(doc.numPages,8),texts=[],chart={domains:{},tasks:{}},heads=[],ocrPages=0,chain=Promise.resolve();
   for(var i=1;i<=n;i++)(function(i){chain=chain.then(function(){return doc.getPage(i);}).then(function(pg){
    var base=pg.getViewport({scale:1}),sc=Math.min(4,Math.max(2,2400/base.width)),vp=pg.getViewport({scale:sc}),cv=document.createElement('canvas');cv.width=Math.floor(vp.width);cv.height=Math.floor(vp.height);
    return pg.render({canvasContext:cv.getContext('2d'),viewport:vp}).promise.then(function(){return pg.getTextContent();}).then(function(tc){
     /* keep line breaks where the PDF has them, so table rows stay together */
     var txt='',lastY=null;tc.items.forEach(function(it){var y=Math.round(it.transform[5]);txt+=(lastY!==null&&Math.abs(y-lastY)>2?'\n':' ')+it.str;lastY=y;});
     var labels=[];tc.items.forEach(function(it){if(!it.str.trim())return;var p=vp.convertToViewportPoint(it.transform[4],it.transform[5]);var h=(it.height||10)*sc,w=(it.width||it.str.length*5)*sc;labels.push({t:it.str.trim(),x:p[0],y:p[1]-h,w:w,h:h});});
     var need=txt.replace(/\s+/g,'').length<40&&i<=4;
     return need?(ocrPages++,ocrCanvas(cv,onp).then(function(o){return {txt:o.text,labels:o.labels};})):{txt:txt,labels:labels};
    }).then(function(r){
     texts.push(r.txt);var labels=heads.concat(r.labels);var rc=readChart(cv,labels),mb=markedBand(cv,r.labels);if(mb)rc.band=mb;mergeChart(chart,rc);
     var hs=labels.filter(function(l){return /^(people|process|business\s*environment)\s*:/i.test(l.t);});if(hs.length){heads=[{t:hs[hs.length-1].t,x:0,y:-1,w:0,h:0}];}
     cv.width=cv.height=0;
    });});})(i);
   return chain.then(function(){return {text:texts.join('\n'),chart:chart,how:ocrPages?'pdf-ocr':'pdf'};});
  });
 }
 function enlarge(src,w,h){var k=Math.min(4,Math.max(1,2400/Math.max(w,1))),cv=document.createElement('canvas');cv.width=Math.round(w*k);cv.height=Math.round(h*k);var cx=cv.getContext('2d');cx.imageSmoothingQuality='high';cx.drawImage(src,0,0,cv.width,cv.height);return cv;}
 function imageRead(file,onp){return createImageBitmap(file).then(function(bmp){var cv=enlarge(bmp,bmp.width,bmp.height);return ocrCanvas(cv,onp).then(function(o){return {text:o.text,chart:readChart(cv,o.labels),how:'image'};});});}
 function read(file,onp){
  var n=(file.name||'').toLowerCase();
  if(/pdf/.test(file.type)||/\.pdf$/.test(n))return pdfRead(file,onp);
  if(/^image\//.test(file.type)||/\.(png|jpe?g|webp|gif|bmp)$/.test(n))return imageRead(file,onp);
  return file.text().then(function(t){return {text:htmlToText(t),chart:{domains:{},tasks:{}},how:'text'};});
 }
 function htmlToText(t){if(!/<html|<body|<div|<td|<table/i.test(t))return t;return t.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi,' ').replace(/<\/(td|th)>/gi,' \t ').replace(/<\/(tr|p|div|li|h\d)>|<br\s*\/?>/gi,'\n').replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&#?\w+;/g,' ');}
 /* ---------- parsing ---------- */
 var BAND_WORDS=[[/above\s*target|exceeds?\s*target|\bproficient\b(?!\s*\))/i,'Above Target'],[/below\s*target|below\s*proficient/i,'Below Target'],[/needs?\s*improvement|\bneeds?\s*work\b/i,'Needs Improvement'],[/moderately\s*proficient|\bon\s*target\b|\btarget\b/i,'Target']];
 function bandIn(s){var hits=[];BAND_WORDS.forEach(function(b){var m=s.match(b[0]);if(m)hits.push({i:m.index,b:b[1]});});hits.sort(function(a,b){return a.i-b.i;});return hits.length?hits[0].b:'';}
 var DOM_RE={people:/\bpeople\b/gi,process:/\bprocess\b(?!es|ing)/gi,be:/business\s*environment|bus(?:iness)?\.?\s*env(?:ironment)?\.?/gi};
 var STOP=/\bpeople\b|\bprocess\b(?!es|ing)|business\s*environment|\boverall\b|\btotal\b/i;
 function num(s){return parseFloat(String(s).replace(',','.'));}
 function parse(raw,fname){
  var src=String(raw||'').replace(/\u00a0/g,' ').replace(/[–—]/g,'-').replace(/\r/g,'');
  var t=src.replace(/[|\t]+/g,' ').replace(/\s+/g,' ');
  var d={source:'',kind:'mock',date:'',pct:'',correct:'',total:'',result:'',band:'',domains:{people:{},process:{},be:{}},tasks:{},found:0};
  var found=0;
  Object.keys(DOM_RE).forEach(function(k){
   var re=DOM_RE[k],m,cands=[];re.lastIndex=0;
   while((m=re.exec(t))){
    var win=t.slice(m.index+m[0].length,m.index+m[0].length+140),stop=win.search(STOP);if(stop>0)win=win.slice(0,stop);
    var c={band:bandIn(win)};
    var fr=win.match(/\b(\d{1,3})\s*(?:\/|out\s*of|of)\s*(\d{1,3})\b/i);
    var pcts=[];win.replace(/(\d{1,3}(?:[.,]\d+)?)\s*%/g,function(_,p){pcts.push(num(p));return _;});
    var pp=pcts.filter(function(p){return p<=100&&WEIGHTS[k].indexOf(Math.round(p))<0;});
    if(!pp.length&&pcts.length>1)pp=pcts.slice(1);
    if(fr&&+fr[2]>=3&&+fr[2]<=200&&+fr[1]<=+fr[2]){c.pct=Math.round(+fr[1]/+fr[2]*100);c.c=+fr[1];c.n=+fr[2];}
    else if(pp.length)c.pct=Math.round(pp[0]);
    else{var two=win.match(/^\s*[:\-|]?\s*(\d{1,3})\s+(\d{1,3})\b/);if(two&&+two[2]>=3&&+two[1]<=+two[2]&&+two[2]<=200){c.pct=Math.round(+two[1]/+two[2]*100);c.c=+two[1];c.n=+two[2];}}
    if(c.band||c.pct!=null)cands.push(c);
   }
   /* prefer a candidate with a score; a band alone is fine for PMI's report */
   var pick=cands.filter(function(c){return c.pct!=null;})[0]||cands[0];
   if(pick){if(pick.band)d.domains[k].band=pick.band;if(pick.pct!=null)d.domains[k].pct=pick.pct;if(pick.n){d.domains[k].correct=pick.c;d.domains[k].total=pick.n;}found++;}
  });
  /* overall score */
  /* skip numbers that describe the pass mark, not the result */
  var notPass=function(m){var after=t.slice(m.index+m[0].length,m.index+m[0].length+30);return !/^\s*(?:correct\s*)?(?:is\s*)?(?:required|needed|to\s*pass|passing|pass\s*mark|minimum)/i.test(after)&&!/(?:passing|pass\s*mark|minimum|required|target)\s*(?:score)?\s*(?:of|is|:)?\s*$/i.test(t.slice(Math.max(0,m.index-30),m.index));};
  var first=function(re){var g=new RegExp(re.source,'gi'),m;while((m=g.exec(t))){if(notPass(m))return m;}return null;};
  var strong=[/(?:overall|total|final|your)\s*(?:exam\s*)?(?:score|result|performance|percentage|grade|mark)\s*(?:is|was|=|:|-)?\s*(\d{1,3}(?:[.,]\d+)?)\s*%/i,/you\s*(?:scored|got|achieved)\s*(?:a\s*)?(\d{1,3}(?:[.,]\d+)?)\s*%/i,/(?:score|result|percentage|grade)\s*(?:of|:|=|-)?\s*(\d{1,3}(?:[.,]\d+)?)\s*%/i];
  for(var i=0;i<strong.length;i++){var om=first(strong[i]);if(om&&num(om[1])<=100){d.pct=Math.round(num(om[1]));break;}}
  var lab=function(words){return first(new RegExp('(?:'+words+')\\s*[:=]\\s*(\\d{1,3})\\b','i'))||first(new RegExp('\\b(\\d{1,3})\\s*(?:'+words+')\\b','i'))||first(new RegExp('(?:'+words+')\\s+(\\d{1,3})\\b','i'));};
  var cm=lab('correct answers|answered correctly|questions correct|correct|right');
  var wm=lab('incorrect answers|incorrect|wrong|missed');
  var tm=first(/(?:total\s*(?:questions|items)|questions\s*(?:attempted|answered|total)|number\s*of\s*questions)\s*[:=]?\s*(\d{2,3})\b/i);
  var fr2=first(/(?:score|scored|got|correct|result|total)[^%\d]{0,25}\b(\d{1,3})\s*(?:\/|out\s*of|of)\s*(\d{2,3})\b/i)||first(/\b(\d{1,3})\s*(?:\/|out\s*of|of)\s*(\d{2,3})\s*(?:questions|correct|points|answered)/i);
  if(fr2&&+fr2[2]>=10&&+fr2[1]<=+fr2[2]){d.correct=+fr2[1];d.total=+fr2[2];}
  else if(cm&&wm&&(+cm[1])+(+wm[1])>=10){d.correct=+cm[1];d.total=+cm[1]+(+wm[1]);}
  else if(cm&&tm&&+cm[1]<=+tm[1]){d.correct=+cm[1];d.total=+tm[1];}
  if(d.pct===''&&!d.total){var weak=first(/(\d{1,3}(?:[.,]\d+)?)\s*%\s*(?:correct|overall|score)/i);if(weak&&num(weak[1])<=100)d.pct=Math.round(num(weak[1]));}
  if(d.total&&d.pct==='')d.pct=Math.round(d.correct/d.total*100);
  if(d.pct===''){var dp=['people','process','be'].filter(function(k){return d.domains[k].pct!=null;});
   var dc=['people','process','be'].filter(function(k){return d.domains[k].total;});
   if(dc.length===3){var c3=dc.reduce(function(a,k){return a+d.domains[k].correct;},0),n3=dc.reduce(function(a,k){return a+d.domains[k].total;},0);d.pct=Math.round(c3/n3*100);d.pctFromDomains=true;}}
  var ob=t.match(/overall[^.]{0,80}?(above\s*target|below\s*target|needs?\s*improvement|moderately\s*proficient|below\s*proficient|target|proficient)/i);if(ob)d.band=bandIn(ob[1]);
  if(/\bPASS(ED)?\b|congratulations/i.test(t)&&!/\bFAIL/i.test(t))d.result='pass';else if(/\bFAIL(ED)?\b|did not pass/i.test(t))d.result='fail';
  var isPMI=(/project management institute|\bPMI\b/i.test(t)&&/\bPMP\b|project management professional/i.test(t))||(/exam analysis/i.test(t)&&/overall performance/i.test(t));
  if(isPMI&&(/ccrs\.pmi\.org|exam analysis|overall performance|exam breakdown/i.test(t)||((d.result||found)&&!/mock exam|practice exam|simulat|quiz/i.test(t)))){d.kind='official';d.source='PMI — PMP exam';}
  var srcs=[['PrepCast','PM PrepCast'],['Prepcore','Prepcore'],['Study Hall','PMI Study Hall'],['TIA','TIA Education'],['Ramdayal','TIA Education'],['Pocket Prep','Pocket Prep'],['McLachlan','David McLachlan'],['Udemy','Udemy'],['Simplilearn','Simplilearn'],['PMTraining','PMTraining'],['Brain Sensei','Brain Sensei'],['Talent Triangle','Talent Triangle'],['Coursera','Coursera'],['Velociteach','Velociteach'],['RMC','RMC Learning'],['Master of Project','Master of Project Academy'],['Exam Simulator','Exam simulator']];
  if(!d.source)srcs.some(function(s){if(t.toLowerCase().indexOf(s[0].toLowerCase())>=0){d.source=s[1];return true;}return false;});
  if(!d.source&&fname)d.source=String(fname).replace(/\.[a-z0-9]+$/i,'').replace(/[_-]+/g,' ').slice(0,40);
  var dm=t.match(/\b(\d{4}-\d{2}-\d{2})\b/)||t.match(/\b((?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{1,2},?\s+\d{4})\b/i)||t.match(/\b(\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{4})\b/i)||t.match(/\b(\d{1,2}\/\d{1,2}\/\d{2,4})\b/);
  if(dm){var dt=new Date(dm[1]);if(!isNaN(dt))d.date=dt.getFullYear()+'-'+('0'+(dt.getMonth()+1)).slice(-2)+'-'+('0'+dt.getDate()).slice(-2);}
  if(d.kind==='official'){['people','process','be'].forEach(function(k){delete d.domains[k].pct;});d.pct='';d.correct='';d.total='';}
  d.found=found+(d.pct!==''?1:0)+(d.result?1:0);
  return d;
 }
 /* merge what the chart showed into a parsed result */
 function withChart(d,ch,maxTask){ch=ch||{domains:{},tasks:{}};var nT=0;if(ch.band&&!d.band){d.band=ch.band;d.found++;}
  ['people','process','be'].forEach(function(k){if(ch.domains[k]&&!d.domains[k].band){d.domains[k].band=ch.domains[k];d.found++;}});
  Object.keys(ch.tasks).forEach(function(id){var p=id.split(':');if(!maxTask||+p[1]<=maxTask(p[0])){d.tasks[id]=ch.tasks[id];nT++;}});if(nT)d.found++;return d;}
 return {config:config,read:read,parse:parse,withChart:withChart,markedBand:markedBand,readChart:readChart,htmlToText:htmlToText};
})();
