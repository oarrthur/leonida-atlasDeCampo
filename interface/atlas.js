'use strict';
const $ = selector => document.querySelector(selector);
const { cards, covers, photos, hero, palmLeaf, geography, tracker, acervo, categoryDesign } = JSON.parse($('#dataset').textContent);
const marioCapIds=acervo.wardrobe.filter(([,name])=>["'J' Baseball Cap","'L' Baseball Cap"].includes(name)).map(([id])=>id);
const validVisitIds=new Set([...tracker.markers.map(m=>m[0]),...geography.locais.map(r=>'atlas:'+r[0]+':'+r[1]),...tracker.discovery.map(r=>'discovery:'+r[0]),...acervo.wardrobe.map(r=>r[0]),...acervo.style.beauty.map(r=>r[0]),...tracker.markers.map(r=>'registro:'+r[0])]);
const db = new Map(cards.map(card => [card.id, card]));
const totalSteps = cards.reduce((n, c) => n + c.etapas.length, 0);
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm = v => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const ico = (name, size = 18) => `<svg class="ic" aria-hidden="true" width="${size}" height="${size}"><use href="#i-${name}"/></svg>`;
const groups = [...new Set(cards.map(r => r.grupo))];
const states = {todas:'Todas', abertas:'A fazer', andamento:'Em andamento', feitas:'Concluídas', favoritas:'Favoritas'};
const shot = {'yago-corridas':[15],'wyman-oficina':[2],'wyman-carcacas':[2],'tyrone-laboratorios':[14],'tyrone-locais':[14],peewees:[2],cheetah:[2],bancos:[11,12],buckme:[15],'randy-lista':[14],'randy-modelos':[14],'casal-meditacao':[6],'turistas-gellhorn':[7],'cal-pesca':[8],'bret-caca':[9,10],'operacoes-gangues':[13],'meta-trabalho':[5,11,12,15],'cheats-jogador':[1]};
const pairs = {'wyman-oficina':'wyman-carcacas','wyman-carcacas':'wyman-oficina','tyrone-laboratorios':'tyrone-locais','tyrone-locais':'tyrone-laboratorios','randy-lista':'randy-modelos','randy-modelos':'randy-lista'};
const nicknames = {kirk:'skunk ape mr mangrove macaco gambá pé grande qr manguezal',ufo:'ovni alien abdução extraterrestre',russo:'presidente assassinato jose bermudez',brainwashing:'presidente lavagem cerebral bunker',evergreen:'tallaloko monumentos cone',hellhouse:'satã satan inferno diabo demônio metaleiros',capri:'diabo demonio satan ritual pentagrama',merle:'clonagem clone bunker máquina','merle-perfil':'clone clonagem snapmatic','no-flusher-tags':'clones clonagem merle tags thrax andrew node',malibu:'vice city 2002 portal viagem no tempo tommy',pelican:'caranguejo gigante crab',hyde:'manhunt jogos mortais saw',navio:'navio fantasma faca amaldiçoada',labirinto:'mushroom backrooms cogumelo',karen:'killer karen',aura:'scarlet sun','trofeus-secretos':'trofeus ocultos secretos',cheetah:'murais ferrari grotti 1010',vanessa:'rosa porsche growler',raros:'emerus toros paragon','casal-dialogos':'ligações conversas namoro encontros'};
const index = new Map(cards.map(r=>[r.id,norm([r.titulo,r.local,r.grupo,r.resumo,nicknames[r.id] || '',...r.etapas.map(e=>e.nome+' '+e.solucao)].join(' '))]));
const first = ['kirk','ufo','yago-corridas','no-flusher-tags','tyrone-laboratorios','wyman-oficina','turistas-gellhorn','casal-dialogos','cheetah','kenton-mergulho','hellhouse','randy-lista'];
const ordered = [...first.map(id=>db.get(id)), ...cards.filter(c=>!first.includes(c.id))];
const storageKey='atlas-leonida-partida-v1';
const empty=()=>({version:1,done:{},favorites:[],last:null,notes:{},positions:{},beforeComplete:{},mapVisits:[],mapCounts:{}});
function checkedSave(raw){
  const object=v=>v && typeof v==='object' && !Array.isArray(v);
  if(!object(raw)||raw.version!==1||!object(raw.done)||!Array.isArray(raw.favorites)) throw Error('Formato de progresso inválido.');
  const out=empty();
  if(raw.mapVisits!==undefined){
    if(!Array.isArray(raw.mapVisits)||raw.mapVisits.some(id=>!validVisitIds.has(id)))throw Error('Local do mapa inválido.');
    out.mapVisits=[...new Set(raw.mapVisits)];
  }
  if(raw.mapCounts!==undefined){
    if(!object(raw.mapCounts))throw Error('Contadores do mapa inválidos.');
    for(const [key,n] of Object.entries(raw.mapCounts)){
      const goal=tracker.goals[key]||tracker.trophyMap[key];
      if(!Array.isArray(goal)||!Number.isInteger(n)||n<0||n>goal[1]||(tracker.goals[key]&&n===goal[1]))throw Error('Contador de objetivo inválido.');
      if(n)out.mapCounts[key]=n;
    }
  }
  for(const field of ['done','beforeComplete']){
    if(raw[field]!==undefined&&!object(raw[field])) throw Error('Lista inválida.');
    for(const [id,arr] of Object.entries(raw[field]||{})){
      if(!db.has(id)||!Array.isArray(arr)||arr.some(i=>!Number.isInteger(i)||i<0||i>=db.get(id).etapas.length)) throw Error('Etapa desconhecida.');
      out[field][id]=[...new Set(arr)].sort((a,b)=>a-b);
    }
  }
  if(raw.favorites.some(id=>!db.has(id))) throw Error('Favorito desconhecido.');
  out.favorites=[...new Set(raw.favorites)];
  for(const [f,valid] of [['notes',(v)=>typeof v==='string'&&v.length<=5000],['positions',(v,id)=>Number.isInteger(v)&&v>=0&&v<db.get(id).etapas.length]]){
    if(raw[f]!==undefined&&!object(raw[f])) throw Error('Dados inválidos.');
    for(const [id,value] of Object.entries(raw[f]||{})){
      if(!db.has(id)||!valid(value,id)) throw Error('Dados da experiência inválidos.'); out[f][id]=value;
    }
  }
  if(raw.last!=null){
    if(!object(raw.last)||!db.has(raw.last.id)||!Number.isInteger(raw.last.i)||raw.last.i<0||raw.last.i>=db.get(raw.last.id).etapas.length) throw Error('Ponto de retomada inválido.');
    out.last={id:raw.last.id,i:raw.last.i};
  }
  if(marioCapIds.length===2&&marioCapIds.every(id=>out.mapVisits.includes(id))){
    const steps=new Set(out.done.mario||[]);
    steps.add(1);
    out.done.mario=[...steps].sort((a,b)=>a-b);
    out.mapVisits=out.mapVisits.filter(id=>!marioCapIds.includes(id));
  }
  return out;
}
const reviewKey=storageKey+'-marcas-iniciais-revisadas';
let state=empty(), storageIssue=false, reviewOldMarks=false;
function finishMarkReview(){
  reviewOldMarks=false;
  try{localStorage.setItem(reviewKey,'1');}catch{storageIssue=true;}
}
try{
  const raw=localStorage.getItem(storageKey);
  if(raw)state=checkedSave(JSON.parse(raw));
  reviewOldMarks=!!raw && !localStorage.getItem(reviewKey) &&
    (state.done.merle?.length===db.get('merle').etapas.length || state.done['meta-trabalho']?.includes(0));
  if(!reviewOldMarks)finishMarkReview();
}catch{storageIssue=true;}
function commit(change){
  if(!storageIssue){try{const other=localStorage.getItem(storageKey);if(other)state=checkedSave(JSON.parse(other));}catch{storageIssue=true;}}
  change(state);try{localStorage.setItem(storageKey,JSON.stringify(state));storageIssue=false;}catch{storageIssue=true;}
  renderRail();
}
const done=(id)=>state.done[id]||[];
const isFull=r=>done(r.id).length===r.etapas.length;
const nextIndex=r=>{const i=r.etapas.findIndex((_,n)=>!done(r.id).includes(n));return i<0?0:i;};
const countMarked=(save=state)=>Object.values(save.done).reduce((n,items)=>n+items.length,0);
const countFull=(save=state)=>cards.filter(r=>save.done[r.id]?.length===r.etapas.length).length;
const status=r=>isFull(r)?'feitas':done(r.id).length?'andamento':'abertas';
const oneStatus={feitas:'Concluída',andamento:'Em andamento',abertas:'A fazer'};
const menus = {inicio:'Início',explorar:'Experiências',mapa:'Mapa',progresso:'Progresso'};
const catalogPages=['eventos','colecionaveis','equipamentos','animais','locais','trapacas','acervos'];
const menuIcons = {inicio:'home',explorar:'compass',mapa:'map',progresso:'badge-check'};
const doors = {
  conspiracao:{title:'Seguir a conspiração',copy:'Merle, as marcas na calçada e o que ficou no bunker.',image:'merle',ids:['merle','no-flusher-tags','merle-contraprova','merle-perfil','brainwashing','russo','evergreen']},
  estranho:{title:'Ver algo estranho',copy:'Luzes na estrada, pegadas no mangue e um farol aceso.',image:'ufo',ids:['kirk','ufo','hellhouse','capri','navio','labirinto','pelican','hyde','karen','malibu','ghostlady','hotel','bruxa','aura','bud','telhados','casa-ovni','canavial','pennywise','torre','ilha-caes','arthur','mario','aeroporto-pedra','gato-grayson','bonecos','leviata','kraken','van-ambrosia']},
  acelerar:{title:'Acelerar',copy:'As corridas de Yago, os murais de 1010 e a lista de Randy.',image:'cheetah',ids:['yago-corridas','cheetah','randy-lista','randy-modelos','wyman-oficina','wyman-carcacas','moses-carros','vanessa','raros','garagens','registro','desafios-veiculos']},
  casal:{title:'Sair a dois',copy:'Passeios de Jason e Lucia que rendem conversa.',image:'casal-dialogos',ids:['casal-dialogos','casal-encontro','casal-meditacao','celulares-cobertura','telefones-em-espera']},
  dinheiro:{title:'Fazer dinheiro',copy:'Bancos, mergulhos e entregas que valem a viagem.',image:'bancos',ids:['bancos','buckme','naufragios','kenton-mergulho','pete-voos','operacoes-gangues','yasmani-trabalhos','dunk-dicas','randy-lista','randy-modelos']},
  completude:{title:'Fechar o 100%',copy:'Metas, troféus e coleções, cada uma com seu contador.',image:'albuns-de-cartas',ids:cards.filter(r=>['100%','Troféus'].includes(r.grupo)).map(r=>r.id)}
};
function pageFromHash(){
  const [page,id]=location.hash.slice(1).split('/');
  if(page==='vivencia'&&db.has(id))return 'vivencia';
  if(page==='mapa'&&db.has(id))return 'vivencia';
  if(catalogPages.includes(page))return page;
  return ({catalogo:'explorar',roteiro:'inicio',caderno:'caderno'})[page]|| (Object.hasOwn(menus,page)?page:'inicio');
}
let activePage=pageFromHash(), door='';
let group='Todas', visibility='todas', query='', limit=12, openId=null, step=0;
let restoreCandidate=null, undoAction=null, toastTimer=null;
function notify(message, undo=null){
  clearTimeout(toastTimer);undoAction=undo;$('#toastmsg').textContent=message;$('#undo').hidden=!undo;$('#toast').hidden=false;
  toastTimer=setTimeout(()=>{$('#toast').hidden=true;undoAction=null;},undo?10000:5000);
}
function railItem(label,icon,action,active,count){
  return `<button class="rail-item${active?' is-ativo':''}" ${action}${active?' aria-current="page"':''}><span class="rail-ic">${ico(icon,20)}</span><span>${label}</span>${count===undefined?'':`<span class="rail-conta">${count}</span>`}</button>`;
}
function counterDrums(value,unit,index){
  let cells;
  if(index===1){
    const [whole,fraction]=String(value).split(',');
    cells=[...whole.padStart(2,'0')];
    if(fraction)cells.push(','+fraction);
    cells.push('%');
  }else if(index===2){
    cells=[...String(value).padStart(2,'0'),unit.trim().replace(/\s/g,'')];
  }else{
    cells=[...String(value).padStart(3,'0')];
  }
  const drums=cells.map((text,i)=>`<span class="tambor${i===cells.length-1?' tambor-fim':''}${text.length>1?' tambor-curto':''}">${text}</span>`).join('');
  return `<span class="tambores" aria-hidden="true" style="--casas:${cells.length}">${drums}</span>`;
}
function renderRail(){
  const page=activePage==='caderno'?'progresso':activePage==='vivencia'?'explorar':activePage;
  const nav=Object.entries(menus).map(([id,name])=>railItem(name,menuIcons[id],`data-page="${id}"`,page===id,id==='explorar'?cards.length:undefined)).join('');
  $('#railnav').innerHTML=nav;
  $('#railBooks').innerHTML=Object.entries(librarySections).map(([id,s])=>railItem(s.name,s.icon,'data-page="'+id+'"',page===id)).join('');
  $('#mobnav').innerHTML=nav+railItem('Catálogos','library','data-page="acervos"',catalogPages.includes(page));
  $('#railstatus').innerHTML=[['favoritas','Favoritas','bookmark',state.favorites.length],['andamento','Em andamento','circle-dot',cards.filter(r=>status(r)==='andamento').length],['feitas','Feitas','circle-check',countFull()]]
    .map(([id,name,icon,n])=>railItem(name,icon,`data-filter="${id}"`,page==='explorar'&&visibility===id,n)).join('');
  $('#odometer').innerHTML=progressMetrics().map(({value,unit,label,action},i)=>{
    return `<button class="partida-linha partida-${i}" ${action} aria-label="${label} · ${value}${unit}">${counterDrums(value,unit,i)}<span>${i===0?'de '+cards.length+' experiências vividas':label}</span></button>`;
  }).join('');
}
function applyPage(id,top=true){
  if(!Object.hasOwn(menus,id)&&!catalogPages.includes(id)&&id!=='caderno')id='inicio';
  if(id==='inicio'&&activePage!==id)invited=null;
  activePage=id;
  if(location.hash!=='#'+id)history.pushState({atlasPage:id},'','#'+id);
  render();if(top){window.scrollTo({top:0,behavior:'instant'});$('#main').focus({preventScroll:true});}
}
function readerActive(){return activePage==='vivencia'&&!!$('#reader');}
function render(){
  unmountHighlights();
  stopListLoading();
  const main=$('#main');
  if(activePage!=='trapacas'&&cheatsRevealed){
    cheatsRevealed=false;filterState('trapacas').q='';
  }
  document.body.dataset.page=activePage;
  if(activePage!=='inicio')highlightIndex=0;
  renderRail();document.body.classList.toggle('map-page',activePage==='mapa');
  const focusId=activePage==='vivencia'?openId:state.last?.id;
  const image=focusId&&focusId!=='no-flusher-tags'?covers[focusId]:hero;
  if($('#sceneLight').getAttribute('src')!==image)$('#sceneLight').src=image;
  const library=librarySections[activePage],search=$('#search');
  search.disabled=activePage==='trapacas'&&!cheatsRevealed;
  search.placeholder=search.disabled?'Revele as trapaças para buscar':library?'Buscar em '+library.name.toLocaleLowerCase('pt-BR'):'Buscar experiência, lugar ou personagem';
  search.setAttribute('aria-label',library?search.placeholder:'Buscar no atlas');
  search.value=library?filterState(libraryLocation().key).q:activePage==='explorar'?query:'';
  if(activePage==='mapa'){
    disposePreview();
    if(!$('#worldSurface'))mountWorldPage(main);else syncMapPage();
    return;
  }
  unmountWorldPage();disposePreview();
  const warning=storageIssue?'<p class="painel vidro t-corpo" role="alert">O navegador não conseguiu guardar o progresso automaticamente. Exporte seu JSON para conservar as marcas desta sessão.</p>':'';
  if(activePage==='vivencia'){main.innerHTML=warning+'<article id="reader" class="secao" aria-labelledby="titleReader"></article>';drawReader();return;}
  if(library){main.innerHTML=warning+libraryPage();focusGarmentRoute();libraryResults();return;}
  if(activePage==='acervos'){main.innerHTML=warning+booksHome();return;}
  main.innerHTML=warning+({inicio:homePage,explorar:catalog,progresso:progressPage,caderno:notebook})[activePage]();
  if(activePage==='inicio')mountHighlights();
  if(activePage==='explorar')results();
}
function art(id,cl='img',eager=false){
  return `<img class="${cl}" alt="" ${eager?'fetchpriority="high"':'loading="lazy"'} decoding="async" src="${covers[id]}">`;
}
function foto(id,alternate=false,eager=false){return `<span class="foto${alternate?' foto-b':''}"><span class="foto-caixa">${art(id,'img',eager)}</span></span>`;}
function button(label,action,icon,cls='btn-vidro btn-m'){return `<button class="${cls}" ${action}>${icon?ico(icon):''}${label}</button>`;}
function primary(label,action,icon='arrow-right'){return `<button class="btn-sol" ${action}>${label}<span class="esfera">${ico(icon,20)}</span></button>`;}
function elo(label,action){return `<button class="elo" ${action}>${label}<span class="gota">${ico('arrow-right',16)}</span></button>`;}
function favButton(r){
  const saved=state.favorites.includes(r.id);
  return `<button class="glifo" data-favorite="${r.id}" aria-pressed="${saved}" aria-label="${saved?'Remover dos favoritos':'Favoritar'} · ${esc(r.titulo)}">${ico(saved?'bookmark-filled':'bookmark',20)}</button>`;
}
function placeLabel(group,icon=''){return `<span class="placa-apoio"><span class="placa"><img class="placa-folha" src="${palmLeaf}" alt=""><span class="placa-txt">${icon?ico(icon,16):''}${esc(group)}</span></span></span>`;}
function currentStep(r){return state.last?.id===r.id?state.last.i:state.positions[r.id]??nextIndex(r);}
function ring(r,large=false){
  const n=done(r.id).length,total=r.etapas.length;
  return `<span class="anel${large?' anel-grande':''}" role="img" aria-label="${n} de ${total} etapas feitas" style="--arco:${100*n/total}%"><span class="anel-miolo"><span class="anel-n">${n}</span><span class="anel-de">DE ${total}</span></span></span>`;
}
function leds(r,i=done(r.id).length||state.positions[r.id]!==undefined?currentStep(r):-1){
  const marks=done(r.id);
  return `<span class="trilho" role="img" aria-label="${marks.length} de ${r.etapas.length} etapas feitas">${r.etapas.map((_,n)=>`<span class="seg${marks.includes(n)?' seg-f':i===n?' seg-a':''}"></span>`).join('')}</span>`;
}
function experienceHighlight(r,theme){
  const i=currentStep(r),e=r.etapas[i],n=r.etapas.length;
  const pano=r.id==='no-flusher-tags',opened=state.last?.id===r.id||state.positions[r.id]!==undefined||done(r.id).length>0;
  const label=isFull(r)?'Vivência concluída':opened?'Continue de onde parou':'Por onde começar';
  const action=isFull(r)?'Rever':opened?'Retomar':'Começar';
  return `<div class="heroi${pano?'':' heroi-foto'}" style="--placa-cor:var(--${theme.color})">
    ${pano?`<img class="heroi-img" src="${hero}" alt="" fetchpriority="high">`:art(r.id,'porta-luz',true)}<div class="heroi-veu"></div>
    <div><div class="neon-linha"></div><div class="heroi-topo"><p class="t-neon">${label}</p><div class="heroi-lado">${placeLabel(theme.tag||r.grupo,theme.icon)}${favButton(r)}</div></div></div>
    <div class="heroi-centro"><div class="heroi-meio"><h1 class="t-cartaz">${esc(r.titulo)}</h1></div>${pano?'':foto(r.id,true)}</div>
    <div class="heroi-painel vidro">${ring(r,true)}<div class="heroi-info"><p class="t-rotulo">Etapa ${i+1} de ${n}</p><p class="t-titulo-s">${esc(e.nome)}</p><p class="t-apoio">Pista: ${esc(e.pista)}</p></div>
    <div class="acoes">${primary(`${action} etapa ${i+1}`,`data-open="${r.id}" data-index="${i}"`)}${button(`Ver as ${n} etapas`,`data-open="${r.id}" data-outline`,'','btn-vidro')}</div></div></div>`;
}
const highlights=[
  {id:'no-flusher-tags',icon:'scan-line',color:'coral'},
  {tag:'Encontros',icon:'circle-help',color:'lacre',title:'Um desvio no caminho',copy:'Escolha um encontro do mundo aberto. A foto fica guardada até você pedir.',link:'Ver encontros',section:'eventos',cat:'random-event',image:'eventos'},
  {tag:'Colecionáveis',icon:'book-open',color:'ambar',title:'Complete a estante',copy:'Veja quais quadrinhos faltam na sua coleção e escolha a próxima edição.',link:'Abrir quadrinhos',section:'colecionaveis',cat:'comics',image:'colecionaveis'},
  {tag:'Segredos',icon:'map-pinned',color:'mangue',title:'Siga uma pista local',copy:'Explore os easter eggs de Leonida. Você escolhe quando revelar a foto e o lugar.',link:'Procurar segredos',section:'locais',cat:'easter-egg',image:'locais'},
  {id:'desafios-condicionamento',tag:'Condicionamento',icon:'dumbbell',color:'laranja'},
  {tag:'Estilo',icon:'shirt',color:'rosa',title:'Mude o visual',copy:'Escolha uma peça para Jason ou Lucia e consulte onde encontrá-la.',link:'Abrir guarda-roupa',section:'equipamentos',cat:'guarda-roupa',image:'sec:roupas'},
  {tag:'Locais seguros',icon:'house',color:'mangue',title:'Um lugar para voltar',copy:'Da casa de Jason aos apartamentos da cidade, escolha uma residência para visitar no mapa.',link:'Ver residências',section:'locais',cat:'safehouse',cover:'celulares-cobertura'},
  {tag:'Arsenal',icon:'crosshair',color:'lacre',title:'Uma arma para a coleção',copy:'Consulte as armas únicas e marque as que já estão no inventário.',link:'Ver armas únicas',section:'equipamentos',cat:'unique-weapon',image:'sec:armas'},
  {tag:'Garagem',icon:'car-front',color:'ambar',title:'Escolha o próximo carro',copy:'Explore os veículos de destaque e encontre um modelo para a garagem.',link:'Ver veículos',section:'equipamentos',cat:'standout-vehicle',cover:'raros'}
];
function catalogHighlight(s){
  const rows=categoryItems(s.cat),visits=new Set(state.mapVisits),count=rows.filter(r=>isRegistered(r,visits)).length;
  const src=s.cover?covers[s.cover]:acervo.thumbnails[acervo.images[s.image][0]];
  return `<div class="heroi heroi-foto heroi-catalogo" style="--placa-cor:var(--${s.color})">
    <img class="porta-luz" src="${src}" alt="" loading="lazy"><div class="heroi-veu"></div><img class="destaque-paisagem" src="${src}" alt="" loading="lazy">
    <div><div class="neon-linha"></div><div class="heroi-topo"><p class="t-neon">Para explorar</p>${placeLabel(s.tag,s.icon)}</div></div>
    <div class="heroi-centro"><div class="heroi-meio"><h1 class="t-cartaz">${s.title}</h1></div></div>
    <div class="heroi-painel vidro"><div class="heroi-info"><p class="t-rotulo">${categoryName(s.cat)}</p><p class="t-apoio">${s.copy}</p><span class="destaque-conta">${numberBR(count)} de ${numberBR(rows.length)} registrados</span></div>
    <a class="btn-sol" href="${bookHref(s.section,s.cat)}" data-library-link>${s.link}<span class="esfera">${ico('arrow-right',20)}</span></a></div></div>`;
}
function featured(){
  const last=state.last?.id,items=highlights.slice();
  if(last){
    const previous=items.findIndex(s=>s.id===last);
    items.unshift(previous<0?{id:last,icon:'bookmark',color:'coral'}:items.splice(previous,1)[0]);
  }
  highlightIndex=Math.min(highlightIndex,items.length-1);
  const slides=items.map((s,i)=>`<div class="destaque-slide" role="group" aria-roledescription="slide" aria-label="${i+1} de ${items.length}" ${i===highlightIndex?'':'inert aria-hidden="true"'}>${s.id?experienceHighlight(db.get(s.id),s):catalogHighlight(s)}</div>`).join('');
  const steps=items.map((s,i)=>`<button type="button" data-highlight="step" data-index="${i}" aria-label="Convite ${i+1} de ${items.length} · ${esc(s.title||db.get(s.id).titulo)}"></button>`).join('');
  return `<section class="destaques" aria-roledescription="carrossel" aria-label="Convites para explorar Leonida"><div class="destaque-slides">${slides}</div>
    <div class="destaque-controles"><span class="destaque-indice" aria-hidden="true"></span><div class="destaque-marcas" aria-hidden="true">${items.map(()=>'<span></span>').join('')}</div>
    <button type="button" data-highlight="prev" aria-label="Convite anterior">${ico('chevron-left')}</button><button type="button" data-highlight="play"></button><button type="button" data-highlight="next" aria-label="Próximo convite">${ico('chevron-right')}</button></div>
    <div class="destaque-passos" role="group" aria-label="Convites do carrossel">${steps}</div>
    <span class="sr-only" role="status" data-slide-status></span></section>`;
}
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
let highlightIndex=0,highlightsPaused=reducedMotion.matches,unmountHighlights=()=>{};
function mountHighlights(){
  const root=$('.destaques'),slides=[...root.querySelectorAll('.destaque-slide')];
  const marks=[...root.querySelector('.destaque-marcas').children],play=root.querySelector('[data-highlight=play]');
  const steps=[...root.querySelector('.destaque-passos').children];
  let timer,visible=false;
  function update(){
    slides.forEach((slide,i)=>{
      const active=i===highlightIndex;
      slide.inert=!active;slide.setAttribute('aria-hidden',String(!active));marks[i].classList.toggle('atual',active);
      if(active)steps[i].setAttribute('aria-current','step');else steps[i].removeAttribute('aria-current');
      steps[i].title=active?(highlightsPaused?'Reproduzir carrossel':'Pausar carrossel'):slide.querySelector('h1').textContent;
      steps[i].setAttribute('aria-description',active?steps[i].title:'Mostrar este convite');
    });
    root.querySelector('.destaque-indice').textContent=String(highlightIndex+1).padStart(2,'0')+' / '+String(slides.length).padStart(2,'0');
    play.innerHTML=ico(highlightsPaused?'circle-play':'pause',18);
    play.title=highlightsPaused?'Reproduzir carrossel':'Pausar carrossel';play.setAttribute('aria-label',play.title);
  }
  function schedule(){
    clearTimeout(timer);
    if(!visible||highlightsPaused||document.hidden)return;
    timer=setTimeout(()=>{
      const reading=slides[highlightIndex].matches(':focus-within')||
        (matchMedia('(min-width: 921px) and (hover: hover)').matches&&slides[highlightIndex].matches(':hover'));
      if(reading)schedule();else advance(1,false);
    },9000);
  }
  function advance(direction,manual){
    highlightIndex=(highlightIndex+direction+slides.length)%slides.length;
    update();
    if(manual)root.querySelector('[data-slide-status]').textContent=`Convite ${highlightIndex+1} de ${slides.length}. ${slides[highlightIndex].querySelector('h1').textContent}`;
    schedule();
  }
  root.onclick=e=>{
    const control=e.target.closest('[data-highlight]');if(!control)return;
    if(control.dataset.highlight==='step'){
      const index=Number(control.dataset.index);
      if(index!==highlightIndex){advance(index-highlightIndex,true);return;}
    }
    if(control===play||control.dataset.highlight==='step'){highlightsPaused=!highlightsPaused;update();schedule();return;}
    highlightsPaused=true;advance(control.dataset.highlight==='next'?1:-1,true);
  };
  root.addEventListener('focusin',e=>{
    if(e.target!==play&&!e.target.matches('[data-highlight=step]')){highlightsPaused=true;update();schedule();}
  });
  const observeMotion=()=>{if(reducedMotion.matches){highlightsPaused=true;update();schedule();}};
  const observer=new IntersectionObserver(([entry])=>{visible=entry.intersectionRatio>=0.4;schedule();},{threshold:[0,.4]});
  observer.observe(root);document.addEventListener('visibilitychange',schedule);reducedMotion.addEventListener('change',observeMotion);
  update();
  unmountHighlights=()=>{clearTimeout(timer);observer.disconnect();document.removeEventListener('visibilitychange',schedule);reducedMotion.removeEventListener('change',observeMotion);unmountHighlights=()=>{};};
}
const mapQueue=['randy-lista','tyrone-laboratorios','wyman-oficina','peewees','casal-meditacao','turistas-gellhorn','yago-corridas','cheetah','cal-pesca','bret-caca'];
const routeHints={'yago-corridas':{label:'Procure o convite com ampulheta'},'randy-lista':{label:'Consulte a lista de veículos de Randy'},'tyrone-laboratorios':{label:'Confira a aba Roubos'},'wyman-oficina':{label:'Confira o modelo pedido no celular'},peewees:{label:'Procure os quatro outdoors'},'casal-meditacao':{label:'Convide o parceiro antes de ir'},cheetah:{label:'Confira o pedido no diário'},'no-flusher-tags':{label:'Investigue as marcas na calçada'},kirk:{label:'Partir do primeiro avistamento no pântano'}};
let invited=null;
function ticket(again=false){
  const pool=cards.filter(r=>!isFull(r));
  if(!pool.length)return '';
  if(again||!pool.includes(invited)){
    const choices=pool.length>1?pool.filter(r=>r!==invited):pool;
    invited=choices[Math.floor(Math.random()*choices.length)];
  }
  const r=invited,n=done(r.id).length,total=r.etapas.length;
  return `<section class="bilhete-apoio" aria-label="Convite para explorar"><div class="bilhete"><div class="bilhete-corpo"><span class="meio-tom"></span>${foto(r.id,false,true)}
    <div class="bilhete-txt"><span class="bilhete-rotulo">${ico('compass',16)}Convite para explorar</span><h2 class="bilhete-titulo">${esc(r.titulo)}</h2><span class="bilhete-pista">${n?`Você já fez ${n} de ${total} etapas. Continue pela próxima pista.`:`${total} etapas para descobrir · ${esc(r.local.split(' · ')[0])}`}</span></div></div>
    <div class="bilhete-canhoto"><span class="meio-tom"></span>${button(n?'Continuar':'Abrir convite',`data-open="${r.id}" data-index="${nextIndex(r)}"`,'arrow-right','btn-tinta')}${pool.length>1?button('Outro convite','data-reroll','rotate-ccw','bilhete-trocar'):''}</div></div></section>`;
}
function doorCard(key,d){
  return `<button class="porta" data-door="${key}">${art(d.image,'porta-luz')}<span class="porta-veu"></span><span class="porta-txt"><span class="t-titulo">${d.title}</span><span class="t-apoio">${d.copy}</span></span><span class="porta-capa">${art(d.image)}</span><span class="esfera porta-esfera">${ico('arrow-right',18)}</span></button>`;
}
function listRow(id,n,playing=false,hints={}){
  const r=db.get(id),i=currentStep(r),total=r.etapas.length,h=hints[id],qty=`<span class="conta">${done(id).length}/${total}</span>`;
  return `<button class="linha-item" data-open="${id}">${playing?ring(r):foto(id,n%2===1)}<span class="linha-txt"><span class="t-titulo-s">${esc(r.titulo)}</span><span class="t-apoio">${esc(playing?`Etapa ${i+1} · ${r.etapas[i].nome}`:h?.label||r.local)}</span>${playing?`<span class="linha-led">${leds(r,i)}${qty}</span>`:''}</span>${playing?'':`${leds(r)}${qty}<span class="gota">${ico('chevron-right',18)}</span>`}</button>`;
}
function collection(title,ids,{desc='',emptyText='',playing=false,hints={},extra='',cls=''}={}){
  return `<section class="painel vidro ${cls}"><div class="painel-cab"><h2 class="t-secao">${title}</h2>${desc?`<p class="t-corpo">${desc}</p>`:''}</div>${ids.map((id,n)=>listRow(id,n,playing,hints)).join('')||`<p class="t-corpo">${emptyText}</p>`}${extra}</section>`;
}
function homePage(){
  const playing=cards.filter(r=>status(r)==='andamento').map(r=>r.id);
  return featured()+ticket()+`<section class="secao"><div class="secao-cab"><div class="secao-txt"><h2 class="t-secao">Qual é a vontade de hoje?</h2><p class="t-corpo">Seis portas de entrada. Nenhuma mostra o desfecho.</p></div>${elo(`Ver as ${cards.length} vivências`,'data-all-cards')}</div><div class="portas">${Object.entries(doors).map(([k,d])=>doorCard(k,d)).join('')}</div></section>
    <div class="duas">${collection('Roteiros pelo mapa',mapQueue,{cls:'duas-a',hints:routeHints})}${collection('Em andamento',playing,{cls:'duas-b',desc:playing.length?`${playing.length} ${playing.length===1?'vivência aberta':'vivências abertas'}.`:'',emptyText:'Quando você confirmar uma etapa, a vivência aparece aqui.',playing:true,extra:elo('Ver meu progresso','data-page="progresso"')})}</div>
    ${collection('Para outra noite',['no-flusher-tags','kirk','ufo','capri','celulares-cobertura','musica','naufragios','bancos'],{hints:routeHints})}`;
}
function heading(title,sub=''){return `<header class="secao-cab"><div class="secao-txt"><h1 class="t-secao">${title}</h1>${sub?`<p class="t-corpo">${sub}</p>`:''}</div></header>`;}
function card(r){
  const id=r.id,s=status(r),n=done(id).length;
  return `<article class="mission painel vidro-leve" data-card="${id}" data-state="${s}">
    <div class="mission-top"><button class="mission-photo" data-open="${id}" aria-label="Abrir ${esc(r.titulo)}">${foto(id)}</button>${favButton(r)}</div><span class="t-rotulo">${esc(r.grupo)}</span>
    <h3 class="t-titulo"><button data-open="${id}">${esc(r.titulo)}</button></h3><p class="t-apoio">${esc(r.local.split(' · ')[0])}</p>
    <div class="linha-led">${leds(r)}<span class="conta">${n}/${r.etapas.length}</span></div>
    <div class="mission-foot"><span class="t-apoio">${oneStatus[s]}</span>${button(s==='feitas'?'Reabrir':'Concluir',`data-complete="${id}" aria-pressed="${s==='feitas'}" aria-label="${s==='feitas'?'Reabrir':'Concluir'} ${esc(r.titulo)}"`,s==='feitas'?'rotate-ccw':'check')}</div></article>`;
}
function catalog(){
  return `<section class="secao" id="browse"><header class="secao-cab"><div class="secao-txt"><h1 class="t-secao">${door?doors[door].title:'Experiências'}</h1><span id="count" aria-live="polite" class="t-corpo"></span></div>${door?elo('Ver todas as vivências','data-all-cards'):''}</header>
    <div class="painel vidro filtros"><div class="acoes">${['Todas','Mistérios','Personagens','Garagem'].map(g=>button(g==='Todas'?'Tudo':g,`data-group="${g}" aria-pressed="${group===g}"`)).join('')}</div>
    <label class="campo"><span>Categorias</span><select id="groupSel" class="campo-entrada" aria-label="Todas as categorias">${['Todas',...groups].map(g=>`<option ${g===group?'selected':''}>${esc(g)}</option>`).join('')}</select></label>
    <label class="campo"><span>Progresso</span><select class="campo-entrada" id="stateSel" aria-label="Filtrar por progresso">${Object.entries(states).map(([k,v])=>`<option value="${k}" ${k===visibility?'selected':''}>${v}</option>`).join('')}</select></label></div>
    <div id="results" class="portas"></div></section>`;
}
function matches(r){
  if(door&&!doors[door].ids.includes(r.id))return false;
  if(group!=='Todas'&&r.grupo!==group)return false;
  if(visibility==='favoritas'&&!state.favorites.includes(r.id))return false;
  if(['abertas','andamento','feitas'].includes(visibility)&&status(r)!==visibility)return false;
  return norm(query).trim().split(/\s+/).every(q=>index.get(r.id).includes(q));
}
let listObserver=null;
function stopListLoading(){
  listObserver?.disconnect();
  listObserver=null;
  document.querySelector('.fim-lista')?.remove();
}
function loadOnScroll(container,items,draw,shown,batch,remember,root=null){
  stopListLoading();
  if(shown>=items.length)return;
  const end=document.createElement('div');
  end.className='fim-lista';
  end.setAttribute('aria-hidden','true');
  container.after(end);
  function append(count){
    const next=Math.min(shown+count,items.length);
    container.insertAdjacentHTML('beforeend',items.slice(shown,next).map(draw).join(''));
    shown=next;
    remember(next);
  }
  if(!window.IntersectionObserver){append(items.length);end.remove();return;}
  listObserver=new IntersectionObserver(([entry],observer)=>{
    if(observer!==listObserver||!entry.isIntersecting||!end.isConnected)return;
    observer.unobserve(end);
    append(batch);
    if(shown===items.length)stopListLoading();
    else observer.observe(end);
  },{root,rootMargin:'0px 0px 240px 0px'});
  listObserver.observe(end);
}
function results(){
  const list=ordered.filter(matches);$('#count').textContent=list.length+' '+(list.length===1?'experiência':'experiências');
  $('#results').innerHTML=list.slice(0,limit).map(card).join('')||`<div class="painel vidro vazio">${ico('search',26)}<h3 class="t-titulo">Nenhuma vivência por aqui</h3><p class="t-corpo">Experimente outro termo ou remova os filtros.</p>${button('Limpar filtros','data-clear','rotate-ccw')}</div>`;
  loadOnScroll($('#results'),list,card,limit,12,n=>{limit=n;});
}
function progressMetrics(){
  const trophies=[...mapObjectives.values()].filter(o=>!o.goal);
  const percent=Math.floor((completionWeight()+1e-9)*100)/100;
  return [
    {value:countFull(),unit:' / '+cards.length,label:'Experiências vividas',action:'data-filter="feitas"',icon:'compass'},
    {value:numberBR(percent),unit:'%',label:'Conclusão do jogo',action:'data-map-tab="100"',icon:'list-checks'},
    {value:trophies.filter(objectiveDone).length,unit:' / '+trophies.length,label:'Troféus confirmados',action:'data-map-tab="trofeus"',icon:'trophy'}
  ];
}
function progressPage(){
  const playing=cards.filter(r=>status(r)==='andamento').map(r=>r.id);
  const oldMarks=reviewOldMarks && (isFull(db.get('merle'))||done('meta-trabalho').includes(0));
  return heading('Meu progresso','Suas marcações e anotações ficam salvas neste navegador.')+
    `<div class="metricas">${progressMetrics().map(({value,unit,label,action,icon},i)=>`<button class="painel vidro metrica partida-${i}" ${action}>${ico(icon,21)}<strong class="partida-num">${value}<small>${unit}</small></strong><span>${label}</span></button>`).join('')}</div>
    ${oldMarks?`<section class="painel vidro"><div class="painel-cab"><h2 class="t-secao">Revisar marcas iniciais</h2><p class="t-corpo">Uma versão anterior marcava Merle e a campanha ao abrir o Atlas. Você pode desmarcar o que ainda não fez.</p></div><div class="acoes">${isFull(db.get('merle'))?button('Desmarcar as etapas de Merle','data-review-mark="merle"','rotate-ccw'):''}${done('meta-trabalho').includes(0)?button('Desmarcar a campanha','data-review-mark="meta-trabalho"','rotate-ccw'):''}${button('Manter as marcas atuais','data-review-keep','check')}</div></section>`:''}
    <section class="painel vidro"><div class="painel-cab"><h2 class="t-secao">Minha partida</h2><p class="t-corpo">Os contadores usam as etapas e metas que você confirma. Confira a porcentagem oficial nas estatísticas do jogo.</p></div>
    <div class="acoes">${button('Checklist de 100%','data-map-tab="100"','circle-check')}${button('Troféus no mapa','data-map-tab="trofeus"','trophy')}${button('Capturas e fontes','data-page="caderno"','images')}</div></section>
    <div class="duas">${collection('Em andamento',playing,{cls:'duas-a',playing:true,emptyText:'Marque uma etapa de qualquer vivência para acompanhá-la aqui.'})}${collection('Favoritas',state.favorites,{cls:'duas-b',emptyText:'Use o marcador de uma vivência para guardá-la aqui.'})}</div>
    <div>${elo('Ver vivências concluídas','data-filter="feitas"')}</div>`;
}
function notebook(){
  const notes=[['sintese','Síntese e limites'],['misterios','Mistérios e conspirações'],['personagens','Personagens e diálogos'],['completude','Metas, troféus e trapaças'],['exploracao','Veículos, dinheiro e exploração']];
  return '<div>'+button('Voltar ao progresso','data-page="progresso"','arrow-left')+'</div>'+heading('Capturas e fontes','As 15 capturas de referência usadas para montar o Atlas.')+
  `<div class="portas shots">${photos.map((p,i)=>`<button class="shot vidro-leve" data-picture="${i}"><img src="${p.src}" loading="lazy" alt=""><span class="t-titulo-s">${String(i+1).padStart(2,'0')} · ${esc(p.name)}</span></button>`).join('')}</div>
  <div class="duas"><section class="painel vidro duas-b"><h2 class="t-secao">Cadernos de pesquisa</h2><p>Os textos completos contêm spoilers e acompanham o ZIP na pasta pesquisa.</p>${notes.map(([id,t])=>`<a class="elo" target="_blank" rel="noopener" href="pesquisa/${id}.md">${t} ${ico('arrow-up-right',16)}</a>`).join('')}</section>
  <section class="painel vidro duas-b"><h2 class="t-secao">Relatos de jogadores</h2><p>Dois jogadores descreveram onde travaram no caso dos turistas. Outros contam por que escolheram Kyle, Billy ou Kenton e como alternaram coleções com corridas durante a platina.</p>${[['Fórum da Push Square','https://www.pushsquare.com/forums/ps5/gta6_thread?start=560'],['Secundárias favoritas · Reddit','https://www.reddit.com/r/GTA/comments/1y8fjfm/what_is_your_favourite_gta_vi_side_quest_thus_far/'],['Diário de platina · Reddit','https://www.reddit.com/r/Trophies/comments/1ye7mtv/grand_theft_auto_vi_just_got_the_gta_6_platinum/']].map(([t,u])=>`<a class="elo" target="_blank" rel="noopener" href="${u}">${t} ${ico('arrow-up-right',16)}</a>`).join('')}</section></div>
  <p class="t-apoio">As capturas documentam a partida. As capas são ilustrações criadas para o catálogo. Guias, relatos e interpretações aparecem nas fontes de cada experiência.</p><p class="t-apoio">Fotografias dos catálogos têm crédito e fonte ao ampliar. Parte das capturas e dos nomes de áreas vem do <a href="https://github.com/fbritoferreira/gta6" target="_blank" rel="noopener noreferrer">Open GTA 6 Map</a>, sob <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>. As imagens do jogo são da Rockstar Games. O atlas vinculou os pontos pelas coordenadas e redimensionou as capturas.</p>`;
}
