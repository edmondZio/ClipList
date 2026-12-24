async function driveRead(token,signal,status,expected,inventory=null){
 let remaining=32*1024*1024
 async function get(path,params){
  const u=new URL('https://www.googleapis.com/drive/v3/'+path)
  u.search=new URLSearchParams(params)
  const r=await fetch(u,{method:'GET',headers:{Authorization:'Bearer '+token},credentials:'omit',cache:'no-store',redirect:'error',signal})
  if(r.status===401)throw Error("401 · Reconnexion nécessaire")
  if(!r.ok)throw Error(({401:'Autorisation expirée. Reconnecte-toi.',403:'Accès refusé. Vérifie le projet, le compte test et l’API Drive.',429:'Limite Drive atteinte. Réessaie plus tard.'})[r.status]||'Lecture Drive impossible ('+r.status+').')
  const reader=r.body.getReader(),dec=new TextDecoder('utf-8',{fatal:true})
  let text=''
  for(;;){
   const {done,value}=await reader.read()
   if(done)break
   remaining-=value.byteLength
   if(remaining<0){await reader.cancel();throw Error('Lecture interrompue au-delà de 32 Mio.')}
   text+=dec.decode(value,{stream:true})
  }
  return JSON.parse(text+dec.decode())
 }
 const me=await get('about',{fields:'user(permissionId,emailAddress)'})
 if(!me.user?.permissionId)throw Error('Compte Google non identifié.')
 if(expected&&expected!==me.user.permissionId)throw Error('Compte différent. Synchronisation bloquée.')
 const files=new Map(),pages=new Set()
 let page=''
 do{
  if(pages.has(page)||pages.size>=50)throw Error('Pagination interrompue. Aucun résultat partiel affiché.')
  pages.add(page)
  const list=await get('files',{spaces:'appDataFolder',q:'trashed = false',pageSize:'1000',fields:inventory?'nextPageToken,incompleteSearch,files(id,name,size,createdTime,spaces,sha256Checksum)':'nextPageToken,incompleteSearch,files(id,name)',...(page?{pageToken:page}:{})})
  if(list.incompleteSearch||!Array.isArray(list.files))throw Error('Liste Drive incomplète.')
  if(inventory)inventory.push(...list.files)
  for(const f of list.files)if(/^clip-[a-f0-9]{32}\.json$/.test(f.name)){
   if(!/^[a-zA-Z0-9_-]+$/.test(f.id))throw Error('Identifiant Drive invalide.')
   files.set(f.id,f.name)
  }
  page=list.nextPageToken
 }while(page)
 if(files.size>100)throw Error('Plus de 100 répliques. Lecture suspendue.')
 const records=Object.create(null)
 let i=0
 for(const id of files.keys()){
  status('Lecture des répliques · '+(++i)+' / '+files.size)
  const data=await get('files/'+id,{alt:'media'})
  if(!data.records||typeof data.records!=='object'||Array.isArray(data.records))throw Error('Réplique invalide.')
  combine(records,data)
 }
 return {records,files,account:me.user.permissionId,count:i,email:me.user.emailAddress||'Compte Google'}
}
