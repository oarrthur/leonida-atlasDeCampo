const mapTabs={categorias:'Categorias','100':'100%',trofeus:'Troféus',...(nativeMaps?{vivo:'GTABase ao vivo'}:{})};
const groupNames={properties:'Propriedades',robberies:'Dinheiro e roubos',activities:'Atividades',collectibles:'Colecionáveis','collectible-cards':'Álbuns de cartas',vehicles:'Veículos',weapons:'Armas e itens',style:'Estilo','food-drink':'Comida e bebida','local-places':'Locais de Leonida'};
const activityNames={arcade:'Fliperamas',basketball:'Basquete','base-jump':'Saltos BASE','car-meet':'Encontros de carros',darts:'Dardos','drone-race':'Corridas de drone',fishing:'Pesca','gang-compound':'Bases de gangues',golf:'Golfe',gym:'Academias',hunting:'Caça','knife-flight':'Voos de faca',meditation:'Meditações','mini-golf':'Minigolfe',pool:'Sinuca',race:'Corridas','race-challenge':'Desafios de corrida','random-event':'Eventos aleatórios','shooting-range':'Estandes de tiro','side-mission':'Missões secundárias'};
const numberBR=n=>n.toLocaleString('pt-BR');
const places=new Map(tracker.markers.map(([id,name,category,x,y])=>[id,{id,name,category,x,y}]));
groupNames.wildlife='Fauna e habitats';
const categories=new Map(tracker.categories.map(([id,name,group,grouped,reported,color])=>[id,{id,name,group,grouped,reported,color,points:[]}]));
const discoveries=new Map(tracker.discovery.map(([id,name,category,scale,cells,spots,ids])=>[id,{id,name,category,scale,cells,spots,points:ids.map(i=>places.get(tracker.markers[i][0]))}]));
function discoveryRows(o){
  if(!o)return [];
  if(o.id==='vehicle-spawn'||o.sourceKey==='vehicles')return [...discoveries.values()].filter(d=>d.category==='vehicle-spawn');
  if(o.group==='wildlife'||o.sourceKey==='animals')return [...discoveries.values()].filter(d=>o.group==='wildlife'?d.category===o.id:d.category!=='vehicle-spawn');
  return [];
}
for(const p of places.values())categories.get(p.category).points.push(p);
for(const c of categories.values()){
  c.size=c.reported;
}
const mapObjectives=new Map();
for(const c of cards.filter(c=>c.id.startsWith('meta-')||c.id.startsWith('trofeus-'))){
  c.etapas.forEach((s,i)=>{
    const id=c.id+'/'+i,goal=tracker.goals[id],trophy=tracker.trophyMap[id],sourceKey=(goal||trophy)?.[0];
    const points=(tracker.objectives[sourceKey]||[]).map(i=>places.get(tracker.markers[i][0]));
    if(!points.length)for(const pin of s.mapas||[])for(const [x,y,name,marker] of eachPoint(pin)){
      let p=places.get(marker);
      if(!p){const key='atlas:'+x+':'+y;p=places.get(key)||{id:key,name,x,y};places.set(key,p);}
      if(!points.some(q=>q.id===p.id))points.push(p);
    }
    const secret=c.id==='trofeus-secretos'||c.id==='trofeus-campanha';
    const fullName=s.nome.includes(' · ')?s.nome:s.solucao.split(/\.\s+(?:Bronze|Ouro|Prata|Platina)/)[0];
    const title=goal||secret?s.nome:fullName.split(' · ')[0];
    const english=goal?'':trophy?.[0]||fullName.split(' · ')[1]||'';
    const group=goal?(!tracker.sourceOrder['100'].includes(sourceKey)?'Demais metas do jogo':c.id==='meta-trabalho'?'Trabalhos':c.id==='meta-descobertas'?'Descobertas':'Exploração e atividades'):
      trophy?'Rastreáveis no GTABase':c.id==='trofeus-campanha'?'Campanha':c.id==='trofeus-secretos'?'Secretos':'Outras conquistas';
    mapObjectives.set(id,{id,card:c.id,index:i,title,english,secret,group,sourceKey,goal,trophy,points,step:s});
  });
}
function mapTabFromHash(){
  const section=location.hash.split('/')[1];
  return Object.hasOwn(mapTabs,section)?section:nativeMaps&&navigator.onLine?'vivo':'categorias';
}
function navigateMapTab(tab){
  if(!Object.hasOwn(mapTabs,tab))return;
  const hash=tab==='vivo'?'#mapa':'#mapa/'+tab;
  if(location.hash!==hash)history.pushState({atlasPage:'mapa'},'',hash);
  activePage='mapa';render();window.scrollTo({top:0,behavior:'instant'});
}
document.addEventListener('click',e=>{
  const link=e.target.closest('[data-map-tab]');if(link)navigateMapTab(link.dataset.mapTab);
});
let trackerView=null;
let nextOriginalSection='';
function syncMapPage(){
  const tab=mapTabFromHash(),nav=$('.maptabs');
  if(nav.dataset.active!==tab){
    const symbols={categorias:'layers','100':'list-checks',trofeus:'trophy',vivo:'map'};
    nav.innerHTML='<span class="map-provider">GTABase</span>'+['categorias','100','trofeus',...(nativeMaps?['vivo']:[])].map(k=>
      `<button class="aba-placa" data-map-tab="${k}"${k===tab?' aria-current="page"':''}><span class="placa"><img class="placa-folha" src="${palmLeaf}" alt=""><span class="placa-txt">${ico(symbols[k],17)}${mapTabs[k]}</span></span></button>`).join('');
    nav.dataset.active=tab;
  }
  if(tab==='vivo'){
    if(!worldMode||worldMode==='tracker')showOriginalMap(nextOriginalSection);
    nextOriginalSection='';
    return;
  }
  if(trackerView?.tab===tab)refreshTracker();
  else {clearWorldSurface();worldMode='tracker';openTracker(tab);}
  syncCatalogMapTarget();
}
function syncCatalogMapTarget(){
  const v=trackerView;
  const [,tab,category,raw]=location.hash.slice(1).split('/');
  const route=tab==='categorias'&&category&&raw?category+'/'+raw:'';
  if(v.route===route)return;
  const previous=v.route;v.route=route;
  if(!route&&!previous)return;
  const c=categories.get(category);let target='';
  try{target=decodeURIComponent(raw||'');}catch{return;}
  const d=target.startsWith('discovery:')?discoveries.get(target.slice(10)):null;
  const p=places.get(target);
  if(route&&(!c||!(d?.category===category||p?.category===category)))return;
  v.selected=c||null;v.query='';v.hide=false;v.area=d?.id||null;v.limit=50;v.eligible=false;
  renderTrackHeader();renderTrackList();drawPlaces(true);
  if(p&&c){v.map.setView([p.y,p.x],Math.min(5,v.map.getMaxZoom()),{animate:false});v.pins.get(p.id)?.openPopup();}
}
function objectiveDone(o){return done(o.card).includes(o.index);}
function quantity(o){return o.goal&&objectiveDone(o)?o.goal[1]:(state.mapCounts[o.id]||0);}
function completionWeight(){
  let result=0;
  for(const o of mapObjectives.values())if(o.goal)result+=tracker.weights[o.sourceKey]*quantity(o)/o.goal[1];
  return result;
}
function closeTracker(){
  if(!trackerView)return;
  const view=trackerView;
  trackerView=null;
  view.observer.disconnect();
  view.map.stop();
  view.layers.clearLayers();
  view.map.remove();
}
function openTracker(tab){
  const surface=$('#worldSurface');
  const source=tab==='100'?'100':tab==='trofeus'?'trophies':'';
  const sourceLink=nativeMaps?'<button type="button" data-original="'+source+'">Ver no GTABase ao vivo</button>':'<a target="_blank" rel="noopener noreferrer" href="'+tracker.source+(source?'#'+source:'')+'">Fonte GTABase ↗</a>';
  surface.innerHTML='<div class="track-layout"><section class="track-panel" aria-label="Lista do mapa">'+
    '<div class="track-top"></div><div class="track-scroll"></div><label class="track-search">'+ico('search',18)+'<input type="search" autocomplete="off" id="trackQuery" aria-label="Buscar nesta lista"></label></section>'+
    '<div class="track-frame"><div class="track-cart" aria-label="Localizações no mapa"></div><div class="map-info">'+
    '<button type="button" data-map-info aria-label="Créditos e fonte do mapa" title="Créditos e fonte do mapa" aria-expanded="false" aria-controls="mapCredits">'+ico('info',22)+'</button>'+
    '<div id="mapCredits" hidden><strong>Créditos do mapa</strong><span>Dados GTABase · Cartografia GTADB (<a target="_blank" rel="noopener noreferrer" href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>)</span>'+sourceLink+'</div></div></div></div>';
  $('.worldbar').hidden=true;
  const canvas=surface.querySelector('.track-cart'),map=makeMap(canvas,null,false,true);
  const observer=new ResizeObserver(()=>{
    if(trackerView?.map===map)map.invalidateSize({pan:false});
  });
  observer.observe(canvas);
  trackerView={tab,map,observer,layers:L.layerGroup().addTo(map),pins:new Map(),selected:null,query:'',hide:false,limit:50,secret:false,visited:new Set(state.mapVisits),openGroups:new Set(),enabled:new Set(categories.keys())};
  surface.onclick=trackerClick;surface.onchange=trackerChange;surface.oninput=trackerInput;
  map.on('zoomend moveend',()=>{if(trackerView?.map===map&&!trackerView.selected)drawOverview();});
  renderTrackHeader();renderTrackList();drawOverview();
}
function trackHeading(){
  const v=trackerView;
  if(v.selected)return v.tab==='categorias'?categoryName(v.selected.id):v.selected.title;
  return {categorias:'Categorias de Leonida','100':'Checklist de 100%',trofeus:'Troféus e conquistas'}[v.tab];
}
function trackSummary(){
  const v=trackerView,o=v.selected;
  if(o&&(o.group==='wildlife'||o.id==='vehicle-spawn')){
    const all=discoveryRows(o);return numberBR(all.filter(d=>v.visited.has('discovery:'+d.id)).length)+' de '+numberBR(all.length)+(o.group==='wildlife'?' espécies':' modelos')+' registrados';
  }
  if(o?.grouped){
    const visited=categoryItems(o.id).filter(r=>isRegistered(r,v.visited));
    return numberBR(visited.length)+' de '+numberBR(o.size)+' itens visitados · '+numberBR(o.points.length)+' posições';
  }
  if(o)return numberBR(o.points.filter(p=>v.visited.has(p.id)).length)+' de '+numberBR(o.points.length)+' locais visitados';
  if(v.tab==='categorias')return numberBR(tracker.markers.length)+' pontos em '+categories.size+' categorias';
  if(v.tab==='100')return numberBR(Number(completionWeight().toFixed(2)))+'% pelas suas marcações · 26 metas no mapa / 35 no jogo';
  return [...mapObjectives.values()].filter(o=>!o.goal&&objectiveDone(o)).length+' de 55 confirmados · inclui a platina';
}
function renderTrackHeader(){
  const v=trackerView;
  const hideLabel=v.selected?'Ocultar locais visitados':v.tab==='categorias'?'Ocultar visitados':'Ocultar concluídos';
  const layersLabel=v.enabled.size?'Ocultar camadas':'Mostrar camadas';
  $('.track-top').innerHTML=(v.selected?'<button class="track-back" data-track-back>'+ico('chevron-left',15)+' '+mapTabs[v.tab]+'</button>':'')+
    '<div class="track-heading"><div><h2>'+esc(trackHeading())+'</h2><p class="track-stat" aria-live="polite">'+trackSummary()+'</p></div>'+
    '<div class="track-actions"><button type="button" id="trackHide" aria-pressed="'+v.hide+'" aria-label="'+hideLabel+'" title="'+hideLabel+'">'+ico('eye-off',17)+'<span>'+hideLabel.replace('locais ','')+'</span></button>'+
    (!v.selected&&v.tab==='categorias'?'<button type="button" data-all-layers aria-label="'+layersLabel+'" title="'+layersLabel+'">'+ico('layers',17)+'<span>'+layersLabel+'</span></button>':'')+'</div></div>';
  const search=$('#trackQuery');
  search.value=v.query;search.placeholder=v.selected?'Buscar um local…':v.tab==='categorias'?'Buscar categoria ou local…':'Buscar objetivo…';
}
function trackRow(id,title,subtitle,count,icon){
  return '<button class="track-row" type="button" data-track-item="'+esc(id)+'">'+ico(icon||'map-pin',18)+'<span><b>'+esc(title)+'</b>'+(subtitle?'<small>'+esc(subtitle)+'</small>':'')+'</span><em>'+esc(count)+'</em>'+ico('chevron-right',15)+'</button>';
}
function groupMarkup(group,rows,open){
  return '<details class="track-group" data-track-group="'+esc(group)+'" '+(open?'open':'')+'><summary>'+esc(group)+' <small>'+rows.length+'</small></summary>'+rows.join('')+'</details>';
}
function groupedRows(){
  const v=trackerView,sets=new Map(),q=norm(v.query.trim());
  function add(group,row){if(!sets.has(group))sets.set(group,[]);sets.get(group).push(row);}
  if(v.tab==='categorias'){
    for(const [group,label] of tracker.groups){
      for(const c of [...categories.values()].filter(c=>c.group===group).sort((a,b)=>a.name.localeCompare(b.name))){
        const name=categoryName(c.id);
        const direct=norm(name+' '+c.name+' '+groupNames[group]).includes(q);
        const hit=!direct&&(c.points.find(p=>norm(p.name).includes(q))||discoveryRows(c).find(d=>norm(d.name).includes(q)));
        if(!direct&&!hit)continue;
        const items=categoryItems(c.id),marked=items.filter(r=>isRegistered(r,v.visited)).length;
        if(v.hide&&items.length&&items.length===marked)continue;
        const count=numberBR(marked)+' / '+numberBR(items.length);
        const layer=c.group==='wildlife'?'':('<input type="checkbox" data-layer="'+esc(c.id)+'" aria-label="'+esc('Mostrar '+name+' no mapa')+'" '+(v.enabled.has(c.id)?'checked':'')+'>');
        add(groupNames[group]||label,'<div class="track-layer">'+layer+trackRow(c.id,name,hit?hit.name:name!==c.name?c.name:'',count,categoryIcon(c.id))+'</div>');
      }
    }
  }else{
    const rank=o=>{const i=tracker.sourceOrder[v.tab].indexOf(o.sourceKey);return i<0?1000:i;};
    const objectives=[...mapObjectives.values()].filter(o=>!!o.goal===(v.tab==='100')).sort((a,b)=>rank(a)-rank(b));
    for(const o of objectives){
      if(v.hide&&objectiveDone(o))continue;
      const originalName=tracker.objectiveNames[o.sourceKey]||o.english;
      if(!norm([o.title,o.secret?'':originalName,o.group].join(' ')).includes(q))continue;
      const target=o.goal||o.trophy;
      const counter=!o.goal&&objectiveDone(o)?'✓':target?numberBR(quantity(o))+' / '+numberBR(target[1]):'';
      add(o.group,trackRow(o.id,o.title,o.secret?'Oculto no jogo':originalName,counter,o.goal?'list-checks':'trophy'));
    }
  }
  let html='';
  for(const [group,rows] of sets){
    const open=q||v.openGroups.has(group)||(!v.groupsTouched&&(v.tab==='100'||group==='Rastreáveis no GTABase'||group==='Atividades'));
    html+=groupMarkup(group,rows,open);
  }
  return html;
}
function objectiveControls(o){
  if(!o.step)return '';
  const target=o.goal||o.trophy;
  const trophyUnits={'Positive Mental Attitude':'Meditações realizadas','This Was No Boat Accident':'Conjuntos de Kenton','Supply & Demand':'Veículos entregues','Spin On This!':'Laboratórios concluídos','Little Boxes':'Garagens compradas',"Don't Touch My Deck":'Álbuns completos','You WAiNKer!':'Locais escaneados','Top Fun':'Provas vencidas','Earn Cash, Not Kudos':'Corridas distintas vencidas','Cunning Stunts':'Acrobacias concluídas','The Shootist':'Desafios sinalizados no mapa','Maximum Withdrawal':'Cofres concluídos','Pest Control':'Gangues diferentes'};
  const amount=target?'<form class="track-form"><label for="trackCount">'+(o.goal?'Contador no jogo':trophyUnits[o.sourceKey])+'</label><div><input id="trackCount" type="number" inputmode="numeric" min="0" max="'+target[1]+'" step="1" required value="'+quantity(o)+'"><span>/ '+numberBR(target[1])+'</span><button type="submit">Salvar</button></div></form>':'';
  const condition=o.goal?tracker.weights[o.sourceKey]+'% da conclusão total':o.trophy?'Troféu rastreável no GTABase':'Lista completa de troféus';
  return '<section class="track-goal"><small>'+condition+'</small><p>'+esc(o.step.pista)+'</p>'+amount+
    '<label class="track-confirm"><input type="checkbox" id="trackDone" '+(objectiveDone(o)?'checked':'')+'> '+(o.goal?'Meta concluída no jogo':'Conquista desbloqueada')+'</label>'+
    '<details class="track-help"><summary>Revelar condição e dicas</summary><p>'+esc(o.step.solucao)+'</p></details></section>';
}
function hiddenPoint(v,p){
  if(!v.hide)return false;
  if(v.visited.has(p.id))return true;
  if(v.tab!=='categorias'||!categories.get(p.category)?.grouped)return false;
  const row=libraryPoints.get(p.id);
  return !!row&&row.points.length>1&&v.visited.has(row.visits[0]);
}
function renderPointRows(el){
  const v=trackerView,o=v.selected;
  if(o.secret&&!v.secret){el.insertAdjacentHTML('beforeend','<button type="button" class="track-more" data-track-reveal>Revelar locais desta conquista</button>');return;}
  const items=discoveryRows(o);
  if(items.length){renderDiscoveryList(el,items);return;}
  if(!o.points.length){el.insertAdjacentHTML('beforeend','<p class="track-empty">Este objetivo é acompanhado pelo contador do jogo. Nenhum ponto específico está associado a ele no atlas.</p>');return;}
  const q=norm(v.query.trim()),matches=selectedPoints(v).filter(p=>!hiddenPoint(v,p)&&norm(p.name+' '+(tracker.aliases[p.id]||'')).includes(q));
  const row=(p,label)=>'<div class="track-point"><input type="checkbox" data-visit="'+esc(p.id)+'" aria-label="'+esc('Visitado · '+p.name)+'" '+(v.visited.has(p.id)?'checked':'')+'><button type="button" data-locate="'+esc(p.id)+'">'+esc(label)+ico('map-pin',15)+'</button></div>';
  let entries;
  if(o.grouped){
    const grouped=new Map();
    for(const p of matches){const name=tracker.aliases[p.id]||p.name;if(!grouped.has(name))grouped.set(name,[]);grouped.get(name).push(p);}
    entries=[...grouped.values()].sort((a,b)=>a[0].name.localeCompare(b[0].name));
  }else entries=matches.map(p=>[p]);
  const draw=ps=>{
    const record=o.grouped?libraryPoints.get(ps[0].id):null;
    if(!record||record.points.length===1)return row(ps[0],ps[0].name);
    const checked=isRegistered(record,v.visited);
    const items=ps.map(p=>row(p,'Posição '+(record.points.indexOf(p)+1))).join('');
    return '<details class="track-cluster"><summary>'+(checked?'✓ ':'')+esc(record.name)+' <small>('+record.points.length+' posições)</small></summary><label class="track-confirm"><input type="checkbox" data-record-check="'+esc(record.id)+'" '+(checked?'checked':'')+'> '+recordVerb(record)+'</label>'+items+'</details>';
  };
  const eligible=tracker.eligibility[o.sourceKey];
  const filter=eligible?'<label class="track-hide"><input id="trackEligible" type="checkbox" '+(v.eligible?'checked':'')+'> Só os alvos identificados do objetivo ('+eligible.length+')</label>':'';
  const note=o.sourceKey==='weapons'?'<p class="track-empty">O GTABase publica pontos de coleta e lojas. Confirme as armas de série pelo inventário do jogo.</p>':'';
  renderMapEntries(el,'<h3>Locais relacionados</h3>'+note+filter,entries,draw);
}
function renderMapEntries(el,heading,items,draw){
  const v=trackerView;
  el.insertAdjacentHTML('beforeend',heading+'<div class="track-entries"></div>');
  const container=el.lastElementChild;
  container.innerHTML=items.length?items.slice(0,v.limit).map(draw).join(''):'<p class="track-empty">Nenhum local para este filtro.</p>';
  loadOnScroll(container,items,draw,v.limit,50,n=>{v.limit=n;});
}
function selectedPoints(v){
  const eligible=tracker.eligibility[v.selected.sourceKey];
  return v.eligible&&eligible?eligible.map(i=>places.get(tracker.markers[i][0])):v.selected.points;
}
function renderDiscoveryList(el,items){
  const v=trackerView,q=norm(v.query.trim());
  const list=items.filter(d=>norm(d.name).includes(q)&&(!v.hide||!v.visited.has('discovery:'+d.id)));
  const draw=d=>'<div class="track-point"><input type="checkbox" aria-label="'+esc('Registrar descoberta · '+d.name)+'" data-visit="discovery:'+esc(d.id)+'" '+(v.visited.has('discovery:'+d.id)?'checked':'')+'><button data-area="'+esc(d.id)+'" aria-pressed="'+(v.area===d.id)+'">'+esc(d.name)+ico('map-pin',15)+'</button></div>';
  const d=discoveries.get(v.area);
  const caption=d?'<div class="track-area-caption"><b>'+esc(d.name)+'</b><small>'+(d.cells.length?'Área de ocorrência publicada pelo GTABase':d.points.length||d.spots.length?'Posições publicadas pelo GTABase':'Sem localização publicada para este item')+'</small></div>':'';
  renderMapEntries(el,'<h3>'+items.length+(items[0].category==='vehicle-spawn'?' modelos listados':' espécies listadas')+'</h3>'+caption,list,draw);
}
function drawDiscovery(d,fit){
  const v=trackerView;v.layers.clearLayers();v.pins.clear();
  const bounds=L.latLngBounds([]);
  for(let i=0;i<d.cells.length;i+=3){
    const x=d.cells[i]*d.scale,y=d.cells[i+1]*d.scale,half=d.scale/2;
    const area=[[y-half,x-half],[y+half,x+half]];
    bounds.extend(area[0]);bounds.extend(area[1]);
    L.rectangle(area,{stroke:false,fillColor:'#cc6830',fillOpacity:Math.min(.75,.2+Math.log1p(d.cells[i+2])*.11),interactive:false}).addTo(v.layers);
  }
  for(const [x,y,name] of d.spots){const ll=[y,x];bounds.extend(ll);const label=document.createElement('span');label.textContent=name||d.name;
    L.circleMarker(ll,{...markColor(false),radius:5}).bindPopup(label).addTo(v.layers);}
  for(const p of d.points){bounds.extend([p.y,p.x]);const pin=L.circleMarker([p.y,p.x],markColor(v.visited.has(p.id))).bindPopup(()=>markerPopup(p)).addTo(v.layers);v.pins.set(p.id,pin);}
  if(fit&&bounds.isValid())v.map.fitBounds(bounds,{padding:[16,16],maxZoom:5,animate:false});
  else if(fit)fitPlace(v.map,[],null,false);
}
function renderTrackList(){
  const v=trackerView,el=$('.track-scroll');
  stopListLoading();
  el.innerHTML=v.selected?objectiveControls(v.selected):groupedRows()||'<p class="track-empty">Nenhum resultado para este filtro.</p>';
  if(v.selected)renderPointRows(el);
  const form=el.querySelector('form');if(form)form.onsubmit=e=>{
    e.preventDefault();const o=v.selected,n=Number(form.querySelector('input').value);
    if(o.goal)saveGoal(n);
    else{commit(s=>{if(n)s.mapCounts[o.id]=n;else delete s.mapCounts[o.id];});refreshTracker();changedMessage('Contador salvo.');}
  };
  if(!v.selected)for(const d of el.querySelectorAll('details'))d.addEventListener('toggle',e=>{
    if(!d.isConnected||v.query)return;
    if(d.open)v.openGroups.add(d.dataset.trackGroup);else v.openGroups.delete(d.dataset.trackGroup);
  });
}
function markColor(visited){return {color:visited?'#234840':'#342b1b',fillColor:visited?'#75dec9':'#ffd36d',fillOpacity:.96,radius:6,weight:2};}
function markerPopup(p){
  const box=document.createElement('div');box.className='track-popup';
  const name=document.createElement('strong');name.textContent=p.name;box.append(name);
  if(p.category && categories.has(p.category)){
    const cat=document.createElement('small');cat.textContent=categoryName(p.category);box.append(cat);
  }
  if(p.category){
    const image=acervo.images[p.id];
    if((image||acervo.originalPhotos[p.id]) && isSecretPhoto(p.category)){
      box.insertAdjacentHTML('beforeend',photoDisclosure(p.id,p.name,p.category));
    }else if(image){const pic=document.createElement('img');pic.className='ponto-foto';pic.alt=image[2];pic.src=acervo.thumbnails[image[0]];box.append(pic);}
    if(acervo.links[p.id]){const link=document.createElement('a');link.href=acervo.links[p.id];link.target='_blank';link.rel='noopener noreferrer';link.textContent='Ficha original ↗';box.append(link);}
  }
  const label=document.createElement('label'),check=document.createElement('input');check.type='checkbox';check.dataset.visit=p.id;
  check.checked=trackerView.visited.has(p.id);label.append(check,' Local visitado');box.append(label);
  return box;
}
function drawOverview(){
  const v=trackerView;if(!v||v.selected)return;
  const bounds=v.map.getBounds().pad(.12),zoom=v.map.getZoom(),cells=new Map(),buckets=[],q=norm(v.query.trim()),radius=47;
  const records=v.tab==='categorias'?tracker.markers.map(m=>places.get(m[0])):[...new Set([...mapObjectives.values()]
    .filter(o=>(v.tab==='100'?!!o.goal:!!o.trophy)&&!o.secret&&(!q||norm(o.title+' '+o.english+' '+o.sourceKey).includes(q))).flatMap(o=>o.points))];
  v.layers.clearLayers();v.pins.clear();
  for(const p of records){
    if(!bounds.contains([p.y,p.x])||hiddenPoint(v,p))continue;
    if(v.tab==='categorias' && ((!v.enabled.has(p.category))||(q&&!norm(p.name+' '+(categories.get(p.category)?.name||'')+' '+(activityNames[p.category]||'')).includes(q))))continue;
    const pixel=v.map.project([p.y,p.x],zoom),cx=Math.floor(pixel.x/radius),cy=Math.floor(pixel.y/radius);
    let nearby=null,dist=radius;
    for(let iy=cy-1;iy<=cy+1;iy++)for(let ix=cx-1;ix<=cx+1;ix++){
      for(const bucket of cells.get(ix+','+iy)||[]){
        const delta=pixel.distanceTo(bucket.pixel);
        if(delta<dist){dist=delta;nearby=bucket;}
      }
    }
    if(nearby)nearby.points.push(p);
    else{const bucket={pixel,points:[p]},key=cx+','+cy;if(!cells.has(key))cells.set(key,[]);
      cells.get(key).push(bucket);buckets.push(bucket);}
  }
  for(const {points:ps} of buckets){
    if(ps.length===1){
      const p=ps[0],style=markColor(v.visited.has(p.id));
      if(!v.visited.has(p.id))style.fillColor=categories.get(p.category)?.color||style.fillColor;
      const pin=L.circleMarker([p.y,p.x],style).addTo(v.layers);
      const title=document.createElement('span');title.textContent=p.name;
      pin.bindTooltip(title).bindPopup(()=>markerPopup(p));v.pins.set(p.id,pin);continue;
    }
    const area=L.latLngBounds(ps.map(p=>[p.y,p.x])),size=ps.length>=100?37:30;
    const icon=L.divIcon({className:'track-bubble',html:String(ps.length),iconSize:[size,size]});
    L.marker([ps[0].y,ps[0].x],{icon,title:ps.length+' locais',alt:ps.length+' locais'}).addTo(v.layers).on('click',e=>{
      const maxZoom=v.map.getMaxZoom();
      if(v.map.getZoom()<maxZoom){v.map.setView(area.getCenter(),Math.min(maxZoom,Math.max(v.map.getZoom()+1,v.map.getBoundsZoom(area,false,[28,28]))));return;}
      const box=document.createElement('div');box.className='track-stack';for(const p of ps)box.append(markerPopup(p));
      L.popup().setLatLng(e.latlng).setContent(box).openOn(v.map);
    });
  }
}
function drawPlaces(fit){
  const v=trackerView,o=v.selected;
  if(!o){if(fit&&!v.query)fitPlace(v.map,[],null,false);drawOverview();return;}
  if(v.area){drawDiscovery(discoveries.get(v.area),fit);return;}
  const q=norm(v.query.trim());
  const points=(!o.secret||v.secret)?selectedPoints(v).filter(p=>!hiddenPoint(v,p)&&norm(p.name+' '+(tracker.aliases[p.id]||'')).includes(q)):[];
  v.layers.clearLayers();v.pins.clear();
  for(const p of points){
    const pin=L.circleMarker([p.y,p.x],markColor(v.visited.has(p.id))).addTo(v.layers);
    pin.bindPopup(()=>markerPopup(p));v.pins.set(p.id,pin);
  }
  if(fit){
    if(points.length===1)v.map.setView([points[0].y,points[0].x],5,{animate:false});
    else if(points.length)v.map.fitBounds(L.latLngBounds(points.map(p=>[p.y,p.x])),{padding:[18,18],maxZoom:5,animate:false});
    else fitPlace(v.map,[],null,false);
  }
}
function refreshTracker(){
  const v=trackerView;if(!v)return;
  v.visited=new Set(state.mapVisits);
  $('.track-stat').textContent=trackSummary();
  renderTrackList();drawPlaces(false);
}
function saveGoal(n){
  const o=trackerView.selected,max=o.goal?.[1]||1;
  if(!Number.isInteger(n)||n<0||n>max)return;
  commit(s=>{
    const marks=new Set(s.done[o.card]||[]);
    if(n===max)marks.add(o.index);else marks.delete(o.index);
    s.done[o.card]=[...marks].sort((a,b)=>a-b);delete s.beforeComplete[o.card];
    if(o.goal){if(n>0&&n<max)s.mapCounts[o.id]=n;else delete s.mapCounts[o.id];}
  });
  refreshTracker();changedMessage(n===max?'Conclusão registrada.':'Progresso atualizado.');
}
function trackerChange(e){
  const v=trackerView;if(!v)return;
  const t=e.target;
  if(t.dataset.layer){
    if(t.checked)v.enabled.add(t.dataset.layer);else v.enabled.delete(t.dataset.layer);
    renderTrackHeader();drawOverview();return;
  }
  if(t.id==='trackEligible'){v.eligible=t.checked;renderTrackList();drawPlaces(true);return;}
  if(t.id==='trackDone'){saveGoal(t.checked?(v.selected.goal?.[1]||1):0);return;}
  if(t.dataset.visit){
    const id=t.dataset.visit,checked=t.checked,focus=t.closest('.track-point')!==null;
    commit(s=>{const visits=new Set(s.mapVisits);if(checked)visits.add(id);else visits.delete(id);s.mapVisits=[...visits];});
    refreshTracker();
    if(focus)$('.track-scroll input[data-visit="'+CSS.escape(id)+'"]')?.focus({preventScroll:true});
    else if(!v.hide)v.pins.get(id)?.openPopup();
  }
}
function trackerInput(e){
  const v=trackerView;if(!v||e.target.id!=='trackQuery')return;
  v.query=e.target.value;v.area=null;v.limit=50;renderTrackList();drawPlaces(true);$('.track-scroll').scrollTop=0;
}
function trackerClick(e){
  const b=e.target.closest('button'),v=trackerView;if(!v)return;
  if(e.target.closest('.track-group>summary'))v.groupsTouched=true;
  if(!b)return;
  if(b.id==='trackHide'){
    v.hide=!v.hide;v.limit=50;b.setAttribute('aria-pressed',String(v.hide));refreshTracker();return;
  }
  if(b.dataset.area){v.area=b.dataset.area;renderTrackList();drawDiscovery(discoveries.get(v.area),true);return;}
  if(b.hasAttribute('data-all-layers')){
    v.enabled=v.enabled.size?new Set():new Set(categories.keys());renderTrackHeader();renderTrackList();drawOverview();$('[data-all-layers]').focus({preventScroll:true});return;
  }
  if(b.hasAttribute('data-track-back')||b.dataset.trackItem){
    const selected=b.dataset.trackItem?(v.tab==='categorias'?categories:mapObjectives).get(b.dataset.trackItem):null;
    if(!v.selected){v.parentQuery=v.query;v.parentHide=v.hide;v.parentScroll=$('.track-scroll').scrollTop;}
    const matchingPlace=selected&&v.tab==='categorias'&&v.query&&!norm([selected.name,activityNames[selected.id]||'',groupNames[selected.group]].join(' ')).includes(norm(v.query));
    v.selected=selected;v.query=selected?(matchingPlace?v.query:''):v.parentQuery||'';v.hide=selected?false:!!v.parentHide;v.secret=false;v.eligible=false;v.area=null;v.limit=50;
    renderTrackHeader();renderTrackList();drawPlaces(true);$('.track-scroll').scrollTop=selected?0:v.parentScroll||0;
    $('.track-back, #trackQuery')?.focus({preventScroll:true});
  }else if(b.dataset.locate){
    const p=places.get(b.dataset.locate);v.map.setView([p.y,p.x],5,{animate:false});v.pins.get(p.id)?.openPopup();
  }else if(b.hasAttribute('data-track-reveal')){v.secret=true;renderTrackList();drawPlaces(true);}
}
document.addEventListener('click',e=>{
  const info=$('[data-map-info]');
  if(info){
    const open=info.getAttribute('aria-expanded')==='true',inside=e.target.closest('.map-info');
    if(e.target.closest('[data-map-info]')||(!inside&&open)){
      info.setAttribute('aria-expanded',String(!open));$('#mapCredits').hidden=open;
    }
  }
  const b=e.target.closest('[data-original]');if(!b||!nativeMaps)return;
  nextOriginalSection=b.dataset.original;navigateMapTab('vivo');
});
document.addEventListener('keydown',e=>{
  const info=$('[data-map-info][aria-expanded=true]');
  if(info&&e.key==='Escape'){info.click();info.focus({preventScroll:true});}
});
