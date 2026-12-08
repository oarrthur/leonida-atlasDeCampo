function focusAtlas(selection){
  const widget=document.getElementById('gtab-map');
  if(!widget)return false;
  const overview=selection.kind==='geral';
  document.documentElement.style.overflow=overview?'hidden':'';
  widget.style.height='100dvh';widget.style.minHeight='0';
  widget.scrollIntoView({block:'start',behavior:'instant'});
  const host=window.GTAB;
  if(!host?.map || !window.L)return false;
  const map=host.map;
  if(!map.getContainer().getBoundingClientRect().height)return false;
  map.invalidateSize({pan:false});
  if(window.atlasMarkers)map.removeLayer(window.atlasMarkers);
  window.atlasEtapa=!overview;
  if(window.atlasEtapa)host.setSidebarOpen(false);
  const rows=selection.points;
  if(!overview && selection.marker && host.showMarker(selection.marker,{close:true,animate:false}))return true;
  const group=L.layerGroup();window.atlasMarkers=group;
  const points=rows.map(pair=>host.worldToLatLng(pair[0],pair[1]));
  if(points.length){
    for(const [i,point] of points.entries()){
      const mark=L.circleMarker(point,{radius:points.length===1?10:5,weight:3,color:'#182929',fillColor:'#ffd36d',fillOpacity:1});
      const label=document.createElement('span');label.textContent=points.length===1?selection.title:selection.labels[i];
      mark.bindTooltip(label);mark.bindPopup(label.cloneNode(true));
      group.addLayer(mark);
    }
    group.addTo(map);
    if(points.length===1)map.setView(points[0],selection.kind==='area'?3:5,{animate:false});
    else map.fitBounds(L.latLngBounds(points),{padding:[44,44],maxZoom:5,animate:false});
  } else {
    const panelWidth=host.isSidebarOpen() && widget.clientWidth>=680?(widget.querySelector('.gtab-sidebar')?.offsetWidth||0):0;
    map.fitBounds(host.islandBounds,{paddingTopLeft:[panelWidth+12,12],paddingBottomRight:[12,12],animate:false});
  }
  return true;
}
