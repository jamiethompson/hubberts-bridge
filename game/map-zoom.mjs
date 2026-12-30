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
