import test from 'node:test';
import assert from 'node:assert/strict';
import {drawBonfire} from './game/bonfire-art.mjs';
import {groundPoint} from './game/postbox.mjs';

const meadow={u:-232,v:-174,size:'large',duration:135,seed:9134};
function render(site,age,seconds=0,reduced=false,[x,y,width,height]=[0,0,2048,1344]){
  const ops=[],state=[];
  const ctx={
    canvas:{width,height},globalAlpha:1,getTransform:()=>({e:-x,f:-y}),
    save(){state.push([this.globalAlpha,this.fillStyle]);},
    restore(){[this.globalAlpha,this.fillStyle]=state.pop();},
    translate(){},scale(){},createRadialGradient:()=>({addColorStop(){}}),
    fillRect(...coords){
      assert.ok(coords.every(Number.isFinite));
      assert.ok(this.globalAlpha>=0&&this.globalAlpha<=1);
      ops.push([typeof this.fillStyle==='string'?this.fillStyle:'gradient',...coords,this.globalAlpha]);
    }
  };
  drawBonfire(ctx,site,age,0,seconds,reduced);
  assert.equal(state.length,0);
  assert.equal(ctx.globalAlpha,1);
  return ops;
}

test('Bonfires can be sought from stacked wood to cold ash with motion reduced or active',()=>{
  for(const site of [meadow,{...meadow,size:'small',u:-374,v:-272},{...meadow,size:'small',u:178,v:-196}]){
    const wood=render(site,-100),fire=render(site,35),ash=render(site,site.duration+50);
    const lit=ops=>ops.some(([paint])=>paint==='gradient');
    assert.ok(wood.length&&ash.length&&fire.length>wood.length);
    assert.ok(lit(fire)&&!lit(wood)&&!lit(ash));
    assert.notDeepEqual(wood,ash);
    assert.notDeepEqual(fire,render(site,35,1));
    assert.deepEqual(render(site,35,0,true),render(site,35,1,true));
    assert.deepEqual(render(site,-181),[]);
    assert.deepEqual(render(site,site.duration+105),[]);
  }
});

test('The hotel group walk out and back even with the bonfire off screen',()=>{
  const hotel=age=>render(meadow,age,0,false,[62,454,125,117]);
  assert.deepEqual(hotel(-65),[]);
  assert.ok(hotel(-45).length);
  assert.deepEqual(hotel(35),[]);
  assert.ok(hotel(meadow.duration+33).length);
  assert.deepEqual(hotel(meadow.duration+44),[]);
});

test('Both November groups leave the hotel through the footgate and avoid parked cars and lodges',()=>{
  for(const site of [meadow,{...meadow,size:'small',u:-374,v:-272}]){
    let footgate=false,gate=false;
    for(let age=-57;age<=16;age+=.5){
      for(const [paint,x,y] of render(site,age)){
        if(paint!=='#09112e52')continue;
        const [u,v]=groundPoint([x+3,y]);
        if(Math.abs(u+152)<3&&Math.abs(v+516)<3)footgate=true;
        if(Math.abs(u+175)<5&&Math.abs(v+365)<3)gate=true;
        assert.ok(u< -455||u> -255||v< -421||v> -312,'in car park near '+[u,v]);
        assert.ok(u< -523||u> -396||v< -299||v> -238,'in show lodge near '+[u,v]);
      }
    }
    assert.ok(footgate&&gate);
  }
});
