// Several open copies can all be ticking. Only the most recently opened
// or operated game may autosave the clock and railway. In particular a
// pagehide from an older game must never roll back a later shift.
const ownerKey='hubberts-bridge:active-shift';
export function shiftStorage(storage,resume,doc=globalThis.document){
  if(!storage||!doc)return storage;
  const id=globalThis.crypto?.randomUUID?.()??(Date.now()+'-'+Math.random());
  function claim(){
    if(doc.hidden)return;
    try{
      if(storage.getItem(ownerKey)===id)return;
      storage.setItem(ownerKey,id);
    }catch{return;}
    resume();
  }
  if(doc.hidden)doc.addEventListener('visibilitychange',claim,{once:true});
  else try{storage.setItem(ownerKey,id);}catch{return storage;}
  for(const event of ['pointerdown','keydown','change'])doc.addEventListener(event,claim,true);
  return {
    getItem(key){return storage.getItem(key);},
    setItem(key,value){
      if(storage.getItem(ownerKey)===id)storage.setItem(key,value);
    }
  };
}
