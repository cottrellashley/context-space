(function(){let e=document.createElement(`link`).relList;if(e&&e.supports&&e.supports(`modulepreload`))return;for(let e of document.querySelectorAll(`link[rel="modulepreload"]`))t(e);new MutationObserver(e=>{for(let n of e)if(n.type===`childList`)for(let e of n.addedNodes)e.tagName===`LINK`&&e.rel===`modulepreload`&&t(e)}).observe(document,{childList:!0,subtree:!0});function t(e){var t;if(e.ep)return;e.ep=!0;let n=(t={},e.integrity&&(t.integrity=e.integrity),e.referrerPolicy&&(t.referrerPolicy=e.referrerPolicy),t.credentials=e.crossOrigin===`use-credentials`?`include`:e.crossOrigin===`anonymous`?`omit`:`same-origin`,t);fetch(e.href,n).catch(()=>{})}})();var C={id:`assets/small-worlds`,kind:`small-worlds`,name:`The small worlds that became the Earth`,regions:[{role:`at`,region:{in:`solar-system`,place:{at:[0,0,0],radius:`2.6 au`},scale:[`0.02 au`,`12 au`],time:[`4563.432858 Ma`,`4519 Ma`]}}],about:`When the gas had gone, two dozen small worlds were left between the Sun and Jupiter. They ran into one another until a few were left. One of them became the Earth.`,sure:`guess`,sources:[{source:`wisdom-holman-1991`,where:`how the ways of the small worlds are followed`},{source:`duncan-1998`,where:`the form of it that is used`},{source:`chambers-1999`,where:`how two that come close are followed`},{source:`nimmo-2024`,where:`when the last great blow fell`}],numbers:{},files:{orbits:`orbits.bin`,meets:`meets.bin`},body:{ends:`4519 Ma`,disputes:[{about:`How many small worlds there were`,shown:{says:`24, each about as heavy as Mars. The number, their weights and where they began are chosen. Another choice gives other ways and other dates`},others:[{says:`a few dozen to a hundred, with many smaller ones among them that calm their ways`},{says:`fewer, because the inner worlds grew mostly from pebbles while there was still gas`}]},{about:`When the last great blow to the Earth fell`,shown:{says:`4,519 million years ago, where this run put it. It lies inside the likely range of 4,430 to 4,530`,source:`nimmo-2024`},others:[{says:`about 4,350 million years ago, the age of many of the Moon's rocks`}]}],chosen:[`This run was kept out of four, because its last great blow to the Earth falls inside the likely range.`,`All distances of the run are scaled by 1.19, so that the Earth ends where it is.`,`Two that touch become one. In truth a glancing blow may leave two.`,`Between two of the moments that were kept, the ways are not those of the run. They change evenly from one to the next.`,`The way of each world is bent a little before it meets another, so that both are in the same place when they do.`,`The rubble is not from the run. Its bits leave in every direction, at about the speed that it takes to get away from the new world.`],worlds:24,earth:7,before:[44432858,44430727,44430727,44425709,44425709,44412858.019073,44401975,44401975,44392858.038147,44383160,44383160,44372858.05722,44372653,44372653,44352858.076294,44332858.095367,44312858.114441,44292858.133514,44272858.152588,44252858.171661,44249402,44249402,44232858.190735,44212858.209808,44192857.752045,44172857.771118,44152857.790192,44132857.809265,44112857.828339,44092857.847412,44082287,44082287,44072857.866486,44052857.885559,44032857.904633,44028574,44028574,44012857.923706,43992857.94278,43972857.961853,43952857.980927,43932858,43912858.019073,43892858.038147,43872858.05722,43852858.076294,43832858.095367,43822798,43822798,43812858.114441,43792858.133514,43772858.152588,43732858.190735,43712858.209808,43706656,43706656,43692858.228882,43672857.771118,43652857.790192,43632857.809265,43592857.847412,43572857.866486,43552857.885559,43512857.923706,43492857.94278,43472857.961853,43432858,43392858.038147,43372858.05722,43332858.095367,43312858.114441,43272858.152588,43232858.190735,43192858.228882,43152857.790192,43112857.828339,43072857.866486,43032857.904633,42992857.94278,42952857.980927,42912858.019073,42852858.076294,42830850,42830850,42812858.114441,42752858.171661,42712858.209808,42652857.790192,42612857.828339,42552857.885559,42492857.94278,42432858,42372858.05722,42312858.114441,42252858.171661,42172857.771118,42112857.828339,42032857.904633,41972857.961853,41892858.038147,41812858.114441,41776594,41776594,41732858.190735,41652857.790192,41572857.866486,41492857.94278,41392858.038147,41312858.114441,41212857.732971,41112858.305176,41012857.923706,41010612,41010612,40912857.542236,40792857.656677,40692858.228882,40572858.343323,40472857.961853,40352858.076294,40212857.732971,40092857.847412,39972857.961853,39832857.61853,39692858.228882,39552857.885559,39412857.542236,39252857.694824,39092857.847412,38932858,38772858.152588,38704625,38704625,38592857.847412,38432858,38252857.694824,38052857.885559,37872857.580383,37672857.771118,37472857.961853,37272858.152588,37052857.885559,36832857.61853,36592857.847412,36372857.580383,36132857.809265,35872857.580383,35612858.305176,35352858.076294,35092857.847412,34812858.114441,34512857.923706,34506923,34506923,34212857.732971,33912857.542236,33592857.847412,33272858.152588,32952858.457764,32592857.847412,32252857.694824,31872858.534058,31512857.923706,31165480,31165480,31112858.305176,30732857.237061,30312857.160767,29892857.084473,29452858.457764,29310525,29310525,29012857.923706,28552858.839233,28072857.389648,27592857.847412,27092857.847412,26572857.389648,26032858.38147,25492857.465942,24912857.542236,24332857.61853,23732857.237061,23112858.305176,22492857.465942,21965636,21965636,21832857.61853,21152857.313354,20452858.457764,19752857.694824,19012857.923706,18252857.694824,17472858.915527,16672859.678467,15832859.525879,14992859.373291,14112858.305176,13192856.321533,12272858.152588,11312859.068115,10312859.068115,9312859.068115,8252857.694824,7172859.678467,6072857.389648,4932858,3752857.694824,2532856.474121,1292858.610352,12859.831055,.109514,0]}},ae=`data:application/octet-stream;base64,1qhyP8i0gb/Am706Q5AjPprgdECZVHBAg/swPQAAAAAAAJBBAACYQWJ9KUwAAAAAmeAXv7O5Hj/AO2y5QZ8oPkUvm8D7kpTA/fXxOwAAAAAAAOBAAAAAQXt4KUwAAAAAZ68aPw7K7r6tGoQ6FqRZPp++iEDUa7tAeZuVvQAAAAAAAKBAAACAQE5hKUwAAAAAKLmLvvZ2ED+N6OI6hSUePiO64sBDIlvASn3avQAAAAAAAIA/AAAAAO5OKUwAAAAA/Zs6vqfohT8EeN07hZlWPjVMvsDW2oS/z7VOPQAAAAAAAEBBAAAwQatEKUwAAAAA+o2CPzZfj7zi6NG8MZRzPvmt0j3BatBAtftBOwAAAAAAACBBAAAQQU7MKEwAAAAAopitP2t25D2dBaI73QdgPmIJML43TrRAgyDaPQAAAAAAAJBBAAC4QRwpKEwAAAAAu81Kv/yV3j42i4k7NWORPrtXUMBkKL7AEyCrPAAAAAAAAOBAAABwQaj0J0wAAAAABFTAvnQbBD9Z5r08N09VPrHLz8A8YovAj33QOwAAAAAAAIA/AADAQLQrJ0wAAAAAJ8wav6p1rb0mSi27t3qOPjIkpz9gAAHBtGSPPQAAAAAAAIA/AAAAQEi6JkwAAAAAqjpGP0XNmb4DOAC8PzX+PkLbI0Ainc5A9Fp1PgAAAAAAAOBAAACgQABjI0wAAAAA7flIv0f3Ej8q56Y9bZCJPtWQjMD/epvAyweIvgAAAAAAAEBBAACAQXRdH0wAAAAAckdVP0mIVDzS8Py8AcEUP3PbRr4nJt9ArNt4ugAAAAAAAOBAAABAQG1xHEwAAAAAuldsv781KT9ZcTw9DJP5PlREWMAStZbANnqlvQAAAAAAAEBBAACQQXylE0wAAAAAMCTXP1AFDD2v1z+9IhqtPnI1+b40hpZA65bvPQAAAAAAACBBAABgQSuiA0wAAAAAOyMUv8cNKj84y2Y7Q8WIP6TCn8B21ZPACAvGPgAAAAAAAOBAAABAQRTG7UsAAAAAxerAPoN5xL4nZm28/kO6PkFSnUCwvOxAD+yOvwAAAAAAAIA/AACgQR6f30sAAAAAFinMPo5nYj+M+Bw8B3yWP800u8ATIh5ASCchvgAAAAAAAOBAAABQQaKVp0sAAAAAzUUtPKPnez+SKY20YyijPyxJzMBx/xU9ixwosgAAAAAAAOBAAACIQQAAAAAAAAAA`,rt=new URL(`orbits.bin`,import.meta.url).href,G=86400,i=365.2425,a=i*G,o=(e,t=0)=>{if(!Number.isFinite(e))return{day:e,second:0};let n=Math.floor(e),r=t+(e-n)*G,i=Math.floor(r/G),a=r-i*G;return a>=86400?{day:n+i+1,second:0}:{day:n+i+0,second:a+0}},s=e=>e%4==0&&e%100!=0||e%400==0,c=[0,31,59,90,120,151,181,212,243,273,304,334],l=(e,t,n)=>c[t-1]+(s(e)&&t>2?1:0)+n-1,u=(e,t)=>t===12?31:l(e,t+1,1)-l(e,t,1),d=e=>{let t=e-1;return 365*t+Math.floor(t/4)-Math.floor(t/100)+Math.floor(t/400)-730119},f=(e,t=1,n=1,r=0)=>o(d(e)+l(e,t,n),r*3600),p=(e,t,n)=>{let r=+(t<3),[i,a]=[e+4800-r,t+12*r-3];return n+Math.floor((153*a+2)/5)+365*i+Math.floor(i/4)-32083-2451545},m=e=>{if(!Number.isFinite(e))return{day:e,second:0};let t=Math.floor(e);return o(d(t),Math.round((e-t)*(e=>s(e)?366:365)(t)*G*1e3)/1e3)},h=f(-13786998e3),g=(e,t)=>{let n=Math.trunc(t/G);return o(e.day+n,e.second+(t-n*G))},_=(e,t)=>{let n=t*i,r=Math.trunc(n);return o(e.day+r,e.second+(n-r)*G)},v={ka:1e3,kyr:1e3,ma:1e6,myr:1e6,ga:1e9,gyr:1e9},ee={s:1/a,second:1/a,seconds:1/a,min:60/a,minutes:60/a,h:3600/a,hours:3600/a,d:1/i,day:1/i,days:1/i,yr:1,year:1,years:1,...v},y=e=>{throw Error(`"${e}" is not a moment. Write a year (1754), a date (1754-07-10), "44 BC", "4568 Ma", "12 ka", "Bang + 380 kyr" or "4519 Ma + 16 hours".`)},te=e=>{if(typeof e==`number`)return e;let t=/^\s*([\d.,]+(?:e[+-]?\d+)?)\s*([a-z]+)\s*$/i.exec(e),n=t&&ee[t[2].toLowerCase()];if(!t||!n)throw Error(`"${e}" is not a stretch of time. Write "12 days", "300 years" or "20 Myr".`);return Number(t[1].replaceAll(`,`,``))*n},ne=e=>Number(e.replaceAll(`,`,``)),b=e=>[e,e],x=e=>[f(e),f(e+1)],re=/^(-?\d{1,6})-(\d{2})(?:-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}(?:\.\d+)?))?)?)?(\s*\(?julian\)?)?$/i,ie=e=>{if(typeof e==`number`)return Number.isInteger(e)?x(e):b(m(e));if(typeof e!=`string`)return b(`bang`in e?_(h,e.bang):e);let t=e.trim();if(/^the bang$|^bang$/i.test(t))return b(h);let n=/^bang\s*\+\s*(.+)$/i.exec(t);if(n)return b(_(h,te(n[1])));if(n=/^(.+?)\s+([+-])\s+([\d.,]+(?:e[+-]?\d+)?\s*[a-z]+)$/i.exec(t))return b(_(S(n[1]),te(n[3])*(n[2]===`-`?-1:1)));if(n=/^([\d.,]+(?:e[+-]?\d+)?)\s*(ka|ma|ga)$/i.exec(t))return b(f(Math.round(2e3-ne(n[1])*v[n[2].toLowerCase()])));if(n=/^([\d,]+)\s*(?:bc|bce)$/i.exec(t))return x(1-ne(n[1]));if(n=/^(?:ad\s*)?(-?\d{1,6})(?:\s*(?:ad|ce))?$/i.exec(t))return x(Number(n[1]));if(!(n=re.exec(t)))return y(e);let[r,i,a]=[Number(n[1]),Number(n[2]),n[3]?Number(n[3]):0];if(i<1||i>12)return y(e);if(n[7]){let t=i===2?r%4==0?29:28:u(r,i);if(!a||a>t)return y(e)}else if(a>u(r,i))return y(e);if(!a)return[f(r,i),i===12?f(r+1):f(r,i+1)];let s=n[7]?o(p(r,i,a)):f(r,i,a);return n[4]?b(o(s.day,Number(n[4])*3600+Number(n[5])*60+Number(n[6]??0))):[s,o(s.day+1)]},S=e=>ie(e)[0],e=0x219c7bf72246c0,t=0x6da012f95c9e88,oe={m:1,km:1e3,cm:.01,mm:.001,um:1e-6,µm:1e-6,μm:1e-6,nm:1e-9,pm:1e-12,fm:1e-15,planck:1616255e-41,au:0x22d4ba5a6c,ly:e,kly:e*1e3,mly:e*1e6,gly:e*1e9,pc:t,kpc:t*1e3,mpc:t*1e6,gpc:t*1e9},se=e=>{if(typeof e==`number`)return e;let t=/^\s*(-?[\d.,]+(?:e[+-]?\d+)?)\s*([a-zµμ]+)\s*$/i.exec(e),n=t&&(oe[t[2]]??oe[t[2].toLowerCase()]);if(!t||!n)throw Error(`"${e}" is not a length. Write metres, or "30 km", "1.5 au", "0.1 nm".`);return Number(t[1].replaceAll(`,`,``))*n},ce={f32x3:[Float32Array,3],s8x4:[Int8Array,4],f32x2:[Float32Array,2],u8x4:[Uint8Array,4],u16:[Uint16Array,3],u32:[Uint32Array,3]},le=`mesh`,w=8,ue=e=>{let t=(t,n)=>new TextDecoder().decode(new Uint8Array(e).subarray(t,n));if(t(0,4)!==le)throw Error(`This is not a .mesh file.`);let n=`This .mesh file is cut short.`;if(e.byteLength<w)throw Error(n);let r=w+new DataView(e).getUint32(4,!0),i=(e=>Math.ceil(e/4)*4)(r);if(i>e.byteLength)throw Error(n);let{middle:a,radius:o,grades:s}=JSON.parse(t(w,r));return{middle:a,radius:o,grades:s.map(({error:t,corners:r,faces:a,arrays:o})=>{let s=(t,r)=>{let[a,s]=o[t],[c,l]=ce[s];if(i+a+r*l*c.BYTES_PER_ELEMENT>e.byteLength)throw Error(n);return new c(e,i+a,r*l)};return{error:t,corners:r,faces:a,at:s(`at`,r),normal:s(`normal`,r),...o.uv&&{uv:s(`uv`,r)},...o.colour&&{colour:s(`colour`,r)},index:s(`index`,a)}}),rows:new Uint8Array(e,i)}},de=[1/6.4,1/64],et=Math.PI/180,T=Math.PI/180,tt=(e,t,n=0)=>{let r=t[0]*t[0],i=t[1]*t[1],a=1/Math.sqrt(r*(e[0]*e[0]+e[1]*e[1])+i*e[2]*e[2]);return[e[0]*(r*a+n),e[1]*(r*a+n),e[2]*(i*a+n)]},nt=(e,t)=>{let[n,r,i,a]=[Math.sin(e*T),Math.cos(e*T),Math.sin(t*T),Math.cos(t*T)];return[[-n,r,0],[-i*r,-i*n,a],[a*r,a*n,i]]},n=`// Where the small worlds are. Lengths are in au and times in years, so that a world at 1 au goes round once in 1.

const WORLDS = 24u;
const MEETS = 19u;
/// The pull of the Sun, in au and years.
const TAU: f32 = 6.283185307;
const PULL = 39.4784176;

/// The way of a world round the star. Angles are in turns.
struct Round {
  half: f32,
  out: f32,
  steep: f32,
  heavy: f32,
  node: f32,
  near: f32,
  /// How far round it is at the date.
  at: f32,
}

/// Cosine and sine of an angle in turns. A chip may give them with an error of a two-thousandth, which is a hundred times the
/// width of the Earth here. This is as exact as its numbers are.
fn circle(turns: f32) -> vec2f {
  let quarter = round(turns * 4.0);
  let x = (turns - quarter * 0.25) * TAU;
  let q = x * x;
  let s = x * (1.0 - q / 6.0 * (1.0 - q / 20.0 * (1.0 - q / 42.0 * (1.0 - q / 72.0))));
  let c = 1.0 - q * 0.5 * (1.0 - q / 12.0 * (1.0 - q / 30.0 * (1.0 - q / 56.0)));
  let k = i32(quarter) & 3;
  let one = select(vec2f(c, s), vec2f(-s, c), (k & 1) == 1);
  return select(one, -one, k >= 2);
}

/// What is left of a number when all whole ones are taken off. It goes through a whole number of steps, so that a chip that adds
/// in another order cannot mix the large part in again.
fn left_over(x: f32) -> f32 { return f32(u32(fract(x) * 16777216.0)) / 16777216.0; }

/// From one angle to another by the shorter way, in turns.
fn shorter(a: f32, b: f32) -> f32 { return fract(b - a + 0.5) - 0.5; }

/// The way of a world at the date, and how it is on average over the time around, by \`evened\`.
fn round_of(j: u32, evened: f32) -> Round {
  let a = (state.row * WORLDS + j) * 3u;
  let one = orbits(a);
  var two = orbits(a + WORLDS * 3u);
  let from_ = orbits(a + 1u);
  var to_ = orbits(a + 1u + WORLDS * 3u);
  let mean_a = orbits(a + 2u);
  var mean_b = orbits(a + 2u + WORLDS * 3u);
  if (two.w <= 0.0) { two = one; to_ = from_; mean_b = mean_a; }
  let shape = mix(mix(one.xyz, two.xyz, state.part), mix(mean_a.xyz, mean_b.xyz, state.part), evened);
  // whole turns, times a whole number of steps: what is over a turn falls away, and nothing is rounded
  let whole = f32((u32(from_.w) * state.steps) & 0xffffffu) / 16777216.0;
  let at = fract(from_.z + whole + from_.w * state.rest / 16777216.0 + (to_.z - from_.z) * state.part);
  return Round(
    shape.x, shape.y, shape.z, mix(one.w, two.w, state.part),
    from_.x + shorter(from_.x, to_.x) * state.part, from_.y + shorter(from_.y, to_.y) * state.part, at,
  );
}

/// Kepler's equation: how far round the middle of the ellipse, for an even count from the nearest point. Both in turns.
fn round_middle(mean: f32, out: f32) -> f32 {
  let m = fract(mean + 0.5) - 0.5;
  let less = out / TAU;
  var e = m + less * circle(m).y;
  for (var k = 0; k < 5; k++) {
    let c = circle(e);
    e -= (e - less * c.y - m) / (1.0 - out * c.x);
  }
  return e;
}

/// Where a world is so many turns after the date.
fn place_on(r: Round, after: f32) -> vec3f {
  let e = circle(round_middle(r.at - r.near + after, r.out));
  let p = r.half * vec2f(e.x - r.out, sqrt(1.0 - r.out * r.out) * e.y);
  let w = circle(r.near - r.node);
  let q = vec2f(w.x * p.x - w.y * p.y, w.y * p.x + w.x * p.y);
  let n = circle(r.node);
  let s = circle(r.steep / TAU);
  return vec3f(n.x * q.x - n.y * s.x * q.y, n.y * q.x + n.x * s.x * q.y, s.y * q.y);
}

/// How long it takes to go round once.
fn year_of(half: f32) -> f32 { return half * sqrt(half); }

/// 0 while a world can be followed on its way, and 1 when it goes round too quickly for that.
fn hurry(year: f32) -> f32 { return eased(0.4, 3.0, abs(now.pace) / year); }

/// 0 while the long axes stand still to the eye, and 1 when they turn too quickly to follow. They turn once in 50,000 years or so.
fn swaying() -> f32 { return eased(9.0, 11.0, log(max(abs(now.pace), 1.0))); }

/// Two worlds that met, and how many years ago. Less than 0 is still to come.
struct Meet { at: vec3f, heavy: f32, moved: vec3f, world: u32, ago: f32 }
fn meet_of(m: u32) -> Meet {
  let a = meets(m * 3u);
  let b = meets(m * 3u + 1u);
  let c = meets(m * 3u + 2u);
  // to the day beside a meeting, and to a few years when it is long ago or far off. The long times are taken from one another
  // as whole numbers, because a chip may add in another order than it is told to, and the days would be lost
  let ago = select(f32(i32(c.z) - i32(state.until)) + state.gone, -state.left, c.z == state.next);
  return Meet(a.xyz, a.w, b.xyz, u32(c.x), ago);
}

/// How bright a blow still is, 1 to 0. Rock stays molten for a few hundred years. When far more goes by in a second, the
/// blow stands for a moment all the same, so that no meeting is missed.
fn molten(ago: f32) -> f32 {
  return select(exp(-ago / max(300.0, 0.30 * abs(now.pace))), 0.0, ago < 0.0);
}

/// The colour of rock that cools down. It is far brighter than all else here, and an eye that takes it in sees it like this.
fn embers(glow: f32) -> vec3f {
  let hot = blackbody(mix(1300.0, 2100.0, glow));
  return hot / max(grey(hot), 1e-9) * mix(0.2, 1.1, glow);
}
`,it=(e,{ends:t,before:n})=>{let r=((e,t)=>e.day===t.day?t.second-e.second:(t.day-e.day)*G+(t.second-e.second))(e.when,S(t))/a,[i,o]=[0,n.length-1];for(;o-i>1;){let e=i+o>>1;n[e]>=r?i=e:o=e}let s=n[i]-n[i+1],c=Math.min(1,Math.max(0,(n[i]-r)/s)),l=c*s;return{row:i,part:c,gone:l,left:s-l,until:n[i],next:n[i+1]}},E=2**24,at={id:`small-worlds`,about:`Small worlds that go round a young star and run into one another, with the rubble that each blow throws out.`,draws:[`small-worlds`],asks:{},gives:{au:`f32`,row:`u32`,part:`f32`,steps:`u32`,rest:`f32`,gone:`f32`,left:`f32`,until:`f32`,next:`f32`,earth:`u32`},state:(e,t)=>{let n=t.record.body,r=it(e,n),i=Math.min(E-1,Math.floor(r.part*E));return{...r,au:t.radius/se(`1 au`),steps:i,rest:r.part*E-i,earth:n.earth}},tempo:`0.1 years`,lists:{orbits:{from:`orbits`,of:`vec4f`,count:15336},meets:{from:`meets`,of:`vec4f`,count:57}},parts:[{draw:`strokes`,on:{kept:1080},shader:n+`// The ways of the worlds, and of the rubble that was thrown out where two of them met.

const SWAYS = 7u;
const BITS = 48u;

fn path(bit: Bit, after: f32) -> Way {
  if (bit.index >= WORLDS * SWAYS) { return rubble(bit, after); }
  let j = bit.index / SWAYS;
  let q = bit.index % SWAYS;
  let sways = swaying();
  var r = round_of(j, sways);
  // a way that is all but round is drawn once
  let many = eased(0.002, 0.008, r.out * r.half) * sways;
  if (r.heavy <= 0.0 || (q > 0u && many <= 0.0)) { return Way(GONE, 0.0, vec3f(0.0)); }
  let turned = f32(q) / f32(SWAYS);
  r.near += turned;
  r.node += turned;
  let at = place_on(r, after / year_of(r.half));
  let far = length(at);
  let mine = j == state.earth;
  let stone = select(vec3f(0.95, 0.80, 0.60), vec3f(0.55, 1.0, 1.7), mine);
  let here = (0.40 + 0.75 * sqrt(r.heavy)) * mix(1.0, 0.24 + 0.22 * r.heavy, many) * select(1.0, many, q > 0u);
  return Way(at / state.au, here, stone * lamp.light * mix(1.3, 0.5, many) / max(far, 0.3));
}

/// Rock that was thrown out flies on by itself, each bit on an ellipse of its own. All of them come back to where they set
/// out from, so the ways of the rubble cross there.
struct Flight {
  half: f32,
  out: f32,
  near: vec3f,
  side: vec3f,
  /// Where it set out from, counted evenly from the nearest point, in turns.
  start: f32,
}

/// A bit of rubble is thrown out in some direction, about as fast as it takes to get away from the new world. \`half\` is 0
/// for one that never comes back, or flies so far out that it is left away.
fn flight_of(bit: Bit, m: Meet) -> Flight {
  let z = bit.chance.x * 2.0 - 1.0;
  let toward = vec3f(sqrt(max(1.0 - z * z, 0.0)) * circle(bit.chance.y), z);
  let speed = m.moved + toward * 2.36 * pow(m.heavy, 1.0 / 3.0) * (0.25 + bit.chance.z * bit.chance.z);
  let r = length(m.at);
  let half = 1.0 / (2.0 / r - dot(speed, speed) / PULL);
  let h = cross(m.at, speed);
  let lean = cross(speed, h) / PULL - m.at / r;
  let out = max(length(lean), 1e-4);
  let near = lean / out;
  let e = atan2(dot(m.at, speed) / sqrt(PULL * max(half, 1e-3)), 1.0 - r / half);
  return Flight(select(0.0, half, half > 0.0 && half < 3.2 && out < 0.66), out, near, cross(normalize(h), near), (e - out * sin(e)) / TAU);
}

fn rubble(bit: Bit, after: f32) -> Way {
  let m = meet_of((bit.index - WORLDS * SWAYS) / BITS);
  let left = lasts(m.ago);
  let f = flight_of(bit, m);
  if (left < 0.03 || f.half <= 0.0) { return Way(GONE, 0.0, vec3f(0.0)); }
  let year = year_of(f.half);
  // the rounds since it set out are taken off first, or a long time would eat up a short one
  let e = circle(round_middle(f.start + left_over(m.ago / year) + max(after, -m.ago) / year, f.out));
  let at = f.half * ((e.x - f.out) * f.near + sqrt(max(1.0 - f.out * f.out, 0.0)) * e.y * f.side);
  let glow = molten(m.ago);
  let here = (0.08 + 0.28 * bit.chance.z) * left * (0.5 + sqrt(m.heavy));
  return Way(at / state.au, here, mix(0.10 * lamp.light * vec3f(1.0, 0.8, 0.6), embers(glow), glow));
}

/// How much of the rubble is still there. The worlds sweep it up in some ten thousand years.
fn lasts(ago: f32) -> f32 { return select(exp(-ago / max(1.5e4, 0.45 * abs(now.pace))), 0.0, ago < 0.0); }

/// How many years long a stroke is. It grows into the whole way round when a world goes round too quickly to be followed.
fn stay(bit: Bit) -> f32 {
  if (bit.index >= WORLDS * SWAYS) {
    let m = meet_of((bit.index - WORLDS * SWAYS) / BITS);
    let year = year_of(max(flight_of(bit, m).half, 0.01));
    return clamp(max(0.5 * m.ago, 0.3 * abs(now.pace)), 0.02 * year, year);
  }
  let year = year_of(round_of(bit.index / SWAYS, swaying()).half);
  return year * mix(0.42, 1.0, hurry(year));
}
`},{draw:`sparks`,count:43,shader:n+`// The worlds themselves, as points. One that goes round too quickly to be seen is a ring, which its way shows.

fn spark(i: u32) -> Spark {
  if (i >= WORLDS) { return blow(i - WORLDS); }
  let r = round_of(i, 0.0);
  if (r.heavy <= 0.0) { return Spark(GONE, 0.0, vec3f(0.0)); }
  // a world that was just hit glows
  var hot = 0.0;
  for (var m = 0u; m < MEETS; m++) {
    let one = meet_of(m);
    if (one.world == i) { hot = max(hot, molten(one.ago)); }
  }
  let stone = select(vec3f(1.0, 0.86, 0.66), vec3f(1.0, 1.9, 3.0), i == state.earth);
  let light = mix(stone, embers(hot) * 8.0, hot);
  return shining(place_on(r, 0.0), r.heavy, light * (1.0 - hurry(year_of(r.half))));
}

/// Where two have just met, while the years run past too quickly to follow them.
fn blow(m: u32) -> Spark {
  let one = meet_of(m);
  let hot = molten(one.ago) * hurry(year_of(length(one.at)));
  if (hot <= 0.003) { return Spark(GONE, 0.0, vec3f(0.0)); }
  return shining(one.at, one.heavy, embers(hot) * 30.0 * hot * hot);
}

/// A world is far too small to be seen from here. So its light is that of a star which is as bright as the world is large.
fn shining(at: vec3f, heavy: f32, light: vec3f) -> Spark {
  let radius = 4.26e-5 * pow(heavy, 1.0 / 3.0);
  return Spark(at / state.au, radius / state.au, light * 3e6);
}
`}]},ot=e=>{let[t,n]=[Math.max(2,e),Math.max(3,e*2)],r=[],i=[],a=[];for(let e=0;e<=t;e++)for(let o=0;o<=n;o++){let[s,c]=[o/n*2*Math.PI,e/t*Math.PI];if(r.push(Math.sin(c)*Math.cos(s),Math.sin(c)*Math.sin(s),Math.cos(c)),i.push(o/n,e/t),o===n||e===t)continue;let l=e*(n+1)+o;e>0&&a.push(l,l+n+1,l+1),e<t-1&&a.push(l+1,l+n+1,l+n+2)}let o=Float32Array.from(r);return{at:o,normal:o,uv:Float32Array.from(i),faces:Uint32Array.from(a)}},st=(e,t)=>{let n=[],r=[],i=[],a=[];for(let o=0;o<=t;o++)for(let s=0;s<=e;s++){if(n.push(s/e,o/t,0),r.push(0,0,1),i.push(s/e,o/t),s===e||o===t)continue;let c=o*(e+1)+s;a.push(c,c+1,c+e+2,c,c+e+2,c+e+1)}return{at:Float32Array.from(n),normal:Float32Array.from(r),uv:Float32Array.from(i),faces:Uint32Array.from(a)}},D=({at:e,normal:t,uv:n,colour:r,faces:i})=>({at:e,index:e.length/3<=65535?Uint16Array.from(i):i,...t&&{normal:ut(t)},...n&&{uv:n},...r&&{colour:r}}),ct=async(e,t,n)=>{if(`ball`in e)return D(ot(e.ball));if(`sheet`in e)return D(st(...e.sheet));if(`make`in e)return D(e.make(t));if(`corners`in e)return e;if(`mesh`in e&&`file`in e.mesh)return ue(await n(e.mesh.file)).grades[0];throw Error(`The engine cannot draw this shape yet: ${Object.keys(e)[0]}.`)},O=async(e,t,n,r)=>{let i=await ct(t,n,r);if(`corners`in i&&!(`at`in i))return{count:i.corners,bytes:0,layout:lt({}),destroy:()=>void 0};let a=[],o=(t,n)=>{let r=e.createBuffer({size:Math.ceil(t.byteLength/4)*4,usage:n|GPUBufferUsage.COPY_DST,mappedAtCreation:!0});return new Uint8Array(r.getMappedRange()).set(new Uint8Array(t.buffer,t.byteOffset,t.byteLength)),r.unmap(),a.push(r),r},{at:s,normal:c,uv:l,colour:u,index:d}=i,{VERTEX:f,INDEX:p}=GPUBufferUsage;return{at:o(s,f),...c&&{normal:o(c,f)},...l&&{uv:o(l,f)},...u&&{colour:o(u,f)},index:o(d,p),count:d.length,wide:d instanceof Uint32Array,layout:lt(i),bytes:a.reduce((e,t)=>e+t.size,0),destroy:()=>{for(let e of a)e.destroy()}}},lt=({at:e,normal:t,uv:n,colour:r})=>{let i=t instanceof Int8Array;return[[`float32x3`,12,e],[i?`snorm8x4`:`snorm16x4`,i?4:8,t],[`float32x2`,8,n],[`unorm8x4`,4,r]].map(([e,t,n],r)=>({arrayStride:n?t:0,attributes:[{format:e,offset:0,shaderLocation:r}]}))},ut=e=>{let t=new Int16Array(e.length/3*4);for(let n=0;n<e.length/3;n++)for(let r=0;r<3;r++)t[n*4+r]=Math.round(e[n*3+r]*32767);return t},dt=`// Light, in the measure that everything here is told in: 1 is what comes back from white chalk in full sunlight at the
// distance of the Earth. In that measure no form ever has to think of pi.

const PI: f32 = 3.14159265359;

/// The light of something that glows because it is hot, in kelvin. The face of the Sun, at 5,772, is 46,239 and white.
/// Lava at 1,400 is as bright as a stone in the shade, and only shines at night.
fn blackbody(kelvin: f32) -> vec3f {
  // Planck's law at three wavelengths that come closest to what the eye makes of the whole: 627, 542 and 436 nanometres
  let reach = vec3f(22950.0, 26560.0, 33000.0);
  let sun = exp(reach / 5772.0) - 1.0;
  return 46239.0 * sun / (exp(min(reach / max(kelvin, 1.0), vec3f(80.0))) - 1.0);
}

/// How bright a colour looks.
fn grey(colour: vec3f) -> f32 {
  return dot(colour, vec3f(0.2126, 0.7152, 0.0722));
}

/// How much of the light that dust or mist throws about comes this way. \`turn\` is the cosine of the angle that it is
/// turned by, 1 for straight on. \`g\` is how much it goes forwards: 0 for all ways alike, 0.6 for dust, 0.85 for mist.
fn scatter(turn: f32, g: f32) -> f32 {
  let d = max(1.0 + g * g - 2.0 * g * turn, 1e-4);
  return 0.25 * (1.0 - g * g) / (d * sqrt(d));
}

/// The same for clear air, whose molecules throw light forwards and back alike.
fn scatter_air(turn: f32) -> f32 {
  return 0.1875 * (1.0 + turn * turn);
}

/// How much light a smooth face throws back. \`facing\` is the cosine of the angle to it, \`straight\` what it throws back
/// to someone right in front: 0.02 for water, 0.04 for most things, the colour itself for metal.
fn mirrored(facing: f32, straight: vec3f) -> vec3f {
  let m = 1.0 - clamp(facing, 0.0, 1.0);
  return straight + (1.0 - straight) * (m * m) * (m * m) * m;
}

/// Where a ray enters and leaves a ball round the middle. The second is less than the first when it misses.
fn through_ball(origin: vec3f, toward: vec3f, radius: f32) -> vec2f {
  // the nearest point is found first, which stays exact when the ball is far away
  let b = dot(origin, toward);
  let off = origin - b * toward;
  let h = radius * radius - dot(off, off);
  if (h < 0.0) { return vec2f(1.0, -1.0); }
  let r = sqrt(h);
  return vec2f(-b - r, -b + r);
}

/// The same for a box round the middle, given by half its sides.
fn through_box(origin: vec3f, toward: vec3f, half_sides: vec3f) -> vec2f {
  let inverse = 1.0 / select(toward, vec3f(1e-12), abs(toward) < vec3f(1e-12));
  let a = (-half_sides - origin) * inverse;
  let b = (half_sides - origin) * inverse;
  let near = min(a, b);
  let far = max(a, b);
  return vec2f(max(near.x, max(near.y, near.z)), min(far.x, min(far.y, far.z)));
}
`,en=`// Chance that is the same every time: the same place always gets the same numbers.
//
// Everything here can be asked for a number of pixels, \`pixel\`: how wide a pixel is, in the same measure as \`p\`. What
// is finer than that is left out, so nothing sparkles while the view moves.

/// Whole numbers, thoroughly mixed (pcg3d: Jarzynski and Olano, 2020).
fn mixed(p: vec3u) -> vec3u {
  var v = p * 1664525u + 1013904223u;
  v.x += v.y * v.z;
  v.y += v.z * v.x;
  v.z += v.x * v.y;
  v ^= v >> vec3u(16u);
  v.x += v.y * v.z;
  v.y += v.z * v.x;
  v.z += v.x * v.y;
  return v;
}

/// Three numbers from 0 to 1 for a cell of space.
fn random(cell: vec3i) -> vec3f {
  return vec3f(mixed(bitcast<vec3u>(cell)) >> vec3u(8u)) * (1.0 / 16777216.0);
}

/// Three numbers from 0 to 1 for the thing with this number.
fn random_of(i: u32, seed: u32) -> vec3f {
  return vec3f(mixed(vec3u(i, seed, 7919u)) >> vec3u(8u)) * (1.0 / 16777216.0);
}

fn lean(cell: vec3i, every: vec3i) -> vec3f {
  // whole rounds are taken off, so that the pattern repeats after \`every\` cells
  let c = cell - every * vec3i(floor(vec3f(cell) / vec3f(every)));
  return random(c) * 2.0 - 1.0;
}

/// Soft bumps, one to each 1 of \`p\`. The slope is in xyz, and the height from -1 to 1 in w. Repeats after \`every\`.
fn bumps(p: vec3f, every: vec3i) -> vec4f {
  let cell = vec3i(floor(p));
  let f = p - floor(p);
  let u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  let du = 30.0 * f * f * (f * (f - 2.0) + 1.0);
  let ga = lean(cell, every);
  let gb = lean(cell + vec3i(1, 0, 0), every);
  let gc = lean(cell + vec3i(0, 1, 0), every);
  let gd = lean(cell + vec3i(1, 1, 0), every);
  let ge = lean(cell + vec3i(0, 0, 1), every);
  let gf = lean(cell + vec3i(1, 0, 1), every);
  let gg = lean(cell + vec3i(0, 1, 1), every);
  let gh = lean(cell + vec3i(1, 1, 1), every);
  let va = dot(ga, f);
  let vb = dot(gb, f - vec3f(1.0, 0.0, 0.0));
  let vc = dot(gc, f - vec3f(0.0, 1.0, 0.0));
  let vd = dot(gd, f - vec3f(1.0, 1.0, 0.0));
  let ve = dot(ge, f - vec3f(0.0, 0.0, 1.0));
  let vf = dot(gf, f - vec3f(1.0, 0.0, 1.0));
  let vg = dot(gg, f - vec3f(0.0, 1.0, 1.0));
  let vh = dot(gh, f - vec3f(1.0, 1.0, 1.0));
  let k1 = vb - va;
  let k2 = vc - va;
  let k3 = ve - va;
  let k4 = va - vb - vc + vd;
  let k5 = va - vc - ve + vg;
  let k6 = va - vb - ve + vf;
  let k7 = -va + vb + vc - vd + ve - vf - vg + vh;
  let height = va + u.x * k1 + u.y * k2 + u.z * k3 + u.x * u.y * k4 + u.y * u.z * k5 + u.z * u.x * k6
    + u.x * u.y * u.z * k7;
  let slope = ga + u.x * (gb - ga) + u.y * (gc - ga) + u.z * (ge - ga) + u.x * u.y * (ga - gb - gc + gd)
    + u.y * u.z * (ga - gc - ge + gg) + u.z * u.x * (ga - gb - ge + gf)
    + u.x * u.y * u.z * (-ga + gb + gc - gd + ge - gf - gg + gh)
    + du * (vec3f(k1, k2, k3) + u.yzx * vec3f(k4, k5, k6) + u.zxy * vec3f(k6, k4, k5) + u.yzx * u.zxy * k7);
  return vec4f(slope, height);
}

const FAR_ROUND: vec3i = vec3i(1048576);

/// Soft bumps, one to each 1 of \`p\`, from -1 to 1 and 0 on average.
fn noise(p: vec3f) -> f32 {
  return bumps(p, FAR_ROUND).w;
}

/// How much of the bumps of this size to show, when a pixel is so wide. 1 when they are large, 0 when they are lost.
fn seen_at(size: f32, pixel: f32) -> f32 {
  return clamp(size / max(pixel, 1e-30) * 0.5 - 0.5, 0.0, 1.0);
}

// each size is turned against the one before it, so that the cells do not line up
const TWIST: mat3x3f = mat3x3f(0.0, 1.6, 1.2, -1.6, 0.72, -0.96, -1.2, -0.96, 1.28);

/// Bumps of every size, each half as high as the one twice as large. Mostly from -0.5 to 0.5, and 0 on average.
fn fbm(p: vec3f, pixel: f32) -> f32 {
  var q = p;
  var w = pixel;
  var high = 0.5;
  var sum = 0.0;
  for (var i = 0; i < 14; i++) {
    let much = seen_at(1.0, w);
    if (much <= 0.0) { break; }
    sum += high * much * noise(q);
    q = TWIST * q + 17.3;
    w *= 2.0;
    high *= 0.5;
  }
  return sum;
}

/// Sharp crests with smooth valleys between them, as mountains have. 0 to about 1.
fn ridges(p: vec3f, pixel: f32) -> f32 {
  var q = p;
  var w = pixel;
  var high = 0.55;
  var last = 1.0;
  var sum = 0.0;
  for (var i = 0; i < 14; i++) {
    let much = seen_at(1.0, w);
    if (much <= 0.0) { break; }
    let r = 1.0 - abs(noise(q)) * 1.7;
    let crest = max(r, 0.0) * max(r, 0.0);
    // there is fine detail on the crests, and little in the valleys
    sum += high * mix(0.35, crest, much) * last;
    last = clamp(crest * 1.6, 0.0, 1.0);
    q = TWIST * q + 11.9;
    w *= 2.0;
    high *= 0.5;
  }
  return sum;
}

struct Cells {
  /// How far it is to the nearest point, and to the second nearest.
  near: f32,
  next: f32,
  /// The way to the nearest point.
  toward: vec3f,
  /// Three numbers that belong to the nearest point.
  own: vec3f,
}

/// Points strewn through space, one to each 1 of \`p\`. For pebbles, cracks, craters, foam and stars.
fn cells(p: vec3f) -> Cells {
  let at = floor(p);
  let f = p - at;
  var found = Cells(9.0, 9.0, vec3f(0.0), vec3f(0.0));
  for (var z = -1; z <= 1; z++) {
    for (var y = -1; y <= 1; y++) {
      for (var x = -1; x <= 1; x++) {
        let step = vec3i(x, y, z);
        let own = random(vec3i(at) + step);
        let toward = vec3f(step) + own - f;
        let d = dot(toward, toward);
        if (d < found.near) {
          found.next = found.near;
          found.near = d;
          found.toward = toward;
          found.own = own;
        } else if (d < found.next) {
          found.next = d;
        }
      }
    }
  }
  found.near = sqrt(found.near);
  found.next = sqrt(found.next);
  found.own = fract(found.own * 71.13 + found.own.yzx * 37.71);
  return found;
}

/// A flow that neither gathers nor thins out, for moving gas and smoke along.
fn swirl(p: vec3f) -> vec3f {
  return cross(bumps(p, FAR_ROUND).xyz, bumps(p + vec3f(31.4, 47.2, -12.7), FAR_ROUND).xyz);
}

/// Bumps on the ground, so many metres across. They fit together all round the globe, at every zoom. The size is taken
/// to the nearest 1, 2, 4 and so on up to 4,096. The slope is for each metre, in the axes of the globe.
fn ground_bumps(at: Ground, size: f32) -> vec4f {
  let s = exp2(clamp(round(log2(size)), -6.0, 12.0));
  let n = bumps(at.metres / s, vec3i(i32(8192.0 / s)));
  return vec4f(n.xyz / s, n.w) * seen_at(s, at.step);
}
`,k=`// What the shader of every form can use. The engine puts this in front of it, and fills in the values.
//
// A form works in its own space. Its middle is the place of the thing, and 1 is its radius, or a metre if the form
// says so. The axes are those of its frame; on a globe x is east, y is north and z is up. The eye and the lamp are
// given in that space too, so a form never has to know where in the universe it is.
//
// Light is linear, in the colours of Rec. 709. The light of today's Sun at the distance of the Earth, falling straight
// on a surface, is 1, and so is what comes back from white chalk there. Glow is told in that measure too. Give true
// values, however bright. Exposure and tone come after, and are not yours to set.

/// There is no date in here, because a chip cannot tell the days of a year apart, let alone the seconds. Work out in
/// \`state\` whatever follows from the date, or read \`entry.since\` and \`entry.until\`.
struct Now {
  /// Years that go by in a second. 0 while time is held still.
  pace: f32,
  /// Years that this one picture covers, and 0 while time is held still. Show the average of whatever is faster.
  shutter: f32,
  /// Beats, for what moves all the time and has no true place, such as waves and swirl. They come from the date, and stop
  /// when it does. After 4,096 they start again, so let every movement repeat in a power of two.
  beat: f32,
  /// How many seconds of the date one beat stands for.
  stands: f32,
  /// The width of the view, in metres, at the distance of this thing.
  across: f32,
  /// How much of the thing is there, 0 to 1, while it comes into view or leaves it. The engine sees to the fading.
  here: f32,
  /// How many pixels across it is on the screen.
  size: f32,
}

/// Who looks. In space the lines of sight meet in the eye. Near the ground there is one angle for everything, and they run
/// side by side, as if the eye were endlessly far away. \`to_eye(p)\` and \`pixel_at(p)\` are right in both.
struct Eye {
  /// Where it is. Of no use when the lines of sight run side by side.
  at: vec3f,
  /// How wide a pixel is: at distance 1, or everywhere when they run side by side.
  pixel: f32,
  /// The way it looks.
  toward: vec3f,
  /// Metres in 1 of this space.
  unit: f32,
  /// What is up on the screen.
  up: vec3f,
  /// 1 when the lines of sight run side by side, and 0 when they meet in the eye.
  parallel: f32,
}

/// The star that lights this place.
struct Lamp {
  at: vec3f,
  /// Its own radius.
  radius: f32,
  /// The way to it from the middle of the thing.
  toward: vec3f,
  /// Half the angle it takes up in the sky, in radians, seen from the middle of the thing.
  wide: f32,
  /// What arrives at the middle of the thing, falling straight on it. Where the lamp stands inside the thing, as a star
  /// does in its own disc of dust, it is what arrives at a distance of 1 from the lamp.
  light: vec3f,
}

/// A corner of a shape, before \`place\` moves it.
struct Vertex {
  at: vec3f,
  normal: vec3f,
  uv: vec2f,
  colour: vec4f,
  /// Its number.
  index: u32,
}

/// A spot on a solid, that a pixel sees.
struct Point {
  at: vec3f,
  /// Where it was before \`place\` moved it. The grain of a stone starts here, so that it falls with the stone.
  rest: vec3f,
  normal: vec3f,
  uv: vec2f,
  colour: vec4f,
  /// The way to the eye.
  toward: vec3f,
  /// How wide a pixel is here. Leave out what is finer.
  pixel: f32,
  /// Whether its front is seen.
  front: bool,
}

/// What a spot is made of, and how a pen would go over it.
struct Surface {
  /// How much of each colour it sends back, 0 to 1.
  colour: vec3f,
  normal: vec3f,
  /// 0 is a mirror, 1 is chalk.
  rough: f32,
  /// 1 for bare metal, and 0 for everything else.
  metal: f32,
  /// Light of its own.
  glow: vec3f,
  /// What comes through from the other side, as in a leaf.
  through: vec3f,
  /// How open it is to the sky, 0 to 1, where it knows better than the engine can see.
  open: f32,
  /// Less than a half is cut away, for parts that say \`cut\`.
  cover: f32,
  /// How far it stands out towards the eye from the shape that it is drawn on, in 1 of this space. For parts that say
  /// \`deep\`, such as a picture of a tree on a card.
  deep: f32,
  /// How far it has come to be, 0 to 1. What comes to be is drawn as lines first, and its colour comes after.
  made: f32,
  /// Where the lines of the pen run: along all spots at which this number is the same. It is told in metres, and lines that
  /// follow one another are always as far apart on the screen. Height above the ground gives level lines, as on a map.
  /// The second number is for the lines that cross the first ones in deep shade. It may come from data, and it may change
  /// with the date. Leave it at \`BY_HEIGHT\` for level lines.
  rule: vec2f,
  /// With which hand it is drawn: \`STONE\`, \`LEAVES\`, \`WATER\`, \`GAS\` or \`BARE\`.
  hand: u32,
  /// Which part of the thing it is, for things that are made of parts, such as the stones of a wall. The pen draws a fine
  /// line where two parts meet, for as long as they are large enough on the screen. Any number will do.
  part: u32,
}

/// The lines run level, at one height above the ground each, or round a thing in space.
const BY_HEIGHT = vec2f(1e30, 1e30);

/// Ruled lines, closer and broader in the shade. For everything that is hard: rock, walls, skin, wood.
const STONE = 0u;
/// Flat colour with single leaves picked out.
const LEAVES = 1u;
/// Broken rows that run across the wind.
const WATER = 2u;
/// Long soft strokes.
const GAS = 3u;
/// Colour and an outline, and no lines on its face.
const BARE = 4u;

/// A short stretch of a line of sight, inside something that light goes through.
struct Stretch {
  /// Its middle.
  at: vec3f,
  /// How long it is. Give the mean over all of it. So a sheet that is thinner than the stretch still counts in full.
  long: f32,
  /// The way it goes, away from the eye.
  toward: vec3f,
  /// How wide a pixel is here. Leave out what is finer.
  wide: f32,
}

/// What gas, dust, cloud or fire does to light, for each 1 of this space that the light goes through it.
struct Medium {
  /// How much it takes away of each colour. After a way of 1, exp(-takes) is left.
  takes: vec3f,
  /// How much light it sends to the eye: its own, and what it throws this way of the light that falls on it.
  gives: vec3f,
}

/// What was seen along a line of sight.
struct Glow {
  /// The light that came from it.
  light: vec3f,
  /// How much of what is behind still comes through, 0 to 1.
  through: vec3f,
  /// How far along most of it was. This keeps the picture sharp while the view moves.
  depth: f32,
}

/// A spot on the face of a globe.
struct Ground {
  /// Straight up, in the axes of the globe.
  up: vec3f,
  /// In degrees.
  lon: f32,
  lat: f32,
  /// Metres from the middle of the globe, less a whole number of 8,192 metres. The same spot always gets the same
  /// numbers, and they are exact enough for a grain of sand. Noise for anything smaller than a hill starts here.
  metres: vec3f,
  /// How many metres apart the spots are that are being asked for. Leave out what is finer.
  step: f32,
  /// For \`ground\` and \`layer\`: the height that was found, in metres, and the slope as a normal in the axes of the globe.
  height: f32,
  normal: vec3f,
}

/// What is seen through something clear, before the clear thing itself is added.
struct Behind {
  /// The light that comes from there.
  light: vec3f,
  /// How far the light went through the clear thing, from there to here, in 1 of this space. On a globe, in metres.
  far: f32,
}

/// A point of light.
struct Spark {
  at: vec3f,
  /// Its radius. It may be far smaller than a pixel: it then gives as much light as it should and no more.
  radius: f32,
  /// The light that leaves its face.
  light: vec3f,
}

/// A spot on a fine line.
struct Thread {
  at: vec3f,
  /// Pixels.
  wide: f32,
  colour: vec3f,
  /// 0 to 1.
  cover: f32,
}

/// A bit of stuff whose path is drawn as one stroke of the pen.
struct Bit {
  /// Its number. For bits that were kept, its place in the list.
  index: u32,
  /// For bits that are sown on a sheet: where, 0 to 1 across the flow and along it.
  at: vec2f,
  /// Which size of stroke it belongs to. 0 is the largest, and each next one is half as large.
  level: u32,
  /// Three numbers of its own, 0 to 1.
  chance: vec3f,
}

/// Where a bit of stuff is.
struct Way {
  at: vec3f,
  /// How much of it is there, 0 to 1.
  here: f32,
  /// The light that it sends to the eye: its own, and what it throws back. A bit of gas or dust that lies in a volume leaves
  /// this at 0, and its stroke takes the light of what is there.
  light: vec3f,
}

/// The event, who looks, and what lights the thing. The engine sets them before it calls a form.
var<private> now: Now;
var<private> eye: Eye;
var<private> lamp: Lamp;

// It also sets:
//
//   state  the numbers of the form, as \`gives\` names them
//   entry  for a crowd: \`since\` and \`until\` in years from now (since is less than 0 for what is there already), \`here\` for
//          how much of this picture's time it was there, \`key\`, and the columns that the form reads
//
// And these functions:
//
//   sunlight(p: vec3f) -> vec3f   the light of the lamp that arrives at a point of this space, with air and with the
//                                 shadow of other things. Close to the lamp it grows with the square of the distance.
//                                 The shadow that gas throws on itself is for the form to work out
//   skylight(n: vec3f) -> vec3f   the light of everything else, falling on a surface that faces n
//
// And this one, in \`seen\` only:
//
//   look_behind(toward: vec3f, far: f32) -> Behind   what is seen along a ray that goes on that way so far, for light
//                                                    that is bent on its way in
//
// More that can be used is in the files beside this one: \`time.wgsl\`, \`noise.wgsl\` and \`light.wgsl\`.

/// The way from a point to the eye, of length 1.
fn to_eye(p: vec3f) -> vec3f {
  return select(normalize(eye.at - p), -eye.toward, eye.parallel > 0.5);
}

/// How wide a pixel is at a point.
fn pixel_at(p: vec3f) -> f32 {
  return select(eye.pixel * distance(eye.at, p), eye.pixel, eye.parallel > 0.5);
}

/// A plain surface to start from.
fn plain(colour: vec3f, normal: vec3f) -> Surface {
  return Surface(
    colour, normal, 0.8, 0.0, vec3f(0.0), vec3f(0.0), 1.0, 1.0, 0.0, 1.0, BY_HEIGHT, STONE, 0u,
  );
}

/// What \`place\` gives for a corner of something that is not there. A shape is left out where all its corners are gone.
const GONE = vec3f(1e30);

/// Nothing there: light goes through as if it were not there.
fn nothing() -> Medium {
  return Medium(vec3f(0.0), vec3f(0.0));
}

/// Nothing seen up to a distance: all of what is behind comes through.
fn unseen(far: f32) -> Glow {
  return Glow(vec3f(0.0), vec3f(1.0), far);
}

/// What a stretch of a medium looks like: what it sends to the eye, and what it lets through.
fn through_medium(m: Medium, long: f32) -> Glow {
  let lost = m.takes * long;
  let left = exp(-lost);
  // where next to nothing is taken, the light of the whole stretch comes through
  let kept = select((1.0 - left) / max(m.takes, vec3f(1e-30)), long * (1.0 - 0.5 * lost), lost < vec3f(1e-3));
  return Glow(m.gives * kept, left, 0.5 * long);
}

/// Something near, seen in front of something far. It may be done in any grouping, but never in another order.
fn before(near: Glow, far: Glow) -> Glow {
  let through = near.through * far.through;
  // each counts for the distance by as much as it hides
  let open = dot(near.through, vec3f(1.0 / 3.0));
  let first = 1.0 - open;
  let second = open - dot(through, vec3f(1.0 / 3.0));
  let all = first + second;
  let depth = select(far.depth, (near.depth * first + far.depth * second) / max(all, 1e-9), all > 1e-9);
  return Glow(near.light + near.through * far.light, through, depth);
}

/// A soft step from 0 at \`from\` to 1 at \`to\`. It may also run downwards, which \`smoothstep\` may not.
fn eased(from_: f32, to_: f32, x: f32) -> f32 {
  let t = clamp((x - from_) / (to_ - from_), 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
}
`,A=`// Movement that a person can watch, whatever the pace. See \`beat.ts\`, which has the same for the processor.

const YEAR: f32 = 31556952.0;

/// How fast to show something that goes round once in \`period\` years, in rounds for each beat. What goes round once in
/// \`quickest\` years is shown no quicker than about once in eight beats, and all the rest is slowed as much as that. So
/// the inside of a disc still goes round quicker than its edge.
fn rounds(period: f32, quickest: f32) -> f32 {
  let real = now.stands / (period * YEAR);
  return real / max(1.0, 8.0 * now.stands / (quickest * YEAR));
}

/// Gas that goes round, quicker inside than outside, would be wound up without end. So it is shown as two patterns.
/// Each is carried along for a while, fades, and starts again with another one.
struct Flow {
  /// How many beats to carry each pattern along. Less than 0 in the first half of its life.
  first: f32,
  second: f32,
  /// How much of the second to show, 0 to 1.
  mix: f32,
  /// Numbers that change with each new start, to add to the place where the pattern is read.
  first_seed: f32,
  second_seed: f32,
}

/// Two patterns that each last \`every\` beats. Let it be a power of two, up to 4,096.
fn flowing(every: f32) -> Flow {
  let a = now.beat / every;
  let b = a + 0.5;
  // from one round of beats to the next, the seeds have to agree
  let all = 4096.0 / every;
  return Flow(
    (fract(a) - 0.5) * every,
    (fract(b) - 0.5) * every,
    abs(2.0 * fract(a) - 1.0),
    fract((floor(a) % all) * 0.754877) * 64.0,
    fract((floor(b) % all) * 0.569840 + 0.5) * 64.0,
  );
}

/// Turned about z, by so many rounds.
fn turned(p: vec3f, round: f32) -> vec3f {
  let a = fract(round) * 6.283185307;
  let c = cos(a);
  let s = sin(a);
  return vec3f(c * p.x - s * p.y, s * p.x + c * p.y, p.z);
}
`,tn=`// Light and ink. This goes once over the whole picture, after everything in it has been laid down. It works out the light
// as it is in nature, lays the colour as a wash in a few flat steps, and lets the pen leave its ink where it is dark. On
// the dark page of the night and of space it is the other way round, and the lines are bright.

@group(1) @binding(0) var l_colour: texture_2d<f32>;
@group(1) @binding(1) var l_face: texture_2d<f32>;
@group(1) @binding(2) var l_ink: texture_2d<f32>;
@group(1) @binding(3) var l_what: texture_2d<u32>;
@group(1) @binding(4) var l_depth: texture_depth_2d;
@group(1) @binding(5) var shades: texture_depth_2d_array;
@group(1) @binding(6) var in_shade: sampler_comparison;

const PAPER = vec3f(0.972, 0.948, 0.892);
const NIGHT = vec3f(0.032, 0.038, 0.070);
const INK = vec3f(0.070, 0.066, 0.135);
const CHALK = vec3f(1.0, 0.930, 0.780);

@vertex fn whole(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  return vec4f(f32(i & 1u) * 4.0 - 1.0, f32(i >> 1u) * 4.0 - 1.0, 0.0, 1.0);
}

/// Brings any brightness into what a screen can show, and keeps the colours true. AgX by Troy Sobotka, with the curve
/// fitted by Benjamin Wrensch, and a little more contrast.
fn shown(c: vec3f) -> vec3f {
  let into_ = mat3x3f(0.842479062, 0.042328242, 0.042375655, 0.0784336, 0.878468636, 0.0784336, 0.079223745, 0.079166127, 0.879142974);
  let back = mat3x3f(1.196879005, -0.052896852, -0.052971636, -0.098020881, 1.15190313, -0.09804345, -0.099029744, -0.098961177, 1.151073673);
  let x = clamp((log2(max(into_ * c, vec3f(1e-10))) + 12.47393) / 16.5, vec3f(0.0), vec3f(1.0));
  let x2 = x * x;
  let x4 = x2 * x2;
  var v = 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232;
  v = pow(max(v, vec3f(0.0)), vec3f(1.22));
  v = mix(vec3f(grey(v)), v, 1.18);
  return max(back * v, vec3f(0.0));
}

/// A smooth run of tones, laid as a few flat washes with soft edges.
fn washes(t: f32, many: f32) -> f32 {
  let f = t * many;
  let i = floor(f);
  return (i + smoothstep(0.30, 0.70, f - i)) / many;
}

/// How much of the lamp is seen past other things, 0 to 1.
fn past_things(p: vec3f, n: vec3f) -> f32 {
  let s = room.shade[0] * vec4f(p + n * room.dot_.x * 1.5, 1.0);
  let uv = s.xy * vec2f(0.5, -0.5) + 0.5;
  if (any(abs(s.xy) > vec2f(1.0))) { return 1.0; }
  let one = 1.0 / f32(textureDimensions(shades).x);
  var lit = 0.0;
  for (var i = 0; i < 9; i++) {
    let o = vec2f(f32(i % 3) - 1.0, f32(i / 3) - 1.0) * one * 1.1;
    lit += textureSampleCompareLevel(shades, in_shade, uv + o, 0, s.z);
  }
  return lit / 9.0;
}

/// How much of the sky is seen, roughly: what lies under a roof or between walls sees less of it. It asks how much of a
/// round patch above is covered, in the picture that is taken from straight above.
fn under_sky(p: vec3f, n: vec3f, px: vec2f) -> f32 {
  let s = room.shade[1] * vec4f(p + n * room.dot_.y * 2.0, 1.0);
  let uv = s.xy * vec2f(0.5, -0.5) + 0.5;
  if (any(abs(s.xy) > vec2f(1.0))) { return 1.0; }
  // some way out from the face, where its sky begins
  let out_ = (room.shade[1] * vec4f(n * room.reach.y, 0.0)).xy * vec2f(0.5, -0.5) * 0.6;
  let wide = abs(room.shade[1][0][0]) * room.reach.y * 0.5;
  var open = 0.0;
  for (var i = 0; i < 12; i++) {
    let a = f32(i) * 2.39996;
    let r = sqrt((f32(i) + 0.5) / 12.0);
    open += textureSampleCompareLevel(shades, in_shade, uv + out_ + vec2f(cos(a), sin(a)) * r * wide, 1, s.z);
  }
  return open / 12.0;
}

/// The outline. It is broad where the next thing lies far behind, and fine where a face only turns away or where two parts
/// of one thing meet.
fn outline(px: vec2i, p: vec3f, n: vec3f, what: u32, shiver: vec2f) -> f32 {
  let wide = width_at(p);
  let k = room.fine;
  let flat_ = dot(p, n);
  let deep = dot(p, room.toward);
  let most = vec2i(room.size) - 1;
  let own = number_of(what);
  var rim = 0.0;
  for (var i = 0; i < 4; i++) {
    let d = array(vec2f(1.0, 0.0), vec2f(0.0, 1.0), vec2f(-1.0, 0.0), vec2f(0.0, -1.0))[i];
    // what lies right beside this spot
    let q = clamp(px + vec2i(d), vec2i(0), most);
    let z = textureLoad(l_depth, q, 0);
    if (z <= 0.0) { rim = 1.0; continue; }
    let r = place_of(vec2f(q) + 0.5, z);
    // how far behind it lies, and how far from the plane of this face, in pixels
    let behind = (dot(r, room.toward) - deep) / wide;
    if (behind > 0.0) { rim = max(rim, eased(4.0, 12.0, abs(dot(r, n) - flat_) / wide + behind * 0.2)); }
    let m = unfolded(textureLoad(l_face, q, 0).xy);
    rim = max(rim, eased(0.75, 0.25, dot(n, m)) * 0.7);
    // the line between two parts lies on one side of it only, and gives way where the parts get narrow
    let other = number_of(textureLoad(l_what, q, 0).r);
    if (i < 2 && other != own) {
      let back = number_of(textureLoad(l_what, clamp(px - vec2i(d * 3.0 * k), vec2i(0), most), 0).r);
      let on = number_of(textureLoad(l_what, clamp(q + vec2i(d * 3.0 * k), vec2i(0), most), 0).r);
      rim = max(rim, 0.85 - 0.35 * f32(back != own) - 0.35 * f32(on != other));
    }
    // what lies a little farther off, for the broad outline of a whole thing
    let far_ = clamp(px + vec2i(round(d * 2.1 * k + shiver * k)), vec2i(0), most);
    let y = textureLoad(l_depth, far_, 0);
    if (y <= 0.0) { rim = 1.0; continue; }
    rim = max(rim, eased(40.0, 130.0, (dot(place_of(vec2f(far_) + 0.5, y), room.toward) - deep) / wide));
  }
  return rim;
}

@fragment fn ink(@builtin(position) at: vec4f) -> @location(0) vec4f {
  let px = vec2i(at.xy);
  let z = textureLoad(l_depth, px, 0);
  let q = at.xy / room.fine;
  let tooth = noise(vec3f(q * 0.42, 1.0));
  if (z <= 0.0) {
    return vec4f(mix(PAPER + 0.016 * tooth, NIGHT + 0.006 * tooth, room.night), 1.0);
  }
  let colour = textureLoad(l_colour, px, 0);
  let n = unfolded(textureLoad(l_face, px, 0).xy);
  let pen_ = textureLoad(l_ink, px, 0);
  let what = textureLoad(l_what, px, 0).r;
  let hand = hand_of(what);
  let p = place_of(at.xy, z);

  // light, as it is in nature
  let turned_ = dot(n, room.sun);
  var lit = pen_.a;
  if (turned_ > 0.0 && grey(room.sunlight) > 1e-6) { lit *= past_things(p, n); }
  let open = colour.a * under_sky(p, n, at.xy);
  let level = room.sunlight * max(room.sun.z, 0.0) + room.sky;
  let from_sky = room.sky * (0.62 + 0.38 * n.z) * open;
  // the ground about sends some of it back up
  let from_ground = level * vec3f(0.30, 0.27, 0.22) * (0.5 - 0.5 * n.z) * (0.35 + 0.65 * open);
  let through_ = through_of(what);
  let light = room.sunlight * lit * max(turned_, 0.0) + from_sky + from_ground
    + room.sunlight * lit * max(-turned_, 0.0) * through_;

  let glows = (what & LIT) != 0u;
  let all = select(colour.rgb * light, light_out(colour), glows);
  // on the dark page light is drawn together, one stop for about every three, so that a dark rock beside a melted one is seen
  let c = shown(all * pow(max(grey(all), 1e-12), -0.36 * room.night) * room.exposure);
  let tone = grey(c);
  let blot = pen_.g * 2.0 - 1.0;
  let laid = pen_.b;

  // the wash
  let night = room.night;
  var step_ = mix(tone, washes(clamp(tone + 0.045 * blot, 0.0, 1.0), 5.0), 0.65);
  var hue = max(mix(vec3f(1.0), c / max(tone, 0.02), 1.30), vec3f(0.0));

  // the lines: by day they are thicker where it is darker, and on the dark page where it is brighter
  let much = mix(0.80 * eased(0.70, 0.06, tone), eased(0.02, 0.75, tone), night);
  // from no ink to all of it takes one pixel
  let quick = 0.36 * APART * room.fine;
  let one = clamp((much - pen_.r) * quick + 0.5, 0.0, 1.0) * clamp(much * quick * 4.0 / room.fine, 0.0, 1.0);
  let shiver = vec2f(blot, fract(pen_.g * 7.0) - 0.5) * 0.7;
  let rim = outline(px, p, n, what, shiver);
  let line = max(select(one, 0.0, pen_.r >= 0.999), rim * mix(1.0, 0.75, night));

  hue = mix(vec3f(1.0), hue, laid);
  step_ = mix(select(0.92, 0.10, night > 0.5), step_, laid);

  // by day
  let bright = eased(0.55, 0.95, tone);
  let deep = mix(0.40, 1.0, eased(0.0, 0.86, step_));
  let cool = mix(vec3f(0.74, 0.80, 1.10), vec3f(1.02, 0.995, 0.95), eased(0.15, 0.60, step_));
  let strong = clamp((0.92 + 0.16 * blot) * mix(1.0, 0.55, bright), 0.0, 1.1);
  var day = PAPER * mix(vec3f(1.0), hue, strong) * deep * cool + 0.016 * tooth;
  let nib = mix(INK, INK * 0.6 + 0.16 * hue * vec3f(0.9, 0.55, 0.45), 0.55);
  day = mix(day, nib, clamp(line, 0.0, 1.0) * 0.94);

  // on the dark page
  let shine = clamp(hue, vec3f(0.0), vec3f(2.2));
  // what glows is painted at full strength, and what is only lit leaves room for the lines
  var dark = NIGHT + shine * step_ * select(vec3f(0.58, 0.58, 0.62), vec3f(1.12), glows) + 0.006 * tooth;
  dark = mix(dark, mix(CHALK, shine, 0.45) * (0.42 + tone), clamp(line, 0.0, 1.0) * 0.9 * eased(0.0, 0.10, tone + 0.03));

  return vec4f(mix(day, dark, night), 1.0);
}
`,nn=`// What the pen has to know of every pixel. Everything that is drawn is first laid down here, whether it comes from a model
// or from a picture that was made beforehand. Light and ink are added once, over all of it.

struct Layers {
  /// The colour without any light, and how open the spot is to the sky.
  @location(0) colour: vec4f,
  /// Which way it faces.
  @location(1) face: vec2f,
  /// How dark it has to be before the pen leaves ink here, how uneven the wash is, how much colour is laid down already,
  /// and how much of the Sun reaches it past what is not in the picture of the shade.
  @location(2) ink: vec4f,
  /// What it is: see \`named\`.
  @location(3) what: u32,
}

/// The number of the thing and of its part, the hand that draws it, how rough it is, how much light comes through it, and
/// whether it is its own shade already.
fn named(number: u32, part: u32, hand: u32, rough: f32, through: f32, shaded: bool) -> u32 {
  // one number for both, which is almost never the same for two that lie side by side
  let mixed_ = (number * 0x9e3779b1u) ^ (part * 0x85ebca77u);
  return ((mixed_ ^ (mixed_ >> 15u)) << 16u) | (hand & 7u) | (u32(clamp(rough, 0.0, 1.0) * 31.0 + 0.5) << 3u)
    | (u32(clamp(through, 0.0, 1.0) * 15.0 + 0.5) << 8u) | (select(0u, 1u, shaded) << 12u);
}
/// The mark of what glows. It has all its light already, and \`colour\` holds that and not what the thing is made of.
const LIT = 0x2000u;

/// Any light in four numbers of 8 bits: its colour, and how strong it is in doublings. \`odd\` is a number from 0 to 1 of the
/// pixel's own, so that no steps are seen.
fn light_in(light: vec3f, odd: f32) -> vec4f {
  let most = max(max(light.r, light.g), max(light.b, 1e-6));
  return vec4f(light / most, (log2(most) + 14.0) / 28.0 + (odd - 0.5) / 255.0);
}
fn light_out(v: vec4f) -> vec3f { return v.rgb * exp2(v.a * 28.0 - 14.0); }

fn hand_of(what: u32) -> u32 { return what & 7u; }
fn rough_of(what: u32) -> f32 { return f32((what >> 3u) & 31u) / 31.0; }
fn through_of(what: u32) -> f32 { return f32((what >> 8u) & 15u) / 15.0; }
fn number_of(what: u32) -> u32 { return what >> 16u; }
`,rn=`// Where a pen would go over a surface. The lines lie on the thing, and stay there while the view moves.
//
// A line runs along all spots where the \`rule\` of the surface is the same number. On the screen the lines are about
// \`APART\` apart. When the view comes closer they draw apart, and a new one grows between every two. So their number never
// jumps, and none of them ever moves.

/// How far apart lines are, in 900ths of the height of the picture.
const APART = 5.0;

/// How dark it has to be before there is ink at a spot. Above 1 there never is.
///
/// \`s\` is the rule at this spot, \`grade\` how much it changes from one pixel to the next, and \`press\` how hard the pen is
/// pressed here: 1 on average.
fn ruled(s: f32, grade: f32, sway: f32, press: f32) -> f32 {
  let apart = APART * room.fine;
  let level = log2(max(grade * apart, 1e-30));
  let whole = floor(level);
  let part = level - whole;
  let size = exp2(whole + 1.0);
  // how far away the nearest line is, and the nearest of those that lie between two
  let u = s / size + sway;
  let away = 0.5 - abs(fract(u) - 0.5);
  let other = 0.5 - away;
  let px = size / max(grade, 1e-30);
  // half as wide as this at full strength
  let wide = 0.25 * apart * press * (1.0 + part);
  return min(away * px / wide, other * px / max(wide * (1.0 - part), 1e-4));
}

/// A slant that lines take on level ground, where lines of one height would run apart.
const SLANTED = vec3f(0.9056, 0.3522, 0.2362);

/// \`p\` is the place on the thing in metres, \`up\` the way that is up there, \`n\` the way the face looks, all in the space of
/// the thing. \`r\`, \`h\` and \`d\` are the rule, the height and the slanted measure, with their change for each pixel.
fn pen(s: Surface, p: vec3f, level_: f32, r: vec4f, h: vec2f, d: vec2f, wide: f32) -> f32 {
  let grain = wide * APART * room.fine;
  let l = exp2(floor(log2(max(grain, 1e-30)))) * 24.0;
  // no line is quite straight, and none is quite even
  let sway = 0.13 * noise(p / l);
  let press = 1.0 + 0.5 * noise(p / (l * 1.9) + 5.0);
  if (s.hand == BARE) { return 2.0; }
  if (s.rule.x < 1e29) {
    let first = ruled(r.x, r.z, sway, press);
    let second = ruled(r.y, r.w, -sway, press);
    return min(first, (second + 0.95) / 1.7);
  }
  let by_height = ruled(h.x, h.y, sway, press);
  let slanted = ruled(d.x, d.y, -sway, press);
  // on level ground the slanted lines take over, and elsewhere they only cross the others in deep shade
  return min(by_height + 4.0 * level_, mix((slanted + 0.95) / 1.7, slanted / 0.75, level_));
}

/// Uneven patches in a wash. They stay on the thing, and are about as large on the screen from any distance.
fn blots(p: vec3f, wide: f32) -> f32 {
  let l = log2(max(wide * 180.0 * room.fine, 1e-30));
  let i = floor(l);
  return mix(noise(p / exp2(i)), noise(p / exp2(i + 1.0)), l - i);
}
`,j=`// The space that a picture is drawn in. Its middle is the point that the view is centred on, and 1 is the width of the
// view. So numbers are never far from 1, whether the view holds an atom or a galaxy.

struct Room {
  /// From the room to the screen.
  clip: mat4x4f,
  /// From the room to the picture of what the Sun sees, and to that of what is seen from straight above.
  shade: array<mat4x4f, 2>,
  /// What lies to the right on the screen, what is up, and the way the eye looks.
  right: vec3f,
  wide: f32,
  up: vec3f,
  high: f32,
  toward: vec3f,
  /// 1 over the distance of the eye from the middle. 0 when the lines of sight run side by side.
  near: f32,
  /// How the depth of a pixel follows from how far away it is.
  deep: vec2f,
  /// Pixels.
  size: vec2f,
  /// The way to the lamp, and the light that comes from it to a face that looks at it.
  sun: vec3f,
  /// How many pixels a 900th of the height of the picture is, and never less than 1.
  fine: f32,
  sunlight: vec3f,
  exposure: f32,
  /// The light of the sky on level ground.
  sky: vec3f,
  /// How dark the page is: 0 for paper by day, and 1 for the dark page of the night and of space.
  night: f32,
  /// How wide a dot of each picture of shade is, in the room.
  dot_: vec2f,
  /// How far around itself a spot is shaded by what stands there, in the room. The second number is for the sky.
  reach: vec2f,
  beat: f32,
  /// Metres in 1 of the room.
  metres: f32,
}

@group(0) @binding(0) var<uniform> room: Room;
@group(0) @binding(1) var smooth_: sampler;
@group(0) @binding(2) var round_: sampler;

/// How far along the line of sight something lies, from the depth of its pixel. 0 is as far as the middle.
fn far_of(depth: f32) -> f32 {
  return (depth - room.deep.x) / (room.deep.y - room.near * depth);
}

/// The place in the room of what is seen at a pixel. \`px\` counts from the top left, in whole and in parts.
fn place_of(px: vec2f, depth: f32) -> vec3f {
  let far = far_of(depth);
  let on = (px / room.size * 2.0 - 1.0) * vec2f(1.0, -1.0) * (1.0 + room.near * far);
  return room.right * (on.x / room.wide) + room.up * (on.y / room.high) + room.toward * far;
}

/// How wide a pixel is at a place.
fn width_at(p: vec3f) -> f32 {
  return 2.0 / (room.high * room.size.y) * (1.0 + room.near * dot(p, room.toward));
}

/// The way to the eye from a place.
fn eye_from(p: vec3f) -> vec3f {
  // the eye stands 1 / near behind the middle
  return normalize(-room.toward - p * room.near);
}

/// A direction in two numbers, and back (Cigolle and others, 2014).
fn folded(n: vec3f) -> vec2f {
  let p = n.xy / (abs(n.x) + abs(n.y) + abs(n.z));
  let turned_ = (1.0 - abs(p.yx)) * select(vec2f(-1.0), vec2f(1.0), p >= vec2f(0.0));
  return select(turned_, p, n.z >= 0.0);
}
fn unfolded(e: vec2f) -> vec3f {
  let z = 1.0 - abs(e.x) - abs(e.y);
  let t = max(-z, 0.0);
  return normalize(vec3f(e + select(vec2f(t), vec2f(-t), e >= vec2f(0.0)), z));
}
`,an=`// A solid shape. In front of this stand the words of the contract, the form, and \`room\`, \`thing\`, \`layers\` and \`pen\`.

struct Corner {
  @location(0) at: vec3f,
  @location(1) normal: vec3f,
  @location(2) uv: vec2f,
  @location(3) colour: vec4f,
  @builtin(vertex_index) index: u32,
}
struct Seen {
  @builtin(position) screen: vec4f,
  @location(0) at: vec3f,
  @location(1) rest: vec3f,
  @location(2) normal: vec3f,
  @location(3) uv: vec2f,
  @location(4) colour: vec4f,
}

@vertex fn solid_corner(c: Corner) -> Seen {
  begin();
  let v = Vertex(c.at, c.normal, c.uv, c.colour, c.index);
  let p = place(v);
  var o: Seen;
  if (p.x > 1e29) {
    o.screen = vec4f(2.0, 2.0, 2.0, 1.0);
    return o;
  }
  o.at = p;
  o.rest = v.at;
  o.normal = faces(v);
  o.uv = v.uv;
  o.colour = v.colour;
  o.screen = room.clip * vec4f(to_room(p), 1.0);
  return o;
}

@fragment fn solid_seen(v: Seen, @builtin(front_facing) front: bool) -> Layers {
  begin();
  let r = to_room(v.at);
  let wide = width_at(r) / its.thing.scale;
  var at: Point;
  at.at = v.at;
  at.rest = v.rest;
  at.normal = normalize(select(-v.normal, v.normal, front));
  at.uv = v.uv;
  at.colour = v.colour;
  at.toward = from_room(eye_from(r));
  at.pixel = wide;
  at.front = front;
  let s = surface(at);
  if (CUT && s.cover < 0.5) { discard; }

  let m = its.thing.metres;
  let p = v.at * m;
  let slanted = dot(p, SLANTED);
  let per = array<vec2f, 4>(change(s.rule.x), change(s.rule.y), change(p.z), change(slanted));
  let need = pen(s, v.rest * m, eased(0.86, 0.97, abs(at.normal.z)),
    vec4f(s.rule, length(per[0]), length(per[1])), vec2f(p.z, length(per[2])), vec2f(slanted, length(per[3])), wide * m);

  let n = turned_to_room(s.normal);
  let blot = blots(v.rest * m, wide * m);
  // the colour of what comes to be runs in from one side
  let ran = 0.5 + 0.5 * blot;
  let laid = eased(0.0, 0.1, s.made * 1.52 - 0.42 - ran);
  let begun = mix(eased(0.0, 0.1, s.made * 1.8 - ran * 0.8), 1.0, laid);
  var o: Layers;
  o.colour = vec4f(s.colour, s.open);
  o.face = folded(normalize(n));
  o.ink = vec4f(clamp(mix(1.0, need, begun), 0.0, 1.0), 0.5 + 0.5 * blot, laid, 1.0);
  o.what = named(its.thing.number, s.part, s.hand, s.rough, grey(s.through), false);
  if (grey(s.glow) > 0.0) {
    let lit = s.colour * lamp.light * max(dot(s.normal, lamp.toward), 0.0);
    o.colour = light_in(s.glow + lit, fract(52.9829189 * fract(dot(v.screen.xy, vec2f(0.06711056, 0.00583715)))));
    o.what |= LIT;
  }
  return o;
}

/// How much a number changes from one pixel to the next, to the right and down.
fn change(x: f32) -> vec2f {
  return vec2f(dpdx(x), dpdy(x));
}

/// The same shape, as the lamp sees it.
@vertex fn solid_shade(c: Corner) -> @builtin(position) vec4f {
  begin();
  let p = place(Vertex(c.at, c.normal, c.uv, c.colour, c.index));
  if (p.x > 1e29) { return vec4f(2.0, 2.0, 2.0, 1.0); }
  return room.shade[SHADE] * vec4f(to_room(p), 1.0);
}
`,M=`// One thing in the room. The engine writes this once for each thing that is drawn.

struct Thing {
  /// From its own space to the room, a row for each number that comes out.
  out_: array<vec4f, 3>,
  /// How wide 1 of its own space is in the room.
  scale: f32,
  /// How many metres that is.
  metres: f32,
  /// Its number in this picture.
  number: u32,
  now: Now,
  eye: Eye,
  lamp: Lamp,
}

struct Its {
  thing: Thing,
  state: State,
}
@group(1) @binding(0) var<uniform> its: Its;
var<private> state: State;

/// Lays out what the form reads. Every entry point calls it first.
fn begin() {
  now = its.thing.now;
  eye = its.thing.eye;
  lamp = its.thing.lamp;
  state = its.state;
}

fn to_room(p: vec3f) -> vec3f {
  let m = its.thing.out_;
  let v = vec4f(p, 1.0);
  return vec3f(dot(m[0], v), dot(m[1], v), dot(m[2], v));
}
/// The same for a direction.
fn turned_to_room(n: vec3f) -> vec3f {
  let m = its.thing.out_;
  return vec3f(dot(m[0].xyz, n), dot(m[1].xyz, n), dot(m[2].xyz, n)) / its.thing.scale;
}
fn from_room(d: vec3f) -> vec3f {
  let m = its.thing.out_;
  return (m[0].xyz * d.x + m[1].xyz * d.y + m[2].xyz * d.z) / its.thing.scale;
}
`,N=(e,t)=>Math.ceil(e/t)*t,on={f32:[4,4],u32:[4,4],i32:[4,4],vec2f:[8,8],vec3f:[12,16],vec4f:[16,16],vec2u:[8,8],vec3u:[12,16],vec4u:[16,16],mat4x4f:[64,16],mat3x3f:[48,16],mat3x4f:[48,16]},sn=class{known=new Map;constructor(...e){for(let t of e){let e=t.replace(/\/\/[^\n]*/g,``);for(let[,t,n]of e.matchAll(/\bstruct\s+(\w+)\s*\{([^}]*)\}/g))this.known.set(t,this.read(t,n))}}get(e){let t=this.known.get(e);if(!t)throw Error(`No struct ${e}.`);return t}has(e){return this.known.has(e)}read(e,t){let n=new Map,[r,i]=[0,4];for(let[,e,a]of t.matchAll(/(?:@[\w()@, ]+\s+)?(\w+)\s*:\s*([\w]+(?:<[\w<>, ]+>)?)\s*,?/g)){let[t,o]=this.sizeOf(a),s=N(r,o);n.set(e,{at:s,type:a}),r=s+t,i=Math.max(i,o)}return{name:e,size:N(r,i),align:i,fields:n}}sizeOf(e){let t=on[e];if(t)return t;let n=/^array<\s*(\w+)\s*,\s*(\d+)\s*>$/.exec(e);if(n){let[e,t]=this.sizeOf(n[1]);return[N(e,t)*Number(n[2]),t]}let r=this.known.get(e);return r?[r.size,r.align]:[0,4]}write(e,t,n,r){let i=this.get(n);for(let[a,o]of Object.entries(r)){let r=i.fields.get(a);if(!r)throw Error(`${n} has no field ${a}.`);this.put(e,t+r.at,r.type,o)}}put(e,t,n,r){if(typeof r==`number`||typeof r==`boolean`){n===`u32`?e.setUint32(t,Number(r),!0):n===`i32`?e.setInt32(t,Number(r),!0):e.setFloat32(t,Number(r),!0);return}if(!(`length`in r)){this.write(e,t,n,r);return}if(n===`mat3x3f`){for(let n=0;n<9;n++)e.setFloat32(t+(n+Math.floor(n/3))*4,r[n],!0);return}let i=n.endsWith(`u`)||n.startsWith(`array<u32`),a=n.startsWith(`array`)?N(...this.sizeOf(/<\s*(\w+)/.exec(n)[1])):4;for(let n=0;n<r.length;n++)i?e.setUint32(t+n*a,r[n],!0):e.setFloat32(t+n*a,r[n],!0)}},cn=[k,dt,en,A].join(`
`),ln=e=>{let t=1,n=[];for(let[r,i]of e)n.push({name:r,from:t}),t+=i.split(`
`).length;return{code:e.map(([,e])=>e).join(`
`),parts:n}},P=e=>{let t=e.gives??Object.fromEntries(Object.keys(e.asks??{}).map(e=>[e,`f32`])),n=Object.entries(t).map(([e,t])=>`  ${e}: ${t},`);return`struct State {
${n.length?n.join(`
`):`  nothing_: f32,`}
}`},un=e=>Object.entries(e.lists??{}).map(([e,{of:t}],n)=>`@group(2) @binding(${n}) var<storage, read> ${e}_list: array<${t}>;
fn ${e}(i: u32) -> ${t} { return ${e}_list[i]; }`).join(`
`),dn=(e,t)=>RegExp(`\\bfn\\s+${t}\\s*\\(`).test(e),er=(e,t,n)=>ln([[`the contract`,cn],[`the engine`,j],[`its state`,P(e)],[`the engine`,M],[`its lists`,un(e)],[`the form ${e.id}`,t],[`the engine`,[dn(t,`place`)?``:`fn place(v: Vertex) -> vec3f { return v.at; }`,dn(t,`faces`)?``:`fn faces(v: Vertex) -> vec3f { return v.normal; }`,`const CUT = ${n.cut};`,`const SHADE = ${n.shade};`].join(`
`)],[`the engine`,nn],[`the engine`,rn],[`the engine`,an]]),tr=e=>new sn(k,j,e?P(e):`struct State { nothing_: f32, }`,M),F=[`rgba8unorm-srgb`,`rg16float`,`rgba8unorm`,`r32uint`],I=`depth32float`,L=new WeakMap,nr=e=>{let t=L.get(e);return t||(t=e.createBuffer({size:16,usage:GPUBufferUsage.VERTEX}),L.set(e,t)),t},R=async(e,t)=>{let n=e.createShaderModule({code:t.code}),r=((e,t)=>t.messages.filter(e=>e.type===`error`).map(t=>{let n=e.parts.findLast(e=>e.from<=t.lineNum)??e.parts[0],r=e.code.split(`
`)[t.lineNum-1]?.trim()??``;return`${n.name}, line ${t.lineNum-n.from+1}: ${t.message}
    ${r}`}))(t,await n.getCompilationInfo());if(r.length)throw Error(r.join(`
`));return n},rr=class e{form;structs;size;bytes;#e;lists;constructor(e,t,n,r){this.form=e,this.structs=tr(e),this.size=this.structs.get(`Its`).size,this.#e=t,this.lists=n,this.bytes=r+t.reduce((e,t)=>e+t.shape.bytes+(t.casts===t.shape?0:t.casts.bytes),0)}static async make(t,n,r=ar){let{device:i}=t,a=Object.keys(n.lists??{}),o=i.createBindGroupLayout({entries:a.map((e,t)=>({binding:t,visibility:GPUShaderStage.VERTEX|GPUShaderStage.FRAGMENT,buffer:{type:`read-only-storage`}}))}),s=0,c=await Promise.all(a.map(e=>ir(e,n.lists[e],r))),l=i.createBindGroup({layout:o,entries:c.map((e,t)=>{let n=i.createBuffer({size:e.byteLength,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST});return i.queue.writeBuffer(n,0,e.buffer,e.byteOffset,e.byteLength),s+=e.byteLength,{binding:t,resource:{buffer:n}}})}),u=n.parts.filter(e=>e.draw===`solid`);if(u.length<n.parts.length)throw Error(`${n.id} has parts that cannot be drawn yet.`);let d=i.createPipelineLayout({bindGroupLayouts:[t.room,t.thing,o]}),f=await Promise.all(u.map(e=>or(t,n,e,d,r)));return new e(n,f,{layout:o,set:l},s)}state(e,t,n,r){return this.form.state?.(e,{numbers:r,radius:n,record:t})??r}draw(e,t){e.setBindGroup(2,this.lists.set);for(let n of this.#e){if(t!==void 0&&!n.shades)continue;e.setPipeline(t===void 0?n.seen:n.shades[t]);let r=t===void 0?n.shape:n.casts,i=nr(n.device),{at:a=i,normal:o=i,uv:s=i,colour:c=i}=r;for(let[t,n]of[a,o,s,c].entries())e.setVertexBuffer(t,n);r.index?(e.setIndexBuffer(r.index,r.wide?`uint32`:`uint16`),e.drawIndexed(r.count)):e.draw(r.count)}}},ir=async(e,t,n)=>{if(`make`in t)return t.make();if(`file`in t)return new Uint32Array(await n(t.file));throw Error(`The engine cannot fill the list ${e} yet.`)},ar=e=>Promise.reject(Error(`Nobody said where ${e} is.`)),or=async({device:e,finest:t},n,r,i,a)=>{let[o,s]=await Promise.all([O(e,r.shape,t,a),typeof r.shadow==`object`?O(e,r.shadow,t,a):void 0]),c=s??o,l={topology:`triangle-list`,cullMode:r.cut?`none`:`back`},u={format:I,depthWriteEnabled:!0,depthCompare:`greater`},d=r.cut??!1,f=await R(e,er(n,r.shader,{cut:d,shade:0})),p=e.createRenderPipelineAsync({layout:i,primitive:l,depthStencil:u,vertex:{module:f,entryPoint:`solid_corner`,buffers:o.layout},fragment:{module:f,entryPoint:`solid_seen`,targets:F.map(e=>({format:e}))}});if(r.shadow===!1)return{device:e,shape:o,casts:c,seen:await p,shades:void 0};let m=[0,1].map(async t=>{let a=await R(e,er(n,r.shader,{cut:d,shade:t}));return e.createRenderPipelineAsync({layout:i,depthStencil:u,vertex:{module:a,entryPoint:`solid_shade`,buffers:c.layout},primitive:{topology:`triangle-list`,cullMode:`none`}})}),[h,g]=await Promise.all(m);return{device:e,shape:o,casts:c,seen:await p,shades:[h,g]}},z=(e,t)=>[e[0]*t,e[1]*t,e[2]*t],B=(e,t)=>e[0]*t[0]+e[1]*t[1]+e[2]*t[2],sr=e=>Math.hypot(e[0],e[1],e[2]),cr=(e,t,n)=>{let r=((e,t,n)=>Math.min(n,Math.max(t,e)))((n-e)/(t-e),0,1);return r*r*(3-2*r)},lr=[[1,0,0],[0,1,0],[0,0,1]],ur=(e,t)=>[B(e[0],t),B(e[1],t),B(e[2],t)],dr=36*Math.PI/180,ei=e=>{let[t,n]=[e.turn*Math.PI/180,e.lift*Math.PI/180],[r,i]=[Math.sin(t),Math.cos(t)];return{right:[i,-r,0],up:[r*Math.sin(n),i*Math.sin(n),Math.cos(n)],toward:[r*Math.cos(n),i*Math.cos(n),-Math.sin(n)]}},ti=(e,t,n,r)=>{let i=t.kind===`globe`&&t.radii?t.radii:void 0,a=i?((e,t)=>cr(Math.log(de[0]),Math.log(de[1]),Math.log(e/t)))(e.across,i[0]):0,o=i?nt(e.at[0],e.at[1]):lr,s=i?tt(o[2],i,e.at[2]):e.at,c=((e.turn-n.turn)%360+540)%360-180,l=n.turn+c*(1-a),u=ei({turn:i?l:90-l,lift:((e,t,n)=>e+(t-e)*n)(e.lift,n.lift,a)}),d=dr*(1-a)/2,f=2*Math.sin(d),p=2*Math.cos(d),[m,h]=r,[g,_]=m>h?[p*h/m,p]:[p,p*m/h];return{in:t.id,pose:{at:s,axes:o,by:e.across},flat:a,...u,near:f,wide:g,high:_,deep:ri(f,ni),...i&&{globe:{radii:i,at:e.at,plan:((e,t)=>[(e+180)/360,.5-Math.asinh(Math.tan(t*et))/(2*Math.PI)])(e.at[0],e.at[1]),wide:((e,t)=>2*Math.PI*t*Math.cos(e*et))(e.at[1],i[0])}}}},ni=12,ri=(e,t)=>{let n=e>0?Math.max(-t,-.9995/e):-t,r=1+e*n,i=e>.001?1/0:t;if(i===1/0)return[r,0];let a=r/(n-i);return[-a*i,a]},ii=e=>{let t=[[...z(e.right,e.wide),0],[...z(e.up,e.high),0],[...z(e.toward,e.deep[1]),e.deep[0]],[...z(e.toward,e.near),1]];return[0,1,2,3].flatMap(e=>t.map(t=>t[e]))},ai=class{#e;#t;#n;#r=[];#i=[];last=new Map;constructor(e){this.#e=e,e.features.has(`timestamp-query`)&&(this.#t=e.createQuerySet({type:`timestamp`,count:V*2}),this.#n=e.createBuffer({size:V*16,usage:GPUBufferUsage.QUERY_RESOLVE|GPUBufferUsage.COPY_SRC}))}pass(e){if(!this.#t||this.#r.length>=V)return{};let t=this.#r.push(e)-1;return{timestampWrites:{querySet:this.#t,beginningOfPassWriteIndex:t*2,endOfPassWriteIndex:t*2+1}}}end(e){let t=this.#r;if(this.#r=[],!this.#t||!this.#n||!t.length)return()=>void 0;e.resolveQuerySet(this.#t,0,t.length*2,this.#n,0);let n=this.#i.pop()??this.#e.createBuffer({size:V*16,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});return e.copyBufferToBuffer(this.#n,0,n,0,t.length*16),()=>{n.mapAsync(GPUMapMode.READ).then(()=>{let e=new BigUint64Array(n.getMappedRange()),r=new Map;for(let[n,i]of t.entries()){let t=Number(e[n*2+1]-e[n*2])/1e6;r.set(i,(r.get(i)??0)+t)}this.last=r,n.unmap(),this.#i.push(n)},()=>void 0)}}},V=16,H=2048,oi=class e{tray;timer;#e;#t;#n;#r=tr();#i;#a;#o;#s=[0,0];#c=[];#l;#u;#d;#f;bytes=0;constructor(e,t,n){let{device:r}=e;this.tray=e,this.#e=r,this.#t=t,this.#n=n,this.timer=new ai(r),this.#i=r.createBuffer({size:this.#r.get(`Room`).size,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});let i={magFilter:`linear`,minFilter:`linear`,mipmapFilter:`linear`};this.#a=r.createBindGroup({layout:e.room,entries:[{binding:0,resource:{buffer:this.#i}},{binding:1,resource:r.createSampler(i)},{binding:2,resource:r.createSampler({...i,addressModeU:`repeat`,addressModeV:`repeat`})}]}),this.#o=r.createTexture({size:[H,H,2],format:I,usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING}),this.#f=r.createSampler({magFilter:`linear`,minFilter:`linear`,compare:`greater-equal`})}static async make(t,n,r=0){let{VERTEX:i,FRAGMENT:a}=GPUShaderStage,o=t.createBindGroupLayout({entries:[{binding:0,visibility:i|a,buffer:{type:`uniform`}},{binding:1,visibility:i|a,sampler:{type:`filtering`}},{binding:2,visibility:i|a,sampler:{type:`filtering`}}]}),s=t.createBindGroupLayout({entries:[{binding:0,visibility:i|a,buffer:{type:`uniform`,hasDynamicOffset:!0}}]}),c=t.createBindGroupLayout({entries:[{binding:0,visibility:a,texture:{sampleType:`float`}},{binding:1,visibility:a,texture:{sampleType:`float`}},{binding:2,visibility:a,texture:{sampleType:`float`}},{binding:3,visibility:a,texture:{sampleType:`uint`}},{binding:4,visibility:a,texture:{sampleType:`depth`}},{binding:5,visibility:a,texture:{sampleType:`depth`,viewDimension:`2d-array`}},{binding:6,visibility:a,sampler:{type:`comparison`}}]}),l=await R(t,ln([[`the contract`,cn],[`the engine`,j],[`the engine`,nn],[`the engine`,`const APART = 5.0;`],[`the engine`,tn]])),u=await t.createRenderPipelineAsync({layout:t.createPipelineLayout({bindGroupLayouts:[o,c]}),vertex:{module:l,entryPoint:`whole`},fragment:{module:l,entryPoint:`ink`,targets:[{format:n}]}});return new e({device:t,finest:r,room:o,thing:s},u,c)}#p(e,t){if(this.#s[0]===e&&this.#s[1]===t)return;for(let e of[...this.#c,this.#l])e?.destroy();this.#s=[e,t];let n=GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_SRC,r=r=>this.#e.createTexture({size:[e,t],format:r,usage:n});this.#c=F.map(r),this.#l=r(I),this.bytes=e*t*4*(F.length+1),this.#u=this.#e.createBindGroup({layout:this.#n,entries:[...[...this.#c,this.#l].map((e,t)=>({binding:t,resource:e.createView()})),{binding:5,resource:this.#o.createView({dimension:`2d-array`})},{binding:6,resource:this.#f}]})}get laid(){return this.#l?[...this.#c,this.#l]:[]}get sets(){return[this.#a,this.#d?.set]}paint(e,t,n,r){this.#p(t,n),this.#m(r,t,n);let i=this.#h(r),a=this.#e.createCommandEncoder(),o=(e,t)=>{e.setBindGroup(0,this.#a);for(let[n,{brush:a}]of r.things.entries())e.setBindGroup(1,this.#d.set,[i[n]]),a.draw(e,t);e.end()};for(let e of[0,1]){let t=this.#o.createView({dimension:`2d`,baseArrayLayer:e,arrayLayerCount:1});o(a.beginRenderPass({...this.timer.pass(e?`the sky from above`:`shadows`),colorAttachments:[],depthStencilAttachment:{view:t,depthClearValue:0,depthLoadOp:`clear`,depthStoreOp:`store`}}),e)}o(a.beginRenderPass({...this.timer.pass(`laying down`),colorAttachments:this.#c.map(e=>({view:e.createView(),loadOp:`clear`,storeOp:`store`})),depthStencilAttachment:{view:this.#l.createView(),depthClearValue:0,depthLoadOp:`clear`,depthStoreOp:`store`}}));let s=a.beginRenderPass({...this.timer.pass(`light and ink`),colorAttachments:[{view:e,loadOp:`clear`,storeOp:`store`}]});s.setPipeline(this.#t),s.setBindGroup(0,this.#a),s.setBindGroup(1,this.#u),s.draw(3),s.end();let c=this.timer.end(a);this.#e.queue.submit([a.finish()]),c()}#m({room:e,now:t,light:n,shaded:r,hollow:i},a,o){let s=new DataView(new ArrayBuffer(this.#r.get(`Room`).size)),c=ci(n.sun,r),l=ci([0,0,1],r);this.#r.write(s,0,`Room`,{clip:ii(e),right:e.right,up:e.up,toward:e.toward,near:e.near,wide:e.wide,high:e.high,deep:e.deep,size:[a,o],sun:n.sun,sunlight:n.sunlight,sky:n.sky,exposure:n.exposure,night:n.night,fine:Math.max(1,o/900),beat:t.beat,metres:e.pose.by,dot_:[c.dot,l.dot],reach:[0,i]});let{at:u}=this.#r.get(`Room`).fields.get(`shade`);for(let[e,t]of[...c.matrix,...l.matrix].entries())s.setFloat32(u+e*4,t,!0);this.#e.queue.writeBuffer(this.#i,0,s.buffer)}#h({things:e,now:t,room:n,light:r}){let{minUniformBufferOffsetAlignment:i}=this.#e.limits,a=0,o=e.map(({brush:e})=>{let t=a;return a+=Math.ceil(e.size/i)*i,t}),s=Math.max(256,...e.map(({brush:e})=>e.size));if(!this.#d||this.#d.count<a+s||this.#d.each<s){this.#d?.buffer.destroy();let e=Math.ceil((a+s)*1.5),t=this.#e.createBuffer({size:e,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),n=this.#e.createBindGroup({layout:this.tray.thing,entries:[{binding:0,resource:{buffer:t,size:s}}]});this.#d={buffer:t,set:n,each:s,count:e}}let c=new DataView(new ArrayBuffer(a));for(let[i,{brush:a,pose:s,state:l}]of e.entries()){let e=s.by*n.pose.by,u=e=>ur(s.axes,e),d=u(r.sun),f=u([-s.at[0],-s.at[1],-s.at[2]]).map(e=>e/s.by),p=u(n.toward),m=n.near>0?1/n.near/s.by:0;a.structs.write(c,o[i],`Its`,{thing:{scale:s.by,metres:e,number:i+1,now:{pace:t.pace,shutter:t.shutter,beat:t.beat,stands:t.stands,across:t.across,here:1,size:s.by*this.#s[1]*n.high/1},eye:{at:f.map((e,t)=>e-p[t]*m),pixel:si(n,this.#s[1])*(n.near>0?n.near:1/s.by),toward:p,unit:e,up:u(n.up),parallel:n.near>0?0:1},lamp:{toward:d,light:r.sunlight,at:d.map(e=>e*1e6),wide:.00465}},state:l});let h=o[i]+a.structs.get(`Thing`).fields.get(`out_`).at;for(let e=0;e<3;e++){for(let t=0;t<3;t++)c.setFloat32(h+(e*4+t)*4,s.axes[t][e]*s.by,!0);c.setFloat32(h+(e*4+3)*4,s.at[e],!0)}}return a&&this.#e.queue.writeBuffer(this.#d.buffer,0,c.buffer),o}},si=(e,t)=>2/(e.high*t),ci=(e,{half:[t,n],low:r,high:i})=>{let a=z(e,1/(sr(e)||1)),o=Math.hypot(a[0],a[1]),s=o<1e-6?[1,0,0]:[-a[1]/o,a[0]/o,0],c=[a[1]*s[2]-a[2]*s[1],a[2]*s[0]-a[0]*s[2],a[0]*s[1]-a[1]*s[0]],l=[r,i].flatMap(e=>[-t,t].flatMap(t=>[-n,n].map(n=>[t,n,e]))),u=[s,c].map(e=>{let t=l.map(t=>t[0]*e[0]+t[1]*e[1]+t[2]*e[2]),[n,r]=[Math.min(...t),Math.max(...t)],i=2**(Math.ceil(Math.log2((r-n)*1.03)*4)/4),a=i/H,o=Math.round((n+r)/2/a)*a;return{row:[...e.map(e=>e*2/i),-o*2/i],step:a}}),d=12+4*sr([t,n,i]),f=[a[0]/(2*d),a[1]/(2*d),a[2]/(2*d),.5],p=[u[0].row,u[1].row,f,[0,0,0,1]];return{matrix:[0,1,2,3].flatMap(e=>p.map(t=>t[e])),dot:Math.max(u[0].step,u[1].step)}},li=`// Draws points of light, each as a dot of the pen. More light makes a larger dot, and never a paler one.

const GAP = 2.2;

struct D {
  @builtin(position) screen: vec4f,
  @location(0) at: vec2f,
  @location(1) @interpolate(flat) radius: f32,
  @location(2) @interpolate(flat) colour: vec3f,
}

@vertex fn vs(@builtin(vertex_index) i: u32, @builtin(instance_index) n: u32) -> D {
  begin();
  var o: D;
  o.screen = vec4f(2.0, 2.0, 2.0, 1.0);
  var s: Spark;
  if (n == STAR) { s = star(); } else { s = spark(n); }
  if (s.radius <= 0.0) { return o; }
  let p = on_screen(s.at);
  if (p.w <= 0.0) { return o; }
  // all the light that comes from it, against that of a pixel of white chalk in the Sun
  let wide = s.radius / pixel_at(s.at);
  let light = grey(s.light) * wide * wide * room.exposure;
  if (light < 1e-4) { return o; }
  let ink = inked(s.light / max(grey(s.light), 1e-9) * 0.4 / room.exposure);
  let r = min(1.15 * pow(light, 0.30), 40.0) * room.fine;
  let c = vec2f(f32(i & 1u), f32(i >> 1u)) * 2.0 - 1.0;
  // a dot keeps the lines behind it a little way off, so that it stands out among them
  o.at = c * (r + 1.0 + GAP * room.fine);
  o.radius = r;
  o.colour = ink.rgb;
  o.screen = vec4f(p.xy + o.at / (room.size * 0.5) * p.w, p.zw);
  return o;
}

@fragment fn fs(v: D) -> @location(0) vec4f {
  let a = clamp(v.radius + 0.5 - length(v.at), 0.0, 1.0) * min(v.radius * 2.0, 1.0);
  // the middle of a bright one is almost white
  let c = mix(v.colour, vec3f(1.0, 0.97, 0.88), 0.7 * smoothstep(1.0, 0.3, length(v.at) / max(v.radius, 0.01)) * smoothstep(2.0, 6.0, v.radius));
  let clear = clamp(v.radius + GAP * room.fine + 0.5 - length(v.at), 0.0, 1.0) * smoothstep(0.8, 2.0, v.radius / room.fine);
  return vec4f(c * a, max(a, clear));
}
`,ui=`// The light that something bright throws on the page round it. The page is made smaller step by step, and laid over itself.

@group(0) @binding(0) var smooth_: sampler;
@group(0) @binding(1) var from_: texture_2d<f32>;
@group(0) @binding(2) var a: texture_2d<f32>;
@group(0) @binding(3) var b: texture_2d<f32>;
@group(0) @binding(4) var c: texture_2d<f32>;
@group(0) @binding(5) var d: texture_2d<f32>;

struct Full { @builtin(position) at: vec4f, @location(0) uv: vec2f }
@vertex fn whole(@builtin(vertex_index) i: u32) -> Full {
  let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u));
  return Full(vec4f(p * 2.0 - 1.0, 0.0, 1.0), vec2f(p.x, 1.0 - p.y));
}

/// The mean of a patch, a little wider than what one dot stands for.
fn patch_(t: texture_2d<f32>, uv: vec2f, wide: f32) -> vec3f {
  let one = wide / vec2f(textureDimensions(t));
  var sum = vec3f(0.0);
  for (var y = -1; y <= 1; y++) {
    for (var x = -1; x <= 1; x++) {
      let w = (2.0 - abs(f32(x))) * (2.0 - abs(f32(y))) / 16.0;
      sum += w * textureSampleLevel(t, smooth_, uv + vec2f(f32(x), f32(y)) * one, 0.0).rgb;
    }
  }
  return sum;
}

@fragment fn bright(v: Full) -> @location(0) vec4f {
  let p = patch_(from_, v.uv, 1.6);
  // what is only lit by the Sun throws nothing
  let warm = max(p.r - p.b * 0.9, 0.0);
  return vec4f(p * smoothstep(0.22, 0.55, warm), 1.0);
}
@fragment fn smaller(v: Full) -> @location(0) vec4f { return vec4f(patch_(from_, v.uv, 1.4), 1.0); }

@fragment fn show(v: Full) -> @location(0) vec4f {
  let page = textureSampleLevel(from_, smooth_, v.uv, 0.0).rgb;
  let halo = 0.16 * patch_(a, v.uv, 1.0) + 0.20 * patch_(b, v.uv, 1.0) + 0.24 * patch_(c, v.uv, 1.0) + 0.24 * patch_(d, v.uv, 1.0);
  let light = halo * vec3f(1.0, 0.72, 0.48);
  return vec4f(page + light * (1.0 - page), 1.0);
}
`,di=`// Draws the ways of bits that were kept, each as one stroke of the pen. A bit moves along its way, and the stroke shows where
// it was a little before and will be a little later.

// The runner says in how many PIECES.

struct V {
  @builtin(position) screen: vec4f,
  @location(0) @interpolate(linear) across: f32,
  @location(1) @interpolate(linear) half: f32,
  @location(2) @interpolate(linear) colour: vec3f,
}

fn own_number(n: u32) -> f32 {
  var v = n * 747796405u + 2891336453u;
  v = ((v >> ((v >> 28u) + 4u)) ^ v) * 277803737u;
  return f32(((v >> 22u) ^ v) >> 8u) / 16777216.0;
}

@vertex fn vs(@builtin(vertex_index) i: u32, @builtin(instance_index) n: u32) -> V {
  begin();
  var o: V;
  o.screen = vec4f(2.0, 2.0, 2.0, 1.0);
  let bit = Bit(n, vec2f(0.0), 0u, vec3f(own_number(n), own_number(n + 1013u), own_number(n + 50021u)));
  let mid = path(bit, 0.0);
  let c = on_screen(mid.at);
  if (mid.here < 0.03) { return o; }

  let long = stay(bit);
  let k = f32(i >> 1u) / f32(PIECES);
  let e = select(-1.0, 1.0, (i & 1u) == 1u);
  let when = (k - 0.5) * long;
  // a stroke that comes back to where it began is a ring, and has no ends
  let ends = on_screen(path(bit, -0.5 * long).at);
  let ends2 = on_screen(path(bit, 0.5 * long).at);
  let ring = 1.0 - smoothstep(0.002, 0.06, distance(ends.xy / ends.w, ends2.xy / ends2.w));
  // one that is short and lies outside the screen is left out
  if (any(abs(c.xy) > vec2f(1.3 * c.w)) && distance(ends.xy / ends.w, c.xy / c.w) < 0.3) { return o; }
  let way = path(bit, when);
  let p = on_screen(way.at);
  let q = on_screen(path(bit, when + 0.5 * long / f32(PIECES)).at);
  if (p.w <= 0.0 || q.w <= 0.0) { return o; }
  let half = room.size * 0.5;
  let along = (q.xy / q.w - p.xy / p.w) * half;
  let far = length(along);
  let dir = along / max(far, 1e-5);

  let ink = inked(mid.light);
  let press = ink.w;
  // what hardly moves on the screen leaves no line
  let moving = smoothstep(0.32, 1.6, 2.0 * f32(PIECES) * far / room.fine);
  let wide = mix(0.45, 2.1, press * press) * room.fine * mix(pow(max(sin(PI * k), 0.0), 0.7), 1.0, ring)
    * 1.85 * way.here * moving * smoothstep(0.0, 0.011, press);
  let r = wide * 0.5 + 0.8;
  o.screen = vec4f(p.xy + vec2f(-dir.y, dir.x) * e * r / half * p.w, p.zw);
  o.across = e * r;
  o.half = wide * 0.5;
  o.colour = ink.rgb;
  return o;
}

@fragment fn fs(v: V) -> @location(0) vec4f {
  let a = clamp(v.half + 0.5 - abs(v.across), 0.0, 1.0) * min(v.half * 2.0, 1.0);
  return vec4f(v.colour * a, a);
}
`,ea=`// What the pens share: the tone of the dark page, and the way to the screen.

/// Brings any brightness into what a screen can show, and keeps the colours true. AgX by Troy Sobotka, with the curve
/// fitted by Benjamin Wrensch, and a little more contrast.
fn shown(c: vec3f) -> vec3f {
  let into_ = mat3x3f(0.842479062, 0.042328242, 0.042375655, 0.0784336, 0.878468636, 0.0784336, 0.079223745, 0.079166127, 0.879142974);
  let back = mat3x3f(1.196879005, -0.052896852, -0.052971636, -0.098020881, 1.15190313, -0.09804345, -0.099029744, -0.098961177, 1.151073673);
  let x = clamp((log2(max(into_ * c, vec3f(1e-10))) + 12.47393) / 16.5, vec3f(0.0), vec3f(1.0));
  let x2 = x * x;
  let x4 = x2 * x2;
  var v = 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232;
  v = pow(max(v, vec3f(0.0)), vec3f(1.22));
  v = mix(vec3f(grey(v)), v, 1.18);
  return max(back * v, vec3f(0.0));
}

/// The colour of a line or a dot, and how hard the pen is pressed, 0 to 1, for a light.
fn inked(light: vec3f) -> vec4f {
  let c = shown(light * pow(max(grey(light), 1e-12), -0.36) * room.exposure);
  let press = smoothstep(0.03, 0.85, pow(clamp(grey(c), 0.0, 1.0), 0.70));
  let warm = smoothstep(0.44, 0.66, c.r / max(c.r + c.b, 0.01));
  let hue = mix(vec3f(0.62, 0.86, 1.0), vec3f(1.0, 0.56, 0.22), warm);
  return vec4f(mix(hue, vec3f(1.0, 0.93, 0.78), 0.65 * pow(press, 4.0)) * (0.30 + 0.70 * press), press);
}

fn on_screen(p: vec3f) -> vec4f { return room.clip * vec4f(to_room(p), 1.0); }
`,U=`rgb10a2unorm`,ta=(e,t,n)=>{let r=Object.entries(e.lists??{}).map(([e,n])=>[e,{...n,file:t[e]}]);return{...e,lists:Object.fromEntries(r),parts:n}},na=async(e,t,n,r,i,a)=>{let o=r.parts.flatMap(e=>{if(e.draw===`strokes`&&`kept`in e.on){let t=`const PIECES = ${i}u;
${di}`;return[{shader:e.shader,own:t,count:e.on.kept,corners:2*i+2,hides:!1}]}return e.draw===`sparks`?[{shader:e.shader,own:`const STAR = ${a?e.count:1e9}u;
fn star() -> Spark { return ${a??`Spark()`}; }
${li}`,count:e.count+ +!!a,corners:4,hides:!0}]:[]}),s=await Promise.all(o.map(async({shader:i,own:a,count:o,corners:s,hides:c})=>{let l=[k,dt,en,A,j,P(r),M,un(r),i,ea,a].join(`
`),u=e.createShaderModule({code:l});for(let e of(await u.getCompilationInfo()).messages)if(e.type===`error`)throw Error(`${e.message}
${l.split(`
`)[e.lineNum-1]?.trim()}`);return{pipe:await e.createRenderPipelineAsync({layout:e.createPipelineLayout({bindGroupLayouts:[t.tray.room,t.tray.thing,n.lists.layout]}),vertex:{module:u,entryPoint:`vs`},fragment:{module:u,entryPoint:`fs`,targets:[{format:U,blend:{color:{srcFactor:`one`,dstFactor:c?`one-minus-src-alpha`:`one-minus-src`},alpha:{srcFactor:`zero`,dstFactor:`one`}}}]},primitive:{topology:`triangle-strip`},depthStencil:{format:`depth32float`,depthWriteEnabled:!1,depthCompare:`greater`}}),count:o,corners:s}}));return e=>{let[r,i]=t.sets;e.setBindGroup(0,r),e.setBindGroup(1,i,[0]),e.setBindGroup(2,n.lists.set);for(let{pipe:t,count:n,corners:r}of s)e.setPipeline(t),e.draw(r,n)}},ra=async(e,t,n)=>{let r=e.createShaderModule({code:ui}),i=(t,n)=>e.createRenderPipelineAsync({layout:`auto`,vertex:{module:r,entryPoint:`whole`},fragment:{module:r,entryPoint:t,targets:[{format:n}]}}),[a,o,s]=await Promise.all([i(`bright`,`rgba16float`),i(`smaller`,`rgba16float`),i(`show`,n)]),c=e.createSampler({magFilter:`linear`,minFilter:`linear`}),l=(t,...n)=>e.createBindGroup({layout:t.getBindGroupLayout(0),entries:[{binding:0,resource:c},...n.map((e,t)=>({binding:1+t,resource:e.createView()}))]}),u,d=[],f=[];return{of(t,n){if(u?.width===t&&u.height===n)return u;for(let e of[u,...d])e?.destroy();let r=GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING,i=e.createTexture({size:[t,n],format:U,usage:r});return d=[4,8,16,32,64].map(i=>e.createTexture({size:[Math.ceil(t/i),Math.ceil(n/i)],format:`rgba16float`,usage:r})),f=d.map((e,t)=>{let n=t?o:a;return{to:e,pipe:n,set:l(n,t?d[t-1]:i)}}),f.push({pipe:s,set:l(s,i,...d.slice(1))}),u=i,i},show(n,r){let i=e.createCommandEncoder(),a=i.beginRenderPass({...t.timer.pass(`strokes`),colorAttachments:[{view:u.createView(),loadOp:`load`,storeOp:`store`}],depthStencilAttachment:{view:t.laid.at(-1).createView(),depthReadOnly:!0}});r(a),a.end();for(let{to:e,pipe:r,set:a}of f){let o=i.beginRenderPass({...t.timer.pass(e?`halo`:`show`),colorAttachments:[{view:e?.createView()??n,loadOp:`clear`,storeOp:`store`}]});o.setPipeline(r),o.setBindGroup(0,a),o.draw(3),o.end()}e.queue.submit([i.finish()])}}},W=se(`1 au`),ia=2.6,aa={id:`solar-system`,kind:`space`},oa=async(e,t,n,r,i)=>{let o=await oi.make(e,U),s=await rr.make(o.tray,ta(t,n.files,[]),r),[c,l]=await Promise.all([na(e,o,s,t,96,`Spark(vec3f(0.0), 0.00465 / state.au, vec3f(4000.0, 3300.0, 2200.0))`),ra(e,o,i)]),u=S(n.body.ends),d=(e,t,r)=>{let{before:i,turn:o,lift:c,across:l,at:d=[0,0,0],pace:f=0}=e,p=g(u,-i*a),m=l*W,h=d.map(e=>e*W),_=ti({in:`solar-system`,at:h,across:m,when:p,turn:o,lift:c},aa,{turn:0,lift:45},[t,r]),v={in:`solar-system`,at:h,across:m,when:p,pace:0,covers:[p,p],shutter:0,beat:0,stands:1,pace:f,shutter:Math.abs(f)/60},ee=s.state(v,n,ia*W,{}),y=d.map(e=>-e/l);return{room:_,now:v,light:{sun:[0,0,1],sunlight:[.7,.7,.7],sky:[0,0,0],exposure:1,night:1},things:[{brush:s,pose:{at:y,axes:lr,by:ia/l},state:ee}],shaded:{half:[1,1],low:-1,high:1},hollow:.01}};return{painter:o,bytes:()=>s.bytes+o.bytes,draw(e,t,n,r){o.paint(l.of(t,n).createView(),t,n,d(r,t,n)),l.show(e,c)}}},r=e=>document.querySelector(e),K=r(`canvas`),q=r(`output`),J=r(`input`),[sa,ca]=document.querySelectorAll(`button`),Y=new URLSearchParams(location.search),X=(e,t)=>Number(Y.get(e)??t),Z=C.body.before[0],Q=4e4,$=Math.log((Z+Q)/Q),la=.22;(async()=>{let e=await navigator.gpu?.requestAdapter({powerPreference:`high-performance`});if(!e)throw Error(`This needs a browser with WebGPU, such as Chrome.`);let t=await e.requestDevice({requiredFeatures:e.features.has(`timestamp-query`)?[`timestamp-query`]:[]}),n=[];t.addEventListener(`uncapturederror`,e=>n.push(e.error.message));let r=K.getContext(`webgpu`),i=navigator.gpu.getPreferredCanvasFormat();r.configure({device:t,format:i});let a={"orbits.bin":rt,"meets.bin":ae},o=new Map,s=e=>(o.set(e,o.get(e)??(async()=>{let t=await fetch(a[e]);if(!t.ok)throw Error(`${e} did not come: ${t.status}.`);return t.arrayBuffer()})()),o.get(e)),c=await oa(t,at,C,s,i),l=new Float32Array(await s(`meets.bin`)).filter((e,t)=>t%12==10),u={before:X(`before`,Z),turn:X(`turn`,20),lift:X(`lift`,38),zoom:X(`zoom`,1),pace:0,goes:!Y.has(`hold`),slow:Y.has(`slow`)},d=0,f=e=>{let[t,n]=[Math.round(innerWidth*devicePixelRatio),Math.round(innerHeight*devicePixelRatio)];(K.width!==t||K.height!==n)&&([K.width,K.height]=[t,n]);let i=u.slow?la:(e=>Math.min((Z-e+Q)*$/55,Math.max(.12,e*1.4)))(u.before),a=1-Math.exp(-e*(u.pace>i?5:3.5)),[o,s]=[Math.max(u.pace,.02),u.goes?i:.02];u.pace=o*(s/o)**a,!u.goes&&u.pace<.03&&(u.pace=0),u.before-=u.pace*e,u.before<=0&&(u.before=0,(d+=e)>4&&([u.before,u.pace,d]=[Z,0,0])),c.draw(r.getCurrentTexture().createView(),t,n,{...u,across:3.7*u.zoom})},p=async(e,r)=>{let i={},a=[];for(let n=0;n<e;n++){r?.(n),f(0),await t.queue.onSubmittedWorkDone(),await new Promise(e=>setTimeout(e,0));let e=[...c.painter.timer.last];for(let[t,n]of e)i[t]=[...i[t]??[],n];a.push(e.reduce((e,[,t])=>e+t,0))}let o=e=>[.5,.95,1].map(t=>+((e,t)=>e.toSorted((e,t)=>e-t)[Math.floor((e.length-1)*t)])(e,t).toFixed(2));return{size:[K.width,K.height],all:o(a),megabytes:c.bytes()/1e6,errors:n,...Object.fromEntries(Object.entries(i).map(([e,t])=>[e,o(t)]))}},m=!1;Object.assign(window,{bench:{view:u,draw:f,measure:p,run:c,errors:n,FIRST:Z,hold:()=>{m=!0}}}),K.onpointerdown=e=>K.setPointerCapture(e.pointerId),K.onpointermove=e=>{e.buttons&&(u.turn+=e.movementX*.25,u.lift=Math.max(-89,Math.min(89,u.lift+e.movementY*.25)))},K.addEventListener(`wheel`,e=>{e.preventDefault(),u.zoom=Math.max(.15,Math.min(3,u.zoom*Math.exp(e.deltaY*.0015)))},{passive:!1});let h=()=>{sa.textContent=u.goes?`Hold`:`Go on`,ca.textContent=u.slow?`Faster`:`Year by year`};h(),sa.onclick=()=>{u.goes=!u.goes,h()},ca.onclick=()=>{u.slow=!u.slow,u.goes=!0,h()},J.oninput=()=>{u.before=(e=>Math.min(Z,Math.max(0,Z+Q-Q*Math.exp(e*$))))(Number(J.value)),u.goes=!1,h()};let g=()=>{let e=C.body.worlds-l.filter(e=>e>=u.before).length,t=u.before;q.textContent=`${t>2e5?`${(4519+t/1e6).toFixed(1).replace(/^4/,`4,`)} million years ago`:t>=1.5?`${Math.round(t).toLocaleString(`en`)} years before the great impact`:`${Math.round(t*365)} days before the great impact`}. ${e} worlds`,(document.activeElement!==J||u.goes)&&(J.value=String((e=>Math.log((Z-e+Q)/Q)/$)(u.before)))},_=performance.now(),v=e=>{m||f(Math.min(.05,(e-_)/1e3)),g(),_=e,requestAnimationFrame(v)};requestAnimationFrame(v)})().catch(e=>{q.textContent=e.message});