'use strict'
;(()=>{
const $=id=>document.getElementById(id)
const scope='https://www.googleapis.com/auth/drive.appdata'
const client='1022876926767-54ktuek958chf7v2fphdobgurdn716uk.apps.googleusercontent.com'
const status=t=>$('status').textContent=t
function theme(dark){document.body.classList.toggle('dark',dark);$('theme').textContent=dark?'☀':'☾'}
theme(matchMedia('(prefers-color-scheme: dark)').matches)
$('theme').onclick=()=>theme(!document.body.classList.contains('dark'))
let lists=[],selected=0,generation=0,controller,busy=false
function clear(){
 generation++;controller?.abort();lists=[];selected=0
 $('search').value='';$('rows').replaceChildren();$('tabs').replaceChildren()
 $('title').textContent=$('summary').textContent='';$('bar').value=0
 $('refresh').hidden=$('quit').hidden=true;$('session').hidden=true;$('setup').hidden=false;status('')
}
function idle(){busy=false;$('login').disabled=false}
function fail(t){clear();idle();status(t)}
function element(tag,t){const e=document.createElement(tag);e.textContent=t;return e}
function day(offset=0){
 const d=new Date();d.setDate(d.getDate()+offset)
 return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
}
function draw(){
 const today=day()
 const due=lists.flatMap(l=>l.tasks.filter(t=>!t.done&&t.due&&t.due.slice(0,10)<=today).map(t=>({...t,source:l.name}))).sort((a,b)=>a.due.localeCompare(b.due))
 const agenda={name:'Aujourd’hui',tasks:due}
 const l=selected<0?agenda:lists[selected]
 $('tabs').replaceChildren(element('small','MES LISTES'));$('rows').replaceChildren()
 $('hero').hidden=!l
 if(!l){$('rows').textContent='Aucune liste active. Vérifie le compte et la dernière synchronisation sur tes appareils.';return}
 for(const [i,v] of [agenda,...lists].entries()){
  const b=element('button',i?icon(v):'☀️')
  const name=element('span',v.name);name.className='grow'
  b.append(name,element('span',v.tasks.filter(t=>!t.done).length))
  b.style.borderLeft='4px solid '+(i?hue(v):'#ad7730')
  b.classList.toggle('active',i-1===selected)
  b.setAttribute('aria-pressed',String(i-1===selected))
  b.onclick=()=>{selected=i-1;$('search').value='';draw()}
  $('tabs').append(b)
 }
 const active=$('tabs').querySelector('.active')
 if(active&&$('tabs').scrollWidth>$('tabs').clientWidth)$('tabs').scrollLeft=active.offsetLeft-$('tabs').firstElementChild.nextElementSibling.offsetLeft
 $('hero').style.background=selected<0?'#735022':hue(l)
 $('title').textContent=l.name
 const n=l.tasks.length,k=l.tasks.filter(t=>t.done).length
 $('summary').textContent=selected<0?n+' à faire · retards inclus':n?(n-k)+' à faire · '+k+' sur '+n+' cochées':'Liste vide'
 $('bar').max=n||1;$('bar').value=k;$('bar').hidden=selected<0
 const q=$('search').value.trim().toLowerCase()
 let finished=false
 for(const t of [...l.tasks].sort((a,b)=>Number(a.done)-Number(b.done))){
  if(![t.text,t.source||'',t.aisle||'',...t.steps.map(s=>s.text)].join(' ').toLowerCase().includes(q))continue
  if(t.done&&!finished){finished=true;$('rows').append(element('small','TERMINÉES'))}
  const row=element('section','');row.className='task'
  const body=element('div','');body.className='grow'
  const label=element('b',t.text);if(t.done)label.className='complete'
  body.append(label);row.append(element('span',t.done?'✅':'◯'),body)
  const [date,hour]=t.due.split('T')
  const dateLabel=date===today?'Aujourd’hui':date===day(1)?'Demain':date.split('-').reverse().join('/')
  const checked=t.steps.filter(s=>s.done).length
  const meta=[t.source,t.priority?'★ Prioritaire':'',t.aisle,dateLabel,hour,t.rule?'↻ Récurrente':'',t.steps.length?checked+'/'+t.steps.length+' · '+Math.round(100*checked/t.steps.length)+' %':''].filter(Boolean)
  if(meta.length){const line=element('small',meta.join(' · '));if(!t.done&&date&&date<today)line.className='late';body.append(line)}
  if(t.steps.length){
   const ul=element('ul','')
   for(const s of t.steps)ul.append(element('li',(s.done?'✓ ':'○ ')+s.text))
   body.append(ul)
  }
  $('rows').append(row)
 }
 if(!$('rows').children.length)$('rows').append(element('p',q?'Aucun résultat':selected<0?'Rien à faire aujourd’hui.':'Cette liste est vide.'))
}

function project(records){
 const map=new Map()
 for(const [id,r] of Object.entries(records))if(id.startsWith('L')&&r.alive[2])map.set(id.slice(1),{name:r.name[2],icon:r.icon?.[2],tint:r.tint?.[2],tasks:[]})
 for(const [id,r] of Object.entries(records))if(id.startsWith('T')&&r.alive[2]){
  const parent=r.parent[2],due=r.due?.[2]||'',rule=r.rule?.[2]
  if(!map.has(parent)){
   const name=records['L'+parent]?.name?.[2]
   if(!name)throw Error('Liste parente manquante.')
   map.set(parent,{name:name+' (récupérée)',tasks:[]})
  }
  const steps=[]
  for(const [k,v] of Object.entries(r))if(k.startsWith('sub_')){
   const s=JSON.parse(v[2])
   if(s===null)continue
   if(typeof s.text!=='string'||typeof s.done!=='boolean')throw Error('Sous-tâche invalide.')
   if(rule&&s.slot&&s.slot!==due)s.done=false
   if(s.text)steps.push(s)
  }
  map.get(parent).tasks.push({id,pos:r.pos[2],text:r.text[2],done:steps.length?steps.every(s=>s.done):r.done[2],steps,due,rule,priority:r.priority?.[2],aisle:r.aisle?.[2]})
 }
 for(const l of map.values())l.tasks.sort((a,b)=>a.pos-b.pos||a.id.localeCompare(b.id))
 return [...map.values()]
}
async function read(token,signal){
 let remaining=32*1024*1024
 async function get(path,params){
  const u=new URL('https://www.googleapis.com/drive/v3/'+path)
  u.search=new URLSearchParams(params)
  const r=await fetch(u,{method:'GET',headers:{Authorization:'Bearer '+token},credentials:'omit',cache:'no-store',redirect:'error',signal})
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
 const files=new Map(),pages=new Set()
 let page=''
 do{
  if(pages.has(page)||pages.size>=50)throw Error('Pagination interrompue. Aucun résultat partiel affiché.')
  pages.add(page)
  const list=await get('files',{spaces:'appDataFolder',q:'trashed = false',pageSize:'1000',fields:'nextPageToken,incompleteSearch,files(id,name)',...(page?{pageToken:page}:{})})
  if(list.incompleteSearch||!Array.isArray(list.files))throw Error('Liste Drive incomplète.')
  for(const f of list.files)if(/^clip-[a-f0-9]{32}\.json$/.test(f.name)){
   if(!/^[a-zA-Z0-9_-]+$/.test(f.id))throw Error('Identifiant Drive invalide.')
   files.set(f.id,true)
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
 return {items:project(records),count:i,email:me.user.emailAddress||'Compte Google'}
}
function start(){
 if(busy)return

 clear();const run=generation
 busy=true;$('login').disabled=true
 if(!window.google?.accounts?.oauth2)return init()
 status('Choisis ton compte dans la fenêtre Google.')
 const cancel=()=>{if(run===generation)fail('Connexion interrompue. Vérifie les fenêtres autorisées et ton ID client Web.')}
 try{
  google.accounts.oauth2.initTokenClient({client_id:client,scope,include_granted_scopes:false,prompt:'select_account',error_callback:cancel,
   callback:async response=>{
    if(run!==generation)return
    if(response.error||!response.access_token||!response.scope?.split(' ').includes(scope))return fail('Autorisation Drive non accordée. Vérifie le compte test.')
    controller=new AbortController()
    const abort=controller,timer=setTimeout(()=>abort.abort(),60000)
    try{
     const result=await read(response.access_token,abort.signal)
     if(run!==generation)return
     lists=result.items;draw();$('refresh').hidden=$('quit').hidden=false;$('session').hidden=false;$('setup').hidden=true
     status(result.email+' · '+result.count+' fichier(s) · '+lists.length+' liste(s) · '+new Date().toLocaleTimeString('fr-BE'))
     idle()
    }catch(e){if(run===generation)fail(e.name==='AbortError'?'Délai dépassé.':e.name==='SyntaxError'?'Données Drive illisibles.':e.name==='TypeError'?'Connexion indisponible ou données incompatibles.':e.message)}
    finally{clearTimeout(timer);response.access_token=''}
   }}).requestAccessToken()
 }catch{cancel()}
}
function init(){
 busy=true;$('login').disabled=true;status('Chargement de Google…')
 const script=document.createElement('script')
 script.src='https://accounts.google.com/gsi/client'
 script.onload=()=>{idle();status('Google Drive · Lecture seule')}
 script.onerror=()=>{idle();status('Google inaccessible. Vérifie ta connexion et réessaie.')}
 document.head.append(script)
}
init()
$('login').onclick=$('refresh').onclick=start
$('search').oninput=draw
$('quit').onclick=()=>{clear();idle();location.replace('./')}
window.addEventListener('pagehide',()=>{clear();idle()})
})()
