'use strict'
let webState=null
const personalDrive=(()=>{
 const client='1022876926767-54ktuek958chf7v2fphdobgurdn716uk.apps.googleusercontent.com'
 const scope='https://www.googleapis.com/auth/drive.appdata'
 let token='',validUntil=0,busy=false,timer,block=false,loading=false
 const feedback=s=>$('feedback').textContent=s
 const live=()=>token&&Date.now()<validUntil
 const eq=(x,y)=>JSON.stringify(x)===JSON.stringify(y)
 const dirty=()=>!!webState&&!eq(webState.base,flat(lists))
 function controls(){
  $('update').disabled=busy||loading
  $('forget').disabled=busy
  $('leave19').disabled=busy
  $('update').textContent=live()?'Actualiser':webState?'Reconnecter':'Se connecter'
  $('forget').hidden=!webState
  $('personalBar').hidden=false
  for(const el of document.querySelectorAll('header,main,#tools13'))el.hidden=!webState
 }
 function prepare(){
  if(loading||window.google?.accounts?.oauth2)return
  loading=true;controls()
  const script=document.createElement('script')
  script.src='https://accounts.google.com/gsi/client'
  script.onload=()=>{loading=false;controls()}
  script.onerror=()=>{loading=false;controls();feedback('Hors connexion · Réessaie une fois en ligne.')}
  document.head.append(script)
 }
 function login(){
  if(busy||failed)return
  if(live())return run(true)
  if(!window.google?.accounts?.oauth2){prepare();return}
  busy=true;controls();feedback('Autorisation Google…')
  function denied(){busy=false;token='';controls();feedback('Connexion interrompue. Réessaie.')}
  try{
   google.accounts.oauth2.initTokenClient({client_id:client,scope,include_granted_scopes:false,
    ...(webState?.email?{login_hint:webState.email,prompt:''}:{prompt:'select_account'}),
    error_callback:denied,callback:r=>{
     if(!r.access_token||!r.scope?.split(' ').includes(scope))return denied()
     token=r.access_token;validUntil=Date.now()+1000*(Number(r.expires_in||3600)-60)
     busy=false;run(true)
    }}).requestAccessToken()
  }catch{denied()}
 }
 // Compare user data independently of field order and replica clocks.
 function changed(k,r,prior){
  const v=r?.[k]?.[2],u=prior?.[k]?.[2]
  return (v??'')!==(u??'')
 }
 function different(r,prior){
  return !r||!prior||[...new Set([...Object.keys(r),...Object.keys(prior)])].some(k=>changed(k,r,prior))
 }
 function conflict(id,k){
  const item=flat(lists)[id]||webState.base[id]
  const label=item?.text||item?.name||'Élément'
  const field=({pos:'ordre',parent:'liste',due:'échéance',text:'titre',name:'nom',done:'case cochée',note:'note',rule:'récurrence',lead:'rappel',anchor:'date de référence',sound:'son',alive:'suppression ou restauration'})[k]||(k==='sn_'+Org23.slot?'organisation':/^(sub_|sn_)/.test(k)?'sous-tâche':k?.startsWith('att_')?'pièce jointe':'modification simultanée')
  block=true
  $('resolve05').hidden=false
  throw Error('Conflit · '+label.slice(0,65)+' · '+field+'. Envoi suspendu. Actualiser réessaie sans effacer. Résoudre propose de remplacer toute la copie Web.')
 }
 function mergeChanges(remote){
  const base=webState.base,now=flat(lists),old=webState.records
  const out=structuredClone(remote)
  let stamp=Date.now(),modified=false
  for(const row of Object.values(remote))for(const v of Object.values(row))stamp=Math.max(stamp,v[0]+1)
  if(stamp>Date.now()+86399000)throw Error('Horloge à vérifier.')
  function set(row,k,v){if(row[k]?.[2]!==v){row[k]=[stamp,webState.device,v];modified=true}}
  for(const id of new Set([...Object.keys(base),...Object.keys(now)])){
   const a=base[id],b=now[id],r=remote[id],prior=old[id]
   if(eq(a,b))continue
   if(a&&prior&&!r)conflict(id,'alive')
   if(!b){
    if(!r||!r.alive[2])continue
    if(different(r,prior))conflict(id,'alive')
    set(out[id],'alive',false);continue
   }
   if(a&&prior&&prior.alive[2]&&!r?.alive[2])conflict(id,'alive')
   if(!a&&r?.alive[2]&&!prior)conflict(id,'alive')
   if(r&&prior&&a&&((b.parent!==a.parent&&r.pos?.[2]!==prior.pos?.[2])||(b.pos!==a.pos&&r.parent?.[2]!==prior.parent?.[2])))conflict(id,'pos')
   const row=out[id]??={}
   if(!a&&prior&&different(r,prior))conflict(id,'alive')
   set(row,'alive',true)
   const edits=Object.keys(b).filter(k=>!a||a[k]!==b[k])
   const related=k=>['due','rule','anchor','done','lead','sound'].includes(k)||k.startsWith('sub_')
   const linked=r&&prior&&edits.some(related)&&Object.keys(r).find(k=>related(k)&&changed(k,r,prior)&&r[k][2]!==b[k]&&(!k.startsWith('sub_')||edits.some(e=>!e.startsWith('sub_'))))
   if(linked)conflict(id,linked)
   for(const k of edits){
    if(a&&r&&changed(k,r,prior)&&r[k]?.[2]!==b[k])conflict(id,k)
    if(b[k]!==''||row[k])set(row,k,b[k])
   }
   if(id.startsWith('T')&&remote['L'+b.parent]?.alive[2]===false&&base['L'+b.parent])conflict(id,'alive')
  }
  for(const [id,r] of Object.entries(out))if(id.startsWith('T')&&r.alive[2]&&!out['L'+r.parent[2]]?.alive[2])conflict(id,'alive')
  return {out,modified}
 }
 function validate(records){
  const previous=state(),undo=undoState,recordsBefore=cloud.records
  try{
   const copy={};combine(copy,{format:2,records})
   for(const [id,row] of Object.entries(records)){
    if(Object.keys(row).some(k=>!Object.hasOwn(copy[id],k)))throw Error('Format non pris en charge.')
    if(id.startsWith('T')&&row.alive[2]&&!records['L'+row.parent[2]]?.alive[2])throw Error('Liste supprimée avec des tâches actives. Vérifie depuis le PC.')
   }
   // La corbeille locale peut contenir des tâches encore actives sur Drive avant fusion.
   applyCloud(copy);check19({...state(),trash:[]})
  }finally{load(previous);undoState=undo;cloud.records=recordsBefore;draw()}
 }
 async function publish(result,records,signal){
  const name='clip-'+webState.device+'.json',matches=[...result.files].filter(([,n])=>n===name)
  if(matches.length>1||webState.file&&webState.file!==matches[0]?.[0])throw Error('Réplique Web absente ou ambiguë. Envoi bloqué.')
  const id=matches[0]?.[0],json=JSON.stringify({format:2,records}),boundary='clip'+rand()
  if(new Blob([json]).size>4900000)throw Error('Réplique trop volumineuse. Export conseillé.')
  const meta=JSON.stringify({name,parents:['appDataFolder']})
  const body=id?json:'--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+meta+'\r\n--'+boundary+'\r\nContent-Type: application/json\r\n\r\n'+json+'\r\n--'+boundary+'--\r\n'
  const r=await fetch('https://www.googleapis.com/upload/drive/v3/files'+(id?'/'+encodeURIComponent(id)+'?uploadType=media':'?uploadType=multipart')+'&fields=id',{
   method:id?'PATCH':'POST',headers:{Authorization:'Bearer '+token,'Content-Type':id?'application/json; charset=UTF-8':'multipart/related; boundary='+boundary},body,signal,credentials:'omit',redirect:'error',cache:'no-store'})
  if(!r.ok)throw Error(r.status+' · Écriture refusée. Copie locale conservée.')
  const written=(await r.json()).id
  if(!written||id&&written!==id)throw Error('Confirmation Drive absente. Actualise avant de poursuivre.')
  return written
 }
 function schedule(ms){
  clearTimeout(timer)
  if(live()&&!block&&!failed)timer=setTimeout(()=>run(false),ms)
 }
 function plan(){
  if(!webState)return
  if(block)return
  if(dirty())feedback(live()?'Envoi en attente…':'Modifications locales · Reconnecte-toi pour envoyer.')
  schedule(dirty()?2200:90000)
 }
 async function run(manual=false,discard=false){
  if(busy||failed||!personal)return
  if(!live()){controls();feedback('Reconnecte-toi pour synchroniser.');return}
  if(!manual&&(document.hidden||Pieces.pause()||dragging)){schedule(30000);return}
  if(block&&!discard&&!manual)return
  busy=true;Pieces.status('Synchronisation…');feedback('Synchronisation…');controls();clearTimeout(timer)
  const abort=new AbortController(),timeout=setTimeout(()=>abort.abort(),60000)
  let delay=Date.now()-interaction13>1800000?300000:90000
  try{
   await queue
   let rev=revision
   const data=await driveRead(token,abort.signal,feedback,webState?.account)
   if(failed||pending||revision!==rev||Pieces.pause()||dragging){feedback('Reprise après modification…');delay=4000;return}
   if(!data.count)throw Error('Aucune réplique ClipList. Vérifie le compte et la synchro native.')
   if(!Object.keys(data.records).some(k=>k.startsWith('L')&&data.records[k].alive[2]))throw Error('Aucune liste active, sauvegarde conservée.')
   validate(data.records)
   const first=!webState
   let records=data.records,file=webState?.file
   if(!first&&!discard){
    if(webState.file&&data.files.get(webState.file)!=='clip-'+webState.device+'.json')throw Error('Réplique Web absente. Copie conservée.')
    if(Object.keys(webState.records).some(id=>!data.records[id]))throw Error('Instantané incomplet. Copie locale conservée.')
    mergeChanges(records)
    await Pieces.flush();rev=revision
    if(failed||pending||Pieces.pause()||dragging){delay=4000;return}
    const {out,modified}=mergeChanges(records)
    if(modified){
     if(!navigator.locks)throw Error('Écriture indisponible sur ce navigateur sans verrou inter-onglets.')
     validate(out)
     document.querySelector('main').inert=true;document.querySelector('header').inert=true;$('tools13').inert=true
     feedback('Envoi à Google Drive…')
     file=await publish(data,out,abort.signal)
     records=out
    }
   }
   if(failed||pending||revision!==rev){delay=3000;return}
   if(first||discard||!eq(webState.records,records)){
    if(first||discard){trash=[];prefs={};agenda=false;lists=[];current={id:''}}
    applyCloud(records)
    // En cas de restauration distante, garder la copie locale récupérable sans doublon.
    const activeIds=new Set(lists.flatMap(l=>[l.id,...l.tasks.map(t=>t.id)]))
    for(const l of trash)for(const item of [l,...l.tasks])if(activeIds.has(item.id))item.id=rand()
    webState={account:data.account,email:data.email,device:webState?.device||rand(),records,base:flat(lists),file}
    save19(true);await queue
   }
   block=false;$('resolve05').hidden=true
   feedback(data.email+' · À jour à '+new Date().toLocaleTimeString('fr-BE'))
  }catch(e){
   delay=180000
   if(e.message.startsWith('401')||e.message.startsWith('Compte différent'))token=''
   feedback(e.name==='AbortError'||e.name==='TypeError'?'Réseau ou données indisponibles · Copie locale conservée.':e.message)
  }finally{
   clearTimeout(timeout);document.querySelector('main').inert=false;document.querySelector('header').inert=false;$('tools13').inert=false
   busy=false;controls();Pieces.status($('feedback').textContent,true);schedule(delay)
  }
 }
 async function forget(){
  if(busy||failed)return
  if(dirty()){feedback('Modifications non envoyées. Exporte-les avant de déconnecter.');backup();if(!confirm('Une copie a été proposée. Abandonner les modifications Web non envoyées ?'))return}
  if(!confirm('Retirer les listes Google de ce navigateur ? Les listes Drive et locales restent intactes.'))return
  document.querySelector('main').hidden=true;$('tools13').hidden=true;clearTimeout(timer);token='';activeSession=false;await queue;await Pieces.clearCache()
  const tx=db.transaction('states','readwrite');tx.objectStore('states').clear()
  tx.oncomplete=()=>location.replace('./');tx.onabort=()=>location.reload()
 }
 function start(){
  $('update').onclick=login;$('forget').onclick=forget
  $('resolve05').onclick=()=>{
   if(!live()){login();return}
   backup()
   if(confirm('Vérifie le JSON téléchargé (sans contenu des fichiers). Abandonner TOUTES les modifications Web non envoyées et reprendre Drive ? Annuler conserve ta copie.'))run(true,true)
  }
  controls();feedback(webState?webState.email+' · Copie hors ligne. Reconnecte-toi pour synchroniser.':'PC personnel · Les listes Google seront conservées sur cet appareil.')
  prepare()
  window.addEventListener('online',()=>{if(live())schedule(1000);else prepare()})
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&live())schedule(2000)})
  window.addEventListener('pagehide',()=>{token='';clearTimeout(timer)})
 }
 async function transfer(a,body){
  if(!live()||!webState)throw Error('Reconnecte Google Drive.')
  const endpoint=body?'upload/drive/v3/files?uploadType=multipart&fields=id':'drive/v3/files/'+encodeURIComponent(a.id)+'?alt=media'
  const headers={Authorization:'Bearer '+token}
  if(body)headers['Content-Type']='multipart/related; boundary='+boundary
  const r=await fetch('https://www.googleapis.com/'+endpoint,{headers,method:body?'POST':'GET',body,credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(60000)})
  if(r.status===401)token=''
  if(!r.ok)throw Error(r.status+' · Échec de transfert. Réessaie.')
  if(body)return (await r.json()).id
  const stream=r.body.getReader(),chunks=[]
  let total=0
  for(;;){
   const {done,value}=await stream.read()
   if(done)break
   total+=value.length
   if(total>a.size){await stream.cancel();throw Error('Taille inattendue')}
   chunks.push(value)
  }
  return new Blob(chunks)
 }
 async function erase(a,check){
  if(!live()||!webState||busy||block||failed||dirty())throw Error('Synchronise et reconnecte Google avant de supprimer.')
  const signal=AbortSignal.timeout(60000)
  const data=await driveRead(token,signal,()=>{},webState.account)
  const url='https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(a.id)
  const opt={headers:{Authorization:'Bearer '+token},cache:'no-store',credentials:'omit',redirect:'error',signal}
  const r=await fetch(url+'?fields=id,name,size,spaces,sha256Checksum',opt)
  if(!r.ok)throw Error('Contrôle Drive impossible · '+r.status)
  check(data.records,await r.json())
  const deleted=await fetch(url,{...opt,method:'DELETE'})
  if(!deleted.ok)throw Error('Suppression refusée · '+deleted.status)
 }
 async function scan(){
  if(!live()||!webState||busy||block||failed||dirty())throw Error('Actualise les listes avec Google avant le nettoyage.')
  const files=[]
  const {records}=await driveRead(token,AbortSignal.timeout(60000),()=>{},webState.account,files)
  return {files,records}
 }
 return {scan,start,plan,transfer,erase,refresh:login,working:()=>busy}
})()
function personalStart(){personalDrive.start()}
function planSync(){personalDrive.plan()}
