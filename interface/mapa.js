const mapPrecision={ponto:'Ponto marcado',referencia:'Ponto de referência',area:'Área de busca',colecao:'Conjunto de locais'};
const nativeMaps=window.__LEONIDA_NATIVO__===true && !!window.chrome?.webview;
const cartoCRS=L.extend({},L.CRS.Simple,{transformation:new L.Transformation(1/32,512,-1/32,512)});
// Um ajuste de zoom pode redesenhar imediatamente antes do frame que o Leaflet já agendou.
const AtlasCanvas=L.Canvas.extend({
  _redraw(){
    L.Util.cancelAnimFrame(this._redrawRequest);
    if(this._ctx)L.Canvas.prototype._redraw.call(this);
  }
});
const hdBlocks=new Set(geography.hd.blocks),hdCache=new Map(),hdLoading=new Map();
const hdNativeMax=geography.hd.levels.length-1;
const hdScreenOffset=Math.min(2,Math.max(0,Math.ceil(Math.log2(window.devicePixelRatio||1))));
const hdZoomOffset=Math.max(1,hdScreenOffset);
const hdMaxZoom=hdNativeMax-hdScreenOffset;
function unpackAtlasTiles(key,tiles){
  if(!hdBlocks.has(key))return;
  if(hdCache.size>=48)hdCache.delete(hdCache.keys().next().value);
  hdCache.set(key,tiles);
}
function loadTileBlock(key){
  if(geography.hd.inline[key])return Promise.resolve(geography.hd.inline[key]);
  if(hdCache.has(key))return Promise.resolve(hdCache.get(key));
  if(hdLoading.has(key))return hdLoading.get(key);
  const task=new Promise(resolve=>{
    const script=document.createElement('script');
    const finish=()=>{script.remove();hdLoading.delete(key);resolve(hdCache.get(key));};
    script.onload=finish;script.onerror=finish;
    script.src='interface/cartografia/hd/'+key+'.js';document.head.appendChild(script);
  });
  hdLoading.set(key,task);return task;
}
const HdTiles=L.GridLayer.extend({
  createTile(coords,done){
    const img=document.createElement('img'),z=coords.z+hdZoomOffset,{x,y}=coords;
    img.alt='';img.setAttribute('role','presentation');
    const key=z+'-'+Math.floor(x/8)+'-'+Math.floor(y/8);
    const number=(y%8)*8+x%8,layer=this;
    img.onload=()=>done(null,img);
    img.onerror=()=>{
      done(new Error('Mosaico indisponível'),img);
      if(layer._map && z>3 && !layer._map.hdUnavailable){
        const map=layer._map;map.hdUnavailable=true;
        const notice=L.control({position:'bottomleft'});
        notice.onAdd=()=>{const el=L.DomUtil.create('span','hd-notice');el.textContent='Para ampliar offline, mantenha a pasta interface junto ao HTML.';return el;};
        notice.addTo(map);map.setMaxZoom(3-hdZoomOffset);
      }
    };
    const blank=()=>{img.src=L.Util.emptyImageUrl;};
    if(!hdBlocks.has(key)){blank();return img;}
    loadTileBlock(key).then(block=>{
      if(block){if(block[number])img.src='data:image/jpeg;base64,'+block[number];else blank();return;}
      img.src='https://raw.githubusercontent.com/rolux/gtadb.org/'+geography.hd.commit+'/maps/tiles/6/day/'+z+'/'+z+','+y+','+x+'.jpg';
    });
    return img;
  }
});
const mapNames=new Map();
for(const c of cards)for(const e of c.etapas)for(const p of e.mapas||[])if(!mapNames.has(p.url))mapNames.set(p.url,p);
let previewView=null, largeView=null, mapRoute=null, nativeReady=false;
function disposePreview(){if(previewView){previewView.remove();previewView=null;}}
function pinAtStep(){const el=$('#reader [data-destination]');return db.get(openId)?.etapas[step]?.mapas?.[Number(el?.value||0)];}
function eachPoint(pin){return (geography.destinos[pin.url]||[]).map(i=>geography.locais[i]);}
function coordinates(row){return [row[1],row[0]];}
function mapPinSymbol(area=false){
  return L.divIcon({className:'atlas-point'+(area?' area':''),html:'<i></i>',iconSize:[24,24],iconAnchor:[12,12]});
}
function fitPlace(map,rows,type,compact){
  const padding=compact?[20,22]:[42,54];
  if(!rows.length)map.fitBounds([[-7650,-9350],[9000,3600]],{padding,animate:false});
  else if(rows.length===1)map.setView(coordinates(rows[0]),type==='area'?3:compact?4:5,{animate:false});
  else map.fitBounds(L.latLngBounds(rows.map(coordinates)),{padding,maxZoom:5,animate:false});
}
function makeMap(container,pin,compact,baseOnly=false){
  const rows=pin?eachPoint(pin):[],type=pin?.tipo;
  const map=L.map(container,{crs:cartoCRS,minZoom:-2,maxZoom:hdMaxZoom,zoomSnap:.5,zoomDelta:1,attributionControl:false,
    zoomControl:!compact,keyboard:!compact,scrollWheelZoom:!compact,doubleClickZoom:!compact,dragging:!compact,
    touchZoom:!compact,boxZoom:!compact,zoomAnimation:false,fadeAnimation:false,
    maxBounds:L.latLngBounds(geography.bounds).pad(.15),maxBoundsViscosity:.85,renderer:L.Browser.canvas?new AtlasCanvas():null});
  L.imageOverlay(geography.base,geography.bounds,{interactive:false,pane:'tilePane',zIndex:0}).addTo(map);
  L.imageOverlay(geography.pelican,geography.pelicanBounds,{interactive:false,pane:'tilePane',zIndex:0}).addTo(map);
  new HdTiles({tileSize:256/2**hdZoomOffset,minZoom:-2,minNativeZoom:-hdZoomOffset,maxNativeZoom:hdNativeMax-hdZoomOffset,maxZoom:hdMaxZoom,noWrap:true,bounds:geography.bounds,zIndex:1,keepBuffer:1}).addTo(map);
  fitPlace(map,rows,type,compact);
  if(baseOnly)return map;
  const visible=rows.length?rows:geography.locais;
  for(const row of visible){
    const place=coordinates(row),point=rows.length===1;
    const marker=point?L.marker(place,{icon:mapPinSymbol(type==='area'),interactive:!compact,keyboard:!compact}):
      L.circleMarker(place,{radius:compact?3:5,weight:1.5,color:'#202a2b',fillColor:'#ffd36d',fillOpacity:1,interactive:!compact});
    if(!compact){
      const label=document.createElement('span');label.textContent=point?pin.nome:row[2];
      marker.bindTooltip(label,{direction:'top'});marker.bindPopup(label.cloneNode(true));
    }
    marker.addTo(map);
  }
  return map;
}
function stageMap(pins){
  if(!pins?.length)return '';
  return '<details class="disclosure stagemap"><summary><span>'+ico('map-pin',17)+' Revelar mapa</span>'+ico('chevron-down',16)+'</summary><div class="mapbody"></div></details>';
}
function updatePreview(){
  const body=$('#reader .destination'),pin=pinAtStep();
  if(!body||!pin)return;
  disposePreview();
  const count=geography.destinos[pin.url].length;
  const hasChoices=!!$('#reader [data-destination]');
  body.innerHTML='<div class="previewframe"><div class="mapthumb" role="img" aria-label="'+esc('Prévia de '+pin.nome)+'"></div>'+
    '<button type="button" class="previewlink" data-open-map aria-label="'+esc('Abrir mapa · '+pin.nome)+'"><span>'+ico('map-pin',15)+'Abrir mapa</span></button></div>'+
    '<div class="previewcaption"><b>'+esc(hasChoices?mapPrecision[pin.tipo]:pin.nome)+'</b><small>'+
    (count>1?count+' locais · ':'')+esc(hasChoices?'':mapPrecision[pin.tipo]+' · ')+'Cartografia GTADB</small></div>';
  previewView=makeMap(body.querySelector('.mapthumb'),pin,true);
}
function showPreview(el){
  const pins=db.get(openId).etapas[step].mapas;
  el.querySelector('.mapbody').innerHTML=(pins.length>1?'<label class="destlabel">Destino nesta etapa<select class="campo-entrada" data-destination>'+
    pins.map((p,i)=>'<option value="'+i+'">'+esc(p.nome)+'</option>').join('')+'</select></label>':'')+'<div class="destination"></div>';
  updatePreview();
}
document.addEventListener('toggle',e=>{
  const el=e.target;if(!el.matches?.('.stagemap')||!el.isConnected)return;
  if(el.open && readerActive()){if(!el.querySelector('.destination'))showPreview(el);}
  else{disposePreview();el.querySelector('.mapbody').replaceChildren();}
},true);
function chooseMapRoute(){
  return {id:openId,stage:step,dest:Number($('#reader [data-destination]')?.value||0)};
}
function routePin(route){return route?.id?db.get(route.id)?.etapas[route.stage]?.mapas?.[route.dest]:null;}
function notifyHost(action,extra={}){
  if(nativeMaps)window.chrome.webview.postMessage(Object.assign({action},extra));
}
function sessionBounds(surface=$('#mapCanvas')){
  const rect=surface.getBoundingClientRect();
  return {x:rect.left/innerWidth,y:rect.top/innerHeight,w:rect.width/innerWidth,h:rect.height/innerHeight};
}
let worldMode=null, worldObserver=null;
function clearWorldSurface(){
  if(worldMode==='live' && nativeMaps)notifyHost('map-close');
  if(worldMode==='tracker')closeTracker();
  $('#worldSurface')?.replaceChildren();
  worldMode=null;
}
function unmountWorldPage(){
  if(!worldMode)return;
  worldObserver?.disconnect();worldObserver=null;
  clearWorldSurface();
}
function showOriginalMap(providerTab=''){
  const surface=$('#worldSurface');
  clearWorldSurface();worldMode='live';
  $('.worldbar').hidden=false;
  $('#worldToggle').hidden=false;
  $('#worldStatus').textContent='Carregando GTABase…';
  $('#worldToggle').textContent='Usar mapa do atlas';
  notifyHost('map-open',{bounds:sessionBounds(surface),points:[],labels:[],kind:'geral',marker:providerTab});
}
function mountWorldPage(main){
  main.innerHTML='<section class="world-layout vidro" aria-label="Mapa de Leonida"><nav class="maptabs" aria-label="Seções do mapa"></nav><div id="worldSurface"></div>'+
    '<div class="worldbar"><span id="worldStatus" role="status"></span><button type="button" id="worldToggle"></button></div></section>';
  const surface=$('#worldSurface');
  $('#worldToggle').addEventListener('click',()=>navigateMapTab('categorias'));
  syncMapPage();
  worldObserver=new ResizeObserver(()=>{
    if(!surface.isConnected)return;
    if(nativeMaps && worldMode==='live')notifyHost('map-resize',{bounds:sessionBounds(surface)});
  });
  worldObserver.observe(surface);
}
window.addEventListener('offline',()=>{if(worldMode==='live')navigateMapTab('categorias');});
function openSession(route,push){
  const pin=routePin(route);if(route?.id&&!pin)return false;
  const d=$('#mapSession');
  mapRoute=route||{};nativeReady=false;
  $('#mapTitle').textContent=pin?pin.nome:'Mapa de Leonida';
  $('#mapContext').textContent=pin?db.get(route.id).titulo+' · Etapa '+(route.stage+1):'Atlas de campo';
  $('#mapBack').innerHTML=ico('chevron-left',16)+(pin?'Voltar à etapa':'Voltar ao atlas');
  $('#mapStatus').textContent=pin?mapPrecision[pin.tipo]:'Locais do atlas';
  if(!d.open)d.showModal();
  document.body.classList.add('modal-open');
  if(largeView)largeView.remove();
  largeView=makeMap($('#mapCanvas'),pin,false);
  if(push){
    const hash=pin?'#mapa/'+encodeURIComponent(route.id)+'/'+route.stage+'/'+route.dest:'#mapa';
    history.pushState({atlasMap:true},'',hash);
  }
  $('#mapBack').focus({preventScroll:true});
  const rows=pin?eachPoint(pin):[];
  notifyHost('map-open',{bounds:sessionBounds(),marker:rows.length===1?(rows[0][3]||''):'',title:pin?.nome||'',
    points:rows.map(r=>[r[0],r[1]]),labels:rows.map(r=>r[2]),kind:pin?.tipo||'geral'});
  return true;
}
function hideSession(){
  const d=$('#mapSession');if(!d.open)return;
  notifyHost('map-close');d.close();if(largeView){largeView.remove();largeView=null;}mapRoute=null;nativeReady=false;
  (readerActive()?$('#reader [data-open-map]'):$('#railnav [data-page="mapa"]'))?.focus({preventScroll:true});
}
function backFromMap(){
  if(history.state?.atlasMap)history.back();
  else {history.replaceState(null,'',mapRoute?.id?'#vivencia/'+mapRoute.id:'#mapa');hideSession();}
}
function restoreMapHistory(){
  const match=/^#mapa\/([a-z0-9-]+)\/(\d+)\/(\d+)$/.exec(location.hash);
  if(match){
    const route={id:match[1],stage:Number(match[2]),dest:Number(match[3])};
    if(routePin(route)){
      if(!readerActive()||openId!==route.id||step!==route.stage)openCard(route.id,route.stage,{push:false});
      const disclosure=$('#reader .stagemap');disclosure.open=true;
      showPreview(disclosure);
      const select=disclosure.querySelector('select');if(select){select.value=String(route.dest);updatePreview();}
      openSession(route,false);return true;
    }
  }
  if($('#mapSession').open){hideSession();return pageFromHash()===activePage;}
  return false;
}
document.addEventListener('click',e=>{if(e.target.closest('[data-open-map]'))openSession(chooseMapRoute(),true);});
$('#mapBack').addEventListener('click',backFromMap);
$('#mapSession').addEventListener('cancel',e=>{e.preventDefault();backFromMap();});
$('#mapCenter').addEventListener('click',()=>{
  const pin=routePin(mapRoute);
  if(largeView)fitPlace(largeView,pin?eachPoint(pin):[],pin?.tipo,false);
  if(nativeReady)notifyHost('map-center');
});
new ResizeObserver(()=>{if(largeView){largeView.invalidateSize({pan:false});notifyHost('map-resize',{bounds:sessionBounds()});}}).observe($('#mapCanvas'));
if(nativeMaps)window.chrome.webview.addEventListener('message',e=>{
  if(worldMode==='live' && !$('#mapSession').open){
    if(e.data==='map-back'){
      if(history.state?.atlasPage==='mapa')history.back();else applyPage('inicio');
    }else if(e.data==='map-live')$('#worldStatus').textContent='Mapa de Leonida · GTABase';
    else if(e.data==='map-local'){navigateMapTab('categorias');notify('GTABase ao vivo indisponível. A edição local está aberta.');}
    return;
  }
  if(!$('#mapSession').open)return;
  if(e.data==='map-back'){backFromMap();return;}
  nativeReady=e.data==='map-live';
  $('#mapStatus').textContent=(nativeReady?'GTABase ao vivo':'Mapa local do atlas')+(mapRoute?.id?' · '+mapPrecision[routePin(mapRoute).tipo]:'');
});
if(nativeMaps)new MutationObserver(()=>{
  if(worldMode==='live')notifyHost($('#confirmImport').open?'map-suspend':'map-resume');
}).observe($('#confirmImport'),{attributes:true,attributeFilter:['open']});
