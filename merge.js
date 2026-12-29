function combine(out,remote){
 if(remote.format!==2||!remote.records)throw Error('Format distant incompatible')
 for(let [id,fields] of Object.entries(remote.records)){
  if(!/^[LT][\w.-]{1,120}$/.test(id))throw Error('Identifiant invalide')
  let keys=id[0]==='L'?{alive:'boolean',name:'string'}:{alive:'boolean',parent:'string',text:'string',done:'boolean',pos:'number'}
  let extra=id[0]==='L'?['icon','tint','order','rules','kind','archived19']:['note','due','aisle','priority','tags19','rule','anchor','lead','sound',...Object.keys(fields).filter(k=>/^att_[a-f0-9]{32}$/.test(k)||/^(?:sn_|sub_)[\w.-]{1,120}$/.test(k))]
  for(let k of extra)if(fields[k])keys[k]='string'
  let row=out[id]??={}
  for(let [k,type] of Object.entries(keys)){
   let a=fields[k],b=row[k]
   if(!Array.isArray(a)||!Number.isSafeInteger(a[0])||a[0]>Date.now()+86400000||typeof a[1]!=='string'||typeof a[2]!==type)throw Error('Fichier distant invalide')
   if(!b||a[0]>b[0]||a[0]===b[0]&&a[1]>b[1])row[k]=a
  }
 }
}

const colors=['#11594e','#364780','#78426c','#914123','#295976','#47532a'],icons=['🛒','🏡','📚','🗓️','💼','⭐','🎯','🧰','✈️','📝','🌱','🍽️']
function hue(l){return colors.includes(l.tint)?l.tint:colors[0]}
function icon(l){return icons.includes(l.icon)?l.icon:({'Courses':'🛒','École':'📚','Maison':'🏡'}[l.name]||'📝')}
