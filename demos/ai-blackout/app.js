'use strict';
const $=id=>document.getElementById(id);
const model=window.Blackout;
let processes=model.defaults(),result,improved,opts,selected='data',tab='dashboard';
const pct=v=>new Intl.NumberFormat('fr-FR',{style:'percent',maximumFractionDigits:0}).format(v);
const money=v=>new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR',maximumFractionDigits:0}).format(v);
const hours=v=>v<0?'Non atteint':v+' h';
const esc=v=>String(v).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const name=id=>processes.find(p=>p.id===id)?.name||id;
const presetNames={all:'Blackout total',cloud:'Défaillance IA cloud',internal:'Panne IA interne',automation:'Arrêt des agents d’automatisation',custom:'Scénario personnalisé',normal:'Situation nominale'};
const providerName=id=>model.providers.find(p=>p.id===id)?.name||id;
function tabTo(id){
 tab=id;document.querySelectorAll('.view').forEach(v=>v.hidden=v.id!==id);
 document.querySelectorAll('.nav').forEach(e=>{e.classList.toggle('active',e.dataset.tab===id);e.setAttribute('aria-current',e.dataset.tab===id?'page':'false')});
 if(id==='dashboard')requestAnimationFrame(drawChart);
 if(id==='inventory')renderInventory();
 window.scrollTo({top:0,behavior:'smooth'});
}
document.querySelectorAll('[data-tab]').forEach(x=>x.addEventListener('click',()=>tabTo(x.dataset.tab)));
document.querySelectorAll('[data-go]').forEach(x=>x.addEventListener('click',()=>tabTo(x.dataset.go)));
document.querySelector('.brand').addEventListener('click',e=>{e.preventDefault();tabTo('dashboard')});
function reflectInputs(){ $('durationOut').textContent=hours(+$('duration').value);$('rampOut').textContent=hours(+$('ramp').value)}
function setPreset(p){
 $('preset').value=p;
 if(p!=='custom'){
 document.querySelectorAll('#providers input').forEach(c=>c.checked=p==='all'||p===c.value);
 if(p==='normal')$('duration').value=0;
 else if(+$('duration').value===0)$('duration').value=24;
 }
 reflectInputs();
}
$('preset').addEventListener('change',()=>setPreset($('preset').value));
document.querySelectorAll('#providers input').forEach(c=>c.addEventListener('change',()=>$('preset').value='custom'));
['duration','ramp'].forEach(id=>$(id).addEventListener('input',reflectInputs));
$('resetScenario').addEventListener('click',()=>{setPreset('all');$('duration').value=24;$('ramp').value=4;$('compare').checked=true;reflectInputs();run()});
$('run').addEventListener('click',run);
$('hour').addEventListener('input',()=>{renderNetwork();drawChart()});
function run(){
 opts={duration:+$('duration').value,ramp:+$('ramp').value,failed:[...document.querySelectorAll('#providers input:checked')].map(e=>e.value)};
 result=model.simulate(processes,opts);improved=$('compare').checked?model.simulate(processes,{...opts,mitigated:true}):null;
 $('scenarioTitle').textContent=opts.failed.length===0||opts.duration===0?'Situation nominale':presetNames[$('preset').value];
 $('scenarioMeta').textContent=opts.duration+' h de panne · '+opts.ramp+' h de reprise · '+result.affected+' / '+processes.length+' processus affectés';
 $('kpiCapacity').textContent=pct(result.minCapacity);$('kpiCapacity').className=result.minCapacity<.7?'warm':'teal';
 $('kpiLoss').textContent=money(result.totalLoss);
 $('kpiBreach').textContent=result.breached+' / '+processes.length;$('kpiBreach').className=result.breached?'warm':'teal';
 $('kpiRecovery').textContent=hours(result.recoveryHour);
 $('lossSub').textContent='Coût d’impact fictif cumulé';
 $('hour').max=result.horizon-1;$('hour').value=0;$('horizonLabel').textContent='H+'+(result.horizon-1);
 $('compareLegend').hidden=!improved;
 $('chart').setAttribute('aria-label','Capacité minimale '+pct(result.minCapacity)+', retour à la normale '+hours(result.recoveryHour)+'.');
 const cascade=result.totalLoss?result.totalCascade/result.totalLoss:0;
 $('cascadeValue').textContent=pct(cascade);$('directBar').style.width=result.totalLoss?pct(1-cascade):'0%';$('cascadeBar').style.width=result.totalLoss?pct(cascade):'0%';
 $('directLabel').textContent=money(result.totalLoss-result.totalCascade);$('cascadeLabel').textContent=money(result.totalCascade);
 const domino=result.rows.filter(p=>p.cascadeLoss>1e-8).sort((a,b)=>b.cascadeLoss-a.cascadeLoss)[0];
 $('cascadeText').textContent=domino?domino.name+' est le processus subissant le plus de pertes liées à des dépendances amont.':'Aucune perte indirecte dans ce scénario.';
 $('mitigationCard').hidden=!improved;
 if(improved){$('savingsValue').textContent=money(Math.max(0,result.totalLoss-improved.totalLoss));$('baseLoss').textContent=money(result.totalLoss);$('mitigatedLoss').textContent=money(improved.totalLoss);$('mitigationText').textContent='Pertes théoriquement évitées ; '+(result.breached-improved.breached)+' dépassement(s) de tolérance évité(s). Ne constitue pas un ROI.'}
 renderNetwork();renderImpact();renderRecommendations();drawChart();
}
function renderNetwork(){
 const t=+$('hour').value;const point=result.timeline[t];$('hourOut').textContent='H+'+t;$('networkTime').textContent='H+'+t;
 $('network').innerHTML=result.rows.map(p=>{
 const cap=point.caps[p.id],cascade=cap<p.ownSeries[t]-1e-9,below=cap<p.threshold-1e-9;
 const upstream=p.deps.filter(d=>d.strength>0).map(d=>name(d.id)).join(' · ');
 return '<button class="node '+(below?'warning ':'')+(cascade?'cascade ':'')+(selected===p.id?'selected':'')+'" data-node="'+esc(p.id)+'" aria-pressed="'+(selected===p.id)+'"><small>'+esc(p.dept)+(cascade?' · Cascade':'')+'</small><strong>'+esc(p.name)+'</strong><span class="node-val">'+pct(cap)+'</span><span class="node-links">'+(upstream?'Amont : '+esc(upstream):'Aucune dépendance amont')+'</span></button>'
 }).join('');
 document.querySelectorAll('[data-node]').forEach(b=>b.addEventListener('click',()=>{selected=b.dataset.node;renderNetwork()}));
 const p=result.rows.find(x=>x.id===selected)||result.rows[0],cap=point.caps[p.id],own=p.ownSeries[t];
 const causes=p.deps.filter(d=>1-d.strength*(1-point.caps[d.id])<own-1e-9).map(d=>name(d.id));
 $('detail').innerHTML='<h3>'+esc(p.name)+'</h3><p>'+esc(p.desc)+' · '+esc(providerName(p.provider))+'</p><div class="detail-grid"><div><span>Capacité propre</span><strong>'+pct(own)+'</strong></div><div><span>Capacité effective</span><strong>'+pct(cap)+'</strong></div><div><span>Déficit dû aux dépendances</span><strong>'+Math.round(Math.max(0,own-cap)*100)+' points</strong></div></div><p>'+(causes.length?'Limiteurs amont : '+esc(causes.join(', '))+'.':'Pas de limitation amont à cette heure.')+' Seuil métier : '+pct(p.threshold)+'.</p>';
}
function renderImpact(){
 $('impactRows').innerHTML=[...result.rows].sort((a,b)=>b.loss-a.loss).map(p=>'<tr><td>'+esc(p.name)+'<small>'+(p.direct?'Exposition directe':p.cascadeLoss>0?'Exposition indirecte':'Non exposé')+'</small></td><td>'+pct(p.min)+'</td><td>'+pct(p.threshold)+'</td><td>'+hours(p.maxBelow)+'</td><td>'+hours(p.tolerance)+'</td><td>'+money(p.loss)+'</td><td><span class="state '+(p.breach?'breach':p.maxBelow?'warning':'')+'">'+(p.breach?'Dépassée':p.maxBelow?'Dégradé':'Conforme')+'</span></td></tr>').join('');
}
function renderRecommendations(){
 const recs=model.recommendations(processes,opts,result).filter(r=>r.savings>1e-6||r.breachesAvoided>0).slice(0,3);
 $('recommendations').innerHTML=recs.length?recs.map(r=>'<article class="rec"><h3>'+esc(r.name)+'</h3><strong>'+money(r.savings)+'</strong><div class="rec-label">Pertes évitables estimées</div><p>Secours : '+pct(r.manual)+' · Activation : '+hours(r.delay)+'</p><p>'+r.breachesAvoided+' dépassement(s) de tolérance évité(s)</p></article>').join(''):'<p>Aucune action de renforcement ne réduit les pertes dans le scénario courant.</p>';
}
function renderInventory(){
 const fields=[['ai',100,100],['manual',100,100],['delay',1,168],['threshold',100,100],['tolerance',1,240],['cost',1,100000000],['weight',1,10000]];
 $('inventoryRows').innerHTML=processes.map(p=>'<tr><td>'+esc(p.name)+'<small>'+esc(p.dept)+'</small><select data-provider="'+esc(p.id)+'" aria-label="Fournisseur IA '+esc(p.name)+'">'+model.providers.map(prov=>'<option value="'+prov.id+'" '+(prov.id===p.provider?'selected':'')+'>'+esc(prov.name)+'</option>').join('')+'</select></td>'+fields.map(([key,factor,max])=>'<td><input aria-label="'+esc(p.name+' '+key)+'" data-p="'+esc(p.id)+'" data-field="'+key+'" data-factor="'+factor+'" type="number" min="0" max="'+max+'" step="'+(factor===100?'1':'1')+'" value="'+Math.round(p[key]*factor)+'"></td>').join('')+'</tr>').join('');
 $('dependencyInputs').innerHTML=processes.flatMap(p=>p.deps.map(d=>'<div class="dep-edit"><label for="dep-'+esc(p.id)+'-'+esc(d.id)+'">'+esc(name(d.id))+' <span>vers '+esc(p.name)+'</span></label><div><input id="dep-'+esc(p.id)+'-'+esc(d.id)+'" data-dep-to="'+esc(p.id)+'" data-dep-from="'+esc(d.id)+'" type="number" min="0" max="100" step="1" value="'+Math.round(d.strength*100)+'"> %</div></div>')).join('');
}
$('saveInventory').addEventListener('click',()=>{
 const next=JSON.parse(JSON.stringify(processes));
 try{
 for(const el of document.querySelectorAll('#inventory input[type=number]'))if(!el.checkValidity()||el.value==='')throw Error('Chaque valeur doit respecter les bornes indiquées.');
 document.querySelectorAll('[data-p]').forEach(el=>{next.find(p=>p.id===el.dataset.p)[el.dataset.field]=+el.value/+el.dataset.factor});
 document.querySelectorAll('[data-provider]').forEach(el=>{next.find(p=>p.id===el.dataset.provider).provider=el.value});
 document.querySelectorAll('[data-dep-to]').forEach(el=>{next.find(p=>p.id===el.dataset.depTo).deps.find(d=>d.id===el.dataset.depFrom).strength=+el.value/100});
 model.validate(next);processes=next;$('inventoryMsg').hidden=true;run();tabTo('dashboard');
 }catch(e){$('inventoryMsg').hidden=false;$('inventoryMsg').textContent=e.message}
});
$('resetInventory').addEventListener('click',()=>{processes=model.defaults();renderInventory();run();$('inventoryMsg').hidden=false;$('inventoryMsg').textContent='Les hypothèses fictives initiales ont été restaurées.'});
function drawChart(){
 if(!result||tab!=='dashboard')return; const canvas=$('chart'),rect=canvas.getBoundingClientRect();if(rect.width<40||rect.height<40)return;
 const dpr=window.devicePixelRatio||1;canvas.width=Math.round(rect.width*dpr);canvas.height=Math.round(rect.height*dpr);
 const ctx=canvas.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);
 const w=rect.width,h=rect.height,pad={l:46,r:14,t:14,b:32};const pw=w-pad.l-pad.r,ph=h-pad.t-pad.b;
 const xx=t=>pad.l+t/(result.horizon-1||1)*pw,yy=v=>pad.t+(1-v)*ph;
 ctx.clearRect(0,0,w,h);ctx.font='12px system-ui';ctx.lineWidth=1;ctx.textBaseline='middle';
 if(result.failed.length&&result.duration){ctx.fillStyle='rgba(255,154,90,.105)';ctx.fillRect(pad.l,pad.t,Math.max(0,xx(Math.min(result.duration,result.horizon-1))-pad.l),ph)}
 for(let i=0;i<=4;i++){const y=yy(i/4);ctx.strokeStyle='#2d3e50';ctx.beginPath();ctx.moveTo(pad.l,y);ctx.lineTo(w-pad.r,y);ctx.stroke();ctx.fillStyle='#a5b5c5';ctx.textAlign='right';ctx.fillText(Math.round(i*25)+' %',pad.l-8,y)}
 const n=w>580?6:4;for(let i=0;i<=n;i++){const t=Math.round(i*(result.horizon-1)/n);ctx.textAlign='center';ctx.textBaseline='top';ctx.fillStyle='#a5b5c5';ctx.fillText('H+'+t,xx(t),h-pad.b+10)}
 function line(series,color){ctx.strokeStyle=color;ctx.lineWidth=2.8;ctx.lineJoin='round';ctx.beginPath();series.forEach((v,i)=>{if(!i)ctx.moveTo(xx(i),yy(v.capacity));else{ctx.lineTo(xx(i),yy(series[i-1].capacity));ctx.lineTo(xx(i),yy(v.capacity))}});ctx.stroke()}
 line(result.timeline,'#ffb273');if(improved)line(improved.timeline,'#53dcc0');
 const t=+$('hour').value,point=result.timeline[t];ctx.strokeStyle='#d3e0eb';ctx.lineWidth=1;ctx.setLineDash([4,4]);ctx.beginPath();ctx.moveTo(xx(t),pad.t);ctx.lineTo(xx(t),pad.t+ph);ctx.stroke();ctx.setLineDash([]);
 ctx.beginPath();ctx.fillStyle='#ffb273';ctx.arc(xx(t),yy(point.capacity),4.5,0,Math.PI*2);ctx.fill();
 if(improved){ctx.beginPath();ctx.fillStyle='#53dcc0';ctx.arc(xx(t),yy(improved.timeline[t].capacity),4.5,0,Math.PI*2);ctx.fill()}
}
new ResizeObserver(drawChart).observe($('chart').parentElement);
$('chart').addEventListener('pointerdown',e=>{if(!result)return;const rect=$('chart').getBoundingClientRect(),t=Math.round((e.clientX-rect.left-46)/(rect.width-60)*(result.horizon-1));$('hour').value=Math.max(0,Math.min(result.horizon-1,t));renderNetwork();drawChart()});
$('export').addEventListener('click',()=>{
 const rows=[['Données','Scénario','Durée panne h','Reprise h','Fournisseurs indisponibles','Heure','Processus','Fournisseur','Capacité propre %','Capacité effective %','Perte EUR','Perte cascade EUR','Seuil %','Tolérance h','Dépassement du processus sur la simulation','Part IA %','Fraction secours %','Délai secours h','Coût complet EUR/h','Poids','Dépendances amont et intensité']];
 const dec=(v,d=2)=>Number(v).toFixed(d).replace('.',',');
 for(const r of [result,...(improved?[improved]:[])])for(const point of r.timeline)for(const p of r.rows){
 const t=point.hour,c=point.caps[p.id],own=p.ownSeries[t];rows.push(['Fictives',r.mitigated?'Secours renforcés':'Actuel',opts.duration,opts.ramp,opts.failed.map(providerName).join(', '),t,p.name,providerName(p.provider),dec(100*own,4),dec(100*c,4),dec((1-c)*p.cost),dec((own-c)*p.cost),dec(100*p.threshold),p.tolerance,p.breach?'Oui':'Non',dec(p.ai*100),dec(100*(r.mitigated?Math.min(1,p.manual+.25):p.manual)),r.mitigated?Math.floor(p.delay/2):p.delay,p.cost,p.weight,p.deps.map(d=>name(d.id)+' : '+pct(d.strength)).join(' | ')])}
 const enc=v=>'"'+String(v).replace(/"/g,'""')+'"';const blob=new Blob(['\ufeff'+rows.map(row=>row.map(enc).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='AI_Blackout_simulation.csv';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000)
});
reflectInputs();run();renderInventory();
