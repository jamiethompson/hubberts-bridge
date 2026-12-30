// Live environmental sound via Locus Sonus Vitae. No recording or access
// to the player's microphone. Locations are analogues, not station audio.
// https://locusonus.org/soundmap/policy/
// https://www.gairwood.stream/
// https://kathyhinde.co.uk/listen-to-the-voices-of-the-fen-02/
const host='https://locus.creacast.com:9443/';
export const microphones=[
  {name:'Gair Wood',url:host+'gair_wood_001.mp3'},
  {name:'Wicken Fen',url:host+'wicken_wicken_fen.mp3'}
];

// The South Forty Foot Drain crosses the map at v=108. Fade the
// hydrophone out over land and beyond the visible reach of the water.
export function drainMix([u,v]){
  const distance=Math.hypot(Math.max(0,Math.abs(u)-385),v-108);
  const near=Math.max(0,1-distance/135);
  return near*near*(3-2*near);
}

export function countryside({centre,notify,makeAudio=()=>new Audio(),
  makeContext=()=>new AudioContext(),page=document,win=window,storage}){
  let enabled=false,volume=55,context,master,timer;
  const savedKey='hubberts-bridge:countryside';
  try{
    const saved=JSON.parse(storage?.getItem(savedKey));
    if(Number.isInteger(saved)&&saved>=1&&saved<=100)volume=saved;
  }catch{}
  const channels=microphones.map(mic=>({...mic,live:false,attempts:0}));
  function status(){
    const present=channels.filter(c=>c.live);
    if(!enabled)return 'Off';
    if(page.hidden)return 'Paused';
    if(present.length===2)return 'Live · Woodland and water';
    if(present.length)return 'Live · '+present[0].name;
    return channels.some(c=>c.retry)?'No signal · Retrying':'Connecting…';
  }
  function update(){notify({enabled,volume,status:status()});}
  function release(c){
    clearTimeout(c.deadline);clearTimeout(c.retry);
    const audio=c.audio;
    c.retry=c.audio=c.deadline=null;
    c.live=false;
    c.source?.disconnect();c.level?.disconnect();
    c.source=c.level=null;
    if(audio){
      audio.onplaying=audio.onerror=audio.onwaiting=audio.onended=null;
      audio.pause();audio.removeAttribute('src');audio.load();
    }
  }
  function mix(){
    const water=drainMix(centre());
    const [wood,fen]=channels;
    const gains=[fen.live?1-water*.65:1,wood.live?water*.9:1];
    for(const [i,c] of channels.entries()){
      if(!c.level)continue;
      c.level.gain.setTargetAtTime(c.live?gains[i]:0,context.currentTime,.32);
    }
  }
  function connect(c){
    if(!enabled||page.hidden)return;
    c.retry=null;
    const audio=c.audio=makeAudio();
    function fail(error){
      if(c.audio!==audio)return;
      if(error?.name==='NotAllowedError'){
        stop();
        notify({enabled,volume,status:'Playback blocked · Switch on to retry'});
        return;
      }
      release(c);
      const delay=Math.min(120000,5000*2**Math.min(5,c.attempts++));
      c.retry=setTimeout(()=>connect(c),delay);
      mix();update();
    }
    function waiting(){
      if(c.audio!==audio||c.deadline)return;
      c.deadline=setTimeout(fail,c.live?15000:30000);
    }
    audio.onplaying=()=>{
      if(c.audio!==audio)return;
      clearTimeout(c.deadline);c.deadline=null;
      c.live=true;c.attempts=0;
      mix();update();
    };
    audio.onerror=audio.onended=fail;
    audio.onwaiting=waiting;
    try{
      audio.crossOrigin='anonymous';
      c.source=context.createMediaElementSource(audio);
      c.level=context.createGain();c.level.gain.value=0;
      c.source.connect(c.level);c.level.connect(master);
      audio.src=c.url;
      waiting();
      audio.play().catch(fail);
    }catch(error){fail(error);}
  }
  function pause(){
    clearInterval(timer);
    channels.forEach(release);
    context?.suspend().catch(()=>{});
    update();
  }
  function stop(){
    enabled=false;
    pause();
  }
  function play(){
    if(page.hidden||!enabled||channels.some(c=>c.audio||c.retry))return;
    function blocked(){
      stop();
      notify({enabled,volume,status:'Sound unavailable · Switch on to retry'});
    }
    try{
      if(!context){
        context=makeContext();
        master=context.createGain();
        // Leave headroom for unexpectedly loud transients under water.
        const limiter=context.createDynamicsCompressor();
        limiter.threshold.value=-15;
        limiter.ratio.value=12;
        master.connect(limiter);
        limiter.connect(context.destination);
      }
      master.gain.value=volume/100;
      context.resume().catch(blocked);
      timer=setInterval(mix,200);
      for(const c of channels)connect(c);
      update();
    }catch{blocked();}
  }
  function setVolume(value){
    if(!Number.isInteger(value)||value<1||value>100)return;
    volume=value;
    if(master)master.gain.setTargetAtTime(volume/100,context.currentTime,.04);
    try{storage?.setItem(savedKey,JSON.stringify(volume));}catch{}
    update();
  }
  page.addEventListener('visibilitychange',()=>page.hidden?pause():play());
  win.addEventListener('pagehide',pause);
  win.addEventListener('pageshow',play);
  return {get enabled(){return enabled;},get volume(){return volume;},status,setVolume,
    setEnabled(value){if(value){enabled=true;play();}else stop();}};
}
