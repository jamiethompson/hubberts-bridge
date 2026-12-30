import {hatch} from './hatch.mjs';
import {drawHire} from './hire-art.mjs';
import {drawScooter} from './takeaway-art.mjs';
import {drawShuttle,shuttlePose} from './shuttle-art.mjs';
import { position } from './geometry.mjs';

// Dimensions are in road units. Each heading is drawn once on the same
// 2:1 pixel grid as the station. Cache the moving pedals, doors and
// occupants with the body. Lamps and amber warning beacons stay live.
const paintwork = [0xece2cd, 0xc34230, 0x448ac3, 0x536474, 0xd79832];
const dark = 0x1a2230, rubber = 0x161b26, metal = 0xadb7bd, glint = 0x54768b;
const glass = 0x263b4d, cream = 0xfff4d9, white = 0xf9f8ee, yellow = 0xffdd42;
const cache = new Map();
const side = 80;

// UK fleet examples, not claims about the vans assigned to a particular round.
// Keep marks legible from either side, including at diagonal camera angles.
// Prime, slate panels with the smile to the left of a small white wordmark
// https://www.aboutamazon.co.uk/news/small-businesses/next-up-for-amazon-uk-employees-build-your-own-small-business-delivering-amazon-packages
// https://www.aboutamazon.co.uk/news/operations/how-your-package-gets-from-amazons-warehouse-to-your-front-door
// Plain white subcontractor vans
// https://cumbriacrack.com/2022/06/13/amazon-delivery-drivers-cumbrian-author-lifts-lid-on-life-behind-the-wheel/
// Evri blue electric van, white type, black rubbing strips
// https://www.evri.com/careers/become-a-van-driver
// https://www.linkedin.com/posts/evridelivery_evri-postoffice-electricvehicles-activity-7341404504849801218-tb7X
// DPD Sprinter, red cube, white sides and contrasting red rear doors
// https://www.independent.co.uk/tech/chatbot-swears-ai-dpd-poem-b2481967.html
// https://commons.wikimedia.org/wiki/File:DPD_delivery_van,_Monmouth_Street,_Covent_Garden_01.jpg
// Royal Mail compact van, 2024 fleet and rear markings
// https://www.electrive.com/2024/07/29/royal-mail-adds-2100-electric-delivery-vans-to-its-fleet/
// https://www.reuters.com/world/uk/uks-royal-mail-staff-vote-fresh-strike-action-2022-08-17/
// ASDA home shopping, Boston store and the 2020 green refrigerated Sprinter
// https://storelocator.asda.com/east-midlands/boston/lister-way
// https://greenfleet.net/news/13082020/asda-launches-van-fleet-insulated-recycled-plastic-water-bottles
// https://www.theguardian.com/business/2020/aug/18/asda-beefs-up-grocery-delivery-service-as-online-sales-double
const vans = {
  // AA Transit Custom, yellow with black italic letters and red rear chevrons.
  // https://www.carsite.co.za/ford-transit-on-patrol-with-the-aa
  AA:{body:0xffc312,h:11,patrol:true,mark:[
    '..KKK...KKK..',
    '.KK.K..KK.K..',
    '.K..K..K..K..',
    '.KKKK..KKKK..',
    'KK..K.KK..K..',
    'K...K.K...K..',
  ]},
  // RAC Volkswagen Transporter, orange, white type and reflective yellow bars.
  // https://media.rac.co.uk/extreme-heat-likely-to-trigger-big-increase-in-number-of-breakdowns-drivers-urged-to-keep-safe-3194983
  RAC:{body:0xfa690b,h:11,patrol:true,mark:[
    'WWW..WW..WWW',
    'W.W.W..W.W..',
    'WW..WWWW.W..',
    'W.W.W..W.WWW'
  ]},
  prime: {body:0x485d72, h:13, mark:[
    '...........WWWWWW',
    '.......CCC.W.W.WW',
    'CC.....CCC.......',
    'CCCC.CCCC........',
    '..CCCCC..........',
  ]},
  whiteVan: {body:white, h:12},
  evri: {body:0x238dfa, h:12.6, mark:[
    'WWW.W..W.WWW.W',
    'W...W..W.W.W..',
    'WW..W..W.WWW.W',
    'W...W.W..W.W.W',
    'WWW..WW..W.W.W',
  ]},
  dpd: {body:0xf4f5f6, h:13, mark:[
    '..R..............',
    '.RRR....K.......K',
    'R.R.R.KKK.KKK.KKK',
    'RR.RR.K.K.K.K.K.K',
    'RR.RR.KKK.KKK.KKK',
    '.R.R......K......',
    '..R..............',
  ]},
  royalMail: {body:0xeb2225, h:10.4, mark:[
    '..WWW..',
    '..WYW..',
    'DDDDDDD',
    'YYYYYYY',
    'DDDWDDD',
  ]},
  groceries: {body:0x6bc223, h:11, mark:[
    '.WW..WWW.WW...WW.',
    'W..W.W...W.W.W..W',
    'WWWW..WW.W.W.WWWW',
    'W..W...W.W.W.W..W',
    'W..W.WWW.WW..W..W',
  ]},
  // The printed wraps fit eight rows, including the suggestion of type.
  // Tesco's older "Freshly clicked" strawberry design, sides and rear
  // https://thedeltagroup.com/wp-content/uploads/2023/08/Delta_Brochure_BRANDS-compressed_FLIPBOOK_v2.pdf#page=112
  // https://www.goodto.com/food/food-news/when-do-tesco-release-their-christmas-delivery-slots
  tesco: {body:white,h:11,box:0x142e64,wrap:[
    '.....................',
    '...............G.....',
    '.WWWWW.WWWWW..PRR....',
    '.W.WWW.WW.WW.GRRDG...',
    '.............PRGPRR..',
    '............GRRDRRRG.',
    '.RRRRR......RDRRRDRR.',
    '.....................',
  ],rear:[
    '.WWWWWWW.',
    '....G....',
    '...PRR...',
    '..GRRRG..',
    '..PRDRR..',
    '.RRRGPRR.',
    '.........',
    '..RRRRR..',
  ]},
  // Sainsbury's carrot wrap on a white refrigerated van, 2023-24
  // https://www.thegrocer.co.uk/news/sainsburys-online-deliveries-and-contactless-payments-halted-by-technical-issue/689360.article
  // https://www.electrive.com/2023/05/15/sainsburys-adds-12-electric-delivery-vans-to-its-fleet/
  sainsburys: {body:white,h:11,box:white,wrap:[
    'GgGKGGgKggGgKGgKGGgK',
    'oOGKtOgKOtOgKOGKgooK',
    'otOKtOOotOOoKtOotOoK',
    'oOOoWWtWtWWWtWtWtOoK',
    'oOOoWWWWWWWWWWWWOOoK',
    'oOtOoOOoOtOoOtOoOOoK',
    'oOOOoOOoOOOoOOOoOtoK',
    'oOtOoOtoOOOoOtOoOOoK',
  ],rear:[
    'gGgMgGgMg',
    'oOoMOOoMO',
    'tOoMtOoMt',
    'OOoMWWWMO',
    'oOoMOOoMO',
    'oOtMtOoMO',
    'oOMMOOMMO',
    'oOoMOOoMO',
  ]},
  // Ocado's purple rebrand from 2021. Plum skins, white swirl and search panel.
  // https://blog.ocado.com/tag/ocado-vans/
  // https://www.theguardian.com/business/2021/mar/17/purple-patch-ocado-ditches-green-to-stand-out-in-rebrand
  // https://www.cmcmarkets.com/en-gb/opto/can-ocados-share-price-bag-gains-on-retail-growth
  ocado: {body:white,h:11,box:0x8634cb,wrap:[
    'vHPPPvvhhvVvPHPPvVvhvV',
    'vPpppVvhhvVvPpppVvhhvV',
    'VvhvvVVvvVVVvppVvvVvhV',
    'ppvVVvVhhvVvpppvVvhhvV',
    'vVvVvVvhhvvVpvVvvVvvvV',
    'VvhhVvVvvVvVppVvVVvVVv',
    'vHPpppVvPHPPvVvhhvVvPP',
    'vppppVvPppppVvvhvVVvpp',
  ],mark:[
    '.WWW.............W....',
    'W..W.WWW.WW.WW.WWW.WWW',
    'W.W..W.W.W..WW.W.W.W.W',
    '.WWW.WWW.WW.WW.WWW.WWW',
  ],rear:[
    '...hh....',
    '...hh....',
    'WWWWWWWWW',
    'W..W.W..W',
    'WWWWWWWWW',
    '...hh....',
    '...hhh...',
    '...hh....',
  ]},
  // Iceland and The Food Warehouse, 2026 dual-brand Transit. The older
  // white "Free Delivery" rear doors belong to a different version.
  // https://greenfleet.net/news/28042026/iceland-foods-introduces-driver-rewards-programme
  // https://www.icelandretailmedia.com/
  // https://www.fleetnews.co.uk/news/iceland-cuts-licence-checking-admin-time-with-drivercheck
  iceland: {body:white,h:11,box:0xf20a23,wrap:[
    '...................',
    '.........W.........',
    'W..W...W.W.WW.WWWW.',
    'WWWWWWWW.W.........',
    'W.W.WW.W.W.WWWWWWW.',
    '.........W.W.WW.WW.',
    '.WW......W.........',
    '.WW................',
  ],rear:[
    '.........',
    '....W.WWW',
    'WWWWWWWWW',
    '....W.WWW',
    '.........',
    '......WW.',
    '.....WWWW',
    '.WW...WW.',
  ]},
};
const ink={W:0xffffff,C:0x17dafc,R:0xe80032,K:0x202332,D:0xa51c2c,Y:yellow,
  G:0xa9c630,g:0x66870f,O:0xff7817,o:0xca3f08,t:0xffaa37,M:metal,
  P:0xfb5881,p:0xa02058,H:0xffabcd,V:0x351748,v:0x693684,h:0xaf7ad6};

function render(target, kind, colour, length, angle, daylight, phase, shuttle){
  const canvas=typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(side,side):
    typeof document!=='undefined'?document.createElement('canvas'):new target.constructor(side,side);
  canvas.width=canvas.height=side;
  const ctx=canvas.getContext('2d');
  const frame=ctx.createImageData(side,side);
  const pixels=frame.data;
  const depth=new Float32Array(side*side).fill(-20);
  const du=Math.cos(angle),dv=Math.sin(angle);
  const q=du+dv,r=dv-du;
  const near=q>0?-1:1;
  const end=r>0?1:-1;
  const half=length/2;
  const night=1-daylight;
  const paint=paintwork[colour];
  const trailer=kind==='grain'||kind==='beet';
  const [S,T]=[0.5*q,0.5*r];
  const at=(a,b,z)=>[Math.round(q*a+r*b),Math.round(T*a-S*b-z)];

  function pixel(x,y,z,col,shade=1){
    const i=(y+40)*side+x+40;
    if(z<depth[i]-.001)return;
    depth[i]=z;
    const p=i*4;
    pixels[p]=(col>>16)*shade*(1-.48*night)+2*night;
    pixels[p+1]=((col>>8)&255)*shade*(1-.39*night)+4*night;
    pixels[p+2]=(col&255)*shade*(1-.23*night)+11*night;
    pixels[p+3]=255;
  }

  // A pixel's vertical ray has local coordinates (a + r*z, b - q*z, z).
  // Clip that ray against each painted part, so the wheel arches, windows,
  // load and roof overlap correctly on the curving stretch of the B1192.
  function box(a0,a1,b0,b1,z0,z1,col){
    const A=q*a0,B=q*a1,C=r*b0,D=r*b1;
    const x0=Math.floor(Math.min(A,B)+Math.min(C,D)),x1=Math.ceil(Math.max(A,B)+Math.max(C,D));
    const E=T*a0,F=T*a1,G=S*b0,H=S*b1;
    const y0=Math.floor(Math.min(E,F)-Math.max(G,H)-z1),y1=Math.ceil(Math.max(E,F)-Math.min(G,H)-z0);
    const faceA=r>0?a1:a0,faceB=q>0?b0:b1;
    for(let y=y0;y<=y1;y++) for(let x=x0;x<=x1;x++){
      const a=S*x+r*y,b=T*x-q*y;
      const az=Math.abs(r)<.00001?100:(faceA-a)/r;
      const bz=Math.abs(q)<.00001?100:(b-faceB)/q;
      const z=Math.min(z1,az,bz);
      if(z<z0-.025)continue;
      const u=a+r*z,v=b-q*z;
      if(u<a0-.025||u>a1+.025||v<b0-.025||v>b1+.025)continue;
      if(col===null){pixels[4*((y+40)*side+x+40)+3]=87;continue}
      pixel(x,y,z,col,z===z1?1:z===az?.8:.89);
    }
  }
  function slab(a,b,w,z,h,c){box(a,b,-w,w,z,h,c)}
  function stripe(a,b,w,z,h,c){box(a,b,near*w-.15,near*w+.15,z,h,c)}
  function line(p,t,c,width=1) {
    const [x,y]=at(...p),[x1,y1]=at(...t);
    const n=Math.max(Math.abs(x-x1),Math.abs(y-y1),1);
    for(let i=0;i<=n;i++){
      const f=i/n;
      for(let k=0;k<width;k++)
        pixel(Math.round(x+(x1-x)*f)+k,Math.round(y+(y1-y)*f),p[2]+(t[2]-p[2])*f,c);
    }
  }
  function wheel(a,w,radius,hub=metal,thin=false){
    for(const sign of [-1,1]){
      const b=w*sign;
      if(w===0&&sign===1)continue;
      if(sign!==near&&w>0&&kind!=='tractor'&&!trailer&&!micro)continue;
      for(let z=0;z<=2*radius;z+=.35){
        const h=Math.sqrt(Math.max(0,radius**2-(z-radius)**2));
        const inner=Math.sqrt(Math.max(0,(radius-.82)**2-(z-radius)**2));
        for(let u=-h;u<=h;u+=.3){
          if(thin&&Math.abs(u)<inner)continue;
          const [x,y]=at(a+u,b,z);
          const c=!thin&&Math.hypot(u,z-radius)<radius*.53?hub:rubber;
          pixel(x,y,z+.14,c);
        }
      }
      const [x,y]=at(a,b,radius);
      pixel(x,y,radius+.4,hub);
    }
  }
  function bumper(start,finish,w){
    slab(start,finish,w,1.5,2.5,dark);
    const s=end>0?finish:start;
    slab(s-.2,s+.2,1.55,2,3.1,end>0?cream:yellow);
    if(end>0)slab(finish,finish+.15,w*.55,3.3,4.3,glass);
  }
  // Cap and windows of a car or van. Leave the two end panes raked.
  function cabin(a,b,w,z,h,c,divider){
    slab(a,b,w,z,h-1,glass);
    slab(a,b,w,h-1.9,h-.95,glint);
    for(let i=0;i<3;i++){
      const top=h-1-i*(h-z-1)/3;
      slab(b+i*.85,b+(i+1)*.85,w-.2,top-(h-z-1)/3,top,i===0?glint:glass);
    }
    for(const x of [a,divider,b-.6]){
      if(x!=null)stripe(x,x+.8,w+.01,z,h-1,c);
    }
    slab(a,b,w+.1,h-1,h,c);
  }
  function car(offset,span,style,c){
    const a=offset-span,b=offset+span;
    const estate=style==='estate', pickup=style==='pickup', learner=style==='learner';
    const body=learner?white:c;
    bumper(a,b,4.45);
    slab(a,b,4.4,2.4,5.3,body);
    const tail=pickup?-1.6:estate?-9:-6.5;
    cabin(offset+tail,offset+4.7,4,5.2,9.3,body,offset+.4);
    if(estate){
      stripe(offset-5,offset-4.3,4.1,5.2,8.65,body);
      for(const i of [-3,3])box(a+3,b-7,i-.3,i+.3,9.3,9.9,metal);
    }
    if(pickup){
      slab(a+.8,offset-2,3.7,5.3,5.5,0x3b4345);
      for(let i=-2;i<=2;i+=2)box(a+1,offset-2,i-.3,i+.3,5.5,5.7,0x656969);
      slab(offset-3,offset-1.6,4.3,5.3,8.6,metal);
    }
    if(learner){
      stripe(a+1,b-1,4.65,3.8,5.1,0x347cba);
      slab(offset-2,offset+1,2.9,9.3,11.6,white);
      stripe(offset-1.6,offset-.6,3,9.4,11.4,0xdb372b);
      stripe(offset-1.7,offset+.6,3,9.5,10.1,0xdb372b);
    }
    wheel(a+4.5,4.6,1.9);
    wheel(b-4.3,4.6,1.9);
  }
  function deliveryVan(model){
    const postal=kind==='royalMail'||kind==='post', asda=kind==='groceries';
    const chilled=asda||model.box!==undefined;
    const fleet=kind!=='whiteVan', dpd=kind==='dpd';
    const body=fleet?model.body:[0xf4f4f3,0xe7ebef,0xfffdf1,0xe1e3dc,white][colour]??white;
    const h=fleet?model.h:[12,13,11.5,12.5,11][colour]??12;
    const w=postal?4.25:4.7, cab=half-(postal?8:9.2), tail=-half;
    const z=postal?5.7:6.2, cabTop=Math.min(11.5,h);
    // Sills, short bonnet, windscreen and door. The higher panel vans
    // continue above the cab, while the postal van has a low flat roof.
    bumper(tail,half,w);
    slab(tail,half,w,2.4,z,body);
    slab(half-1,half+.1,w*.61,2.7,z-.52,dark);
    slab(half-.05,half+.2,.55,3.8,4.8,metal);
    cabin(cab,half-3.8,w-.15,z,cabTop,body,null);
    slab(cab,half-3.9,w-.15,cabTop-.25,h,body);
    stripe(cab+.25,cab+1.45,w+.1,z-.6,z+.05,dark);
    box(half-4,half-2.8,near*w-.85,near*w+.85,z+.1,z+1.4,dark);
    stripe(cab,half-.5,w+.06,2.3,3.35,dark);

    const panelW=chilled?5.18:w, top=chilled?14:h;
    if(chilled){
      // Insulated box on a separate chassis. The cooler protrudes over
      // the cab, with its grille facing forward.
      slab(tail,cab,w,2.65,4.4,dark);
      slab(tail,cab,panelW,4.25,top,model.box??body);
      slab(tail,cab,panelW,top-.4,top,white);
      slab(cab,cab+3.7,3.5,h+.1,top,white);
      slab(cab+3.7,cab+3.8,2.7,h+.6,top-.5,glass);
      stripe(tail,cab,panelW+.05,4.2,4.9,metal);
      stripe(cab+.8,cab+4,w+.05,4.5,5.45,white);
      if(model.wrap){
        const trim=kind==='ocado'?model.box:white;
        for(const a of [tail,cab-.55])stripe(a,a+.55,panelW+.05,4.4,top,trim);
        slab(cab+.45,cab+3,2.55,top,top+.1,0xd1d7da);
        slab(tail,cab,5,2.5,3.75,dark);
        if(kind==='tesco'||kind==='iceland'){
          const badge=kind==='tesco'?model.box:ink.R;
          stripe(cab+.55,cab+4.15,w+.09,4.45,5.45,badge);
          stripe(cab+.8,cab+4,w+.09,3.3,3.8,badge);
          if(kind==='iceland')slab(half-1.8,half-.65,2.45,z,z+.1,badge);
        }
      }
    }else{
      slab(tail,cab+.3,w,z-.1,h,body);
      slab(tail+.5,half-4,w-.45,h,h+.36,body);
      const ribs=model.patrol?body:postal?0xe42328:kind==='prime'?0x4c6277:kind==='evri'?0x2d95ff:0xe8eaeb;
      for(const k of [-2,0,2])line([tail+2,k,h+.4],[cab-1,k,h+.4],ribs);
      stripe(tail,cab,w+.06,2.9,4.2,dark);
      stripe(cab-1.9,cab-.6,w+.09,5.2,5.9,dark);
      if(!fleet){
        // Unmarked subcontractors with differing roof heights and doors.
        stripe(tail+1,cab-5,w+.06,7.4,8,metal);
        stripe(cab-6,cab-5.6,w+.06,4,h-.6,metal);
      }
    }
    // Sliding doors, rear seam and the UK yellow rear number plate.
    if(end<0){
      if(dpd)slab(tail-.12,tail,panelW-.4,2.6,top-.3,ink.R);
      slab(tail-.2,tail,.24,3.7,top-.25,dpd||postal?ink.D:glass);
      slab(tail-.25,tail,1.6,2.2,3.25,yellow);
      for(const k of [-1,1]){
        const offset=k*(panelW-.42);
        box(tail-.27,tail,offset-.45,offset+.45,3.4,6.7,0xca2532);
      }
    }
    // Rasterise lettering on the visible face, reading left to right
    // even when the vehicle turns back towards the bridge.
    function mark(rows,a,b,height,span,rear=false,wrap=false){
      const axis=rear?r:q;
      if(Math.abs(axis)<.34)return;
      const projected=Math.round(span*Math.abs(axis));
      const size=wrap?projected:Math.min(rows[0].length,projected);
      const left=Math.round(q*a+r*b-(size-1)/2);
      for(let i=0;i<size;i++){
        const x=left+i;
        const base=rear?T*a-S*(x-q*a)/r:T*(x-r*b)/q-S*b;
        const column=Math.floor((i+.5)*rows[0].length/size);
        for(let j=0;j<rows.length;j++){
          const c=ink[rows[j][column]];
          if(c!==undefined){
            const y=Math.round(base-height+j);
            pixel(x,y,base-y+.3,c,wrap?(rear?.8:.89):1);
          }
        }
      }
    }
    if(model.wrap){
      mark(model.wrap,(tail+cab)/2,near*panelW,top-1.1,cab-tail-1.25,false,true);
      if(end<0)mark(model.rear,tail-.2,0,top-1.1,panelW*2-1.35,true,true);
    }
    if(model.patrol){
      slab(cab-1.4,cab+.8,4.2,h+.4,h+.95,dark);
      slab(cab-1.3,cab+.7,4.1,h+.94,h+1.7,0xff9a12);
      if(kind==='RAC')for(let x=tail+1;x<cab;x+=7)
        for(let y=0;y<3;y++)stripe(x+y,x+y+3,w+.17,2.9+y,4.1+y,0xe9ec36);
      if(end<0){
        mark(['...RR...','..RYYR..','.RYYYYR.','RYYRRYYR','YYRYYRYY','YRYYYYRY'],tail-.36,0,9,8,true);
        mark(kind==='AA'?['KK.KK','KK.KK']:['WWWWWW','W.WW.W'],tail-.33,0,top-.6,6,true);
      }
    }
    if(model.mark){
      const span=Math.min(cab-tail-1,model.mark[0].length);
      mark(model.mark,(tail+cab)/2,near*panelW,top-(model.patrol?.7:dpd?1.1:chilled?2.7:1.8),span);
      if(end<0){
        if(dpd)mark(['.WW......','W.WW.WWWW','WW.W.W.WW','.WW......'],tail-.2,0,top-2,8,true);
        if(postal)mark(model.mark,tail-.2,0,top-1,5,true);
        if(kind==='prime')mark(['WWWW','C..C','.CC.'],tail-.2,-2.15,top-4,4,true);
        if(kind==='evri')mark(['WWWWW','WW.WW','WWWWW'],tail-.2,2.05,top-3,4,true);
      }
    }
    wheel(tail+(chilled?6.8:4.5),panelW+.22,postal?1.95:2.2);
    wheel(half-4.1,w+.22,postal?1.95:2.2);
  }

  // Two cars photographed on the Langrick museum floor. Their outings
  // through this junction are imagined. Model details are simplified to
  // suit the same scale as passing cars. No invented registration plates.
  // Red BMW Isetta, chrome lamp pods and wraparound glass
  // https://www.darlingtondipsticks.com/post/bubble-car-museum-in-the-uk
  // https://www.bmwgroup-classic.com/en/models/bmw-classics/product-description-page.ad-224-1.bmw-isetta-300-standard.html
  // Ivory Messerschmitt KR200, canvas hood and external rack
  // https://www.autocar.co.uk/car-news/features/revisiting-britains-best-car-museums-and-vauxhall-corsa
  // https://www.microcarmuseum.com/tour/messerschmitt-kr200-1955ir.html
  // https://www.bubblecarmuseum.co.uk/
  function bubblecar(isetta){
    const c=isetta?0xe53227:0xfff5d9;
    const chrome=0xe3f0f6;
    const w=isetta?3:2;
    const front=isetta?half-2:half-3.5;
    const back=-half+(isetta?1:2);
    // The wheels are wide at the nose, tightly tucked in at the tail.
    wheel(-half+1.7,isetta?1.25:0,1.65);
    slab(-half+.3,half,1.25,2.15,3.5,c);
    slab(back-.6,half-.6,w-.45,1.98,4,c);
    slab(back,half-1.25,w,2.45,4.4,c);
    if(isetta){
      // Single front door, curved windscreen and little fabric sunroof.
      slab(front,half-.4,2.1,3.3,4.5,c);
      slab(-3.8,3.65,2.85,4.35,6.1,glass);
      slab(-3.25,3.1,2.7,6.1,7.2,glint);
      slab(-2.6,2.6,2.35,7.1,7.9,c);
      slab(-1.95,1.95,1.65,7.9,8.15,0x3b3030);
      slab(3.6,4.3,2.4,4.45,5.6,glint);
      line([front,near*2.65,4.5],[2.35,near*2.65,7],c);
      line([-3.55,near*2.68,4.55],[-2.6,near*2.68,7.2],c);
      slab(-half+.05,-half+.25,1.45,2.1,2.6,chrome);
      slab(half-.35,half+.15,2.3,1.9,2.45,chrome);
      line([half,near*2.15,2.15],[front+.85,near*3,2.1],chrome);
    }else{
      // Narrow tandem cabin, long tapered nose and twin front mudguards.
      slab(-3.4,2.6,1.9,4.35,7.15,glass);
      slab(2.5,3.2,1.8,4.35,5.5,glint);
      slab(-3.4,2.35,1.95,7.1,7.7,0x29252a);
      slab(-2.85,1.75,1.65,7.7,8.1,0x3a3539);
      line([-3.4,near*2,4.5],[3,near*2,4.5],chrome);
      line([2.1,near*2,6.7],[3,near*2,4.6],metal);
      slab(half-1.4,half,1.5,1.5,2.05,chrome);
      for(const k of [-1,1]){
        box(front-2,half-.65,k*2.55-.85,k*2.55+.85,1.95,3.45,c);
        box(front-1.5,half-1.4,k*2.55-.75,k*2.55+.75,3.4,4.2,c);
        line([-half+.65,k,3.8],[-3.55,k,4.9],metal);
      }
      line([-5.15,-1,4.5],[-5.15,1,4.5],chrome);
    }
    wheel(front-.25,3.3,1.5,chrome);
    for(const k of [-1,1]){
      const b=k*(isetta?2.95:1.75);
      box(front-.5,front+.6,b-.65,b+.65,3.75,5,metal);
    }
  }
  function tractor(x){
    const body=[0x68a13c,0xd54229,0x377db5,0x4c872d,0x6b9d40][colour]??0x68a13c;
    const hub=colour===1?metal:yellow;
    slab(x-10,x+11,3,2,4,dark);
    slab(x-5,x+10.7,3,4,7.6,body);
    slab(x+10.6,x+11,2.55,4.5,7,glass);
    slab(x-7,x+1,3.9,6,12,glass);
    slab(x-7.5,x+1.5,4.45,12,13.2,body);
    for(const i of [-7,0])slab(x+i,x+i+.7,4,6,12,dark);
    stripe(x-6,x,4,10,11.3,glint);
    for(const i of [-1,1])box(x-10,x-1,3*i-2,3*i+2,7.7,8.6,body);
    box(x+4,x+5,-2.1,-1,7.5,12,dark);
    wheel(x-6,5.4,4.1,hub); wheel(x+7.5,4.4,2.7,hub);
  }
  function farmTrailer(grain){
    const a=-half,b=half-24.7;
    const body=grain?0x347a66:0xb8462c,edge=grain?0x579e76:0xe06937;
    // Drawbar, suspended floor, paired axles and folded tailgate.
    slab(b-1,b+6,.8,2.3,3.3,metal);
    slab(a,b,4.5,3.1,5,dark);
    slab(a,b,5.5,5,13.5,body);
    for(let i=a+.5;i<b;i+=4.4)stripe(i,i+.9,5.6,5.2,13.5,edge);
    for(const y of [-4.6,0,4.6])box(a-.2,a,y-.45,y+.45,5.5,13.6,edge);
    slab(a-.3,a+.2,5.4,5.6,6.4,yellow);
    slab(a-.2,b+.2,5.75,12.9,13.9,edge);
    slab(a+.7,b-.7,4.9,13.9,14.1,grain?0xcf9033:0x755039);
    if(grain){
      // The auger leaves two overlapping humps of grain.
      for(let y=-4;y<=4;y+=1.25)for(let x=a+1.35;x<b-.8;x+=1.3){
        const dx=Math.min(Math.abs(x-a-7),Math.abs(x-b+7));
        const t=Math.sin(x*72+y*13);
        const h=14.5+Math.max(0,2.8-Math.hypot(dx*.38,y*.53))+.22*t;
        box(x-.65,x+.65,y-.66,y+.63,14,h,
          t<-.82?0xdb9e39:t>.68?0xffdb75:h>16?0xf9c451:0xe7ac47);
      }
    }else{
      for(let y=-4;y<=4;y+=2)for(let x=a+1.8;x<b-1;x+=2.15){
        const t=Math.sin(31*x+67*y);
        const top=15.2+t*.64+(4-Math.abs(y))*.27;
        box(x-.95,x+.8,y-.8,y+.9,14,top,t<-.4?0xb18b57:t>.45?0xdcc18e:0xc8a36c);
        if(t>.15)box(x-.5,x+.45,y-.4,y+.4,top,top+.72,0xeee0b2);
      }
    }
    wheel(a+6,5.7,2.95); wheel(a+12.5,5.7,2.95);
    slab(a-.25,a,1.55,3,4.2,yellow);
  }
  // Boston Borough Council. Side, crest and rear lift on the earlier Dennis Eagle:
  // https://bostonvibe.co.uk/wp-content/uploads/2025/05/Boston-BC-Refuse-Vehicle1.jpg
  // https://www.hsmsearch.com/wp-content/uploads/2021/02/pafcb3211b1464d4.webp
  // 2026 pod layout is based on the council specification. No confirmed
  // photograph of the replacement fleet's campaign panels or fleet numbers.
  // https://www.boston.gov.uk/article/28278/Weekly-food-waste-collections-move-one-step-closer-in-Boston
  function collectionLorry(split){
    const a=-half,b=half,cab=b-8.5,bodyEnd=cab-1.3,rear=a+6;
    const body=0xf6f6ee,grey=0x778089,gold=0xd6a326,blue=0x173969,orange=0xf16d18;
    const rail=0xc8cace,pod=bodyEnd-5.5;
    const front=split?pod:bodyEnd;
    // Draw the stripe at least one pixel thick, even along the curved road.
    function trim(lo,hi,w,h,c){
      line([lo,near*w,h],[hi,near*w,h],c);
    }
    bumper(a,b,5);
    slab(a+1,b,4.55,2.6,5.6,dark);
    slab(rear+6,cab-1.1,4.9,1.9,5.6,grey);
    stripe(rear+7,cab-1.1,5.05,2.2,4.7,0x414951);
    for(const h of [2.2,4.8])trim(rear+6,cab-1,5.23,h,rail);
    // Low-entry cab with a single black-edged windscreen and two side panes.
    slab(cab,b,5.07,3,12.9,body);
    slab(cab+.6,b-.5,4.8,12.9,13.6,white);
    slab(cab+1.2,b-.8,4.5,13.6,14,body);
    stripe(cab+1.2,b-.45,5.14,6.8,12.4,dark);
    stripe(cab+1.6,b-.7,5.32,7.25,12,glass);
    stripe(cab+1.6,b-.7,5.35,10.5,11.55,glint);
    stripe(b-4.5,b-3.8,5.55,6.9,12.4,body);
    stripe(b-4.7,b-3.5,5.22,5.4,6.15,dark);
    trim(cab,b-.1,5.48,6.65,gold);
    slab(b-.3,b+.06,4.95,7.1,12.5,dark);
    slab(b+.05,b+.2,4.42,7.55,12.1,glass);
    slab(b+.2,b+.3,4.43,10.35,11.7,glint);
    slab(b,b+.25,2.9,3.25,4.1,dark);
    slab(b+.24,b+.3,2.25,5.25,5.9,0xb6b9b6);
    slab(b+.25,b+.36,.4,3.6,4.45,metal);
    for(const k of [-1,1]){
      const h=k*3.8;
      box(b,b+.35,h-1,h+1,4.45,5.9,dark);
      box(b-.2,b+.5,h-.62,h+.62,4.8,5.4,cream);
      box(b-2.5,b-1,h-1,h+1,13.15,14.2,orange);
      line([b-1,k*5,11.85],[b-.35,k*6.2,11.35],dark);
      box(b-1.15,b,k*6.15-.45,k*6.15+.45,8.6,11.7,dark);
    }
    // Gold-backed white compactor, pipework, frame and lifting rams.
    slab(rear,front,5.45,5.55,13.9,body);
    slab(rear+.2,front-.2,5.2,13.9,14.25,rail);
    slab(rear+.7,front-.4,4.7,14.25,14.6,white);
    slab(rear+1,front-1,.65,14.6,14.95,metal);
    for(const k of [-1,1]){
      box(rear-.2,rear+4,3.5*k-.5,3.5*k+.5,14,15.1,metal);
      box(bodyEnd+.1,cab-.45,k*4.2-.55,k*4.2+.55,5.3,13.7,grey);
    }
    trim(rear,front,5.65,6.05,gold);
    trim(front-3.2,front-.5,5.65,13.15,blue);
    stripe(front-1,front-.3,5.6,12,13.7,gold);
    stripe(front-3,front-1.7,5.55,6.8,9.25,rail);
    if(!split){
      // Fleet no. 3's twin environmental and NHS notices, in the older scene only.
      stripe(rear+3,front-3.5,5.53,7.3,13.1,0xe2e5e4);
      stripe(rear+7,front-3.5,5.65,7.4,13,0x42454c);
      stripe(rear+9,front-5.5,5.75,8.6,11.65,0x867867);
      for(let u=rear+7;u<front-3.5;u+=2)
        for(const h of [7.7,12.65])trim(u,u+.75,5.87,h,0xf7ce50);
      for(const h of [8.1,10.1,12.1])trim(rear+3.5,rear+4.35,5.81,h,blue);
    }else{
      // Separate side-loading food pod, immediately behind the crew cab.
      slab(pod+.1,bodyEnd,5.45,4.1,13.6,grey);
      slab(pod+.8,bodyEnd-.1,5.52,4.3,13.95,body);
      slab(pod+.7,bodyEnd-.2,4.7,13.95,14.2,rail);
      trim(pod+.5,bodyEnd,5.72,6.05,gold);
      if(near===1){
        stripe(pod+.8,bodyEnd-.4,5.73,5,9.7,grey);
        stripe(pod+1.2,bodyEnd-.8,5.9,6.5,9,glass);
        trim(pod+1,bodyEnd-.7,6.1,6.1,metal);
      }
    }
    // White sloping tailgate and orange bin lift.
    slab(a+1,rear,5.2,5.5,11,body);
    for(let i=0;i<5;i++){
      slab(a+1.1+.63*i,rear+.4,5.2,11+i*.8,11.8+i*.8,body);
      slab(a+2+.6*i,rear+.1,5,3+i*.52,3.55+i*.52,rail);
    }
    slab(a+.1,a+1.35,4.95,3.3,10,orange);
    slab(a+.3,a+3.5,4.4,10,12.8,orange);
    slab(a+1,a+3.9,4.5,12.8,14.9,orange);
    slab(a,a+1,3.7,6.7,10.4,0x4b4640);
    for(const k of [-1,1]){
      const h=k*5.6;
      line([a+1,h,4],[rear+.9,h,14.8],metal,2);
      line([a+1.7,h,4.4],[rear+1.65,h,14.25],rail);
      box(a+.1,a+1.4,h-.25,h+.25,4.2,9.5,orange);
      box(a-.15,a+.7,k*2-.9,k*2+.9,2.6,6.8,orange);
      box(a-.2,a+.15,k*2-1.3,k*2+1.3,6.25,7.1,dark);
    }
    stripe(a+2.2,a+3.5,5.48,10.4,11.55,blue);
    wheel(a+8,5.66,2.65,grey);
    wheel(a+13.8,5.66,2.65,grey);
    wheel(b-6,5.3,2.6,grey);
    // A few readable pixels for the dark blue lettering, gold shield
    // and contact line under the door window. Keep the mark off the nose.
    if(Math.abs(q)>.52){
      const [x,y]=at(b-2,near*5.43,4.91);
      pixel(x-1,y,5.32,blue);
      pixel(x+1,y,5.32,blue);
      pixel(x,y,6.2,0xe0ac2f);
      pixel(x,y-1,6.3,blue);
      for(let i=-1;i<=1;i++)pixel(x+i,y+1,4.8,blue);
    }
  }
  const bike=kind==='bike', motor=kind==='motorbike';
  const micro=kind==='isetta'||kind==='messerschmitt';
  slab(-half,half,bike||motor?2:micro?3:5,0,0,null);
  if(kind==='hatch'||kind==='tourer'){
    hatch(kind==='tourer',colour,{slab,box,stripe,wheel,line,near,end});
  }else if(shuttle){
    drawShuttle(shuttle,{slab,box,stripe,wheel,line,near,end,q});
  }else if(micro){
    bubblecar(kind==='isetta');
  }else if(bike||motor){
    const jacket=bike?[0xffad25,0xe94331,0xa5d652,0x4cb5ce,0xf9e443][colour]:0x363949;
    const skin=colour===3?0x9c654c:0xedaf7f;
    const axle=motor?2.3:2.6;
    const bar=motor?0x87332c:paint;
    wheel(-4,0,axle,metal,!motor);
    wheel(4,0,axle,metal,!motor);
    for(const p of [[-4,0,axle],[3,0,5.7],[-1.8,0,5.7]])line(p,[0,0,2.3],bar);
    line([-4,0,axle],[-1.8,0,5.7],bar);
    line([-1.8,0,5.7],[3,0,5.7],bar);
    line([4,0,axle],[3,0,7],metal);
    line([3,-1.7,7],[3,1.7,7],dark);
    slab(-2.4,-.9,.8,5.8,6.4,dark);
    if(motor){
      slab(-4,3,1.55,2.9,5.25,paint);
      slab(-2,.7,1.66,2.7,4.25,metal);
      slab(-5.5,-2,1.5,5.3,6.4,dark);
      slab(1,3,1.35,5.1,6.9,paint);
      slab(2.7,4,1.5,5.8,7.8,glint);
    }
    const pedal=phase===1?1.65:phase===2?4:2.6;
    line([-1,near,6],[1.1,near,3.3+pedal*.63],dark,2);
    line([1,near,3.3+pedal*.63],[0,near,pedal],dark);
    line([0,near,pedal],[1.4,near,pedal],0x5b524b);
    slab(-2,0,1.35,6,8.6,jacket);
    slab(-1,1,1.65,8.4,10,jacket);
    stripe(-1,1,1.7,8,8.8,motor?0xc9d2df:cream);
    line([0,near*1.7,9.3],[3,near*1.7,7],jacket,2);
    slab(.05,2.3,1.2,10,12, motor?dark:skin);
    slab(0,2.5,1.5,11.8,13.3,motor?white:paint);
    if(motor)slab(1.5,2.6,1.3,10.5,12,glass);
  }else if(kind==='caravan'){
    car(14,10,'estate',paint);
    slab(0,5,.9,1.9,2.8,metal);
    slab(-24,0,5.4,2,12.6,white);
    slab(-23,-1,5.2,12.6,13.5,cream);
    slab(-16,-12,2,13.5,14,0xb3cbcd);
    slab(-22,-19,1.7,13.5,14,metal);
    stripe(-24,0,5.5,4,5.15,0x548288);
    stripe(-23,-17,5.5,7.1,11,glass);
    stripe(-10,-3,5.5,7.1,11,glass);
    stripe(-15,-11,5.5,4,11.7,0xb9b9af);
    stripe(-14,-12,5.6,8.2,10.7,glass);
    if(end<0)slab(-24.15,-24,4.3,6.7,10.9,glass);
    wheel(-13,5.45,2.1);
  }else if(vans[kind]||kind==='post'){
    deliveryVan(vans[kind]??vans.royalMail);
  }else if(kind==='van'||kind==='camper'){
    const camper=kind==='camper';
    const body=camper?[0x6cbcae,0xe68b42,0x57a4d5,0x65ac85,0xce534a][colour]:
      [white,0xc9cbc5,0x487ba6,0x607078,0xf4f2e7][colour];
    bumper(-half,half,4.8);
    slab(-half,half,4.85,2,6.2,body);
    slab(-half,2,4.85,6.2,12.6,camper?cream:body);
    cabin(1.8,8.2,4.75,6.2,12.6,camper?cream:body,null);
    slab(-half+.5,8.3,4.7,12.5,13,camper?white:body);
    stripe(-half,half,4.95,2.3,3,dark);
    stripe(1.2,2,4.95,4,11,metal);
    if(camper){
      stripe(-11,-6,4.98,7.5,11,glass);
      stripe(-5,.5,4.98,7.5,11,glass);
      slab(-half-.15,-half,3.9,7.5,11,glass);
      slab(-10,4,4.1,13,14.4,cream);
      slab(-8,-4,2.6,14.4,14.8,metal);
    }else{
      stripe(-10,-3,5,10,10.8,metal);
      stripe(-.6,1,5.1,6.5,7.2,dark);
      if(end<0)slab(-half-.1,-half,.35,3.2,12,metal);
    }
    wheel(-half+4.8,5.1,2.1); wheel(half-4.4,5.1,2.1);
  }else if(kind==='refuse'||kind==='splitRefuse'){
    collectionLorry(kind==='splitRefuse');
  }else if(kind==='tractor'||trailer){
    if(trailer)farmTrailer(kind==='grain');
    tractor(trailer?half-11:0);
  }else if(kind==='lorry'||kind==='flatbed'){
    const bulk=kind==='lorry', split=half-8.8;
    const body=[cream,0xd54e2a,0x3a89b9,0x458670,0xe99434][colour];
    bumper(-half,half,5);
    slab(-half,half,5,2.8,5.5,0x424653);
    slab(split,half,5.3,4.5,14.1,body);
    slab(split+2,half+.12,5.38,8.4,12.4,glass);
    slab(split+2,half+.12,5.38,11.3,12.2,glint);
    slab(half-1,half+.2,3.5,4.9,7.2,dark);
    slab(half-1,half+.3,4.8,7.65,8.3,cream);
    slab(split+.4,half-1.5,5,14,15,body);
    if(bulk){
      const bed=[0x798980,0xa02824,0x3c7891,0x567e52,0xb5b6ab][colour];
      slab(-half,split-1,5.35,5,14.4,bed);
      slab(-half+.6,split-1.6,4.7,14.4,14.7,0x694936);
      for(let a=-half+1;a<split-1;a+=3.2)
        for(let b=-3;b<=3;b+=2.1){
          const t=Math.sin(a*75+b*28);
          box(a,a+2.2,b-.85,b+.75,14.6,15.1+Math.abs(t),t>.45?0x98704d:t<-.6?0x694c34:0x815c3c);
        }
      for(let a=-half+1;a<split-1;a+=4.1)stripe(a,a+.73,5.5,5.7,14.4,metal);
      stripe(-half,split-1,5.5,5.4,6.1,0xf5c64c);
      for(const i of [-3,0,3])box(-half-.2,-half,i-.4,i+.4,5.5,14.5,metal);
    }else{
      slab(-half,split-1,5.35,4.7,5.6,0xa6acaf);
      for(let i=0;i<3;i++)for(let j=-1;j<=1;j++){
        const a=-half+1+j*.55;
        const b=j*2.85;
        box(a,split-1,b-1.24,b+1.24,5.5+i*2.35,7.7+i*2.35,(i+j)%2?0x936238:0xad7640);
        box(a-.12,a,b-.95,b+.95,5.7+i*2.35,7.4+i*2.35,0xf4c87c);
      }
      for(const a of [-11,1]){
        slab(a,a+1.1,4.5,12.35,12.8,0xeab036);
        stripe(a,a+1.1,4.8,5.6,12.6,0xeab036);
      }
    }
    wheel(-half+4.5,5.45,2.5);wheel(-half+10,5.45,2.5);wheel(half-4.3,5.45,2.55);
  }else car(0,half,kind,paint);
  ctx.putImageData(frame,0,0);
  if(cache.size>=192)cache.delete(cache.keys().next().value);
  return canvas;
}

export function drawLocalVehicle(ctx,[u,v,du,dv],light,time,car,reduced=false){
  const [x,y]=position(u,v);
  const transform=ctx.getTransform();
  if(x+transform.e< -45||x+transform.e>ctx.canvas.width+45||
    y+transform.f< -45||y+transform.f>ctx.canvas.height+45)return;
  const {kind,length,colour,speed}=car;
  if(kind==='uber'||kind==='taxi')return drawHire(ctx,[u,v,du,dv],light,time,car,reduced);
  if(kind==='justEat'||kind==='deliveroo')return drawScooter(ctx,[u,v,du,dv],light,time,car,reduced);
  const bicycle=kind==='bike',twoWheels=bicycle||kind==='motorbike';
  const angle=Math.round(Math.atan2(dv,du)*32/Math.PI)*Math.PI/32;
  const daylight=Math.round(light*12)/12;
  const phase=bicycle&&!reduced&&speed>2?(Math.floor(time*5)%2)+1:0;
  const micro=kind==='isetta'||kind==='messerschmitt';
  const shuttle=kind==='shuttle'?shuttlePose(car):null;
  const fixedPaint=(vans[kind]&&kind!=='whiteVan')||kind==='post'||micro||shuttle;
  const key=[kind,fixedPaint?0:colour,length,angle,daylight,phase].join('/')+
    (shuttle?'/'+Object.values(shuttle).join('/'):'');
  let sprite=cache.get(key);
  if(!sprite){
    sprite=render(ctx.canvas,kind,colour,length,angle,daylight,phase,shuttle);
    cache.set(key,sprite);
  }
  const q=Math.cos(angle)+Math.sin(angle),r=Math.sin(angle)-Math.cos(angle);
  const point=(a,b,z)=>[x+Math.round(q*a+r*b),y+Math.round(.5*(r*a-q*b)-z)];
  function glow(x,y,c,r){
    const g=ctx.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,c);g.addColorStop(1,'#00000000');
    ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r);
  }
  if(car.parked||(shuttle&&!shuttle.driver)){
    ctx.drawImage(sprite,x-40,y-40);
    return;
  }
  if(light<.55&&!bicycle)glow(...point(length/2+6,0,0),'#fff4b94a',12);
  ctx.drawImage(sprite,x-40,y-40);
  const tractor=kind==='tractor';
  const trailer=kind==='grain'||kind==='beet';
  const collection=kind==='splitRefuse'||kind==='refuse';
  function beacon(u,v,h,delay=0){
    const [a,b]=point(u,v,h);
    const on=!reduced&&(time+delay)%1<.32;
    if(on)glow(a,b,'#ffb018a8',5);
    ctx.fillStyle=on?'#ffef82':'#ff992b';ctx.fillRect(a-1,b-1,2,2);
  }
  if(tractor||trailer)beacon(trailer?length/2-16:-5,0,14);
  if(collection){
    const u=length/2-1.8;
    beacon(u,-3.8,14.4);beacon(u,3.8,14.4,.5);
  }
  if(car.hazards&&(reduced||time%.8<.38)){
    for(const k of [-1,1])for(const flank of [-1,1]){
      if(k*r<.2&&flank*q>-.2)continue;
      const [a,b]=point(k*(length/2-.45),flank*(kind==='royalMail'?4:4.55),4.8);
      glow(a,b,'#ff9800bc',4.5);
      ctx.fillStyle='#ffcb33';ctx.fillRect(a-1,b-1,2,2);
    }
  }
  if(Math.abs(r)<.2)return;
  const front=r>0;
  const braking=shuttle?speed===0:speed<12;
  if(micro){
    const isetta=kind==='isetta';
    const u=front?length/2-(isetta?1.4:2.9):.45-length/2;
    const w=front?(isetta?3:1.8):1.25;
    for(const flank of [-1,1]){
      if(flank*q>.8&&Math.abs(r)<.8)continue;
      const [a,b]=point(u,flank*w,front?4.4:2.8);
      if(!front&&braking)glow(a,b,'#ff302356',3);
      ctx.fillStyle=front?'#fff6c7':braking?'#ff582f':'#b42a25';
      ctx.fillRect(a,b,1,1);
    }
    return;
  }
  if(shuttle){
    if(front||braking||light<.55)for(const b of [-3.7,3.7]){
      const [a,h]=point(front?12.9:-12.9,b,5);
      if(!front&&braking)glow(a,h,'#ff30234a',4);
      ctx.fillStyle=front?'#fff6ce':braking?'#ff4c30':'#ec3447';
      ctx.fillRect(a-1,h-1,2,2);
    }
    // Standard UK tailgate cluster, nearside reverse and offside rear fog.
    // https://www.t6forum.com/threads/fog-lights-on-rear-halogen-lights.21746/
    if(!front&&car.reversing){
      const [a,h]=point(-13,3.7,3.6);
      if(light<.55)glow(a,h,'#e6f1ff78',4);
      ctx.fillStyle='#f5fbff';
      ctx.fillRect(a-1,h,2,1);
    }
    return;
  }
  const nose=tractor||(trailer&&front);
  const width=twoWheels?0:nose?2.2:length>=30?4:3.4;
  for(const side of twoWheels?[0]:[-1,1]){
    const [a,b]=point((front?1:-1)*(length/2-(twoWheels?2:nose?1:.25)),side*width,collection&&front?5.1:nose||twoWheels?5:3.7);
    if(!front&&braking)glow(a,b,'#ff30234a',4);
    ctx.fillStyle=front?'#fff5bb':braking?'#ff4c30':'#b52c2f';
    ctx.fillRect(a-1,b-1,twoWheels?1:2,twoWheels?1:2);
  }
}
