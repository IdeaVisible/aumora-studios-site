"use strict";

// The coordinates describe the collision art in the fixed 1400 × 448 world.
const DecommissionCampaign = (() => {
  const deck = (x,y,w) => ({x,y,w,h:478-y});
  const sled = (x,y,endX,endY,w) => ({kind:'sled',x,y,endX,endY,w,h:22});
  const press = (x,y,endY,w,phase=0) => ({kind:'press',x,y,endY,w,phase,h:28});
  const fan = (x,w,top,phase=0) => ({kind:'fan',x,w,top,phase,y:378});
  const spring = (x,y,w) => ({kind:'spring',x,y,w,h:10});
  const spike = (trigger,x,y,w,height=59,delay=.10,hold=1.8) =>
    ({kind:'spikes',trigger,x,baseY:y,w,height,delay,hold,rise:.095,fall:.23,direction:'up'});
  const ram = (trigger,x,w,startY,endY,delay=.17,rise=.21,hold=.82) =>
    ({kind:'ram',trigger,x,w,baseY:startY,endY,h:30,delay,rise,hold,fall:.85,direction:'down'});
  const saw = (trigger,x,baseY,r,dx,dy,delay=.12,hold=.7) =>
    ({kind:'saw',trigger,x,baseY,r,dx,dy,delay,rise:.34,hold,fall:.55,direction:dy<0?'up':'down'});
  const laser = (trigger,x,y,w,delay=.16,hold=1) =>
    ({kind:'laser',trigger,x,baseY:y,w,h:8,delay,rise:0,hold,fall:0,direction:'horizontal'});
  const zap = (trigger,x,top,bottom,delay=.11,hold=.88) =>
    ({kind:'zap',trigger,x,baseY:top,w:13,h:bottom-top,delay,rise:0,hold,fall:0,direction:'down'});
  const magnet = (trigger,x,y,w,h,hold=1.30) =>
    ({kind:'magnet',trigger,x,baseY:y,w,h,delay:.13,rise:0,hold,fall:0,direction:'up'});
  const hatch = (trigger,x,y,w,delay=.19) =>
    ({kind:'hatch',trigger,x,baseY:y,w,h:14,delay,rise:.23,hold:Infinity,fall:0,direction:'horizontal'});
  const room = (name,spawn,exit,blocks,machines,traps,extra={}) =>
    ({name,spawn,exit,blocks,machines,traps,...extra});

  const walk = (x,y,w) => ({x,y,w,h:12});
  function reverse(r) {
    const flip=x=>1400-x;
    const point=p=>[flip(p[0]),p[1]];
    const rect=b=>({...b,x:flip(b.x+b.w)});
    const trap=b=>({...b,trigger:b.trigger===0?0:flip(b.trigger),
      x:flip(b.x+(b.kind==='saw'?0:b.w)),dx:-(b.dx||0)});
    return {...r,dir:-1,spawn:point(r.spawn),exit:point(r.exit),
      ...(r.fakeExit?{fakeExit:point(r.fakeExit)}:{}),
      ...(r.plate?{plate:[flip(r.plate[0]+52),r.plate[1]]}:{}),
      ...(r.bridge?{bridge:rect(r.bridge)}:{}),
      blocks:r.blocks.map(rect),catwalks:(r.catwalks||[]).map(rect),
      machines:r.machines.map(m=>({...rect(m),dir:-1,...(m.kind==='sled'?{endX:flip(m.endX+m.w)}:{})})),
      traps:r.traps.map(trap),decoys:(r.decoys||[]).map(trap)
    };
  }

  const intake = [
    room('Scrap Intake',[99,343],[1313,279],
      [deck(0,343,475),deck(169,298,48),deck(607,326,434),deck(1041,279,359)],[],
      [ram(0,22,163,76,315,.27,2.9,1.8),spike(790,836,326,49,52,.13)],
      {intro:true,catwalks:[walk(920,259,88)],decoys:[ram(995,1090,69,22,253)]}),

    room('False Bottom',[84,324],[1302,194],
      [deck(0,324,332),deck(492,324,225),deck(818,308,249),deck(1161,254,239)],[],
      [hatch(279,332,324,166),spike(834,876,308,53,62,.085)],
      {catwalks:[walk(981,239,120),walk(1215,194,185)]}),

    room('Freight Recall',[89,337],[1321,178],
      [deck(0,337,312),deck(805,278,197),deck(1096,237,130),deck(1264,178,136)],
      [sled(333,350,715,278,144)],
      [ram(786,866,74,41,254,.13,.27),saw(987,1121,267,19,22,-59,.24,.74)],
      {plate:[209,337],bridge:{x:312,y:337,w:154},decoys:[saw(1060,1199,267,19,22,-59)]}),

    room('Punch Card',[81,348],[425,195],
      [deck(0,348,283),deck(387,311,188),deck(679,325,163),deck(925,294,168),deck(1170,292,230)],[],
      [saw(331,469,344,21,0,-61,.20,.85),{...laser(1059,893,138,130,.14,.76),afterReveal:true}],
      {fakeExit:[1305,292],catwalks:[walk(1077,224,143),walk(834,198,171),walk(607,180,161),walk(350,195,170)],
       decoys:[saw(650,757,356,21,0,-61)]}),

    room('Upstroke',[89,340],[1315,356],
      [deck(0,340,311),deck(330,390,315),deck(667,168,212),deck(972,224,154),deck(1227,356,173)],
      [press(390,333,175,175)],
      [laser(620,660,99,155,.075,.73),ram(892,1010,59,30,199,.08,.25,.77)],
      {catwalks:[walk(812,249,105),walk(1055,146,125)],decoys:[ram(1100,1260,59,30,269)]}),

    room('Waste Vent',[82,341],[1324,250],
      [deck(0,341,585),deck(570,389,290),deck(790,250,610)],
      [{...fan(546,264,147),steady:true}],
      [zap(309,463,116,341,.22,1.14)],
      {catwalks:[walk(943,186,178),walk(1166,142,105)],decoys:[zap(158,242,116,341,.22,1.14)],
       hint:'Stop between the two electrical gates. When the second goes dark, roll right and let the fan lift you.'}),

    room('Kickback',[87,333],[1315,222],
      [deck(0,333,356),deck(546,254,386),deck(951,322,34),deck(985,222,415)],
      [spring(270,333,81)],[laser(329,401,241,112,.22,.84),saw(805,972,322,17,0,-71,.26,.70)],
      {catwalks:[walk(401,350,100)],decoys:[laser(1080,1095,130,108)],
       jumpMark:{x:809,y:254,w:119},
       hint:'Hold right onto the orange spring and let it launch you. On the long middle deck, jump at the gold arrows and keep rolling right.'}),

    reverse(room('Return Chute',[83,323],[1308,174],
      [deck(0,323,263),deck(391,310,168),deck(684,280,159),deck(943,274,88),deck(1197,235,203)],[],
      [hatch(234,263,323,132,.13),spike(394,438,310,47,56),laser(802,853,195,158,.09,.95),hatch(932,1031,274,75,.46)],
      {catwalks:[walk(1018,200,133),walk(1246,174,154)],decoys:[laser(1080,1150,151,116)]})),

    room('Chain Hoist',[80,336],[1316,246],
      [deck(0,336,276),deck(810,151,181),deck(1121,208,120),deck(1281,246,119)],
      [press(335,336,225,140),press(571,263,157,138,1.75)],
      [ram(189,278,54,31,285,.40,.34,.52),zap(427,541,105,386,.27,.77),
       saw(774,879,184,21,-15,-70,.24,.81),laser(927,1009,207,77,.26,.74)],
      {catwalks:[walk(974,230,106),walk(1150,133,120)],decoys:[zap(1072,1146,88,208)]}),

    room('Magnetic Sorter',[84,337],[1323,132],
      [deck(0,337,313),deck(442,301,142),deck(750,216,105),deck(963,203,148),deck(1196,194,204)],
      [fan(590,153,133,.37)],
      [spike(234,267,337,40,61,.08),magnet(460,551,95,100,215,1.35),zap(884,942,73,261,.12,.75),
       saw(1018,1082,209,17,18,-62,.30,.66)],
      {catwalks:[walk(1053,143,110),walk(1246,132,154)],decoys:[magnet(980,1000,95,100,215)]}),

    room('Shear Transfer',[80,337],[1311,210],
      [deck(0,337,260),deck(930,240,161),deck(1195,210,205)],
      [{...sled(275,351,635,280,124),oneShot:true,dock:1.38,travel:2.42},press(794,303,229,97,.46)],
      [ram(316,431,62,54,289,.38,.42,.50),saw(477,580,370,23,22,-89,.19,.74),
       laser(822,868,166,131,.11,.83),zap(976,1058,132,240,.35,.65)],
      {plate:[161,337],catwalks:[walk(1043,165,107)],decoys:[laser(1060,1114,143,120)]}),

    reverse(room('Reverse Polarity',[79,341],[1324,112],
      [deck(0,341,285),deck(506,259,135),deck(851,164,201),deck(1158,191,242)],
      [fan(300,165,134,.26),press(691,271,167,111,1.15)],
      [laser(311,330,213,116,.10,.79),magnet(535,594,119,91,169,1.11),zap(602,735,103,264,.30,.74),
       ram(834,886,56,26,145,.13,.19,.64)],
      {catwalks:[walk(1043,110,123),walk(1247,112,153)],decoys:[magnet(1072,1123,78,95,169)]})),

    room('Double Reject',[78,347],[1318,185],
      [deck(0,347,281),deck(559,268,148),deck(953,245,190),deck(1274,185,126)],
      [spring(214,347,63),spring(646,268,58)],
      [spike(132,176,347,35,49,.10),laser(143,348,147,143,.25,.8),ram(431,589,51,47,231,.28,.38,.54),
       saw(768,826,48,23,10,109,.12,.68),laser(922,1019,223,96,.28,.70)],
      {catwalks:[walk(1100,170,112)],decoys:[saw(1030,1110,48,23,10,109)]}),

    room('Closing Time',[81,339],[691,136],
      [deck(0,339,246),deck(378,304,113),deck(610,280,127),deck(837,260,112),deck(1035,245,120),deck(1240,231,160)],[],
      [hatch(208,246,339,134,.15),saw(565,676,310,19,0,-66,.19,.72),laser(782,887,229,80,.30,.70),
       {...zap(1158,1050,60,191,.15,.8),afterReveal:true},{...ram(904,820,51,10,140,.13,.23,.69),afterReveal:true}],
      {fakeExit:[1325,231],catwalks:[walk(1110,166,136),walk(884,149,135),walk(634,136,160)],
       decoys:[zap(374,431,159,304),ram(1101,1103,51,30,220)]}),

    room('Compression Test',[79,347],[1324,219],
      [deck(0,347,250),deck(893,145,181),deck(1190,219,210)],
      [press(301,339,249,107,.28),press(506,292,187,111,2.12),press(705,237,144,95,.92)],
      [ram(258,346,58,36,232,.31,.24,.58),laser(499,525,127,124,.11,.76),
       {...zap(606,700,98,250,.33,.56),repeat:2.38},laser(848,909,122,89,.42,.66),
       saw(991,1080,56,22,31,82,.20,.79)],
      {catwalks:[walk(1040,227,102)],decoys:[laser(1016,1088,127,124)]}),

    reverse(room('Crossfeed',[76,339],[1315,181],
      [deck(0,339,268),deck(539,254,129),deck(837,223,100),deck(1007,176,133),deck(1267,181,133)],
      [spring(207,339,58),fan(682,138,124,1.08)],
      [laser(147,318,141,135,.24,.79),spike(513,600,254,42,52,.23),zap(705,770,76,327,.16,.86),
       saw(890,1021,212,18,9,-56,.22,.64),ram(783,855,54,33,188,.32,.29,.55),
       laser(1002,1080,145,115,.26,.82)],
      {catwalks:[walk(1125,231,82)],decoys:[zap(1117,1192,85,297)]})),

    room('Induction Furnace',[78,344],[1332,360],
      [deck(0,344,259),deck(479,285,101),deck(770,215,89),deck(978,152,129),deck(1221,360,179)],
      [fan(270,172,145,.49),fan(599,152,91,1.07)],
      [magnet(291,312,105,82,210,1.43),spike(425,525,285,34,55,.29),
       {...laser(620,646,154,125,.08,1.04),repeat:2.04},zap(861,918,79,280,.09,.75),
       saw(899,1030,163,18,12,-68,.34,.72),laser(1075,1145,232,82,.29,.72)],
      {catwalks:[walk(1070,226,106)],decoys:[magnet(1010,1072,83,82,168)]}),

    room('Dead Freight',[80,342],[1318,169],
      [deck(0,342,253),deck(885,246,103),deck(1127,211,96),deck(1298,169,102)],
      [{...sled(266,349,585,303,103),oneShot:true,dock:1.04,travel:2.24},press(744,304,233,102,1.33)],
      [spike(120,153,342,36,47,.09),ram(376,474,71,23,284,.22,.22,.96),
       zap(493,609,156,305,.39,.65),saw(694,795,328,21,0,-99,.18,.76),hatch(856,988,246,128,.10),
       laser(1010,1082,141,116,.11,.81),saw(1059,1174,216,18,6,-52,.36,.58)],
      {plate:[191,342],catwalks:[walk(1203,129,88)],decoys:[ram(1010,1050,71,23,196)]}),

    reverse(room('Overload',[77,344],[1321,112],
      [deck(0,344,234),deck(448,277,99),deck(780,233,139),deck(1001,152,134),deck(1255,203,145)],
      [press(285,341,250,87,.77),spring(490,277,54)],
      [saw(157,212,366,18,-5,-49,.11,.78),{...zap(293,342,115,339,.16,.77),repeat:1.84},
       ram(412,462,45,18,253,.18,.24,.92),laser(362,616,84,145,.23,.82),ram(691,818,55,22,197,.36,.32,.55),
       {...laser(882,987,135,96,.37,.60),repeat:2.18},magnet(1094,1160,73,95,159,1.27)],
      {catwalks:[walk(1094,221,85),walk(1259,112,141)],decoys:[magnet(734,785,73,95,159)]})),

    room('Final Notice',[77,344],[79,344],
      [deck(0,344,236),deck(448,288,104),deck(970,164,134),deck(1198,207,202)],
      [press(278,341,260,90,.24),fan(566,132,133,1.38),press(754,250,148,101,2.02)],
      [spike(125,159,344,40,49,.075),ram(243,306,63,26,254,.20,.20,.79),
       saw(399,502,318,20,2,-65,.22,.77),{...laser(562,592,185,129,.10,.84),repeat:2.09},
       magnet(696,713,74,102,189,1.10),zap(856,918,54,281,.13,.78),
       laser(971,1063,142,84,.33,.67),{...ram(1185,1028,63,35,139,.27,.23,.71),returning:true},
       {...saw(886,796,90,19,-21,94,.34,.66),returning:true},
       {...laser(700,587,229,137,.11,.79),returning:true,repeat:2.12}],
      {returnTrip:true,plate:[1306,207],catwalks:[walk(1054,231,118)],decoys:[zap(1125,1170,54,264)]})
  ];
  // A bay score reads from entrance to exit. Each letter specifies the crossing after a deck:
  // T teeth, H hatch, W saw, L beam, Z arc, R ram, M magnet, F fan, P lift, S spring, B bridge.
  // High catwalks carry the optional upper line and the switches in interlocked rooms.
  const departments = [
    {name:'Coolant Exchange', color:'#8edbd5', rooms:[
      ['Inlet Manifold','THFZT'],['Blue Condenser','FPWHT'],['Strainer Basket','HRTFZ'],
      ['Float Switch','BFZWH'],['Overflow Weir','WFPZM'],['Intake Siphon','MFHTZ'],
      ['Gland Packing','TZPWL'],['Pipe Gallery','FWHRL'],['Surge Tank','BRWHZ'],
      ['Air Pocket','FPSZM'],['Filter Cake','HWTRZ'],['Flow Reversal','MFPZL'],
      ['Water Hammer','RZWHR'],['Bleed Manifold','HFWZP'],['Cold Header','TZMLS'],
      ['Relief Valve','BRWFZ'],['Pressure Jacket','FZHRP'],['Priming Gallery','PSMWZ'],
      ['Dead Head','RLZMH'],['Flood Test','BFPZR']]},
    {name:'Stamping Hall',color:'#f1ab75',rooms:[
      ['Blank Feed','PRTHW'],['Transfer Fingers','WRPZH'],['Die Shoe','HPRLW'],
      ['Bolster Plate','BRTPZ'],['Coil Straightener','SWPRL'],['Cam Track','RHPWL'],
      ['Pilot Holes','TWRPL'],['Scrap Ejector','SRWZH'],['Double Action','BPRWH'],
      ['Drawing Press','RPZWL'],['Cutting Edge','WHRPT'],['Overbend','SPRZM'],
      ['Misfeed','HMZRP'],['Press Gallery','PRWLR'],['Counterweight','MPZWR'],
      ['Die Change','BHRPL'],['Hot Stamping','LTRPW'],['Tandem Line','RPHZR'],
      ['Last Stroke','PWRLM'],['Master Die','BRPWL']]},
    {name:'Induction Foundry',color:'#df909c',rooms:[
      ['Charge Basket','MLZWR'],['Crucible Lift','PMWLZ'],['Ladle Stand','WRMLF'],
      ['Torch Ring','BLZWM'],['Pouring Lip','FMRZL'],['Slag Tap','ZWRHF'],
      ['Heat Shield','LZPTR'],['Lift Magnet','MPWRH'],['Casting Loop','BMZHL'],
      ['Flux Tower','FPZML'],['Reheat Tunnel','RLWHM'],['Sprue Cut','STLMW'],
      ['Coil Pit','MZRLP'],['Core Puller','WPMRL'],['Quench Arch','ZFMLR'],
      ['Power Tongs','BWRZM'],['Holding Furnace','HLZMR'],['Bloom Transfer','SPZLW'],
      ['Red Heat','LRMZW'],['Black Crucible','BMPZL']]},
    {name:'Orbital Dispatch',color:'#afadef',rooms:[
      ['Flight Manifest','ZSWML'],['Load Cell','PMZRS'],['Maglev Cradle','MSWRZ'],
      ['Vacuum Seal','BHLZM'],['Track Latch','WTRZS'],['Umbilical','ZMHPL'],
      ['Cryo Valve','FRZWS'],['Vertical Assembly','PMSZR'],['Range Safety','BZRWL'],
      ['Inertial Frame','WSMRL'],['Cable Umbrella','MLHSW'],['Pitch Control','SPWRZ'],
      ['Ignition Rail','LZRWS'],['Payload Collar','RMPZH'],['Countdown Hold','HPZLR'],
      ['Launch Key','BMWZS'],['Abort Tower','SRLMP'],['Stage Separation','WHSLZ'],
      ['Transfer Orbit','PZMRW'],['Escape Velocity','BLSMZ']]}
  ];
  function makeBay(zone, department, local, name, score) {
    const width = 232;
    const blocks = [], machines = [], traps = [], catwalks = [];
    const options = {zone:department.name, zoneIndex:zone, accent:department.color, catwalks};
    const heights = [342,319,333,299,312,284,302];
    const deckY = i => i === 0 ? 342 : heights[(i * (1 + local % 3) + local + zone) % heights.length];
    for (let i = 0; i < score.length; i++) {
      const mark=score[i], x=i*width, y=deckY(i), next=deckY(i+1);
      const gap=mark==='S'?132:mark==='P'?96:mark==='F'?92:53+(local*7+i*11+zone*3)%37;
      const lip=x+width-gap;
      blocks.push(deck(x,y,width-gap));
      const trigger=x+32;
      const pulse=zone>=3 && (i+local)%3===0 ? {repeat:3.28-zone*.13} : {};
      if(mark==='T')traps.push({...spike(trigger,lip-42,y,35,43,.26,.82),...pulse});
      if(mark==='H')traps.push(hatch(lip-48,lip,y,gap+2,.38));
      if(mark==='W')traps.push({...saw(trigger,lip+gap*.52,y+41,16,0,-68,.39,.64),...pulse});
      if(mark==='L')traps.push({...laser(trigger,lip-77,y-44,78,.43,.77),...pulse});
      if(mark==='Z')traps.push({...zap(trigger,lip-17,y-109,y,.44,.74),...pulse});
      if(mark==='R')traps.push({...ram(trigger,lip-66,48,y-171,y-28,.36,.27,.66),...pulse});
      if(mark==='M')traps.push(magnet(trigger,lip-50,y-102,64,134,1.05));
      if(mark==='F')machines.push({...fan(lip-12,gap+35,Math.min(y,next)-89),steady:true});
      if(mark==='P')machines.push(press(lip+3,y+19,Math.min(y,next)-54,gap-6,(local%5)*.37));
      if(mark==='S')machines.push(spring(lip-66,y,48));
      if(mark==='B') {
        catwalks.push(walk(x+65,y-62,92));
        options.plate=[x+82,y-62]; options.interlock=true;
        options.bridge={x:lip,y,w:gap};
        options.hint='Jump onto the striped switch shelf to release the exit interlock.';
      } else if((i+local)%3===1) catwalks.push(walk(lip-51,Math.min(y,next)-65,93));
    }
    const end=score.length*width;
    blocks.push(deck(end,deckY(score.length),1400-end));
    const built=room(name,[40,342],[1330,deckY(score.length)],blocks,machines,traps,options);
    return (local+zone)%3===0?reverse(built):built;
  }
  return [
    ...intake.map(r=>({...r,zone:'Decommissioning Zone',zoneIndex:0,accent:'#e8b77a'})),
    ...departments.flatMap((department,i)=>department.rooms.map(([name,score],j)=>makeBay(i+1,department,j,name,score)))
  ];
})();
if(typeof module!=='undefined'&&module.exports)module.exports=DecommissionCampaign;
