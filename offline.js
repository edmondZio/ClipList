const info=document.getElementById('status')
if(location.protocol==='file:'){
 info.textContent='Ouvre le site HTTPS de ClipList.'
 document.querySelectorAll('a').forEach(a=>a.removeAttribute('href'))
}else if('serviceWorker' in navigator){
 navigator.serviceWorker.register('./sw.js').then(reg=>{
  function waiting(){
   if(reg.waiting && navigator.serviceWorker.controller)info.textContent='Mise à jour prête. Enregistre ton travail, puis ferme tous les onglets ClipList avant de rouvrir.'
  }
  reg.addEventListener('updatefound',()=>reg.installing?.addEventListener('statechange',waiting))
  navigator.serviceWorker.ready.then(()=>{info.textContent='Interface disponible hors connexion.';waiting()})
  reg.installing?.addEventListener('statechange',e=>{if(e.target.state==='redundant'&&!reg.active)info.textContent='Installation hors connexion interrompue.'})
 }).catch(()=>info.textContent='Mode hors connexion indisponible.')
}else info.textContent='Mode hors connexion indisponible dans ce contexte.'
