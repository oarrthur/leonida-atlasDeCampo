function rememberStep(id,i){commit(s=>{s.last={id,i};s.positions[id]=i;});}
function openCard(id,requested,{push=true,outline=false}={}){
  const r=db.get(id);if(!r)return;
  const previousPage=activePage;
  openId=id;step=Number.isInteger(requested)?requested:state.positions[id]??(state.last?.id===id?state.last.i:nextIndex(r));
  step=Math.min(r.etapas.length-1,Math.max(step,0));rememberStep(id,step);
  const hash='#vivencia/'+id;
  if(push&&location.hash!==hash){
    history.replaceState({...history.state,returnCard:id,returnY:window.scrollY},'');
    history.pushState({atlasPage:'vivencia',from:previousPage},'',hash);
  }
  activePage='vivencia';render();
  window.scrollTo({top:0,behavior:'instant'});
  if(outline){$('#outline').open=true;$('#outline summary').focus();}else $('#titleReader').focus({preventScroll:true});
}
function disclose(name,content,cls=''){return `<details class="disclosure ${cls}"><summary>${name}${ico('chevron-down',16)}</summary><div>${content}</div></details>`;}
function drawReader(){
  disposePreview();
  const r=db.get(openId),e=r.etapas[step],marks=done(r.id),isDone=marks.includes(step);
  const checklist=['100%','Troféus','Trapaças','Garagem'].includes(r.grupo)||['randy-modelos','operacoes-gangues','naufragios','tyrone-locais'].includes(r.id);
  const stepLabel=(s,i)=>checklist||marks.includes(i)||i===step?` · ${esc(s.nome)}`:'';
  const menu=r.etapas.map((s,i)=>`<option value="${i}" ${i===step?'selected':''}>${i+1} / ${r.etapas.length}${stepLabel(s,i)}${marks.includes(i)?' ✓':''}</option>`).join('');
  const outline=r.etapas.map((s,i)=>`<button class="linha-item" data-to-step="${i}" ${i===step?'aria-current="step"':''}><span class="linha-txt"><span class="t-titulo-s">Etapa ${i+1}${stepLabel(s,i)}</span></span>${marks.includes(i)?ico('check'):ico('chevron-right')}</button>`).join('');
  const pics=(shot[r.id]||[]).map(n=>button('Captura '+n,'data-picture="'+(n-1)+'"','images')).join('');
  const sources=r.fontes.map(s=>`<a class="elo" href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.nome)} ${ico('arrow-up-right',15)}</a>`).join('');
  const rel=pairs[r.id];
  $('#reader').innerHTML=`<div>${button('Voltar','data-back-reader','arrow-left')}</div>
    <header class="painel vidro ficha-cab">${foto(r.id,true)}<div class="secao-txt"><p class="t-rotulo">${esc(r.grupo)}</p><h1 class="t-secao" id="titleReader" tabindex="-1">${esc(r.titulo)}</h1><p class="t-apoio">${esc(r.local)}</p><p class="t-corpo">${esc(r.resumo)}</p></div>${favButton(r)}</header>
    <section class="painel vidro ficha-etapa"><div class="stephead">${ring(r)}<div class="secao-txt"><label class="t-rotulo" for="stepSel">Etapa atual</label><label class="campo"><select id="stepSel" class="campo-entrada" aria-label="Ir para etapa">${menu}</select></label></div></div>
    <div class="linha-led">${leds(r,step)}<span class="conta">${marks.length}/${r.etapas.length}</span></div>
    <h2 id="stepTitle" class="t-secao" tabindex="-1">${esc(e.nome)}</h2><p class="t-corpo-l hint">${esc(e.pista)}</p>
    ${disclose(`<span>${ico('eye',18)} Revelar solução desta etapa</span>`,'<p>'+esc(e.solucao)+'</p>','solution')}
    ${stageMap(e.mapas)}
    <div class="stepfoot">${isDone?button('Desmarcar etapa','data-stepdone','rotate-ccw'):primary(step===r.etapas.length-1?'Confirmar etapa':'Confirmar e avançar','data-stepdone','check')}
    <div class="acoes"><button class="gota" data-move="-1" aria-label="Etapa anterior" ${step===0?'disabled':''}>${ico('chevron-left')}</button><button class="gota" data-move="1" aria-label="Próxima etapa" ${step===r.etapas.length-1?'disabled':''}>${ico('chevron-right')}</button></div></div></section>
    <section class="painel vidro"><details class="disclosure" id="outline"><summary>Ver as ${r.etapas.length} etapas ${ico('chevron-down',16)}</summary><div>${outline}</div></details>
    ${rel?elo(esc(db.get(rel).titulo),'data-open="'+rel+'"'):''}
    ${disclose('Recompensa · spoiler',esc(r.premio)+(r.id==='mario'?rewardLinks():''))+disclose('Contexto e teorias · spoilers',esc(r.leitura))+disclose('Fontes e evidência',`<p>${esc(r.evidencia)}. Os links podem revelar o desfecho.</p><div class="secao-txt">${sources}</div><div class="acoes">${pics}</div>`)+disclose('Minha anotação',`<label for="noteText">Onde você parou?</label><div class="campo"><textarea class="campo-entrada" maxlength="5000" id="noteText" rows="3">${esc(state.notes[r.id]||'')}</textarea></div>`)}</section>`;
}
function stayAt(i){
  const r=db.get(openId);step=Math.min(r.etapas.length-1,Math.max(i,0));rememberStep(openId,step);drawReader();$('#stepTitle').focus({preventScroll:true});
}
function refreshCards(focus){
  if(activePage==='explorar')results();
  else if(!readerActive())render();
  if(focus){const target=document.querySelector(focus);(target||$('#search')||$('#main')).focus({preventScroll:true});}
}
function changedMessage(text,action){
  const t=$('#toast');const parent=[...document.querySelectorAll('dialog[open]')].at(-1);
  (parent||document.body).appendChild(t);notify(text,action);
}
function stepDone(){
  const id=openId,i=step,r=db.get(id);const already=done(id).includes(i);
  commit(s=>{
    const list=new Set(s.done[id]||[]);if(already)list.delete(i);else list.add(i);
    s.done[id]=[...list].sort((a,b)=>a-b);delete s.beforeComplete[id];
    if(!already&&list.size<r.etapas.length){
      const ahead=r.etapas.findIndex((_,n)=>n>i&&!list.has(n));
      step=ahead>=0?ahead:r.etapas.findIndex((_,n)=>!list.has(n));
    }
    s.positions[id]=step;s.last={id,i:step};
  });
  drawReader();$('#stepTitle').focus({preventScroll:true});refreshCards();
  changedMessage(already?'Etapa desmarcada.':isFull(r)?'Experiência concluída.':'Etapa confirmada.',()=>{
    commit(s=>{const list=new Set(s.done[id]||[]);if(already)list.add(i);else list.delete(i);s.done[id]=[...list].sort((a,b)=>a-b);delete s.beforeComplete[id];s.positions[id]=i;if(s.last?.id===id)s.last.i=i;});
    if(readerActive()&&openId===id){step=i;drawReader();$('#stepTitle').focus({preventScroll:true});}refreshCards();
  });
}
function flipComplete(id){
  const r=db.get(id);let previous=[],previousHidden,wasFull=false;
  commit(s=>{
    previous=[...(s.done[id]||[])];previousHidden=s.beforeComplete[id]?.slice();wasFull=previous.length===r.etapas.length;
    if(wasFull){s.done[id]=[...(previousHidden||[])];delete s.beforeComplete[id];}
    else{s.beforeComplete[id]=previous;s.done[id]=r.etapas.map((_,i)=>i);}
  });
  refreshCards('[data-complete="'+id+'"]');
  changedMessage(wasFull?'Experiência reaberta.':'Experiência concluída.',()=>{
    commit(s=>{s.done[id]=previous;if(previousHidden)s.beforeComplete[id]=previousHidden;else delete s.beforeComplete[id];});
    refreshCards('[data-complete="'+id+'"]');
  });
}
function toggleFavorite(id){
  commit(s=>{s.favorites=s.favorites.includes(id)?s.favorites.filter(f=>f!==id):[...s.favorites,id];});
  const saved=state.favorites.includes(id);
  refreshCards(readerActive()?null:'[data-favorite="'+id+'"]');
  if(readerActive()){const b=$('#reader [data-favorite]');b.outerHTML=favButton(db.get(id));$('#reader [data-favorite]').focus({preventScroll:true});}
  changedMessage(saved?'Adicionada às favoritas.':'Removida das favoritas.');
}
function exportData(){
  const blob=new Blob([JSON.stringify(state,null,2)],{type:'application/json;charset=utf-8'});
  const url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download='atlas-de-leonida-progresso.json';document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),10000);changedMessage('Cópia JSON exportada.');
}
async function previewImport(file){
  if(!file)return;
  try{
    if(file.size>2e6)throw Error('Arquivo muito grande.');
    restoreCandidate=checkedSave(JSON.parse((await file.text()).replace(/^\uFEFF/,'')));
    $('#importbody').innerHTML=`<p><b>${esc(file.name)}</b></p><p>A cópia contém ${countMarked(restoreCandidate)} etapas feitas, ${restoreCandidate.favorites.length} favoritas, ${Object.keys(restoreCandidate.notes).length} anotações, ${restoreCandidate.mapVisits.length} registros de catálogo ou mapa e ${Object.keys(restoreCandidate.mapCounts).length} contadores do mapa. Ao importar, ela substituirá as marcas deste navegador.</p><div class="acoes">${primary('Importar esta cópia','data-apply','check')+button('Cancelar','data-close="confirmImport"','x')}</div>`;
    $('#confirmImport').showModal();$('#confirmImport [data-close]').focus();
  }catch{restoreCandidate=null;changedMessage('Arquivo inválido. Escolha um JSON de progresso do Atlas. Suas marcas foram preservadas.');}
}
function changeFilters(){
  limit=12;render();scrollCatalog();
}
function scrollCatalog(){const b=$('#browse');if(b)b.scrollIntoView({block:'start',behavior:'instant'});}
function showPhoto(i){
  const p=photos[i];if(!p)return;$('#fullPhoto').src=p.src;$('#fullPhoto').alt=p.name;$('#photoTitle').textContent='Captura '+String(i+1).padStart(2,'0')+' · '+p.name;$('#photoDesc').textContent=p.desc;$('#picture').showModal();document.body.classList.add('modal-open');
}
document.addEventListener('click',ev=>{
  const b=ev.target.closest('button,a.brand');if(!b)return;
  if(b.matches('.brand')){ev.preventDefault();applyPage('inicio');return;}
  if(b.dataset.close){document.getElementById(b.dataset.close).close();return;}
  if(b.hasAttribute('data-back-reader')){
    if(history.state?.from)history.back();else applyPage('explorar');
    return;
  }
  if(b.hasAttribute('data-to-step')){stayAt(Number(b.dataset.toStep));$('#stepTitle').scrollIntoView({block:'center'});return;}
  if(b.dataset.door||b.hasAttribute('data-all-cards')){
    door=b.dataset.door||'';group='Todas';visibility='todas';query='';limit=12;applyPage('explorar');return;
  }
  if(b.dataset.page){applyPage(b.dataset.page);return;}
  if(b.hasAttribute('data-reroll')){b.closest('.bilhete-apoio').outerHTML=ticket(true);document.querySelector('[data-reroll]')?.focus({preventScroll:true});return;}
  if(b.hasAttribute('data-review-keep')){finishMarkReview();render();changedMessage('Marcas mantidas.');return;}
  if(reviewOldMarks && ['merle','meta-trabalho'].includes(b.dataset.reviewMark)){
    const id=b.dataset.reviewMark;
    commit(s=>{
      if(id==='merle'){
        if(s.done.merle?.length!==db.get(id).etapas.length)return;
        delete s.done.merle;delete s.beforeComplete.merle;
      }else{
        for(const marks of [s.done,s.beforeComplete]){
          if(marks[id])marks[id]=marks[id].filter(i=>i!==0);
        }
      }
    });
    if(!isFull(db.get('merle'))&&!done('meta-trabalho').includes(0))finishMarkReview();
    render();changedMessage('Marcação revisada.');return;
  }
  if(b.dataset.open){openCard(b.dataset.open,b.dataset.index===undefined?undefined:Number(b.dataset.index),{outline:b.hasAttribute('data-outline')});return;}
  if(b.dataset.favorite){toggleFavorite(b.dataset.favorite);return;}
  if(b.dataset.complete){flipComplete(b.dataset.complete);return;}
  if(b.hasAttribute('data-stepdone')){stepDone();return;}
  if(b.dataset.move){stayAt(step+Number(b.dataset.move));return;}
  if(b.hasAttribute('data-export')){exportData();return;}
  if(b.hasAttribute('data-import')){$('#importFile').click();return;}
  if(b.hasAttribute('data-apply')&&restoreCandidate){
    const s=restoreCandidate;commit(t=>Object.assign(t,s));finishMarkReview();restoreCandidate=null;$('#confirmImport').close();render();changedMessage('Progresso importado.');return;
  }
  if(b.hasAttribute('data-picture')){showPhoto(Number(b.dataset.picture));return;}
  if(b.dataset.filter){door='';query='';group='Todas';visibility=b.dataset.filter;limit=12;applyPage('explorar',false);scrollCatalog();return;}
  if(b.dataset.group){group=b.dataset.group;changeFilters();document.querySelector('[data-group="'+group+'"]')?.focus({preventScroll:true});return;}
  if(b.hasAttribute('data-clear')){door='';group='Todas';visibility='todas';query='';changeFilters();$('#search').focus({preventScroll:true});return;}
  if(b.id==='undo'&&undoAction){const a=undoAction;undoAction=null;a();changedMessage('Alteração desfeita.');}
});
document.addEventListener('change',e=>{
  const t=e.target;
  if(t.id==='groupSel'){group=t.value;changeFilters();$('#groupSel').focus({preventScroll:true});}
  if(t.id==='stateSel'){visibility=t.value;changeFilters();$('#stateSel').focus({preventScroll:true});}
  if(t.id==='stepSel')stayAt(Number(t.value));
  if(t.matches('[data-destination]'))updatePreview();
  if(t.id==='importFile'){const file=t.files[0];t.value='';previewImport(file);}
});
document.addEventListener('input',e=>{
  if(e.target.id==='search'){
    if(librarySections[activePage]){const v=filterState(libraryLocation().key);v.q=e.target.value;v.limit=24;libraryResults();return;}
    query=e.target.value;limit=12;
    if(activePage!=='explorar'){door='';group='Todas';visibility='todas';applyPage('explorar',false);window.scrollTo({top:0});}
    else results();
  }
  if(e.target.id==='noteText'){const value=e.target.value;commit(s=>{if(value)s.notes[openId]=value;else delete s.notes[openId];});}
});
for(const d of document.querySelectorAll('dialog')){
  d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();}});
  d.addEventListener('close',()=>{
    if(d.contains($('#toast')))document.body.appendChild($('#toast'));
    document.body.classList.toggle('modal-open',!!document.querySelector('dialog[open]'));
    if(d.id==='confirmImport')restoreCandidate=null;

  });
}
window.addEventListener('storage',e=>{
  if(e.key===reviewKey && e.newValue==='1'){reviewOldMarks=false;if(activePage==='progresso')render();return;}
  if(e.key!==storageKey||!e.newValue)return;
  try{
    state=checkedSave(JSON.parse(e.newValue));storageIssue=false;renderRail();
    if(readerActive()){if(document.activeElement?.id!=='noteText')drawReader();}
    else if(activePage==='explorar')results();else render();
  }catch{}
});
function restoreRoute(){
  if(restoreMapHistory())return;
  activePage=pageFromHash();
  if(activePage==='vivencia'){
    const id=location.hash.split('/')[1];
    openCard(id,undefined,{push:false});return;
  }
  render();
  const saved=history.state;
  if(saved?.returnCard){
    const target=document.querySelector('button[data-open="'+CSS.escape(saved.returnCard)+'"]');
    (target||$('#main')).focus({preventScroll:true});window.scrollTo({top:saved.returnY||0,behavior:'instant'});
  }
}
window.addEventListener('popstate',restoreRoute);
document.querySelector('.skip').addEventListener('click',e=>{e.preventDefault();$('#main').focus();$('#main').scrollIntoView();});
restoreRoute();
