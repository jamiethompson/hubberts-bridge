// 2017 UK Volkswagen Transporter T6 Shuttle SE, Cherry Red, long wheelbase.
// The period UK brochure shows the twin sliders, 3400 mm wheelbase, SE grille,
// matching bumpers and mirror caps. A later owner's example shows the colour.
// https://xr793.com/wp-content/uploads/2022/12/2017-VW-T6-Transporter-Shuttle-1-UK.pdf
// https://www.t6forum.com/threads/philplops-cherry-red-lwb-t6-shuttle.53637/
// https://www.volkswagenvans.ie/idhub/content/dam/onehub_nfz/importers/ie/models/downloads/01042019_The%20Shuttle%20Product%20Guide.pdf
const red=0xde2034,shadow=0x941829,ridge=0xfa4050,ink=0x141b28,steel=0xc3cbd0;
const pane=0x23384b,sky=0x57788c;
const travel=f=>Math.round(Math.max(0,Math.min(1,f||0))*6)/6;

export function shuttlePose(car){
  return {left:travel(car.door),right:travel(car.rightDoor),cab:travel(car.driverDoor),
    driver:!!car.driver,passengers:car.passengers||0,wave:car.wave||0};
}

// 26 road units nose to tail. Positive lateral distance is the van's left.
// Keep the boarding points fixed as the doors slide backwards or swing out.
export function drawShuttle({left,right,cab,driver,passengers,wave},{slab,box,stripe,wheel,line,near,end,q}){
  slab(-13,13,4.6,1.5,2.3,shadow);
  slab(-12.8,12.9,4.65,2.2,6.1,red);
  slab(-12.7,7.5,4.57,6.1,10.7,red);
  slab(-12.3,7.3,4.36,10.7,11.25,red);
  for(const b of [-2.6,0,2.6])line([-11,b,11.3],[4.8,b,11.3],0xef3543);

  // Short bonnet, raked windscreen and painted A pillars.
  slab(9.8,12.3,4.4,6.1,6.45,ridge);
  for(let i=0;i<5;i++){
    const a=10.65-i*.63,z=6.1+i*.89;
    slab(7.4,a,4.45,z,z+.9,i>2?sky:pane);
    for(const s of [-1,1])box(a-.6,a,s*4.2-.32,s*4.2+.32,z,z+.9,red);
  }
  if(end>0){
    // Black lower intake, separate chromed upper grille and round badge.
    slab(12.9,13,3.9,1.9,3.25,ink);
    slab(13,13.1,1.45,2.1,3.15,0xfff8e3);
    slab(12.9,13.1,2.8,3.97,6.05,ink);
    line([13.25,-2.45,5.7],[13.25,2.45,5.7],0x839ba7);
    slab(13.1,13.28,.78,4.21,5.79,steel);
    for(const b of [-3.52,3.52])box(12.9,13,b-.92,b+.92,4.38,5.92,steel);
  }else{
    slab(-12.84,-12.7,4,6.3,10.1,pane);
    slab(-12.88,-12.84,3.8,9,9.85,sky);
    line([-12.95,-.4,6.7],[-12.95,2.55,7.1],ink);
    slab(-13,-12.85,.59,5.1,6.1,steel);
    slab(-13,-12.8,1.55,3.5,4.6,0xffcc26);
    for(const b of [-3.95,3.95])box(-13,-12.8,b-.46,b+.46,3.4,6.25,0xab0b24);
  }

  // High rear glazing and the exposed runner just below the window line.
  stripe(-12.05,-2.1,4.62,6.59,10.16,pane);
  stripe(-11.6,-2.85,4.66,8.96,9.96,sky);
  stripe(-10,-2,4.77,5.15,5.88,shadow);
  line([-10,near*5,5.57],[-2.04,near*5,5.57],0x633141);
  stripe(-2.1,3.55,4.7,2,10.25,ink);
  stripe(-1.95,3.4,4.89,1.72,2.55,steel);
  stripe(-1.95,3.4,4.8,2.55,3.22,pane);
  stripe(3.9,8.55,4.71,2.5,10.18,ink);
  for(const a of [-8.45,8.45]){
    wheel(a,4.96,2.15,steel);
    stripe(a-.47,a+.47,5.21,1.69,2.71,ink);
  }

  // Each slider comes out on its rail, then rides over the rear quarter.
  for(const s of [-1,1]){
    const open=s===1?left:right;
    if(s!==near&&!open)continue;
    const a=-2.1-5.5*open,b=s*(4.87+.77*Math.min(1,open*5));
    const panel=(a0,a1,z,h,c)=>box(a+a0,a+a1,b-.2,b+.2,z,h,c);
    panel(0,5.67,2.2,10.34,red);
    panel(0,5.67,6.1,10.14,ink);
    panel(.38,5.2,6.32,9.87,pane);
    panel(.55,5.1,9.04,9.86,sky);
    panel(4.12,5.25,5.14,5.81,shadow);
    panel(.1,5.6,2.2,2.7,shadow);
    panel(0,.5,6.05,10.29,ink);
  }

  // Hinged UK driver's door. The B pillar stays put as the door swings out.
  for(const s of [-1,1]){
    const angle=s<0?cab*.91:0;
    if(s!==near&&!angle)continue;
    for(let i=0;i<=16;i++){
      const d=i*.285,a=8.7-d*Math.cos(angle),b=s*(4.89+d*Math.sin(angle));
      const door=(z,h,c)=>box(a-.2,a+.2,b-.2,b+.2,z,h,c);
      door(2.55,6.28,red);
      door(6.28,10.14,i>=15?ink:pane);
      if(i>4&&i<15)door(9,9.83,sky);
      if(angle&&i===16)door(2.55,10.4,ridge);
      if(i>=12&&i<=15)door(5.1,5.76,shadow);
    }
  }
  for(const s of [-1,1]){
    box(8.65,9.8,5.25*s-.76,5.25*s+.76,6.14,7.55,ink);
    box(8.75,9.85,5.25*s-.69,5.25*s+.69,7.5,8,red);
  }

  // At this scale only a few pixels of a face show through the tinted
  // windows. The younger child's bow and the adult's bun follow school-art.
  if(Math.abs(q)<.6)return;
  function occupant(a,hair,adult=false,bow=false){
    const b=near*5.19;
    const patch=(x,w,z,h,c)=>box(a+x,a+x+w,b-.11,b+.11,z,z+h,c);
    patch(-1,2,6.45,.74,adult?0xc38137:0x344c6d);
    patch(-.65,1.58,7.14,1.52,0xdba77f);
    patch(-1,1.92,8.6,.91,hair);
    patch(-1,.72,7.43,1.5,hair);
    if(adult||bow)patch(-1.5,1.1,8.36,1.1,bow?0xffcf37:hair);
  }
  const slider=near===1?left:right;
  if(passengers>0&&slider<.6)occupant(-6.55,0xc85924);
  if(passengers>1&&!slider)occupant(.56,0x733a2a,false,true);
  if(passengers>1&&wave&&!slider){
    const b=near*5.33,hand=wave===1?2.08:3.08;
    box(1.7,2.7,b-.12,b+.12,6.3,7.6,0x344c6d);
    box(hand-.68,hand+.68,b-.12,b+.12,7.5,9.45,0xffc798);
  }
  if(driver&&near===-1&&!cab)occupant(6.12,0x543024,true);
}
