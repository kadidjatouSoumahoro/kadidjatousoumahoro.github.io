/* AI Blackout — deterministic business continuity simulation, v1.0.
   All default inputs are synthetic. Units: hours, fractions, euros. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.Blackout=api})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const providers=[{id:'cloud',name:'IA cloud externe'},{id:'internal',name:'IA interne'},{id:'automation',name:'Agents d’automatisation'}];
const sample=[
{id:'data',name:'Traitement des données',dept:'Data & IT',provider:'cloud',ai:0.80,manual:0.30,delay:5,threshold:0.60,tolerance:4,cost:1200,weight:12,deps:[],desc:'Préparation, contrôle et enrichissement des données métier.'},
{id:'sales',name:'Qualification commerciale',dept:'Commercial',provider:'cloud',ai:0.65,manual:0.50,delay:3,threshold:0.55,tolerance:8,cost:850,weight:9,deps:[{id:'data',strength:0.35}],desc:'Qualification des prospects, préparation des offres.'},
{id:'fraud',name:'Contrôle des transactions',dept:'Risques',provider:'internal',ai:0.75,manual:0.25,delay:6,threshold:0.70,tolerance:3,cost:1900,weight:15,deps:[{id:'data',strength:0.65}],desc:'Analyse des transactions et escalade des anomalies.'},
{id:'support',name:'Support client',dept:'Service client',provider:'cloud',ai:0.85,manual:0.35,delay:4,threshold:0.55,tolerance:6,cost:650,weight:14,deps:[{id:'data',strength:0.20}],desc:'Tri des demandes et réponse aux clients.'},
{id:'orders',name:'Traitement des commandes',dept:'Opérations',provider:'automation',ai:0.50,manual:0.60,delay:2,threshold:0.75,tolerance:5,cost:1500,weight:18,deps:[{id:'sales',strength:0.30},{id:'fraud',strength:0.85}],desc:'Validation et transmission des commandes.'},
{id:'finance',name:'Facturation & comptabilité',dept:'Finance',provider:'automation',ai:0.55,manual:0.45,delay:8,threshold:0.65,tolerance:12,cost:950,weight:12,deps:[{id:'orders',strength:0.75}],desc:'Facturation, rapprochement et suivi des écritures.'},
{id:'delivery',name:'Livraison & logistique',dept:'Opérations',provider:'internal',ai:0.30,manual:0.65,delay:3,threshold:0.80,tolerance:6,cost:1400,weight:13,deps:[{id:'orders',strength:0.90}],desc:'Planification et coordination des expéditions.'},
{id:'report',name:'Reporting & pilotage',dept:'Direction',provider:'cloud',ai:0.60,manual:0.40,delay:6,threshold:0.50,tolerance:24,cost:350,weight:7,deps:[{id:'finance',strength:0.55},{id:'delivery',strength:0.40},{id:'support',strength:0.25}],desc:'Consolidation des indicateurs de décision.'}
];
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
function defaults(){return JSON.parse(JSON.stringify(sample))}
function validate(processes){
 if(!Array.isArray(processes)||!processes.length||processes.length>50)throw Error('Il faut entre 1 et 50 processus.');
 const seen=new Set(), ids=new Set(processes.map(p=>p.id));
 if(ids.size!==processes.length)throw Error('Identifiants de processus dupliqués.');
 for(const p of processes){
 if(typeof p.id!=='string'||!p.id||!p.name||!providers.some(v=>v.id===p.provider))throw Error('Processus incomplet ou fournisseur inconnu.');
 for(const k of ['ai','manual','threshold'])if(!Number.isFinite(p[k])||p[k]<0||p[k]>1)throw Error(p.name+': '+k+' doit être compris entre 0 et 100 %.');
 for(const k of ['delay','tolerance','cost','weight'])if(!Number.isFinite(p[k])||p[k]<0)throw Error(p.name+': valeur négative ou invalide.');
 if(!Array.isArray(p.deps))throw Error('Dépendances invalides.');
 const depIds=new Set();
 for(const d of p.deps){if(!seen.has(d.id)||depIds.has(d.id)||!Number.isFinite(d.strength)||d.strength<0||d.strength>1)throw Error('Dépendance invalide, dupliquée ou cycle : '+p.name);depIds.add(d.id)}
 seen.add(p.id);
 }
 if(processes.every(p=>p.weight===0))throw Error('La pondération totale doit être positive.');
 return true
}
function simulate(processes,options){
 validate(processes);
 const duration=Number(options.duration), ramp=Number(options.ramp), horizon=Number(options.horizon??Math.max(48,duration+ramp+12));
 if(!Number.isInteger(duration)||duration<0||duration>168||!Number.isInteger(ramp)||ramp<0||ramp>48||!Number.isInteger(horizon)||horizon<duration+ramp||horizon>240||horizon<1)throw Error('Durée ou horizon invalide.');
 const failed=new Set(options.failed||[]);for(const id of failed)if(!providers.some(v=>v.id===id))throw Error('Fournisseur inconnu.');
 const mitigated=!!options.mitigated; 
 const stat=Object.fromEntries(processes.map(p=>[p.id,{id:p.id,loss:0,cascadeLoss:0,deficitHours:0,belowHours:0,maxBelow:0,currentBelow:0,min:1,breach:false,series:[],ownSeries:[],causes:new Set()}]));
 const timeline=[], totalWeight=processes.reduce((s,p)=>s+p.weight,0);let totalLoss=0,totalCascade=0,minCapacity=1;
 // Hourly availability: a 4-hour outage affects intervals [0,1), ... [3,4).
 // During restoration, capacity is sampled at the beginning of each hour; full availability occurs at duration + ramp.
 for(let t=0;t<horizon;t++){
  const availability={};
  providers.forEach(p=>{availability[p.id]=!duration||!failed.has(p.id)?1:t<duration?0:ramp&&t<duration+ramp?(t-duration)/ramp:1});
  const caps={}; let capacity=0,loss=0,cascade=0;
  for(const p of processes){
   const st=stat[p.id],a=availability[p.provider];
   const manual=mitigated?Math.min(1,p.manual+0.25):p.manual;
   const delay=mitigated?Math.floor(p.delay/2):p.delay;
   const fallback=t>=delay?manual:0;
   // Manual capacity replaces a fraction of the AI workload still unavailable.
   const own=1-p.ai*(1-a)*(1-fallback);
   let depCap=1;let causes=[];
   for(const d of p.deps){const limiter=1-d.strength*(1-caps[d.id]);if(limiter<own-1e-9)causes.push(d.id);depCap=Math.min(depCap,limiter)}
   const c=clamp(Math.min(own,depCap),0,1);
   caps[p.id]=c;
   const l=(1-c)*p.cost,cl=Math.max(0,own-c)*p.cost;
   st.loss+=l;st.cascadeLoss+=cl;st.deficitHours+=1-c;st.min=Math.min(st.min,c);st.series.push(c);st.ownSeries.push(own);
   if(c<p.threshold-1e-9){st.belowHours++;st.currentBelow++;st.maxBelow=Math.max(st.maxBelow,st.currentBelow)}else st.currentBelow=0;
   if(st.maxBelow>p.tolerance)st.breach=true;
   causes.forEach(x=>st.causes.add(x));
   capacity+=c*p.weight;loss+=l;cascade+=cl;
  }
  capacity/=totalWeight;totalLoss+=loss;totalCascade+=cascade;minCapacity=Math.min(minCapacity,capacity);
  timeline.push({hour:t,capacity,loss,cascade,cumulative:totalLoss,caps,availability});
 }
 const rows=processes.map(p=>({...p,...stat[p.id],causes:Array.from(stat[p.id].causes),direct:duration>0&&failed.has(p.provider)&&p.ai>0}));
 const breached=rows.filter(p=>p.breach).length, affected=rows.filter(p=>p.min<1-1e-9).length;
 const recoveryHour=timeline.findIndex((v,i)=>v.capacity>=1-1e-9&&timeline.slice(i).every(w=>w.capacity>=1-1e-9));
 return {duration,ramp,horizon,failed:[...failed],mitigated,timeline,rows,totalLoss,totalCascade,minCapacity,breached,affected,recoveryHour,average:timeline.reduce((s,v)=>s+v.capacity,0)/horizon};
}
function recommendations(processes,options,baseline){
 return processes.map(p=>{
 const changed=processes.map(q=>q.id===p.id?{...q,manual:Math.min(1,q.manual+.25),delay:Math.floor(q.delay/2)}:q);
 const result=simulate(changed,{...options,mitigated:false});
 return {id:p.id,name:p.name,savings:Math.max(0,baseline.totalLoss-result.totalLoss),breachesAvoided:baseline.breached-result.breached,manual:changed.find(q=>q.id===p.id).manual,delay:changed.find(q=>q.id===p.id).delay};
 }).sort((a,b)=>b.savings-a.savings)
}
return {providers,defaults,validate,simulate,recommendations};
});
