// Normal keeps the village roughly the same size on different screens.
// Snap the base once in physical pixels. Doubling this same pitch avoids
// alternating column widths, even with a fractional device pixel ratio.
export function mapZoom(w,h,dpr,level,minRows=0,minCols=0){
  const fit=Math.max(w/810,h/580,Math.min(w/398,h/250,Math.max(w/580,h/346)));
  const pitch=Math.max(1,Math.round(fit*dpr));
  const zoom=level===2 && h*dpr>=minRows*pitch*2 && w*dpr>=minCols*pitch*2 ? 2 : 1;
  const scale=pitch*zoom/dpr;
  // Round outwards and let the map clip the last partial row or column.
  // Stretching to 100% would rescale every column on an odd-sized screen.
  const cols=Math.ceil(w/scale),rows=Math.ceil(h/scale);
  return {zoom,scale,cols,rows};
}

// Resolve the hit immediately, before a walker or bus can move. Only
// defer its action while a second mouse click could turn it into a zoom.
export function bindMapClicks(canvas,canClick,actionAt,toggleZoom){
  let pending;
  const cancel=()=>clearTimeout(pending);
  canvas.ownerDocument.addEventListener('pointerdown',cancel);
  canvas.ownerDocument.addEventListener('keydown',cancel);
  canvas.addEventListener('wheel',cancel,{passive:true});
  canvas.addEventListener('click',event=>{
    cancel();
    if(event.button!==0||!canClick()||event.detail>1)return;
    const action=actionAt(event);
    if(!action)return;
    if(event.pointerType==='touch'||event.detail===0)return action();
    pending=setTimeout(action,320);
  });
  canvas.addEventListener('dblclick',event=>{
    cancel();
    if(event.button!==0||!canClick())return;
    event.preventDefault();
    toggleZoom(event);
  });
}
