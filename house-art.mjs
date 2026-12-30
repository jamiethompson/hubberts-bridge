// Street photographs of Hubberts Bridge Road show white render,
// red brick, a little tiled porch and a blue-green entrance. The individual
// joinery on the compressed map is illustrative, especially on hidden sides.
import {entrances,doorHeight} from './game/thresholds.mjs';
import {west} from './game/geometry.mjs';

const styles={
  navy:  ['#283849','#41556a','#975b48','#c49272'],
  porch: ['#315552','#4e7871','#ede2c9','#afa994'],
  cream: ['#a49e8a','#d9d1b6','#817968','#b3ab94'],
  side:  ['#664031','#89583e','#6c3c32','#9b5940'],
  blue:  ['#384453','#546a7a','#b96748','#e3bd93'],
  red:   ['#6f3430','#a44b38','#c8a56f','#f1d397'],
  oak:   ['#614330','#99673e','#844933','#c69067'],
  farm:  ['#3c4c40','#64755a','#874d41','#d59b6a'],
  yard:  ['#4b5350','#70807a','#764537','#a07651'],
  front: ['#244445','#3a6561','#d8c6a4','#e5d7b5']
};

function paint(dot,door,style){
  const [x,y,face]=door,h=doorHeight(door);
  const [dark,leaf,jamb,cap]=styles[style];
  const boards=['side','farm','yard','oak'].includes(style);
  for(let i=-3;i<=3;i++){
    const a=x+face*i,b=y-Math.floor(i/2);
    const strip=(z,c,n=1)=>dot(a,b-z,c,1,n);
    // Recessed opening, sill and a shallow stone step, in the wall plane.
    strip(0,face<0?'#847567':'#aa947c');
    if(!boards)dot(a+face,b+1,face<0?'#b2a58e':'#d0c1a3');
    strip(h+1,'#48352f',h+1);
    if(style!=='side')strip(h+2,cap);
    if(Math.abs(i)===3){
      strip(h,i===3?jamb:dark,h);
      continue;
    }
    strip(h-1,dark,h-1);
    if(boards){
      if(i%2===0)strip(h-1,leaf,h-2);
      if(style==='farm'||style==='side'){
        strip(h-2,dark);
        strip(3,dark);
        strip(5+i,leaf);
      }else if(style==='yard'&&i!==0)strip(h-1,'#93a599',2);
    }else{
      strip(h-1,leaf,h-2);
      if(Math.abs(i)===1)strip(5,dark,4);
      if(style==='navy'||style==='red'){
        if(Math.abs(i)===1)strip(9,dark,3);
        if(Math.abs(i)<2)strip(h-1,'#758b92');
      }else if(style==='cream'||style==='blue'){
        if(Math.abs(i)===1)strip(h-2,'#374958',4);
        if(i===1)strip(h-2,'#98a8a8',2);
      }else if(Math.abs(i)<2){
        strip(h-1,'#243840',4);
        strip(h-2,i===1?'#90aaad':'#5e7980',3);
      }
      if(Math.abs(i)<2&&style!=='cream')strip(6,'#483631');
    }
    if(i===(boards?-2:2))strip(5,boards?'#342e2c':'#d8ae69');
  }
  if(style==='porch'||style==='front'){
    // Verge boards and shadow beneath a miniature tiled canopy.
    for(let i=-4;i<=4;i++){
      const a=x+face*(i+1),b=y-Math.floor(i/2)-h-1;
      const rise=style==='porch'?Math.floor((5-Math.abs(i))/2):0;
      dot(a,b-rise,'#715043',1,2+rise);
      if(rise)dot(a,b-rise+1,'#efe3c6',1,rise);
      dot(a-face,b-rise-1,'#a75538');
    }
  }
}

// Snapshot the leaf at the point its wall is drawn. Compare against the
// finished scenery once, at build time. Five bit fields per door are enough
// to preserve a roof edge or a branch even during a night-time visit.
export function houseArt(dot,ground){
  const leaves=new Map();
  function pixels([x,y,face]){
    const data=ground.getImageData(west+x-2,y-14,5,16).data;
    const rgba=new Uint32Array(data.buffer,data.byteOffset,80);
    return (i,z)=>rgba[(14-Math.floor(i/2)-z)*5+2+i*face];
  }
  function entrance(door,style){
    paint(dot,door,style);
    if(entrances.includes(door))leaves.set(door,pixels(door));
  }
  function masks(){
    const visible={};
    for(const door of entrances){
      const before=leaves.get(door),after=pixels(door);
      if(!before)throw new Error('Missing entrance at '+door);
      visible[door]=[-2,-1,0,1,2].map(i=>{
        let field=0;
        for(let z=1;z<=doorHeight(door);z++)if(before(i,z)===after(i,z))field|=1<<z;
        return field;
      });
    }
    return visible;
  }
  return {entrance,masks};
}
