'use strict';
const librarySections={
  eventos:{name:'Eventos aleatórios',icon:'circle-help',intro:'As experiências do atlas têm roteiros por etapas. Aqui você registra os encontros do mundo aberto, como o primeiro avistamento do Mr. Manguezal. Um evento pode acontecer em vários lugares.',default:'random-event',groups:[['Encontros',['random-event']]]},
  colecionaveis:{name:'Colecionáveis',icon:'layers',intro:'Abra uma coleção para ver o que falta e revelar onde procurar cada peça.',default:'colecoes',groups:[['Coleções','collectibles'],['Álbuns de cartas','collectible-cards']]},
  equipamentos:{name:'Garagem e inventário',icon:'backpack',intro:'Consulte veículos, roupas e equipamentos. Veja onde encontrar cada peça ou mudar o visual.',default:'vehicle-spawn',groups:[['Veículos','vehicles'],['Roupas','style'],['Cabelo e maquiagem',['beleza','haircut']],['Armas e itens','weapons']]},
  animais:{name:'Animais',icon:'paw-print',intro:'Marque as espécies que já escaneou com o WAiNK. Abra o habitat para planejar a próxima saída.',default:'fauna',groups:[['Fauna','wildlife']]},
  locais:{name:'Locais e segredos',icon:'map-pinned',intro:'Explore os easter eggs, siga as estações do portal ou escolha um lugar para visitar.',default:'easter-egg',groups:[['Segredos',['easter-egg','vice-city-portal']],['Lugares',['landmark','safehouse','fire-station','hospital','police-station']],['Comida e bebida','food-drink']]},
  trapacas:{name:'Trapaças',icon:'gamepad-2',intro:'Depois dos créditos, abra Progresso › Trapaças no jogo. Se o código já aparece, pode usar. Se estiver bloqueado, confira no cartão o que falta fazer. O que você fez durante a campanha também conta.'}
};
const cheatGroups=[
  ['jogador','Personagem','footprints'],['combate','Combate','crosshair'],['veiculos','Veículos','car'],
  ['ambiente','Hora e clima','clock-3'],['filtros','Filtros de imagem','image']
].map(([slug,label,icon])=>({slug,label,icon,guide:db.get('cheats-'+slug)}));
const cheatTotal=cheatGroups.reduce((total,g)=>total+g.guide.etapas.length,0);
let cheatsRevealed=false;
const sectionFilters=new Map();
const garmentCat={id:'guarda-roupa',name:'Guarda-roupa',group:'style'};
const beautyCat={id:'beleza',name:'Catálogo de beleza',group:'beleza'};
const libraryCategories=new Map([...categories,[garmentCat.id,garmentCat],[beautyCat.id,beautyCat]]);
const garmentLabels={Hoodies:'Moletons',Shirts:'Camisas','T-Shirts':'Camisetas',Pants:'Calças',Dresses:'Vestidos',Jackets:'Jaquetas',Jeans:'Jeans',Hats:'Chapéus',Shoes:'Calçados',Sneakers:'Tênis',Outfits:'Conjuntos',Boots:'Botas',Swimsuits:'Trajes de banho',Shorts:'Shorts',Eyewear:'Óculos'};
const libraryData=new Map(),libraryPoints=new Map(),libraryById=new Map();
const categoryName=id=>categoryDesign[id]?.[0]||libraryCategories.get(id)?.name||id;
const categoryIcon=id=>categoryDesign[id]?.[1]||(id==='guarda-roupa'?'shirt':id==='beleza'?categoryDesign.haircut[1]:'layers');
function categoryItems(cat){
  if(libraryData.has(cat))return libraryData.get(cat);
  const c=libraryCategories.get(cat),rows=[];
  if(!c)return rows;
  if(c===garmentCat){
    for(const [id,name,type,price,shops,pattern] of acervo.wardrobe){
      rows.push({id,name,cat,points:[],type,price,shops,pattern,who:acervo.style.wearers[id],visits:[id]});
    }
  }else if(c===beautyCat){
    for(const [id,name,type,who,price,salons,unlock] of acervo.style.beauty)
      rows.push({id,name,cat,points:[],type,price,who:[who],salons,unlock,visits:[id]});
  }else if(c.group==='wildlife'||cat==='vehicle-spawn'){
    for(const d of discoveryRows(c)){
      const id='discovery:'+d.id;
      rows.push({id,name:d.name,cat,discovery:d,points:d.points,visits:[id]});
    }
  }else{
    const grouped=new Map();
    for(const p of c.points){
      const name=tracker.aliases[p.id]||p.name,key=c.grouped?name:p.id;
      if(!grouped.has(key))grouped.set(key,{id:p.id,name,cat,points:[]});
      const row=grouped.get(key);row.points.push(p);libraryPoints.set(p.id,row);
    }
    for(const row of grouped.values()){
      row.visits=row.points.map(p=>p.id);
      if(row.points.length>1)row.visits.unshift('registro:'+row.id);
      rows.push(row);
    }
  }
  if(cat!=='vice-city-portal')rows.sort((a,b)=>a.name.localeCompare(b.name,'en',{numeric:true,sensitivity:'base'}));
  for(const row of rows)libraryById.set(row.id,row);
  libraryData.set(cat,rows);return rows;
}
function rowPhoto(r){
  if(acervo.images[r.id])return r.id;
  return r.points.find(p=>acervo.images[p.id])?.id;
}
function bookGroups(key){
  return librarySections[key].groups.map(([label,group])=>{
    const ids=Array.isArray(group)?group:[...libraryCategories.values()].filter(c=>c.group===group).map(c=>c.id);
    if(group==='style'){ids.splice(ids.indexOf('haircut'),1);ids.unshift(...ids.splice(ids.indexOf('guarda-roupa'),1));}
    if(group==='vehicles')ids.sort((a,b)=>['vehicle-spawn','standout-vehicle','wyman-car','vehicle-request'].includes(b)-['vehicle-spawn','standout-vehicle','wyman-car','vehicle-request'].includes(a));
    return {label,ids};
  });
}
const bookIndexes={'colecoes':'collectibles','cartas':'collectible-cards','fauna':'wildlife'};
function libraryLocation(){
  if(activePage==='trapacas'){
    const slug=location.hash.split('/')[1];
    return {key:'trapacas',cat:cheatGroups.some(g=>g.slug===slug)?slug:'todas'};
  }
  const section=librarySections[activePage],groups=bookGroups(activePage);
  const requested=location.hash.slice(1).split('/')[1],available=groups.flatMap(g=>g.ids);
  const ownIndex=id=>bookIndexes[id]&&available.some(k=>libraryCategories.get(k).group===bookIndexes[id]);
  const cat=available.includes(requested)||ownIndex(requested)?requested:section.default;
  const group=groups.find(g=>g.ids.includes(cat))||groups.find(g=>g.ids.some(k=>libraryCategories.get(k).group===bookIndexes[cat]))||groups[0];
  return {section,groups,cat,group,isIndex:!!bookIndexes[cat],key:activePage+'/'+cat};
}
function filterState(key){
  if(!sectionFilters.has(key))sectionFilters.set(key,{q:'',state:'todos',who:'todos',type:'todos',limit:24});
  return sectionFilters.get(key);
}
function isRegistered(row,visits){
  if(isMarioCap(row)&&done('mario').includes(1))return true;
  return row.visits.some(id=>visits.has(id));
}
function bookHref(sec,cat){return '#'+sec+(cat?'/'+cat:'');}
function bookLink(text,sec,cat,cls='btn-vidro btn-m',icon='',current=false){
  return `<a class="${cls}" href="${bookHref(sec,cat)}" data-library-link${current?' aria-current="page"':''}>${icon?ico(icon):''}${esc(text)}</a>`;
}
function catalogSource(r){
  return acervo.links[r.id]||'https://www.gtabase.com/gta-6/map/#'+encodeURIComponent(r.points[0]?.id||r.id);
}
function photoAsset(key,cls='',title=''){
  const photo=acervo.images[key];if(!photo)return '';
  const label=title||photo[2];
  return `<button type="button" class="acervo-foto ${cls}" data-library-photo="${esc(key)}" data-photo-label="${esc(label)}" aria-label="Ampliar imagem · ${esc(label)}"><img alt="${esc(label)}" loading="${cls==='acervo-retrato'?'eager':'lazy'}" decoding="async" src="${acervo.thumbnails[photo[0]]}"></button>`;
}
function isSecretPhoto(cat){return ['random-event','easter-egg','vice-city-portal'].includes(cat);}
function photoDisclosure(id,name,cat,position=''){
  if(!acervo.images[id]&&acervo.originalPhotos[id]){
    const [url,author]=acervo.originalPhotos[id];
    return `<div class="registro-original"><a class="elo" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${ico('image',16)} Revelar foto no GTABase ↗</a><small class="t-apoio">${esc(author)} · online${position?' · posição '+esc(position):''}</small></div>`;
  }
  return `<details class="disclosure registro-revelar" data-photo-id="${esc(id)}" data-photo-name="${esc(name)}" data-photo-cat="${esc(cat)}" data-photo-position="${esc(position)}"><summary>${ico('image',16)} Revelar foto ${ico('chevron-down',16)}</summary><div class="foto-conteudo"></div></details>`;
}
document.addEventListener('toggle',event=>{
  const details=event.target;
  if(!details.matches?.('details[data-photo-id]'))return;
  const content=details.querySelector('.foto-conteudo');
  if(!details.open){content.replaceChildren();return;}
  const {photoId:id,photoName:name,photoCat:cat,photoPosition:position}=details.dataset;
  const note=acervo.photoNotes?.[id];
  content.innerHTML=photoAsset(id,'',name)+(note?`<p class="t-apoio">${esc(note)}</p>`:'')+
    (position?mapDeepLink(cat,id,'Ver posição '+position+' da foto no mapa'):'');
},true);
function catalogDoor(href,title,caption,icon,photo){
  const asset=acervo.images[photo],src=asset?acervo.thumbnails[asset[0]]:covers[photo];
  return `<a class="porta acervo-atalho" href="${href}" data-library-link>${src?`<img class="porta-luz" src="${src}" loading="lazy" alt="">`:''}<span class="porta-veu"></span><span class="porta-txt">${ico(icon,22)}<strong class="t-titulo-s">${esc(title)}</strong><span class="t-apoio">${esc(caption)}</span></span>${src?`<span class="porta-capa"><img class="img" src="${src}" loading="lazy" alt=""></span>`:''}<span class="esfera porta-esfera">${ico('arrow-right',16)}</span></a>`;
}
function booksHome(){
  const counts={eventos:categoryItems('random-event').length+' encontros',colecionaveis:'Coleções e álbuns de cartas',equipamentos:'Veículos, roupas e armas',animais:bookGroups('animais')[0].ids.flatMap(categoryItems).length+' espécies',locais:'Easter eggs, portal e lugares',trapacas:cheatTotal+' trapaças'};
  return heading('Catálogos de Leonida')+`<div class="portas">${Object.entries(librarySections).map(([k,s])=>catalogDoor(bookHref(k),s.name,counts[k],s.icon,k==='trapacas'?'cheats-jogador':k)).join('')}</div>`;
}
function cheatsPage(){
  const {cat}=libraryLocation(),section=librarySections.trapacas;
  const tabs=[{slug:'todas',label:'Todas',icon:'layers'},...cheatGroups];
  return `<section class="secao acervo"><header class="painel vidro acervo-cab"><div class="secao-txt"><h1 class="t-secao">${section.name}</h1><p class="t-corpo">${section.intro}</p></div>${foto('cheats-jogador',true)}</header>
    <nav class="acoes acervo-abas abas-trapacas" aria-label="Categorias de trapaças">${tabs.map(g=>bookLink(g.label,'trapacas',g.slug,'btn-vidro btn-m',g.icon,cat===g.slug)).join('')}</nav>
    <div class="painel vidro-leve trava-trapacas"><label class="registro-check"><input type="checkbox" id="cheatReveal" aria-controls="cheatList" ${cheatsRevealed?'checked':''}>Revelar trapaças</label>
    <p class="t-apoio" id="acervoCount" role="status"></p></div><div id="cheatList" class="secao"></div></section>`;
}
const directionNames={'↑':'cima','↓':'baixo','←':'esquerda','→':'direita'};
function cheatEntry(entry){
  const [name,english]=entry.nome.split(' · ');
  const sequence=entry.comando.split(' ');
  return `<article class="vidro-leve registro trapaca-card">
    <header class="trapaca-cab"><span class="trapaca-icone">${ico(entry.icone,24)}</span>
      <div><h3 class="t-titulo-s">${esc(name)}</h3><span class="t-apoio" lang="en">${esc(english)}</span></div></header>
    ${entry.efeito?`<p class="t-corpo">${esc(entry.efeito)}</p>`:''}
    <div class="trapaca-bloco"><h4 class="t-rotulo">Como desbloquear</h4><p class="t-corpo">${esc(entry.requisito)}</p></div>
    <div class="trapaca-bloco trapaca-comando"><h4 class="t-rotulo">${esc(entry.legenda)}</h4><div class="sequencia-trapaca"><span class="sr-only">${sequence.map(k=>directionNames[k]).join(', ')}</span>${sequence.map(k=>`<kbd aria-hidden="true">${k}</kbd>`).join('')}</div></div>
    </article>`;
}
function drawCheats(){
  const {cat,key}=libraryLocation(),groups=cheatGroups.filter(g=>cat==='todas'||g.slug===cat);
  const total=groups.reduce((n,g)=>n+g.guide.etapas.length,0);
  const list=$('#cheatList'),count=$('#acervoCount');
  const nav=$('.abas-trapacas'),active=nav.querySelector('[aria-current]');
  if(nav.scrollWidth>nav.clientWidth){
    const tab=active.getBoundingClientRect(),bar=nav.getBoundingClientRect();
    if(tab.right>bar.right)nav.scrollLeft+=tab.right-bar.right+4;
    else if(tab.left<bar.left)nav.scrollLeft+=tab.left-bar.left-4;
  }
  list.hidden=!cheatsRevealed;
  if(!cheatsRevealed){
    list.replaceChildren();count.textContent=`${total} trapaças ocultas. Marque a opção para ver os nomes, requisitos e códigos.`;return;
  }
  const query=norm(filterState(key).q.trim());
  let matches=0;
  const sections=groups.map(g=>{
    const entries=g.guide.etapas.filter(e=>!query||norm([g.label,e.nome,e.efeito,e.solucao].join(' ')).includes(query));
    matches+=entries.length;
    if(!entries.length)return '';
    return `<section class="secao"><header class="secao-cab"><h2 class="t-secao">${esc(g.label)}</h2></header><div class="acervo-grade">${entries.map(cheatEntry).join('')}</div></section>`;
  }).join('');
  count.textContent=query?`${matches} de ${total} trapaças na busca.`:`${total} trapaças reveladas.`;
  const guide=groups[0].guide;
  const help=disclose('Como usar no jogo',`<p class="t-corpo">${esc(guide.resumo)}</p><p class="t-corpo">Ativar uma trapaça suspende o salvamento e os troféus nessa sessão. Recarregue o save anterior para voltar a progredir.</p>
    <div class="acoes">${guide.fontes.map(f=>`<a class="elo" href="${esc(f.url)}" target="_blank" rel="noopener noreferrer">${esc(f.nome)} ${ico('arrow-up-right',15)}</a>`).join('')}</div>`);
  list.innerHTML=`<div class="painel vidro-leve ajuda-trapacas">${help}</div>`+(sections||'<p class="t-corpo">Nenhuma trapaça encontrada. Tente outro termo ou consulte a aba Todas.</p>');
}
function groupHome(g){
  if(activePage==='colecionaveis')return g.ids.includes('mural')?'colecoes':'cartas';
  if(activePage==='animais')return 'fauna';
  return g.ids.includes('vehicle-spawn')?'vehicle-spawn':g.ids.includes('unique-weapon')?'unique-weapon':g.ids[0];
}
function libraryPage(){
  if(activePage==='trapacas')return cheatsPage();
  const {section,groups,cat,group,key}=libraryLocation(),v=filterState(key);
  const indexes=bookIndexes[cat]?[]:Object.keys(bookIndexes).filter(k=>group.ids.some(id=>libraryCategories.get(id)?.group===bookIndexes[k]));
  const headerPhoto=acervo.images['sec:'+cat]?'sec:'+cat:group.label==='Cabelo e maquiagem'?'haircut-001':group.label==='Roupas'?'sec:roupas':group.label==='Armas e itens'?'sec:armas':activePage;
  const options=[...new Set([...(bookIndexes[cat]?[cat]:indexes),...group.ids])];
  return `<section class="secao acervo"><header class="painel vidro acervo-cab"><div class="secao-txt"><h1 class="t-secao">${section.name}</h1><p class="t-corpo">${section.intro}</p></div>${photoAsset(headerPhoto,'acervo-retrato')}</header>
  ${groups.length>1?`<nav class="acoes acervo-abas" aria-label="Seções de ${section.name}">${groups.map(g=>bookLink(g.label,activePage,groupHome(g),'btn-vidro btn-m',categoryIcon(groupHome(g)),group===g)).join('')}</nav>`:''}
  <div class="acervo-filtros">${options.length>1?`<label class="campo"><span>Catálogo</span><select id="acervoTipo" class="campo-entrada">${options.map(k=>`<option value="${k}" ${k===cat?'selected':''}>${esc(bookIndexes[k]?k==='fauna'?'Todas as espécies':k==='cartas'?'Todos os álbuns':'Todas as coleções':categoryName(k))}</option>`).join('')}</select></label>`:''}
  ${cat==='beleza'||cat==='guarda-roupa'?`<label class="campo"><span>Personagem</span><select id="acervoPessoa" class="campo-entrada">${[['todos','Todos'],['jason','Jason'],['lucia','Lucia']].map(([k,t])=>`<option value="${k}" ${v.who===k?'selected':''}>${t}</option>`).join('')}</select></label>`:''}
  ${cat==='beleza'?`<label class="campo"><span>Tipo</span><select id="acervoTipoVisual" class="campo-entrada"><option value="todos">Todos os visuais</option>${[...new Set(categoryItems(cat).map(r=>r.type))].map(t=>`<option ${v.type===t?'selected':''}>${esc(t)}</option>`).join('')}</select></label>`:''}
  <label class="campo"><span>Mostrar</span><select id="acervoEstado" class="campo-entrada">${[['todos','Tudo'],['faltam','Pendentes'],['feitos','Registrados']].map(([k,t])=>`<option value="${k}" ${v.state===k?'selected':''}>${t}</option>`).join('')}</select></label></div>
  <p class="t-corpo acervo-contagem" id="acervoCount" role="status"></p>
  <div id="acervoLista"></div></section>`;
}
const guideRelations=[
  ['random-event',/^Skunk Ape (?:Sighting|Effigy)/i,'kirk'],['random-event',/^Swamp Witch$/i,'bruxa'],['random-event',/with Shayna/i,'shayna-carona'],
  ['easter-egg',/Cloned Bodies Bunker/i,'merle-contraprova'],['easter-egg',/Haunted Marbelle/i,'hotel'],['easter-egg',/Mushroom Trip/i,'labirinto'],['easter-egg',/Skunk Ape/i,'kirk'],
  ['easter-egg',/Giant Crab/i,'pelican'],['easter-egg',/Pennywise/i,'pennywise'],['easter-egg',/Yago Memorial/i,'yago-corridas'],['easter-egg',/Super Mario Block/i,'mario']
];
const guideCategories={'vice-city-portal':'malibu','waink-noflusher':'no-flusher-tags','wyman-car':'wyman-carcacas','vehicle-request':'randy-lista','mural':'cheetah','waink-peewee':'peewees'};
function linkedGuide(row){return guideCategories[row.cat]||(row.cat.startsWith('card-')?'albuns-de-cartas':guideRelations.find(([cat,re])=>cat===row.cat&&re.test(row.name))?.[2]);}
function isMarioCap(r){return marioCapIds.includes(r.id);}
function marioRewards(){
  return categoryItems('guarda-roupa').filter(isMarioCap);
}
function rewardLinks(){
  return marioRewards().map(r=>`<a class="elo" data-library-link href="${bookHref('equipamentos','guarda-roupa')}/${encodeURIComponent(r.id)}">${ico('shirt',16)} ${esc(r.name)} · ${isRegistered(r,new Set(state.mapVisits))?'No guarda-roupa':'Ver peça'}</a>`).join('');
}
function shopPreviewButton(id,label){
  const p=places.get(id);return p?button(esc(label||p.name),'data-store-preview="'+esc(id)+'"','map-pin','elo'):'';
}
let shopMap=null;
function previewStore(id){
  const p=places.get(id);if(!p)return;
  const modal=$('#storePreview'),canvas=$('#storeMap');
  $('#storeTitle').textContent=p.name;$('#storeAddress').textContent=[categoryName(p.category),acervo.areas[id]].filter(Boolean).join(' · ');
  canvas.setAttribute('aria-label','Localização de '+p.name);$('#storeActions').innerHTML=mapDeepLink(p.category,id,'Abrir no mapa');
  modal.showModal();shopMap=makeMap(canvas,null,true,true);shopMap.setView([p.y,p.x],4,{animate:false});
  L.marker([p.y,p.x],{icon:mapPinSymbol(),interactive:false,keyboard:false}).addTo(shopMap);
}
$('#storePreview').addEventListener('close',()=>{if(shopMap){shopMap.remove();shopMap=null;}});
function recordVerb(r){
  if(r.discovery)return 'Escaneado';
  if(r.cat==='random-event')return 'Vivido';
  if(r.cat==='guarda-roupa')return 'No guarda-roupa';
  return 'Encontrado';
}
function mapDeepLink(cat,id,label){
  const hash='#mapa/categorias/'+encodeURIComponent(cat)+'/'+encodeURIComponent(id);
  return `<a class="elo" href="${hash}" data-library-link>${ico('map-pin',16)}${esc(label)}</a>`;
}
function itemDetails(r){
  const guide=linkedGuide(r),d=r.discovery;
  const areas=[...new Set(r.points.map(p=>acervo.areas[p.id]).filter(Boolean))];
  let content=areas.length?'<p class="t-apoio">'+esc(areas.join(' · '))+'</p>':'';
  if(d){
    if(d.cells.length||d.spots.length||d.points.length)content+=mapDeepLink(r.cat,r.id,d.cells.length?'Ver área de ocorrência':'Ver posições no mapa');
    else content+='<p class="t-apoio">O GTABase ainda não publicou uma posição para este registro.</p>';
  }else if(isMarioCap(r)){
    content+='<p class="t-corpo">Recompensa do bloco nas ruínas da Lawton Co. Paper Mill.</p>'+button('Abrir experiência','data-open="mario"','book-open')+shopPreviewButton('easter-egg-044','Prévia do local');
  }else if(r.cat==='guarda-roupa'){
    if(!r.shops.length)content+='<p class="t-apoio">'+esc(r.price?.includes('wardrobe')?'Disponível no guarda-roupa inicial.':'Sem endereço de compra confirmado.')+'</p>';
    for(const s of r.shops){const ids=acervo.style.shops[s]||[];content+='<p class="t-apoio">'+esc(s)+'</p>';
      if(ids.length>1)content+='<p class="t-apoio">Filiais da rede nesta região. A fonte não especifica a unidade.</p>';
      content+=ids.map(id=>shopPreviewButton(id,id==='parking-garage-022'?'Prévia da entrada do shopping':ids.length===1?'Prévia da loja':places.get(id).name)).join('');}
  }else if(r.cat==='beleza'){
    content+=`<p class="t-apoio">${esc(r.unlock)}</p>`;
    if(r.salons.length)content+=r.salons.map(id=>shopPreviewButton(id)).join('');
    else content+='<p class="t-apoio">Disponível em vários salões. A fonte não identifica as unidades.</p>'+bookLink('Consultar salões','equipamentos','haircut','elo','map');
  }else {
    content+=r.points.map((p,i)=>r.cat==='haircut'||libraryCategories.get(r.cat)?.group==='style'?shopPreviewButton(p.id,'Prévia do local'):mapDeepLink(r.cat,p.id,r.points.length===1?'Ver ponto no mapa':'Ver posição '+(i+1)+(acervo.areas[p.id]?' · '+acervo.areas[p.id]:''))).join('');
  }
  if(guide){
    const index=r.cat==='vice-city-portal'?Number(r.id.split('-').at(-1))-1:(acervo.wymanSteps[r.id]??-1);
    content+=button(esc(db.get(guide).titulo),'data-open="'+guide+'"'+(index>=0?' data-index="'+index+'"':''),'book-open');
    if(guide==='mario')content+=disclose('Revelar recompensas',rewardLinks());
  }
  if(r.cat==='vice-city-portal'){
    const i=Number(r.id.split('-').at(-1))-1,s=db.get('malibu').etapas[i];
    if(s)content+=`<details class="disclosure"><summary>Pista da etapa ${i+1} ${ico('chevron-down',16)}</summary><p class="t-corpo">${esc(s.pista)}</p></details>`;
  }
  const src=r.cat==='guarda-roupa'?acervo.style.wearerSources[r.id]||acervo.images[r.id]?.[1]||'https://www.leonidakit.com/en/vetements/':r.cat==='beleza'?'https://gamemapa.com/en/gta-6/tools/style/#hair':catalogSource(r);
  content+=`<a class="elo" href="${esc(src)}" target="_blank" rel="noopener noreferrer">${r.cat==='guarda-roupa'?'Ficha do vestuário':r.cat==='beleza'?'Fonte do visual':acervo.links[r.id]&&!d?'Ver ficha e captura no GTABase':'Consultar GTABase'} ${ico('arrow-up-right',15)}</a>`;
  return content;
}
function itemRow(r,visits){
  const completed=isRegistered(r,visits),img=rowPhoto(r)||r.points.find(p=>acervo.originalPhotos[p.id])?.id,guide=linkedGuide(r);
  const info=r.who?[(r.who||[]).map(s=>s==='jason'?'Jason':'Lucia').join(' e '),garmentLabels[r.type]||r.type,isMarioCap(r)?'Recompensa':r.price,r.pattern].filter(Boolean).join(' · '):
    r.discovery?(r.discovery.cells.length?'Área de ocorrência':r.discovery.spots.length||r.points.length?'Posições identificadas':'Catálogo de escaneamento'):
    r.cat==='vice-city-portal'?'Etapa '+Number(r.id.split('-').at(-1))+' de 14':r.points.length===1?'1 posição no mapa':r.points.length+' posições no mapa';
  const concealed=img&&isSecretPhoto(r.cat);
  const pic=img&&!concealed?photoAsset(img,'',r.name):'';
  const position=concealed&&r.points.length>1?r.points.findIndex(p=>p.id===img)+1:'';
  return `<article class="vidro-leve registro${img&&!concealed?' com-foto':''}" data-record="${esc(r.id)}">${concealed?'':pic}
    <div class="registro-corpo"><span class="t-rotulo">${esc(categoryName(r.cat))}</span><h3 class="t-titulo-s">${esc(r.name.replace(/^Easter Egg:\s*/i,''))}</h3><p class="t-apoio">${esc(info)}</p>
    <label class="registro-check"><input type="checkbox" data-record-check="${esc(r.id)}"${completed?' checked':''}> ${recordVerb(r)}</label>
    ${concealed?photoDisclosure(img,r.name,r.cat,position):isSecretPhoto(r.cat)?'<p class="t-apoio">Foto do encontro ainda não confirmada.</p>':''}
    <details class="disclosure registro-detalhe"><summary>${isMarioCap(r)?'Revelar origem':r.cat==='guarda-roupa'?(r.shops.length?'Ver lojas':'Como obter'):r.cat==='beleza'?'Salões e desbloqueio':guide?'Locais e experiência':'Detalhes e mapa'} ${ico('chevron-down',16)}</summary><div>${itemDetails(r)}</div></details></div></article>`;
}
function categoryTile(cat,visits){
  const rows=categoryItems(cat),marked=rows.filter(r=>isRegistered(r,visits)).length;
  const illustrated=rows.find(r=>rowPhoto(r));
  return catalogDoor(bookHref(activePage,cat),categoryName(cat),marked+' de '+numberBR(rows.length)+' registrados',categoryIcon(cat),illustrated&&rowPhoto(illustrated));
}
function libraryResults(){
  if(activePage==='trapacas'){drawCheats();return;}
  const {cat,group,key,isIndex}=libraryLocation(),v=filterState(key),visits=new Set(state.mapVisits);
  const cats=isIndex?group.ids:[cat],all=cats.flatMap(categoryItems),n=all.filter(r=>isRegistered(r,visits)).length,q=norm(v.q.trim());
  const matches=r=>(v.state==='todos'||isRegistered(r,visits)===(v.state==='feitos'))&&(!q||norm([r.name,categoryName(r.cat),r.type||'',garmentLabels[r.type]||'',r.pattern||'',db.get(linkedGuide(r))?.titulo||'',...r.points.map(p=>acervo.areas[p.id]||''),...(r.shops||[])].join(' ')).includes(q));
  const list=all.filter(r=>matches(r)&&(v.who==='todos'||r.who?.includes(v.who))&&(v.type==='todos'||r.type===v.type)),indexCards=isIndex&&cat!=='fauna'&&!q;
  const unit=activePage==='eventos'?'eventos':activePage==='animais'?'espécies':cat==='vehicle-spawn'?'modelos':cat==='guarda-roupa'?'peças':'registros';
  $('#acervoCount').textContent=`${numberBR(n)} de ${numberBR(all.length)} ${unit}${activePage==='eventos'?' vividos · '+numberBR(categories.get(cat).points.length)+' posições possíveis':''}${q||v.state!=='todos'||v.who!=='todos'||v.type!=='todos'?' · '+numberBR(list.length)+' no filtro':''}`;
  const el=$('#acervoLista');el.className='acervo-grade'+(indexCards?' acervo-indice':'');
  el.innerHTML=(indexCards?cats.filter(c=>categoryItems(c).some(matches)).map(c=>categoryTile(c,visits)):list.slice(0,v.limit).map(r=>itemRow(r,visits))).join('')||'<p class="t-corpo">Nenhum registro para este filtro.</p>';
  if(indexCards)stopListLoading();
  else loadOnScroll(el,list,r=>itemRow(r,visits),v.limit,24,n=>{v.limit=n;});
}
function openBookLink(hash){
  if(location.hash!==hash)history.pushState({atlasPage:hash.slice(1).split('/')[0]},'',hash);
  activePage=pageFromHash();render();window.scrollTo({top:0,behavior:'instant'});$('#main').focus({preventScroll:true});
}
function focusGarmentRoute(){
  if(!location.hash.startsWith('#equipamentos/guarda-roupa/'))return;
  const id=location.hash.split('/')[2];
  const row=categoryItems('guarda-roupa').find(r=>encodeURIComponent(r.id)===id);
  if(!row)return;
  const v=filterState(libraryLocation().key);
  v.q=row.name;v.who='todos';v.type='todos';v.state='todos';v.limit=24;
  $('#search').value=row.name;$('#acervoPessoa').value='todos';$('#acervoEstado').value='todos';
}
function registerRecord(r,value){
  let before=[],rewardBefore=null;
  commit(s=>{
    const ids=new Set(s.mapVisits);before=r.visits.filter(k=>ids.has(k));
    if(isMarioCap(r)){
      const hats=marioCapIds;
      rewardBefore={step:!!s.done.mario?.includes(1),pins:hats.filter(id=>ids.has(id)),previous:s.beforeComplete.mario};
      if(rewardBefore.step)for(const id of hats)ids.add(id);
      if(value)ids.add(r.id);else ids.delete(r.id);
      const steps=new Set(s.done.mario||[]);
      if(hats.every(id=>ids.has(id))){steps.add(1);for(const id of hats)ids.delete(id);}else steps.delete(1);
      s.done.mario=[...steps].sort();s.mapVisits=[...ids];
      if(rewardBefore.step!==steps.has(1))delete s.beforeComplete.mario;
      return;
    }
    if(value)ids.add(r.visits[0]);else for(const k of r.visits)ids.delete(k);
    s.mapVisits=[...ids];
  });
  function redraw(){if(librarySections[activePage]){
    libraryResults();$('[data-record-check="'+CSS.escape(r.id)+'"]')?.focus({preventScroll:true});
  }else if(activePage==='mapa'&&trackerView)refreshTracker();}
  redraw();changedMessage(value?'Registro salvo.':'Registro desmarcado.',()=>{
    commit(s=>{const ids=new Set(s.mapVisits);
      if(rewardBefore){for(const hat of marioRewards())ids.delete(hat.id);for(const id of rewardBefore.pins)ids.add(id);
        if(rewardBefore.previous)s.beforeComplete.mario=rewardBefore.previous;
        const steps=new Set(s.done.mario||[]);if(rewardBefore.step)steps.add(1);else steps.delete(1);s.done.mario=[...steps].sort();}
      else{for(const k of r.visits)ids.delete(k);for(const k of before)ids.add(k);}
      s.mapVisits=[...ids];});redraw();
  });
}
document.addEventListener('click',e=>{
  const a=e.target.closest('a[data-library-link]');
  if(a&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey){e.preventDefault();a.closest('dialog[open]')?.close();openBookLink(a.hash);return;}
  const shop=e.target.closest('[data-store-preview]');if(shop){previewStore(shop.dataset.storePreview);return;}
  const photo=e.target.closest('[data-library-photo]');
  if(photo){
    const key=photo.dataset.libraryPhoto,[file,src,credit]=acervo.images[key],dialog=$('#catalogPhoto');
    $('#catalogImg').src=acervo.thumbnails[file];$('#catalogImg').alt=photo.dataset.photoLabel;
    $('#catalogCredit').textContent=photo.dataset.photoLabel;
    $('#catalogByline').textContent=credit;
    $('#catalogLicense').hidden=!src.startsWith('https://fbritoferreira.github.io/gta6/')&&!credit.includes('Open GTA 6 Map');
    $('#catalogOrig').href=src;dialog.showModal();return;
  }
});
document.addEventListener('change',e=>{
  if(e.target.id==='cheatReveal'){
    cheatsRevealed=e.target.checked;
    if(!cheatsRevealed)filterState('trapacas').q='';
    render();$('#cheatReveal').focus({preventScroll:true});return;
  }
  if(e.target.id==='acervoTipo'){openBookLink(bookHref(activePage,e.target.value));return;}
  if(['acervoPessoa','acervoTipoVisual'].includes(e.target.id)){const v=filterState(libraryLocation().key);v[e.target.id==='acervoPessoa'?'who':'type']=e.target.value;v.limit=24;libraryResults();return;}
  if(e.target.id==='acervoEstado'){const v=filterState(libraryLocation().key);v.state=e.target.value;v.limit=24;libraryResults();}
  if(e.target.dataset.recordCheck){const r=libraryById.get(e.target.dataset.recordCheck);if(r)registerRecord(r,e.target.checked);}
});
