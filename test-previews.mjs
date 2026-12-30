import test from 'node:test';
import assert from 'node:assert/strict';
import {previewRows} from './game/previews.mjs';
import {sceneryRegion,width,height,west} from './game/geometry.mjs';

function harness({legacy=false,cost=1}={}){
  const dialog={open:true};
  const watched=new Set(),rows=Array.from({length:10},(_,id)=>({id,hidden:false}));
  const frames=new Map(),painted=[];
  let time=0,callback,serial=0;
  const host={
    performance:{now:()=>time},
    requestAnimationFrame(fn){frames.set(++serial,fn);return serial;},
    cancelAnimationFrame(id){frames.delete(id);}
  };
  if(!legacy)host.IntersectionObserver=class {
    constructor(cb,options){assert.equal(options.root,dialog);callback=cb;}
    observe(row){watched.add(row);}
    unobserve(row){watched.delete(row);}
    disconnect(){watched.clear();}
  };
  const stop=previewRows(dialog,rows,row=>{painted.push(row.id);time+=cost;},host);
  const report=(ids,visible=true)=>callback(ids.map(i=>({target:rows[i],isIntersecting:visible})));
  function frame(){
    assert.equal(frames.size,1);
    const [[id,fn]]=frames;
    frames.delete(id);
    fn();
  }
  return {dialog,frames,painted,watched,rows,report,frame,stop};
}

test('Village opens without drawing pictures, then paints only rows near the viewport',()=>{
  const {painted,watched,frames,rows,report,frame}=harness();
  assert.equal(frames.size,0);
  assert.equal(watched.size,rows.length);
  report([0,1,2,3,4,5]);
  report([0,1],false);
  report([2,3]);
  assert.deepEqual(painted,[]);
  frame();
  assert.deepEqual(painted,[2,3,4]);
  assert.equal(watched.has(rows[2]),false);
  frame();
  assert.deepEqual(painted,[2,3,4,5]);
  assert.equal(frames.size,0);
});

test('A costly illustration yields the frame, and hidden matches can be revealed later',()=>{
  const {painted,watched,rows,frame,report,frames}=harness({cost:6});
  report([0,1,2]);
  frame();
  assert.deepEqual(painted,[0]);
  rows[1].hidden=true;
  frame();
  assert.deepEqual(painted,[0,2]);
  assert(watched.has(rows[1]));
  rows[1].hidden=false;
  report([1]);
  frame();
  assert.deepEqual(painted,[0,2,1]);
  assert.equal(frames.size,0);
});

test('Switching tabs or dismissing a native dialog cancels stale work',()=>{
  const {watched,stop,report,frames,painted}=harness();
  report([1,2,3]);
  stop();
  report([6]);
  assert.equal(watched.size,0);
  assert.equal(frames.size,0);
  assert.deepEqual(painted,[]);
  const closed=harness();
  closed.report([4,5,6]);
  closed.dialog.open=false;
  closed.frame();
  assert.deepEqual(closed.painted,[]);
  assert.equal(closed.frames.size,0);
});

test('Older browsers draw the whole list across frames without an observer',()=>{
  const {painted,frames,frame,rows}=harness({legacy:true});
  assert.deepEqual(painted,[]);
  frame();
  assert.equal(painted.length,3);
  for(let i=0;i<3;i++)frame();
  assert.equal(frames.size,0);
  assert.deepEqual(painted,rows.map(r=>r.id));
});

test('Light layers follow the map without gaps or seams at both zoom levels',()=>{
  for(const [w,h] of [[390,350],[195,175],[811,575],[430,761]]){
    let region;
    for(const x of [-west,-1400,-760,-w-1,-w,-1,0,540,1125,width-w]){
      for(const y of [0,97,302,height-h]){
        region=sceneryRegion(region,x,y,w,h);
        const {left,top,cols,rows}=region;
        assert(left>=-west && left<=x && top>=0 && top<=y);
        assert(left+cols<=width && left+cols>=x+w);
        assert(top+rows<=height && top+rows>=y+h);
        assert(cols*rows<(west+width)*height/5);
      }
    }
  }
  const cache=sceneryRegion(null,50,300,390,350);
  assert.equal(sceneryRegion(cache,94,291,390,350),cache);
  assert.notEqual(sceneryRegion(cache,170,291,390,350),cache);
  assert.notEqual(sceneryRegion(cache,50,300,195,175),cache);
});
