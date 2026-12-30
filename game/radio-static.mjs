// One mono noise loop for the receiver, independent of the station streams.
// Keep it quiet and roll off the bass and the harshest high frequencies.
export function tuningHiss(Context=globalThis.AudioContext??globalThis.webkitAudioContext){
  let context,gain,fadeTimer;
  function initialise(){
    context=new Context();
    const noise=context.createBuffer(1,context.sampleRate*2,context.sampleRate);
    const samples=noise.getChannelData(0);
    for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
    const filter=context.createBiquadFilter();
    filter.type='bandpass';
    filter.frequency.value=2600;
    filter.Q.value=.55;
    const level=context.createGain();
    gain=level.gain;
    gain.value=0;
    const source=context.createBufferSource();
    source.buffer=noise;
    source.loop=true;
    source.connect(filter).connect(level).connect(context.destination);
    source.start();
  }
  function silence(){
    clearTimeout(fadeTimer);
    fadeTimer=undefined;
    gain.cancelScheduledValues(context.currentTime);
    gain.setValueAtTime(0,context.currentTime);
    // Suspend the loop as well as silencing it. Retuning reuses this graph.
    context.suspend().catch(()=>{});
  }
  let audible=false;
  return function setHiss(volume,fade=false){
    if(!Context)return;
    if(!volume){
      if(!audible&&!fadeTimer)return;
      audible=false;
      if(!fade)return silence();
      if(!fadeTimer){
        gain.setTargetAtTime(0,context.currentTime,.018);
        fadeTimer=setTimeout(silence,110);
      }
      return;
    }
    if(!context){
      try{initialise();}
      catch{
        // A browser without Web Audio can still play the station.
        context?.close().catch(()=>{});
        Context=null;
        return;
      }
    }
    clearTimeout(fadeTimer);
    fadeTimer=undefined;
    if(!audible||context.state==='suspended')context.resume().catch(()=>{});
    audible=true;
    gain.setTargetAtTime(volume*.12,context.currentTime,.005);
  };
}
