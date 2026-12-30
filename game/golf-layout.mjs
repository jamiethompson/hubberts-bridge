// The aerial view and 2026 plan show the layout of the nine holes.
// Fairways are shortened and the flags mark approximate pin positions.
// https://www.awayresorts.co.uk/parks/lincolnshire/appletree/things-to-do/golf/
// https://www.englandgolf.org/club-detail?clubId=102184
// https://www.awayresorts.co.uk/parks/lincolnshire/appletree/food-drink/
// https://www.golfempire.co.uk/golf-clubs/boston-west-golf-club.htm
export const corridors=[
  [[-352,-723],[-365,-785],[-364,-925],[-414,-1040]],
  [[-479,-1053],[-628,-988],[-747,-921],[-828,-844]],
  [[-728,-775],[-614,-774],[-495,-829]],
  [[-522,-881],[-694,-827],[-823,-731],[-742,-645]],
  [[-644,-620],[-707,-673],[-723,-711],[-639,-708],[-550,-652]],
  [[-868,-870],[-791,-951],[-634,-1056],[-504,-1124]],
  [[-569,-1183],[-693,-1191],[-818,-1154],[-938,-1036],[-981,-915]],
  [[-1016,-964],[-921,-1156],[-800,-1287]],
  [[-937,-834],[-841,-697],[-735,-520],[-654,-474]]
];

// The same white tees are used twice on the 18-hole card. One circuit here.
// https://www.englandgolf.org/club-detail?clubId=102184
export const yards=[473,389,180,392,410,332,394,224,380];
export const par=[5,4,3,4,4,4,4,4,4];
export const ponds=[
  [[[-578,-922],[-610,-907],[-634,-894]],31],
  [[[-882,-1147],[-868,-1157],[-851,-1164]],23],
  [[[-839,-792],[-823,-781],[-811,-764]],21]
];
export function bunkerLobes(n,side){
  const [u,v]=corridors[n].at(-1);
  const a=u+(side?26:-24),b=v+((n+side)%3-1)*18;
  return [0,1,2,3].map(k=>[a+Math.sin(k+n)*4,b+k*5]);
}
export const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
export const clamp=x=>Math.max(0,Math.min(1,x));
export function vector(a,b){
  const d=distance(a,b)||1;
  return [(b[0]-a[0])/d,(b[1]-a[1])/d];
}
export const plus=(p,v,k=1)=>[p[0]+v[0]*k,p[1]+v[1]*k];
export const between=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
export function route(vertices){
  const points=vertices.filter((p,i)=>!i||distance(p,vertices[i-1])>.0001);
  const marks=[0];
  for(let i=1;i<points.length;i++)marks.push(marks.at(-1)+distance(points[i-1],points[i]));
  const length=marks.at(-1);
  function at(t,offset=0){
    if(!length)return points[0];
    const d=length*clamp(t);
    let i=1;
    while(i<marks.length-1&&marks[i]<d)i++;
    const [x,y]=vector(points[i-1],points[i]);
    return plus(plus(points[i-1],[x,y],d-marks[i-1]),[-y,x],offset);
  }
  const part=(a,b)=>points.filter((p,i)=>marks[i]>length*a&&marks[i]<length*b);
  return {points,length,marks,at,part};
}
function nearest(p,a,b){
  const d=distance(a,b);
  const k=d?clamp(((p[0]-a[0])*(b[0]-a[0])+(p[1]-a[1])*(b[1]-a[1]))/(d*d)):0;
  return between(a,b,k);
}
function segmentDistance(p,a,b){
  return distance(p,nearest(p,a,b));
}
export function wet(p){
  return ponds.some(([row,w])=>row.some((b,i)=>i>0&&segmentDistance(p,row[i-1],b)<w*.5+3));
}
// The centre lines are dry but a fourball spreads out either side of one.
// Keep the party and kit on the path side of the bank at narrow points.
export function onBank(p,centre){
  for(const [row,w] of ponds){
    if(Math.abs(p[0]-row[1][0])>60||Math.abs(p[1]-row[1][1])>60)continue;
    for(let i=1;i<row.length;i++){
      const a=nearest(centre,row[i-1],row[i]);
      const normal=vector(a,centre);
      const gap=(p[0]-a[0])*normal[0]+(p[1]-a[1])*normal[1];
      if(gap<w*.5+5&&segmentDistance(p,row[i-1],row[i])<w*.5+9)
        p=plus(p,normal,w*.5+5-gap);
    }
  }
  return p;
}
// Walk round water and keep access to the tee from the trees between holes.
export const transfers=[
  [[-472,-357],[-470,-348],[-452,-348],[-452,-389],[-238,-389],[-238,-433],[-255,-452],[-302,-457],[-315,-473],[-315,-697],[-337,-718]],
  [[-444,-1026]],
  [[-784,-814],[-760,-809]],
  [[-484,-865]],
  [[-702,-618]],
  [[-565,-603],[-623,-577],[-700,-583],[-755,-624],[-854,-744],[-880,-825]],
  [[-531,-1165]],
  [[-1025,-918]],
  [[-905,-1155],[-925,-1040],[-957,-930],[-968,-836]],
  [[-621,-438],[-617,-386],[-608,-342],[-595,-338],[-581,-347]]
];
export const holes=corridors.map((points,i)=>({
  ...route(points),n:i,tee:points[0],pin:points.at(-1),yards:yards[i],par:par[i],
  traps:Array.from({length:1+i%2},(_,side)=>bunkerLobes(i,side)),
  approach:route([...(i?[corridors[i-1].at(-1)]:[]),...transfers[i],points[0]])
}));
export const homeward=route([holes.at(-1).pin,...transfers[9]]);
export function clearLane(u,v){
  const p=[u,v];
  return holes.some(h=>distance(h.tee,p)<24||distance(h.pin,p)<27||
    h.points.some((b,i)=>i&&segmentDistance(p,h.points[i-1],b)<19)||
    h.approach.points.some((b,i)=>i&&segmentDistance(p,h.approach.points[i-1],b)<7));
}
