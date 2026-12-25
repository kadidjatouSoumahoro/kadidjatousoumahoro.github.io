(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.Retail=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const products=[
 ['Bougie parfumée','Maison',2600,1120],['Vase grès','Maison',3900,2070],['Tasse céramique','Maison',1900,810],
 ['Sac coton','Accessoires',2900,1240],['Pochette','Accessoires',2200,880],['Bijou fantaisie','Accessoires',3400,1590],
 ['Carnet relié','Papeterie',1600,650],['Affiche illustrée','Papeterie',2400,940],['Carte illustrée','Papeterie',500,205],
 ['Savon artisanal','Bien-être',900,350],['Crème mains','Bien-être',1800,1020],['Coffret bien-être','Bien-être',4500,2590]
];
const months=['2026-06','2026-07','2026-08','2026-09','2026-10','2026-11']; 
function generateTransactions(){
 let state=151125, out=[],idx=0;
 const rand=()=>((state=(state*1664525+1013904223)>>>0)/4294967296);
 for(let m=0;m<months.length;m++){
   const n=[73,84,66,95,113,139][m];
   for(let i=0;i<n;i++){
     const p=products[Math.floor(rand()*products.length)],channel=rand()<(0.39+m*0.025)?'En ligne':'Boutique';
     const qty=1+(rand()<0.25?1:0)+(rand()<0.09?1:0);
     const discount=rand()<0.18?(m===5?0.20:0.1):0;
     const revenue=Math.round(p[2]*qty*(1-discount)),cost=p[3]*qty;
     out.push({id:'V'+String(++idx).padStart(4,'0'),date:months[m]+'-'+String(1+Math.floor(rand()*28)).padStart(2,'0'),month:months[m],channel,product:p[0],category:p[1],qty,revenue,cost});
   }
 }
 return out.sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id));
}
function aggregate(rows){
 const revenue=rows.reduce((s,x)=>s+x.revenue,0),cost=rows.reduce((s,x)=>s+x.cost,0),qty=rows.reduce((s,x)=>s+x.qty,0);
 return {revenue,cost,margin:revenue-cost,orders:rows.length,qty,avg:rows.length?revenue/rows.length:0,rate:revenue?(revenue-cost)/revenue:null};
}
function filter(rows,{month='all',channel='all',category='all'}={}){return rows.filter(r=>(month==='all'||r.month===month)&&(channel==='all'||r.channel===channel)&&(category==='all'||r.category===category));}
function groups(rows,key){const result={};for(const row of rows)(result[row[key]]??=[]).push(row);return Object.entries(result).map(([name,data])=>({name,...aggregate(data)}));}
function toCSV(rows){const esc=s=>'"'+String(s).replaceAll('"','""')+'"';const header=['id_vente','date','canal','produit','categorie','quantite','chiffre_affaires_ht_eur','cout_achat_eur','marge_brute_eur'];return '\uFEFF'+[header.join(';'),...rows.map(r=>[r.id,r.date,esc(r.channel),esc(r.product),esc(r.category),r.qty,(r.revenue/100).toFixed(2).replace('.',','),(r.cost/100).toFixed(2).replace('.',','),((r.revenue-r.cost)/100).toFixed(2).replace('.',',')].join(';'))].join('\r\n');}
return {generateTransactions,aggregate,filter,groups,toCSV,months};
});
