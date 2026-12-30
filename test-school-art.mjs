import test from 'node:test';
import assert from 'node:assert/strict';
import {drawSchoolPerson} from './game/school-art.mjs';

function sprite(person,action='wait',{dx=1,dy=1,light=1,time=0,reduced=false,kit=false}={}){
  const pixels=new Map();
  const ctx={fillRect(x,y,w,h){
    assert.ok([x,y,w,h].every(Number.isInteger));
    assert.ok(y+h<=21,'shoes and PE bags stop at ground level');
    for(let i=x;i<x+w;i++)for(let j=y;j<y+h;j++)pixels.set([i-20,j-20].join(),this.fillStyle);
  }};
  drawSchoolPerson(ctx,[20.25,20.25,dx,dy],person,light,time,reduced,action,kit);
  return pixels;
}

test('The three members of the household have distinct heights, bags and mirrored poses',()=>{
  for(const [person,height] of [15,13,11].entries()){
    const right=sprite(person),left=sprite(person,'wait',{dx:-1});
    const top=Math.min(...[...right.keys()].map(k=>Number(k.split(',')[1])));
    assert.equal(1-top,height);
    for(const [coord,colour] of right){
      const [x,y]=coord.split(',').map(Number);
      assert.equal(left.get([-x,y].join()),colour);
    }
    const colours=[...right.values()];
    assert.ok(colours.includes(['rgb(217,137,39)','rgb(22,157,154)','rgb(228,59,80)'][person]));
    assert.notDeepEqual(right,sprite(person,'wait',{dy:-1}));
    assert.notDeepEqual(right,sprite(person,'wait',{light:0}));
    const hasKit=pixels=>[...pixels.values()].includes('rgb(179,226,44)');
    assert.equal(hasKit(right),false);
    assert.equal(hasKit(sprite(person,'wait',{kit:true})),true);
  }
});

test('The walk, run, pocket check and wave animate but respect reduced motion',()=>{
  for(const person of [0,1,2])for(const action of ['walk','run','check','wave']){
    const still=sprite(person,action,{kit:true,reduced:true});
    assert.deepEqual(still,sprite(person,action,{kit:true,reduced:true,time:24}));
    if(action!=='walk')assert.notDeepEqual(still,sprite(person,'wait',{kit:true,reduced:true}));
    const frames=new Set();
    for(let n=0;n<16;n++)frames.add(JSON.stringify([...sprite(person,action,{kit:true,time:n/16})]));
    assert.ok(frames.size>1,action);
  }
});
