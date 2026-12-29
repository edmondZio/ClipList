const personal=location.hash==='#personal'
const space='cliplist-web19:'+new URL('./',location.href).pathname+(personal?'google':'')
const temporary=location.hash==='#temp'
let revision=0, queue=Promise.resolve(), pending=0, failed=false, changed=false, activeSession=false, channel
const indicator=$('storage19')
function status19(text){indicator.textContent=text}
function check19(s){
 const assert=v=>{if(!v)throw Error('Sauvegarde invalide')}
 const text=v=>typeof v==='string'
 const ids=new Set()
 function id(x){assert(text(x)&&/^[\w.-]{1,120}$/.test(x)&&!(x in Object.prototype)&&!ids.has(x));ids.add(x)}
 assert(s?.version===1&&Array.isArray(s.lists)&&s.lists.length&&Array.isArray(s.trash))
 assert(!s.prefs||typeof s.prefs==='object')
 for(const l of [...s.lists,...s.trash]){
  id(l.id);assert(text(l.name)&&Array.isArray(l.tasks))
  for(const key of ['icon','kind','tint','order','rules','group'])assert(l[key]==null||text(l[key]))
  if(l.rules){const v=JSON.parse(l.rules);assert(v&&typeof v==='object'&&Object.values(v).every(text))}
  for(const t of l.tasks){
   id(t.id);assert(Org23.valid(t.org23)&&(!t.org23||!Object.hasOwn(t.steps||{},Org23.slot)));assert(text(t.text)&&typeof t.done==='boolean')
   for(const k of ['due','rule','lead','sound','anchor','priority','aisle'])assert(t[k]==null||text(t[k]))
   for(const k of ['due','anchor'])if(t[k])assert(/^\d{4}-\d\d-\d\d(T\d\d:\d\d)?$/.test(t[k]))
   if(t.steps!=null){
    assert(typeof t.steps==='object'&&!Array.isArray(t.steps))
    for(const [key,x] of Object.entries(t.steps)){
     assert(/^[\w.-]{1,120}$/.test(key)&&!(key in Object.prototype))
     assert(x===null||Org23.valid(x?.org23)&&text(x.text)&&typeof x.done==='boolean'&&(!x.slot||text(x.slot))&&(x.due16==null||text(x.due16)&&Calendar18.valid(x.due16))&&(x.parent16==null||text(x.parent16)))
    }
   }
  }
 }
 return s
}
function error19(message){
 if(failed)return
 failed=true
 document.getElementById('issue19').textContent=message
 $('rescue19').showModal()
}
function save19(internalSave=false){
 if(!activeSession||failed)return
 changed=true
 if(temporary){status19('En mémoire · export conseillé');return}
 const snapshot=structuredClone(state())
 if(personal){snapshot.web=structuredClone(webState);if(!internalSave)planSync()}
 pending++
 status19('Enregistrement…')
 queue=queue.then(()=>failed?null:new Promise((ok,no)=>{
  const tx=db.transaction('states','readwrite'), store=tx.objectStore('states')
  const read=store.get('current')
  let conflict=false
  read.onsuccess=()=>{
   if((read.result?.rev??0)!==revision){conflict=true;tx.abort();return}
   if(read.result)store.put(read.result,'previous')
   store.put({rev:revision+1,value:snapshot},'current')
  }
  tx.onabort=()=>no(Error(conflict?'Une autre fenêtre a enregistré une version plus récente.':'Écriture impossible. Vérifie l’espace libre.'))
  tx.oncomplete=()=>{revision++;channel?.postMessage(revision);ok()}
 })).catch(e=>error19(e.message)).finally(()=>{
  pending--
  if(!pending&&!failed)status19(personal?'Copie Google enregistrée ici':'Enregistré sur cet appareil')
 })
}
async function restore19(file){
 if(personal)return alert('Restauration disponible dans les listes locales uniquement.')
 if(!file||failed)return
 try{
  if(file.size>16*1024*1024)throw Error()
  const next=check19(JSON.parse(await file.text(),(k,v)=>{
   if(['__proto__','prototype','constructor'].includes(k))throw Error()
   return v
  }))
  if(!confirm('Remplacer les listes de cette session par cette copie ?'))return
  const old=structuredClone(state())
  try{load(next);draw()}catch(e){load(old);draw();throw e}
  undoState=old;save19();closeBox()
 }catch{alert('Import refusé. Vérifie le format ClipList et la limite de 16 Mio.')}
}
async function open19(){
 if(!temporary){
  db=await new Promise((ok,no)=>{
   const r=indexedDB.open(space,1)
   r.onupgradeneeded=()=>r.result.createObjectStore('states')
   r.onerror=r.onblocked=()=>no(Error())
   r.onsuccess=()=>ok(r.result)
  })
  db.onversionchange=()=>{db.close();error19('La base a changé. Recharge après export.')}
  const row=await new Promise((ok,no)=>{
   const tx=db.transaction('states'),r=tx.objectStore('states').get('current')
   tx.oncomplete=()=>ok(r.result)
   tx.onabort=no
  })
  if(row){if(personal)webState=row.value.web;load(check19(row.value));revision=row.rev}
  if(typeof BroadcastChannel==='function'){
   channel=new BroadcastChannel(space)
   channel.onmessage=e=>{if(e.data>revision)error19('Une autre fenêtre a enregistré des changements.')}
  }
 }
 draw();activeSession=true;document.querySelector('main').hidden=false
 $('waiting19').close()
 status19(temporary?'Session temporaire · en mémoire':personal?'Espace Google personnel':'Stockage local · cet appareil')
 if(personal)personalStart()
 if(personal||temporary)$('leave19').textContent='Retour au local'
}
function blocked19(){
 $('why19').textContent='ClipList est déjà ouvert. Termine tes modifications et ferme l’autre fenêtre avant de reprendre ici.'
 $('retry19').hidden=false
}
async function begin19(){
 try{
  if(temporary||!navigator.locks)return await open19()
  await navigator.locks.request(space+':write',{ifAvailable:true},async lock=>{
   if(!lock)return blocked19()
   await open19()
   await new Promise(resolve=>window.addEventListener('pagehide',resolve,{once:true}))
  })
 }catch{
  $('why19').textContent='Ouverture impossible. Les listes enregistrées restent intactes. Vérifie le stockage du navigateur.'
  $('retry19').hidden=false
 }
}
for(const id of ['waiting19','rescue19'])$(id).oncancel=e=>e.preventDefault()
$('waiting19').showModal()
$('retry19').onclick=()=>location.reload()
$('leave19').onclick=async()=>{await queue;if(failed)return;if(personal||temporary)location.replace('./');else $('choices').showModal()}
$('copy19').onclick=backup
$('reload19').onclick=()=>{if(confirm('Abandonner la version en mémoire et relire le stockage ?')){failed=false;changed=false;location.reload()}}
window.addEventListener('beforeunload',e=>{if(pending||failed||temporary&&changed){e.preventDefault();e.returnValue=true}})
window.addEventListener('pagehide',()=>{document.body.hidden=true;db?.close();channel?.close()})
window.addEventListener('pageshow',e=>{if(e.persisted){changed=false;failed=false;location.replace('./')}})
for(const name of ['keydown','paste'])window.addEventListener(name,e=>{if(!activeSession||failed)e.stopPropagation()},true)
$('closeModes').onclick=()=>$('choices').close()
begin19()

window.addEventListener('hashchange',()=>location.reload())
