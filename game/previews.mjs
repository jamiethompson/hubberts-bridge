// Keep village artwork out of the click handler. The rows retain their size,
// keyboard actions and search text even before their canvases are painted.
export function previewRows(dialog,rows,paint,host=window){
  const pending=new Set();
  let observer,frame=null,disposed=false;
  function schedule(){
    if(!disposed && frame===null && pending.size)frame=host.requestAnimationFrame(draw);
  }
  function draw(){
    frame=null;
    if(disposed || !dialog.open)return;
    const start=host.performance.now();
    let drawn=0;
    for(const row of pending){
      pending.delete(row);
      // A search may hide a row between an intersection report and this frame.
      // Leave it observed so clearing the filter can bring it back.
      if(observer && row.hidden)continue;
      observer?.unobserve(row);
      paint(row);
      if(++drawn===3 || host.performance.now()-start>=4)break;
    }
    schedule();
  }
  if(host.IntersectionObserver){
    observer=new host.IntersectionObserver(entries=>{
      if(disposed)return;
      for(const {target,isIntersecting} of entries){
        if(isIntersecting)pending.add(target);
        else pending.delete(target);
      }
      schedule();
    },{root:dialog,rootMargin:'110px 0px'});
    for(const row of rows)observer.observe(row);
  }else{
    // Older browsers still get every illustration, a few per frame.
    for(const row of rows)pending.add(row);
    schedule();
  }
  return ()=>{
    disposed=true;
    observer?.disconnect();
    if(frame!==null)host.cancelAnimationFrame(frame);
    pending.clear();
  };
}
