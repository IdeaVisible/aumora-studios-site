// Each score describes a single rooftop traverse. Successive traverses reverse at a closing shaft.
// Rest decks are deliberate: a runner can observe a full cycle before the next compound trap.
(() => {
  const districts = [
    ["Salt Observatory","#bbcaf4","cloud-shrine-near",null,2,["..a.s..r..t.",".p..a.w..c..","..r..a.s..l."]],
    ["Koi Floodway","#65e1c4","lantern-canal-near","rain",1,["..v..a..w.s.",".c.v..p..v..","..r.a..v..t."]],
    ["Copper Bazaar","#ffaa70","night-market-near","embers",7,["..b.p..s..b.",".r..b.c..a..","..b.w..v..l.",".s..a.b..t.."]],
    ["Thunder Aerie","#f3e78f","typhoon-port-near","rain",4,["..a.r..v.a.s",".c.b..a..l.w","..p.va..r..t",".a..b.t..a.c"]],
    ["Paper Citadel","#ffa38e","glass-gardens-near",null,3,["..s.v.b..c.a",".l.b..w.a..p","..c.ra..b.t.",".b..v.c..a.r"]],
    ["Violet Railyard","#d3a0ff","freight-line-near",null,2,[".r.b.a..l.v.r",".a..c.b.r..t.",".b.s..a.l.v.c",".v..t.r.b..a."]],
    ["Tidal Belfry","#96d8e9","typhoon-port-near","rain",6,["..v.rc.b..a.s",".b.l..v.a.w.c",".a..r.c.b..v.",".w.v..a.r.c.b","..c.lb.a..t.v"]],
    ["Cinder Theatre","#ff8a76","ember-works-near","embers",5,[".v.b.r..t.a.p",".c.v.ba..p.r.l","..a.w.vr..b.c",".l.b..t.a.w.v",".v..a.br..c.p"]],
    ["Gravity Archive","#7af3de","glass-gardens-near","snow",8,[".a.bt..l.rv.c",".v.r.ab..p.tc",".b..v.rc.a.w.","..l.av.b..t.rc",".t.c.rb..v.a."]],
    ["Eclipse Crown","#ffca75","dawn-spire-near","embers",9,[".a.vb.rt..a.lc",".b.ra.v..tc.br",".l.v.a.br..s.tc",".t.ab.r..vc.bl",".c.vb.at..r.la",".r.ba.vt..c.lb"]]
  ];
  const kinds = {s:"saw",r:"rail",t:"turret",p:"press",c:"claw",l:"pendulum",w:"spikes",
    a:"arcgate",v:"vent",b:"sweeper"};
  const contours = [0,-24,-58,-41,-7,26,13,-15,-52,-30,3,22];
  Ninjury.upperDistricts = districts.map(([name,accent,near,weather,skin,scores],tier) => ({
    id:name.toLowerCase().replaceAll(" ","-"),name,accent,near,weather,skin,tier,
    rows:scores.map((score,floor) => Array.from(score,(letter,i) => {
      const offset=(floor*3+tier+i)%contours.length;
      const y=336-floor*(435+tier*4)+contours[offset]*(1+tier*.028);
      const gap=i===score.length-1?0:107+((i*13+tier*11+floor*7)%40)+tier*3;
      const w=letter==="."?322:letter==="t"||letter==="l"?505:382;
      return [w,Math.round(y),gap,kinds[letter]];
    }))
  }));
})();
