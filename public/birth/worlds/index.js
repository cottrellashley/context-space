(function(){let e=document.createElement(`link`).relList;if(e&&e.supports&&e.supports(`modulepreload`))return;for(let e of document.querySelectorAll(`link[rel="modulepreload"]`))t(e);new MutationObserver(e=>{for(let n of e)if(n.type===`childList`)for(let e of n.addedNodes)e.tagName===`LINK`&&e.rel===`modulepreload`&&t(e)}).observe(document,{childList:!0,subtree:!0});function t(e){var t;if(e.ep)return;e.ep=!0;let n=(t={},e.integrity&&(t.integrity=e.integrity),e.referrerPolicy&&(t.referrerPolicy=e.referrerPolicy),t.credentials=e.crossOrigin===`use-credentials`?`include`:e.crossOrigin===`anonymous`?`omit`:`same-origin`,t);fetch(e.href,n).catch(()=>{})}})();var re={id:`assets/small-worlds`,kind:`small-worlds`,name:`The small worlds that became the Earth`,regions:[{role:`at`,region:{in:`solar-system`,place:{at:[0,0,0],radius:`2.6 au`},scale:[`0.02 au`,`12 au`],time:[`4563.432858 Ma`,`4519 Ma`]}}],about:`When the gas had gone, two dozen small worlds were left between the Sun and Jupiter. They ran into one another until a few were left. One of them became the Earth.`,sure:`guess`,sources:[{source:`wisdom-holman-1991`,where:`how the ways of the small worlds are followed`},{source:`duncan-1998`,where:`the form of it that is used`},{source:`chambers-1999`,where:`how two that come close are followed`},{source:`nimmo-2024`,where:`when the last great blow fell`}],numbers:{},files:{orbits:`orbits.bin`,meets:`meets.bin`},body:{ends:`4519 Ma`,disputes:[{about:`How many small worlds there were`,shown:{says:`24, each about as heavy as Mars. The number, their weights and where they began are chosen. Another choice gives other ways and other dates`},others:[{says:`a few dozen to a hundred, with many smaller ones among them that calm their ways`},{says:`fewer, because the inner worlds grew mostly from pebbles while there was still gas`}]},{about:`When the last great blow to the Earth fell`,shown:{says:`4,519 million years ago, where this run put it. It lies inside the likely range of 4,430 to 4,530`,source:`nimmo-2024`},others:[{says:`about 4,350 million years ago, the age of many of the Moon's rocks`}]}],chosen:[`This run was kept out of four, because its last great blow to the Earth falls inside the likely range.`,`All distances of the run are scaled by 1.19, so that the Earth ends where it is.`,`Two that touch become one. In truth a glancing blow may leave two.`,`Between two of the moments that were kept, the ways are not those of the run. They change evenly from one to the next.`,`The way of each world is bent a little before it meets another, so that both are in the same place when they do.`,`The rubble is not from the run. Its bits leave in every direction, at about the speed that it takes to get away from the new world.`],worlds:24,earth:7,before:[44432858,44430727,44430727,44425709,44425709,44412858.019073,44401975,44401975,44392858.038147,44383160,44383160,44372858.05722,44372653,44372653,44352858.076294,44332858.095367,44312858.114441,44292858.133514,44272858.152588,44252858.171661,44249402,44249402,44232858.190735,44212858.209808,44192857.752045,44172857.771118,44152857.790192,44132857.809265,44112857.828339,44092857.847412,44082287,44082287,44072857.866486,44052857.885559,44032857.904633,44028574,44028574,44012857.923706,43992857.94278,43972857.961853,43952857.980927,43932858,43912858.019073,43892858.038147,43872858.05722,43852858.076294,43832858.095367,43822798,43822798,43812858.114441,43792858.133514,43772858.152588,43732858.190735,43712858.209808,43706656,43706656,43692858.228882,43672857.771118,43652857.790192,43632857.809265,43592857.847412,43572857.866486,43552857.885559,43512857.923706,43492857.94278,43472857.961853,43432858,43392858.038147,43372858.05722,43332858.095367,43312858.114441,43272858.152588,43232858.190735,43192858.228882,43152857.790192,43112857.828339,43072857.866486,43032857.904633,42992857.94278,42952857.980927,42912858.019073,42852858.076294,42830850,42830850,42812858.114441,42752858.171661,42712858.209808,42652857.790192,42612857.828339,42552857.885559,42492857.94278,42432858,42372858.05722,42312858.114441,42252858.171661,42172857.771118,42112857.828339,42032857.904633,41972857.961853,41892858.038147,41812858.114441,41776594,41776594,41732858.190735,41652857.790192,41572857.866486,41492857.94278,41392858.038147,41312858.114441,41212857.732971,41112858.305176,41012857.923706,41010612,41010612,40912857.542236,40792857.656677,40692858.228882,40572858.343323,40472857.961853,40352858.076294,40212857.732971,40092857.847412,39972857.961853,39832857.61853,39692858.228882,39552857.885559,39412857.542236,39252857.694824,39092857.847412,38932858,38772858.152588,38704625,38704625,38592857.847412,38432858,38252857.694824,38052857.885559,37872857.580383,37672857.771118,37472857.961853,37272858.152588,37052857.885559,36832857.61853,36592857.847412,36372857.580383,36132857.809265,35872857.580383,35612858.305176,35352858.076294,35092857.847412,34812858.114441,34512857.923706,34506923,34506923,34212857.732971,33912857.542236,33592857.847412,33272858.152588,32952858.457764,32592857.847412,32252857.694824,31872858.534058,31512857.923706,31165480,31165480,31112858.305176,30732857.237061,30312857.160767,29892857.084473,29452858.457764,29310525,29310525,29012857.923706,28552858.839233,28072857.389648,27592857.847412,27092857.847412,26572857.389648,26032858.38147,25492857.465942,24912857.542236,24332857.61853,23732857.237061,23112858.305176,22492857.465942,21965636,21965636,21832857.61853,21152857.313354,20452858.457764,19752857.694824,19012857.923706,18252857.694824,17472858.915527,16672859.678467,15832859.525879,14992859.373291,14112858.305176,13192856.321533,12272858.152588,11312859.068115,10312859.068115,9312859.068115,8252857.694824,7172859.678467,6072857.389648,4932858,3752857.694824,2532856.474121,1292858.610352,12859.831055,.109514,0]}},ie=`data:application/octet-stream;base64,1qhyP8i0gb/Am706Q5AjPprgdECZVHBAg/swPQAAAAAAAJBBAACYQWJ9KUwAAAAAmeAXv7O5Hj/AO2y5QZ8oPkUvm8D7kpTA/fXxOwAAAAAAAOBAAAAAQXt4KUwAAAAAZ68aPw7K7r6tGoQ6FqRZPp++iEDUa7tAeZuVvQAAAAAAAKBAAACAQE5hKUwAAAAAKLmLvvZ2ED+N6OI6hSUePiO64sBDIlvASn3avQAAAAAAAIA/AAAAAO5OKUwAAAAA/Zs6vqfohT8EeN07hZlWPjVMvsDW2oS/z7VOPQAAAAAAAEBBAAAwQatEKUwAAAAA+o2CPzZfj7zi6NG8MZRzPvmt0j3BatBAtftBOwAAAAAAACBBAAAQQU7MKEwAAAAAopitP2t25D2dBaI73QdgPmIJML43TrRAgyDaPQAAAAAAAJBBAAC4QRwpKEwAAAAAu81Kv/yV3j42i4k7NWORPrtXUMBkKL7AEyCrPAAAAAAAAOBAAABwQaj0J0wAAAAABFTAvnQbBD9Z5r08N09VPrHLz8A8YovAj33QOwAAAAAAAIA/AADAQLQrJ0wAAAAAJ8wav6p1rb0mSi27t3qOPjIkpz9gAAHBtGSPPQAAAAAAAIA/AAAAQEi6JkwAAAAAqjpGP0XNmb4DOAC8PzX+PkLbI0Ainc5A9Fp1PgAAAAAAAOBAAACgQABjI0wAAAAA7flIv0f3Ej8q56Y9bZCJPtWQjMD/epvAyweIvgAAAAAAAEBBAACAQXRdH0wAAAAAckdVP0mIVDzS8Py8AcEUP3PbRr4nJt9ArNt4ugAAAAAAAOBAAABAQG1xHEwAAAAAuldsv781KT9ZcTw9DJP5PlREWMAStZbANnqlvQAAAAAAAEBBAACQQXylE0wAAAAAMCTXP1AFDD2v1z+9IhqtPnI1+b40hpZA65bvPQAAAAAAACBBAABgQSuiA0wAAAAAOyMUv8cNKj84y2Y7Q8WIP6TCn8B21ZPACAvGPgAAAAAAAOBAAABAQRTG7UsAAAAAxerAPoN5xL4nZm28/kO6PkFSnUCwvOxAD+yOvwAAAAAAAIA/AACgQR6f30sAAAAAFinMPo5nYj+M+Bw8B3yWP800u8ATIh5ASCchvgAAAAAAAOBAAABQQaKVp0sAAAAAzUUtPKPnez+SKY20YyijPyxJzMBx/xU9ixwosgAAAAAAAOBAAACIQQAAAAAAAAAA`,at=new URL(`orbits.bin`,import.meta.url).href,q=86400,i=365.2425,a=i*q,o=(e,t=0)=>{if(!Number.isFinite(e))return{day:e,second:0};let n=Math.floor(e),r=t+(e-n)*q,i=Math.floor(r/q),a=r-i*q;return a>=86400?{day:n+i+1,second:0}:{day:n+i+0,second:a+0}},s=e=>e%4==0&&e%100!=0||e%400==0,c=[0,31,59,90,120,151,181,212,243,273,304,334],l=(e,t,n)=>c[t-1]+(s(e)&&t>2?1:0)+n-1,u=(e,t)=>t===12?31:l(e,t+1,1)-l(e,t,1),d=e=>{let t=e-1;return 365*t+Math.floor(t/4)-Math.floor(t/100)+Math.floor(t/400)-730119},f=(e,t=1,n=1,r=0)=>o(d(e)+l(e,t,n),r*3600),p=(e,t,n)=>{let r=+(t<3),[i,a]=[e+4800-r,t+12*r-3];return n+Math.floor((153*a+2)/5)+365*i+Math.floor(i/4)-32083-2451545},m=e=>{if(!Number.isFinite(e))return{day:e,second:0};let t=Math.floor(e);return o(d(t),Math.round((e-t)*(e=>s(e)?366:365)(t)*q*1e3)/1e3)},h=f(-13786998e3),g=(e,t)=>e.day===t.day?e.second-t.second:e.day<t.day?-1:1,_=(e,t)=>e.day===t.day?t.second-e.second:(t.day-e.day)*q+(t.second-e.second),v=(e,t)=>_(e,t)/a,y=(e,t)=>{let n=Math.trunc(t/q);return o(e.day+n,e.second+(t-n*q))},b=(e,t)=>{let n=t*i,r=Math.trunc(n);return o(e.day+r,e.second+(n-r)*q)},x={ka:1e3,kyr:1e3,ma:1e6,myr:1e6,ga:1e9,gyr:1e9},S={s:1/a,second:1/a,seconds:1/a,min:60/a,minutes:60/a,h:3600/a,hours:3600/a,d:1/i,day:1/i,days:1/i,yr:1,year:1,years:1,...x},C=e=>{throw Error(`"${e}" is not a moment. Write a year (1754), a date (1754-07-10), "44 BC", "4568 Ma", "12 ka", "Bang + 380 kyr" or "4519 Ma + 16 hours".`)},ee=e=>{if(typeof e==`number`)return e;let t=/^\s*([\d.,]+(?:e[+-]?\d+)?)\s*([a-z]+)\s*$/i.exec(e),n=t&&S[t[2].toLowerCase()];if(!t||!n)throw Error(`"${e}" is not a stretch of time. Write "12 days", "300 years" or "20 Myr".`);return Number(t[1].replaceAll(`,`,``))*n},w=e=>Number(e.replaceAll(`,`,``)),T=e=>[e,e],E=e=>[f(e),f(e+1)],te=/^(-?\d{1,6})-(\d{2})(?:-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}(?:\.\d+)?))?)?)?(\s*\(?julian\)?)?$/i,ne=e=>{if(typeof e==`number`)return Number.isInteger(e)?E(e):T(m(e));if(typeof e!=`string`)return T(`bang`in e?b(h,e.bang):e);let t=e.trim();if(/^the bang$|^bang$/i.test(t))return T(h);let n=/^bang\s*\+\s*(.+)$/i.exec(t);if(n)return T(b(h,ee(n[1])));if(n=/^(.+?)\s+([+-])\s+([\d.,]+(?:e[+-]?\d+)?\s*[a-z]+)$/i.exec(t))return T(b(D(n[1]),ee(n[3])*(n[2]===`-`?-1:1)));if(n=/^([\d.,]+(?:e[+-]?\d+)?)\s*(ka|ma|ga)$/i.exec(t))return T(f(Math.round(2e3-w(n[1])*x[n[2].toLowerCase()])));if(n=/^([\d,]+)\s*(?:bc|bce)$/i.exec(t))return E(1-w(n[1]));if(n=/^(?:ad\s*)?(-?\d{1,6})(?:\s*(?:ad|ce))?$/i.exec(t))return E(Number(n[1]));if(!(n=te.exec(t)))return C(e);let[r,i,a]=[Number(n[1]),Number(n[2]),n[3]?Number(n[3]):0];if(i<1||i>12)return C(e);if(n[7]){let t=i===2?r%4==0?29:28:u(r,i);if(!a||a>t)return C(e)}else if(a>u(r,i))return C(e);if(!a)return[f(r,i),i===12?f(r+1):f(r,i+1)];let s=n[7]?o(p(r,i,a)):f(r,i,a);return n[4]?T(o(s.day,Number(n[4])*3600+Number(n[5])*60+Number(n[6]??0))):[s,o(s.day+1)]},D=e=>ne(e)[0],e=0x219c7bf72246c0,t=0x6da012f95c9e88,ae={m:1,km:1e3,cm:.01,mm:.001,um:1e-6,µm:1e-6,μm:1e-6,nm:1e-9,pm:1e-12,fm:1e-15,planck:1616255e-41,au:0x22d4ba5a6c,ly:e,kly:e*1e3,mly:e*1e6,gly:e*1e9,pc:t,kpc:t*1e3,mpc:t*1e6,gpc:t*1e9},O=e=>{if(typeof e==`number`)return e;let t=/^\s*(-?[\d.,]+(?:e[+-]?\d+)?)\s*([a-zµμ]+)\s*$/i.exec(e),n=t&&(ae[t[2]]??ae[t[2].toLowerCase()]);if(!t||!n)throw Error(`"${e}" is not a length. Write metres, or "30 km", "1.5 au", "0.1 nm".`);return Number(t[1].replaceAll(`,`,``))*n},oe={f32x3:[Float32Array,3],s8x4:[Int8Array,4],f32x2:[Float32Array,2],u8x4:[Uint8Array,4],u16:[Uint16Array,3],u32:[Uint32Array,3]},se=`mesh`,ce=8,le=e=>{let t=(t,n)=>new TextDecoder().decode(new Uint8Array(e).subarray(t,n));if(t(0,4)!==se)throw Error(`This is not a .mesh file.`);let n=`This .mesh file is cut short.`;if(e.byteLength<ce)throw Error(n);let r=ce+new DataView(e).getUint32(4,!0),i=(e=>Math.ceil(e/4)*4)(r);if(i>e.byteLength)throw Error(n);let{middle:a,radius:o,grades:s}=JSON.parse(t(ce,r));return{middle:a,radius:o,grades:s.map(({error:t,corners:r,faces:a,arrays:o})=>{let s=(t,r)=>{let[a,s]=o[t],[c,l]=oe[s];if(i+a+r*l*c.BYTES_PER_ELEMENT>e.byteLength)throw Error(n);return new c(e,i+a,r*l)};return{error:t,corners:r,faces:a,at:s(`at`,r),normal:s(`normal`,r),...o.uv&&{uv:s(`uv`,r)},...o.colour&&{colour:s(`colour`,r)},index:s(`index`,a)}}),rows:new Uint8Array(e,i)}},ue=[1/6.4,1/64],de=Math.PI/180,k=Math.PI/180,et=(e,t,n=0)=>{let r=t[0]*t[0],i=t[1]*t[1],a=1/Math.sqrt(r*(e[0]*e[0]+e[1]*e[1])+i*e[2]*e[2]);return[e[0]*(r*a+n),e[1]*(r*a+n),e[2]*(i*a+n)]},tt=(e,t)=>{let[n,r,i,a]=[Math.sin(e*k),Math.cos(e*k),Math.sin(t*k),Math.cos(t*k)];return[[-n,r,0],[-i*r,-i*n,a],[a*r,a*n,i]]},nt=e=>Math.log10(Math.max(1e-60,v(h,e))),rt=e=>{if(typeof e==`number`)return()=>e;let t=e.between??`smooth`,n=e.keys.map(([e])=>D(e)),r=e.keys.map(([,e])=>t===`ratio`?Math.log(e):e),i=n.length;if(!i)throw Error(`A track needs at least one key.`);let a=e.powers?(e,t)=>nt(t)-nt(e):(e,t)=>v(e,t),o=Array.from({length:i-1},(e,t)=>a(n[t],n[t+1])),s=o.findIndex(e=>!(e>0));if(s>=0)throw Error(`The keys of a track have to be in order of time: key ${s+2}.`);let c=t===`smooth`?it(o,r):[],l=t===`ratio`?Math.exp:e=>e;return e=>{if(g(e,n[0])<=0)return l(r[0]);if(g(e,n[i-1])>=0)return l(r[i-1]);let s=0,u=i-1;for(;u-s>1;){let t=s+u>>1;g(n[t],e)<=0?s=t:u=t}let[d,f]=[r[s],r[u]];if(t===`step`)return d;let p=o[s],m=a(n[s],e)/p;if(t!==`smooth`)return l(d+(f-d)*m);let[h,_]=[1-m,m*m];return(1+2*m)*h*h*d+m*h*h*p*c[s]+_*(3-2*m)*f-_*h*p*c[u]}},it=(e,t)=>{let n=e.map((e,n)=>(t[n+1]-t[n])/e);return t.map((r,i)=>{if(i===0||i===t.length-1)return 0;let[a,o]=[n[i-1],n[i]];if(a*o<=0)return 0;let[s,c]=[e[i-1],e[i]],[l,u]=[2*c+s,c+2*s];return(l+u)/(l/a+u/o)})},n=`// Where the small worlds are. Lengths are in au and times in years, so that a world at 1 au goes round once in 1.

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
`,ot=(e,{ends:t,before:n})=>{let r=_(e.when,D(t))/a,[i,o]=[0,n.length-1];for(;o-i>1;){let e=i+o>>1;n[e]>=r?i=e:o=e}let s=n[i]-n[i+1],c=Math.min(1,Math.max(0,(n[i]-r)/s)),l=c*s;return{row:i,part:c,gone:l,left:s-l,until:n[i],next:n[i+1]}},st=2**24,ct={id:`small-worlds`,about:`Small worlds that go round a young star and run into one another, with the rubble that each blow throws out.`,draws:[`small-worlds`],asks:{},gives:{au:`f32`,row:`u32`,part:`f32`,steps:`u32`,rest:`f32`,gone:`f32`,left:`f32`,until:`f32`,next:`f32`,earth:`u32`},state:(e,t)=>{let n=t.record.body,r=ot(e,n),i=Math.min(st-1,Math.floor(r.part*st));return{...r,au:t.radius/O(`1 au`),steps:i,rest:r.part*st-i,earth:n.earth}},tempo:`0.1 years`,lists:{orbits:{from:`orbits`,of:`vec4f`,count:15336},meets:{from:`meets`,of:`vec4f`,count:57}},parts:[{draw:`strokes`,on:{kept:1080,pieces:96},shader:n+`// The ways of the worlds, and of the rubble that was thrown out where two of them met.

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
`}]},lt=`// What the shader of every form can use. The engine puts this in front of it, and fills in the values.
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
  /// with the date. Leave it at \`BY_HEIGHT\` for level lines, and only the second number at 1e30 for lines that nothing crosses.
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
  /// How many metres apart the spots are that are being asked for. Leave out what is finer. Maps do so by themselves, and with
  /// a larger step they give the mean of a wider patch.
  step: f32,
  /// For \`ground\` and \`layer\`: the height that was found, in metres, and the slope as a normal in the axes of the globe.
  height: f32,
  normal: vec3f,
  /// Where that is on the tiles of the measured maps. Only the engine reads it. To look at a spot beside this one, ask
  /// for it with \`beside\`.
  spot: vec2f,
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
// And these, for a \`ground\` and a \`layer\`:
//
//   beside(at: Ground, east: f32, north: f32) -> Ground   the spot so many metres from this one. Stay within a few steps
//   a function for each of its maps, and one for its slope. See \`maps\` in \`form.ts\`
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
`,ut=`// How the cells of a globe lie. The engine writes a row of these for each room that the globe is drawn in.

/// A cell of a globe, as it lies in one room.
struct Patch {
  /// How far a spot lies from the middle of the cell, as a cubic in both directions: on the ball in metres, and then in x on
  /// the plan. See \`patch.ts\`.
  ball: array<vec4f, 16>,
  /// The same in y on the plan.
  plan: array<vec4f, 4>,
  /// The middle on the ball, in metres from that of the globe.
  middle: vec3f,
  /// How many metres apart the numbers of a tile of this level are.
  grain: f32,
  /// The middle once more, less whole rounds of 8,192 metres.
  metres: vec3f,
  /// How far its edge is folded down, in metres.
  fold: f32,
  /// Where the middle is in the room, on the ball and on the page.
  at: vec3f,
  /// How far the globe has become a page.
  flat_: f32,
  page: vec2f,
  /// How wide the whole plan is in the room.
  wide: f32,
  /// The cosine of the latitude at which a metre on the plan is a metre.
  true_: f32,
  /// How much flatter the globe is than a ball.
  round_: f32,
  /// The first of its looks. For each map there are four grains of one date, and then four of the next.
  looks: u32,
  /// For each map, how the date lies between the two that it is told for: see \`gone_over\`.
  dates: array<vec4f, 8>,
}
@group(2) @binding(0) var<storage, read> patches: array<Patch>;
`,dt=`// The light that something bright throws on the dark page round it. The page is made smaller step by step, and laid over
// itself. By day the page is paper, and nothing on it shines.

@group(1) @binding(0) var soft_: sampler;
@group(1) @binding(1) var from_: texture_2d<f32>;
@group(1) @binding(2) var a: texture_2d<f32>;
@group(1) @binding(3) var b: texture_2d<f32>;
@group(1) @binding(4) var c: texture_2d<f32>;
@group(1) @binding(5) var d: texture_2d<f32>;

struct Full { @builtin(position) at: vec4f, @location(0) uv: vec2f }
@vertex fn whole(@builtin(vertex_index) i: u32) -> Full {
  let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u));
  return Full(vec4f(p * 2.0 - 1.0, 0.0, 1.0), vec2f(p.x, 1.0 - p.y));
}

/// The mean of a patch, a little wider than what one dot stands for.
fn patch_(t: texture_2d<f32>, uv: vec2f, wide: f32) -> vec4f {
  let one = wide / vec2f(textureDimensions(t));
  var sum = vec4f(0.0);
  for (var y = -1; y <= 1; y++) {
    for (var x = -1; x <= 1; x++) {
      let w = (2.0 - abs(f32(x))) * (2.0 - abs(f32(y))) / 16.0;
      sum += w * textureSampleLevel(t, soft_, uv + vec2f(f32(x), f32(y)) * one, 0.0);
    }
  }
  return sum;
}

@fragment fn bright(v: Full) -> @location(0) vec4f {
  let p = patch_(from_, v.uv, 1.6);
  // what glows does, and so does a point of light. What is only lit by the Sun throws nothing
  let warm = max(p.r - p.b * 0.9, 0.0);
  return vec4f(p.rgb * max(smoothstep(0.22, 0.55, warm), p.a), 1.0);
}
@fragment fn smaller(v: Full) -> @location(0) vec4f { return patch_(from_, v.uv, 1.4); }

@fragment fn show(v: Full) -> @location(0) vec4f {
  let page = textureSampleLevel(from_, soft_, v.uv, 0.0).rgb;
  let halo = 0.16 * patch_(a, v.uv, 1.0) + 0.20 * patch_(b, v.uv, 1.0) + 0.24 * patch_(c, v.uv, 1.0) + 0.24 * patch_(d, v.uv, 1.0);
  let light = halo.rgb * vec3f(1.0, 0.72, 0.48) * room.night;
  return vec4f(page + light * (1.0 - page), 1.0);
}
`,en=`// Light and ink. This goes once over the whole picture, after everything in it has been laid down. It works out the light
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

/// How much of the lamp is seen past other things, 0 to 1. \`date\` is 0 for what stands there now, and 1 for the next date.
fn past_things(p: vec3f, n: vec3f, date: i32) -> f32 {
  let s = room.shade[0] * vec4f(p + n * room.dot_.x * 1.5, 1.0);
  let uv = s.xy * vec2f(0.5, -0.5) + 0.5;
  if (any(abs(s.xy) > vec2f(1.0))) { return 1.0; }
  let one = 1.0 / f32(textureDimensions(shades).x);
  var lit = 0.0;
  for (var i = 0; i < 9; i++) {
    let o = vec2f(f32(i % 3) - 1.0, f32(i / 3) - 1.0) * one * 1.1;
    lit += textureSampleCompareLevel(shades, in_shade, uv + o, date * 2, s.z);
  }
  return lit / 9.0;
}

/// How much of the sky is seen, roughly: what lies under a roof or between walls sees less of it. It asks how much of a
/// round patch above is covered, in the picture that is taken from straight above.
fn under_sky(p: vec3f, n: vec3f, date: i32) -> f32 {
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
    open += textureSampleCompareLevel(shades, in_shade, uv + out_ + vec2f(cos(a), sin(a)) * r * wide, date * 2 + 1, s.z);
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
    if (behind > 0.0) {
      rim = max(rim, eased(4.0, 12.0, abs(dot(r, n) - flat_) / wide + behind * 0.2));
      // a whole thing has its outline from however far it is seen
      if (thing_of(textureLoad(l_what, q, 0).r) != thing_of(what)) { rim = max(rim, eased(1.5, 5.0, behind)); }
    }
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
  let tooth = textureSampleLevel(chance_, round_, at.xy / room.fine * 0.0066, 0.0).w;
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
  var lit = lit_of(what);
  let shone = turned_ > 0.0 && grey(room.sunlight) > 1e-6;
  if (shone) { lit *= past_things(p, n, 0); }
  var open = under_sky(p, n, 0);
  if (room.next > 0.0) {
    // the shade of what comes and goes takes as long as they do
    let next = eased(0.25, 0.95, room.next);
    if (shone) { lit = mix(lit, lit_of(what) * past_things(p, n, 1), next); }
    open = mix(open, under_sky(p, n, 1), next);
  }
  open *= colour.a;
  // the ground about lies in the sun by day. On the dark page it is night, or there is no ground
  let level = room.sunlight * max(room.sun.z, 0.0) * (1.0 - room.night) + room.sky;
  let from_sky = room.sky * (0.62 + 0.38 * n.z) * open;
  // the ground about sends some of it back up
  let from_ground = level * vec3f(0.30, 0.27, 0.22) * (0.5 - 0.5 * n.z) * (0.35 + 0.65 * open);
  let through_ = through_of(what);
  let light = room.sunlight * lit * max(turned_, 0.0) + from_sky + from_ground
    + room.sunlight * lit * max(-turned_, 0.0) * through_;

  let glows = hand == GLOWS;
  let all = select(colour.rgb * light, light_out(colour), glows);
  // on the dark page light is drawn together, one stop for about every three, so that a dark rock beside a melted one is seen
  let c = shown(all * pow(max(grey(all), 1e-12), -0.36 * room.night) * room.exposure);
  let tone = grey(c);
  let loose = drift(at.xy);
  let blot = loose.z;
  // what comes to be is drawn as lines first, and then its colour runs in from one side
  let ran = 0.5 + 0.5 * blot;
  let laid = eased(0.0, 0.1, pen_.a * 1.52 - 0.42 - ran);
  let begun = mix(eased(0.0, 0.1, pen_.a * 1.8 - ran * 0.8), 1.0, laid);

  // the wash
  let night = room.night;
  var step_ = mix(tone, washes(clamp(tone + 0.045 * blot, 0.0, 1.0), 5.0), 0.65);
  var hue = max(mix(vec3f(1.0), c / max(tone, 0.02), 1.30), vec3f(0.0));

  // the lines: by day they are thicker where it is darker, and on the dark page where it is brighter
  let much = mix(0.80 * eased(0.70, 0.06, tone), eased(0.02, 0.75, tone), night);
  var rim = pen_.b;
  if (!is_lined(what)) { rim = outline(px, p, n, what, loose.xy * 0.7); }
  let line = max(ink_of(pen_.rg, much, press_of(loose)), rim * mix(1.0, 0.75, night)) * begun;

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
`,tn=`// What the pen has to know of every pixel. Everything that is drawn is first laid down here, whether it comes from a model
// or from a plate that was made before. Light and ink are added once, over all of it.

struct Layers {
  /// The colour without any light, and how open the spot is to the sky.
  @location(0) colour: vec4f,
  /// Which way it faces.
  @location(1) face: vec2f,
  /// The line of the pen that is nearest to it, in two numbers (see \`told\`), how much of an outline there is, and how far the
  /// spot has come to be.
  @location(2) ink: vec4f,
  /// What it is: see \`named\`.
  @location(3) what: u32,
}

/// The same for a dot of a plate, before anyone has looked for its outlines. It says nothing about ink, because a plate is
/// looked at from many heights, and lines are as broad on the screen from all of them.
struct Raw {
  @location(0) colour: vec4f,
  @location(1) face: vec2f,
  @location(2) what: u32,
  /// Metres above the sea.
  @location(3) high: f32,
  /// How far it has come to be, and when it changes while one date gives way to the next.
  @location(4) made: vec2f,
  /// Along what the lines run: see \`ruling\`.
  @location(5) rule: vec4u,
}

/// The number of the thing and of its part, the hand that draws it, how rough it is, how much light comes through it, how much
/// of the Sun reaches it past what is not in the picture of the shade, and whether its outline is known already.
fn named(number: u32, part: u32, hand: u32, rough: f32, through: f32, lit: f32, lined: bool) -> u32 {
  // things that lie side by side almost never get the same number, and nor do two parts of one thing. No thing gets 0, which
  // is nothing at all
  let mixed_ = part * 0x9e3779b1u;
  return ((number % 63u + 1u) << 26u) | (((mixed_ ^ (mixed_ >> 11u)) >> 6u) & 0x3ff0000u) | (hand & 7u)
    | (sixteenth(rough) << 3u) | (sixteenth(through) << 7u) | (sixteenth(lit) << 11u) | (select(0u, 1u, lined) << 15u);
}
/// The hand of what glows. It has all its light already, and \`colour\` holds that and not what the thing is made of.
const GLOWS = 7u;

/// Any light in four numbers of 8 bits: its colour, and how strong it is in doublings. \`odd\` is a number from 0 to 1 of the
/// pixel's own, so that no steps are seen.
fn light_in(light: vec3f, odd: f32) -> vec4f {
  let most = max(max(light.r, light.g), max(light.b, 1e-6));
  return vec4f(light / most, (log2(most) + 14.0) / 28.0 + (odd - 0.5) / 255.0);
}
fn light_out(v: vec4f) -> vec3f { return v.rgb * exp2(v.a * 28.0 - 14.0); }

fn sixteenth(x: f32) -> u32 { return u32(clamp(x, 0.0, 1.0) * 15.0 + 0.5); }
fn hand_of(what: u32) -> u32 { return what & 7u; }
fn rough_of(what: u32) -> f32 { return f32((what >> 3u) & 15u) / 15.0; }
fn through_of(what: u32) -> f32 { return f32((what >> 7u) & 15u) / 15.0; }
fn lit_of(what: u32) -> f32 { return f32((what >> 11u) & 15u) / 15.0; }
fn is_lined(what: u32) -> bool { return (what & 0x8000u) != 0u; }
/// The thing and its part in one number, and the thing alone.
fn number_of(what: u32) -> u32 { return what >> 16u; }
fn thing_of(what: u32) -> u32 { return what >> 26u; }
`,nn=`// The numbers of measured maps. A tile has 256 steps along a side, a number at each end, and one more on every side for the
// slope. They are whole numbers, because those lose nothing on the way. A chip cannot mix them, so they are mixed here.

/// How a spot of a cell is found in a tile. A cell may be shown from the tile of a coarser one that holds it.
struct Look {
  /// Where the cell begins: a whole number of numbers, and the part of a step that is left.
  whole: vec2u,
  part: vec2f,
  /// How many steps of the tile the cell is wide.
  scale: f32,
  /// A number is \`(middle + whole) * step\`.
  step: f32,
  /// The layer, and in the upper bits how the numbers go together: see \`NEAREST_ONE\` and \`COLOURS\`. Less than 0 if there is no
  /// tile.
  layer: i32,
  /// How far it has taken the place of what was there before it came.
  fresh: f32,
  middle: vec4f,
}
@group(2) @binding(1) var<storage, read> looks: array<Look>;
@group(2) @binding(2) var plain_: sampler;

/// Numbers that have no mean, so that only the closest one counts.
const NEAREST_ONE = 1;
/// Colours as the eye sees them, 0 to 255. Their light is mixed.
const COLOURS = 2;

const TILE = 259;
const NONE = -32768;
/// For each map and each date there are four grains to read from. Each is twice as coarse as the one before.
const GRAINS = 4u;
const LONG_AGO = 1e10;

/// The cell that is being drawn, and how far a spot moves on it for a metre to the east and one to the north.
var<private> cell_: u32;
var<private> by_: mat2x2f;

/// Which grain a spot is read from, and how much of it is shown. The rest is shown of the next one. It follows from how far
/// apart the spots are that are asked for, so nothing is ever read more finely than it can be seen.
fn grain_of(step: f32) -> vec2f {
  let d = log2(max(step, 1e-9) / patches[cell_].grain);
  let k = max(ceil(d - 0.5), 0.0);
  if (k >= f32(GRAINS - 1u)) { return vec2f(f32(GRAINS - 1u), 1.0); }
  return vec2f(k, eased(0.0, 0.35, k + 0.5 - d));
}

/// The number of a tile that lies before a spot, counted from the corner of the tile, and how far behind it the spot lies.
struct Near { i: vec2i, f: vec2f }
fn near_in(l: Look, spot: vec2f) -> Near {
  let q = l.part + spot * l.scale;
  let begins = vec2i(l.whole) % TILE;
  let i = clamp(vec2i(floor(q)) + begins, vec2i(1), vec2i(TILE - 3));
  return Near(i, q - vec2f(i - begins));
}

/// Light from the number of a colour.
fn light_of(v: vec4f) -> vec4f {
  let c = clamp(v / 255.0, vec4f(0.0), vec4f(1.0));
  return select(pow((c + 0.055) / 1.055, vec4f(2.4)), c / 12.92, c <= vec4f(0.04045));
}

/// Four by four numbers round a spot, in rows. \`base\` is taken off each, so that nothing of a slope is lost in high ground.
fn rows_of(tiles: texture_2d_array<i32>, l: Look, band: i32, i: vec2i, usual: f32, base: f32) -> mat4x4f {
  let first = vec2i(l.whole) / TILE * TILE + i;
  let one = 1.0 / vec2f(textureDimensions(tiles).xy);
  let layer = (l.layer & 0xffff) + band;
  let middle = l.middle[band] * l.step;
  let colours = (l.layer >> 16u) == COLOURS;
  var g: array<vec4f, 4>;
  for (var k = 0; k < 4; k++) {
    let v = textureGather(0, tiles, plain_, vec2f(first + vec2i(k & 1, k >> 1u) * 2) * one, layer);
    var n = vec4f(v) * l.step + (middle - base);
    if (colours) { n = light_of(vec4f(v) * l.step + middle) - base; }
    g[k] = select(n, vec4f(usual - base), v == vec4i(NONE));
  }
  return mat4x4f(
    vec4f(g[0].wz, g[1].wz), vec4f(g[0].xy, g[1].xy), vec4f(g[2].wz, g[3].wz), vec4f(g[2].xy, g[3].xy),
  );
}

/// How much each of four numbers in a row counts for a spot between the second and the third, and how that changes from there.
/// With \`soft\` at 0 it is as sharp as the numbers allow. With 1 it bends so smoothly that no kink shows from close by.
fn taps(f: f32, soft: f32) -> mat2x4f {
  let first = f < 0.5;
  let t = select(f - 1.0, f, first);
  let p = vec3f(0.5 * (0.5 - t) * (0.5 - t), 0.75 - t * t, 0.5 * (0.5 + t) * (0.5 + t));
  let dp = vec3f(t - 0.5, -2.0 * t, t + 0.5);
  let w = select(vec4f(0.0, p), vec4f(p, 0.0), first);
  let d = select(vec4f(0.0, dp), vec4f(dp, 0.0), first);
  let g = 1.0 - f;
  let c = vec4f(g * g * g, 4.0 - 6.0 * f * f + 3.0 * f * f * f, 4.0 - 6.0 * g * g + 3.0 * g * g * g, f * f * f) / 6.0;
  let dc = vec4f(-g * g, 3.0 * f * f - 4.0 * f, 4.0 * g - 3.0 * g * g, f * f) * 0.5;
  return mat2x4f(mix(w, c, soft), mix(d, dc, soft));
}

/// The number at a spot among four by four, and how much it changes for each metre to the east and to the north.
fn mixed_from(rows: mat4x4f, f: vec2f, scale: f32, base: f32, step: f32) -> vec3f {
  let wide = patches[cell_].grain * 256.0 / scale;
  let soft = clamp(wide / step - 1.0, 0.0, 1.0);
  let x = taps(f.x, soft);
  let y = taps(f.y, soft);
  let along = x[0] * rows;
  let slope = vec2f(dot(x[1] * rows, y[0]), dot(along, y[1])) * scale;
  return vec3f(base + dot(along, y[0]), slope * by_);
}
fn base_of(l: Look, band: i32) -> f32 {
  return select(l.middle[band] * l.step, 0.0, (l.layer >> 16u) == COLOURS);
}

/// What one tile says at a spot. \`usual\` stands where nobody measured.
fn read_tile(tiles: texture_2d_array<i32>, l: Look, band: i32, usual: f32, at: Ground) -> vec3f {
  if (l.layer < 0) { return vec3f(usual, 0.0, 0.0); }
  if ((l.layer >> 16u) == NEAREST_ONE) {
    let i = clamp(vec2i(round(l.part + at.spot * l.scale)) + vec2i(l.whole) % TILE, vec2i(0), vec2i(TILE - 1));
    let v = textureLoad(tiles, vec2i(l.whole) / TILE * TILE + i, (l.layer & 0xffff) + band, 0).r;
    return vec3f(select((l.middle[band] + f32(v)) * l.step, usual, v == NONE), 0.0, 0.0);
  }
  let n = near_in(l, at.spot);
  let base = base_of(l, band);
  return mixed_from(rows_of(tiles, l, band, n.i, usual, base), n.f, l.scale, base, at.step);
}

/// The dates that a map is told for: how far this one lies from the first to the second, 0 to 1, how many years are left to the
/// second, and how many have gone by since the first.
fn gone_over(age: vec4f, date: vec4f) -> vec4f {
  return select(select(vec4f(0.0), vec4f(1.0), age >= vec4f(date.y)), vec4f(date.x), age < vec4f(0.0));
}

/// The same between two dates. \`ages\` says for each number how many years before the second date its place was made anew. Each
/// number is taken from the one date or the other before they are mixed, so what is mixed is the ground of one moment.
fn read_grain(
  tiles: texture_2d_array<i32>, ages: texture_2d_array<i32>, first: u32, first_age: i32, band: i32, usual: f32,
  at: Ground, date: vec4f,
) -> vec3f {
  let a = looks[first];
  let b = looks[first + GRAINS];
  if (date.x <= 0.0 || b.layer < 0) { return read_tile(tiles, a, band, usual, at); }
  if (a.layer < 0) { return read_tile(tiles, b, band, usual, at); }
  var gone = date.x;
  if (first_age >= 0) {
    let s = looks[first_age];
    if (s.layer >= 0 && a.scale == b.scale && s.scale == b.scale && (a.layer >> 16u) != NEAREST_ONE) {
      let n = near_in(a, at.spot);
      let base = base_of(a, band);
      var rows = rows_of(tiles, a, band, n.i, usual, base);
      let next = rows_of(tiles, b, band, n.i, usual, base);
      let age = rows_of(ages, s, 0, n.i, -1.0, 0.0);
      for (var r = 0; r < 4; r++) { rows[r] = mix(rows[r], next[r], gone_over(age[r], date)); }
      return mixed_from(rows, n.f, a.scale, base, at.step);
    }
    gone = gone_over(vec4f(read_tile(ages, s, 0, -1.0, at).x), date).x;
  }
  return mix(read_tile(tiles, a, band, usual, at), read_tile(tiles, b, band, usual, at), gone);
}

/// What a map says at a spot, from the grain that can be seen there. \`first\` is the first of its looks.
fn read_map(
  tiles: texture_2d_array<i32>, ages: texture_2d_array<i32>, first: u32, first_age: i32, band: i32, usual: f32,
  at: Ground, date: vec4f,
) -> vec3f {
  let grain = grain_of(at.step);
  let k = u32(grain.x);
  let own = read_grain(tiles, ages, first + k, first_age + i32(k), band, usual, at, date);
  var fresh = looks[first + k].fresh;
  if (date.x > 0.0) { fresh = min(fresh, looks[first + GRAINS + k].fresh); }
  let much = grain.y * fresh;
  if (much >= 1.0 || k == GRAINS - 1u) { return own; }
  // where there is nothing finer, two grains are the same tile
  if (is_next(first + k) && (date.x <= 0.0 || is_next(first + GRAINS + k))) { return own; }
  return mix(read_grain(tiles, ages, first + k + 1u, first_age + i32(k) + 1, band, usual, at, date), own, much);
}
fn is_next(i: u32) -> bool {
  return looks[i].layer == looks[i + 1u].layer && all(looks[i].whole == looks[i + 1u].whole);
}

/// How many years ago the ground of a spot was made anew.
fn read_ago(ages: texture_2d_array<i32>, first: u32, at: Ground, date: vec4f) -> f32 {
  let k = u32(grain_of(at.step).x);
  if (date.x > 0.0) {
    let next = read_tile(ages, looks[first + GRAINS + k], 0, -1.0, at).x;
    if (next >= date.y) { return next - date.y; }
  }
  let age = read_tile(ages, looks[first + k], 0, -1.0, at).x;
  return select(age + date.z, LONG_AGO, age < 0.0);
}
`,rn=`// Lays the page down from its plates. For every pixel it finds the plate and the dot in it, and works out the ink for just
// this height above the ground. So lines are as sharp and as broad on the screen from every height, and they lie still.

struct Sheet {
  /// Where the top left corner of the picture is, in dots, counted from the first plate of this sheet.
  corner: vec2f,
  /// How many dots a pixel is wide.
  step: f32,
  /// How much of this sheet is shown. The rest is shown of the one after it.
  much: f32,
  /// How many plates there are across and down, and where the first of them stands in the list.
  across: u32,
  down: u32,
  first: u32,
  /// How many metres a dot is wide.
  metres: f32,
  /// Where the slanted lines begin, in dots.
  slanted: f32,
}
struct Sheets {
  /// The ground as it is, in one level or two, and then the same of the next date.
  sheets: array<Sheet, 4>,
  /// For each plate of a sheet: its place in the stack, or less than 0 if there is none, how large a dot of this sheet is in
  /// its own, and where the square begins in it. A square may be shown from a coarser plate until its own is ready.
  plates: array<vec4f, 1024>,
}
@group(1) @binding(0) var<uniform> page: Sheets;
@group(1) @binding(1) var p_colour: texture_2d_array<f32>;
@group(1) @binding(2) var p_high: texture_2d_array<u32>;
@group(1) @binding(3) var p_ink: texture_2d_array<f32>;
@group(1) @binding(4) var p_rule: texture_2d_array<u32>;

struct Laid {
  @location(0) colour: vec4f,
  @location(1) face: vec2f,
  @location(2) ink: vec4f,
  @location(3) what: u32,
  @builtin(frag_depth) depth: f32,
}
struct Read {
  here: bool,
  colour: vec4f,
  face: vec3f,
  ink: vec4f,
  what: u32,
  depth: f32,
  /// Metres above the sea.
  high: f32,
  /// When it changes, while one date gives way to the next.
  turn: f32,
}

@vertex fn whole(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  return vec4f(f32(i & 1u) * 4.0 - 1.0, f32(i >> 1u) * 4.0 - 1.0, 0.0, 1.0);
}

/// How much ink an outline leaves. \`near\` is 1 on the line and 0 so far from it that nothing is known, \`half\` is half its
/// width in pixels, and \`px\` how many pixels a dot is wide.
fn outlined(near: f32, half: f32, px: f32) -> f32 {
  let d = (1.0 - near) * NEAREST;
  // between two dots a line looks a little farther away than it is
  return stroke(sqrt(max(d * d - 0.17, 0.0)) * px, half) * clamp(near * 12.0, 0.0, 1.0);
}

/// Which plate of a sheet lies under a spot, counted from its first one, and less than 0 if there is none.
fn under(sheet: Sheet, d: vec2f) -> i32 {
  let cell = floor(d / vec2f(DOTS, ROWS));
  if (any(cell < vec2f(0.0)) || cell.x >= f32(sheet.across) || cell.y >= f32(sheet.down)) { return -1; }
  return i32(cell.y) * i32(sheet.across) + i32(cell.x);
}

fn read(sheet: Sheet, px: vec2f, loose: vec4f) -> Read {
  var o: Read;
  let d = sheet.corner + px * sheet.step;
  let k = under(sheet, d);
  if (k < 0) { return o; }
  let plate = page.plates[sheet.first + u32(k)];
  if (plate.x < 0.0) { return o; }
  let size = vec2f(DOTS, ROWS);
  let q = plate.zw + (d - floor(d / size) * size) * plate.y;
  let layer = i32(plate.x);
  let i = vec2i(floor(q)) + RIM;
  let high = textureLoad(p_high, i, layer, 0).rg;
  o.what = high.y & 0xffffu;
  if (o.what == 0u) { return o; }
  o.here = true;

  let uv = (q + f32(RIM)) / vec2f(textureDimensions(p_colour).xy);
  o.colour = textureSampleLevel(p_colour, smooth_, uv, layer, 0.0);
  let kept = textureSampleLevel(p_ink, smooth_, uv, layer, 0.0);
  o.face = unfolded((vec2f(f32(high.y >> 24u), f32((high.y >> 16u) & 255u)) - 127.0) / 127.0);

  // the face goes on from the middle of the dot to this pixel, as a plane
  let off = (fract(q) - 0.5) * vec2f(1.0, -1.0);
  let by = min(dot(o.face, room.toward), -0.08);
  let right = room.right - room.toward * dot(o.face, room.right) / by;
  let up = room.up - room.toward * dot(o.face, room.up) / by;
  // in dots of this sheet
  let tall = bitcast<f32>(high.x) / sheet.metres + clamp(right.z * off.x + up.z * off.y, -2.0, 2.0) / plate.y;

  let on = (px - 0.5 * room.size) * vec2f(1.0, -1.0);
  o.high = tall * sheet.metres;
  let from_middle = tall - room.base / sheet.metres;
  let far = (from_middle / sheet.step - room.up.z * on.y) / room.toward.z;
  let wide = 2.0 / (room.high * room.size.y);
  o.depth = room.deep.x + room.deep.y * far * wide;

  // the lines on its face
  var line = NO_LINE;
  if (hand_of(o.what) != BARE) {
    let rule = textureLoad(p_rule, min(i, vec2i(textureDimensions(p_rule).xy) - 1), layer * RULED, 0);
    if (rule.z != 0u) {
      let a = unruled(rule.x, rule.z, off * vec2f(1.0, -1.0));
      let b = unruled(rule.y, rule.w, off * vec2f(1.0, -1.0));
      let px_ = sheet.step * plate.y;
      line = own_lines(vec2f(a.x, a.y * px_), vec2f(b.x, b.y * px_), loose);
    } else {
      // where it is on the plan, in dots
      let ground = vec3f(d.x, -d.y / SLANT - tall * LEAN, tall);
      let slanted = sheet.slanted + dot(ground, SLANTED);
      line = level_lines(
        vec2f(tall * sheet.metres, length(vec2f(right.z, up.z)) * sheet.step * sheet.metres),
        vec2f(slanted, length(vec2f(dot(right, SLANTED), dot(up, SLANTED))) * sheet.step),
        level_of(o.face), loose,
      );
    }
  }
  // the outline of a whole thing is broad, and the lines inside it are fine. A pen presses now more and now less
  let wide_dot = 1.0 / (sheet.step * plate.y);
  let press = (1.0 + 0.35 * loose.z) * room.fine;
  let outline = max(outlined(kept.x, 0.85 * press, wide_dot), 0.9 * outlined(kept.y, 0.30 * press, wide_dot));
  o.ink = vec4f(line, outline, kept.z);
  o.turn = kept.w;
  return o;
}

/// The ground at one date. Two sheets may show the same thing, one of them finer. Only their colours and outlines are not
/// quite the same, and those go over from one to the other.
fn ground_at(date: u32, px: vec2f, loose: vec4f) -> Read {
  var a = read(page.sheets[date], px, loose);
  let much = page.sheets[date].much;
  if (much < 1.0) {
    let b = read(page.sheets[date + 1u], px, loose);
    if (!a.here) { return b; }
    if (b.here) {
      a.colour = mix(b.colour, a.colour, much);
      a.ink = vec4f(a.ink.xy, mix(b.ink.zw, a.ink.zw, much));
    }
  }
  return a;
}

/// Whether a spot is shown from another plate at the next date.
fn changes(px: vec2f) -> bool {
  let sheet = page.sheets[0];
  let k = under(sheet, sheet.corner + px * sheet.step);
  return k >= 0 && any(page.plates[sheet.first + u32(k)] != page.plates[page.sheets[2].first + u32(k)]);
}

/// The next date is drawn over this one. First come the lines of what is new, and then its colour runs in from somewhere. Each
/// thing has its own moment for it.
fn redrawn(a: Read, b: Read, loose: vec4f) -> Read {
  // whatever stands higher is what comes or goes
  let turn = select(b.turn, a.turn, a.here && (!b.here || a.high > b.high + 0.2));
  let t = clamp((room.next - 0.55 * turn) / 0.45, 0.0, 1.0);
  let ran = 0.5 + 0.5 * loose.z;
  let drawn = eased(0.0, 0.2, t * 1.8 - ran * 0.6);
  let laid = eased(0.0, 0.2, t * 1.8 - 0.6 - ran);
  var o = a;
  if (laid > 0.5 || !a.here) { o = b; }
  if (a.here && b.here) { o.colour = mix(a.colour, b.colour, laid); }
  o.ink.z = max(a.ink.z * (1.0 - laid), b.ink.z * drawn);
  return o;
}

@fragment fn lay(@builtin(position) at: vec4f) -> Laid {
  let loose = drift(at.xy);
  var a = ground_at(0u, at.xy, loose);
  if (room.next > 0.0 && changes(at.xy)) { a = redrawn(a, ground_at(2u, at.xy, loose), loose); }
  if (!a.here) { discard; }
  return Laid(a.colour, folded(a.face), a.ink, a.what, a.depth);
}
`,an=`// Where a pen would go over a surface. The lines lie on the thing, and stay there while the view moves.
//
// A line runs along all spots where the \`rule\` of the surface is the same number. On the screen the lines are about
// \`APART\` apart. When the view comes closer they draw apart, and a new one grows between every two. So their number never
// jumps, and none of them ever moves.

/// The line that is nearest to a spot: how many pixels away it is, and how far it has grown, 0 to 1.
///
/// \`s\` is the rule at this spot, and \`grade\` how much it changes from one pixel to the next.
fn ruled(s: f32, grade: f32, sway: f32) -> vec2f {
  let level = log2(max(grade * APART * room.fine, 1e-30));
  let whole = floor(level);
  let size = exp2(whole + 1.0);
  let px = size / max(grade, 1e-30);
  // every second line is a young one
  let away = 0.5 - abs(fract(s / size + sway) - 0.5);
  let young = 1.0 - (level - whole);
  if (away * max(young, 1e-3) <= 0.5 - away) { return vec2f(away * px, 1.0); }
  return vec2f((0.5 - away) * px, young);
}

/// When there is a line: always, only in the shade, or only where it is darkest.
const ALWAYS = 0u;
const IN_SHADE = 1u;
const IN_DARK = 2u;

/// A line in two numbers from 0 to 1: how far away it is, and how far it has grown together with when there is one.
fn told(line: vec2f, much: f32, when: u32) -> vec2f {
  return vec2f(clamp(line.x / (APART * room.fine), 0.0, 1.0),
    (f32(when) * 64.0 + floor(clamp(line.y * much, 0.0, 1.0) * 63.0 + 0.5)) / 255.0);
}
const NO_LINE = vec2f(1.0, 0.0);

/// How much ink there is at a spot, from what was told of the line that is nearest to it. \`dark\` is how dark it is there, and
/// \`press\` how hard the pen is pressed: 1 on average.
fn ink_of(told_: vec2f, dark: f32, press: f32) -> f32 {
  let code = u32(told_.y * 255.0 + 0.5);
  let much = array(dark, 1.2 * dark - 0.28, 1.7 * dark - 0.95, 0.0)[code >> 6u] * f32(code & 63u) / 63.0;
  return stroke(told_.x * APART * room.fine, 0.33 * APART * room.fine * press * max(much, 0.0));
}
/// How much of a pixel lies under a stroke. \`away\` is how far its middle is from that of the stroke, and \`half\` half the width
/// of the stroke. A stroke that is finer than a pixel is a faint one.
fn stroke(away: f32, half: f32) -> f32 {
  return clamp(half - away + 0.5, 0.0, min(1.0, 2.0 * half));
}

/// Lines cross others only where it is darkest, and give way to them wherever the two meet.
fn crossed(first: vec2f, second: vec2f, when: u32) -> vec2f {
  if (first.x < 0.16 * APART * room.fine * first.y || first.x < second.x) { return told(first, 1.0, when); }
  return told(second, 1.0, IN_DARK);
}

/// A slant that lines take on level ground, where lines of one height would run apart.
const SLANTED = vec3f(0.9056, 0.3522, 0.2362);

/// Lines of one height. On level ground the slanted ones take over, but only in the shade, so that a shadow stands out on it.
/// Each measure comes with its change from one pixel to the next, and \`level_\` says how level the ground is.
fn level_lines(high: vec2f, slanted: vec2f, level_: f32, loose: vec4f) -> vec2f {
  let sway = sway_of(loose);
  let other = ruled(slanted.x, slanted.y, -sway);
  if (level_ > 0.5) { return told(other, 2.0 * level_ - 1.0, IN_SHADE); }
  var first = ruled(high.x, high.y, sway);
  first.y *= 1.0 - 2.0 * level_;
  return crossed(first, other, ALWAYS);
}

/// Lines along a rule that the surface gives, and those that cross them.
fn own_lines(first: vec2f, second: vec2f, loose: vec4f) -> vec2f {
  let sway = sway_of(loose);
  if (second.x > 1e29) { return told(ruled(first.x, first.y, sway), 1.0, ALWAYS); }
  return crossed(ruled(first.x, first.y, sway), ruled(second.x, second.y, -sway), ALWAYS);
}

/// No line is quite straight, and none is quite even.
fn sway_of(loose: vec4f) -> f32 { return 0.13 * loose.x; }
fn press_of(loose: vec4f) -> f32 { return 1.0 + 0.45 * loose.y; }

fn level_of(n: vec3f) -> f32 { return eased(0.86, 0.97, abs(n.z)); }

/// A rule in four numbers of 16 bits, for a dot of a plate. The rule may be any number, however large. A chip could not
/// keep all of it exactly enough, but the pen only needs to know where between two lines a dot lies. So whole rounds are left
/// out. A round is a power of two, and always many lines wide.
///
/// \`right\` and \`down\` say how much it changes from one dot to the next.
fn ruling(s: vec2f, right: vec2f, down: vec2f) -> vec4u {
  if (s.x > 1e29) { return vec4u(0u); }
  let a = ruling_of(s.x, vec2f(right.x, down.x));
  let b = ruling_of(s.y, vec2f(right.y, down.y));
  return vec4u(a.x, b.x, a.y, b.y);
}
fn ruling_of(s: f32, per: vec2f) -> vec2u {
  let grade = u32(clamp(round((log2(max(length(per), 1e-20)) + 20.0) * 8.0), 1.0, 255.0));
  let round_ = exp2(floor(f32(grade) / 8.0) - 12.0);
  let way = u32(round((atan2(per.y, per.x) / 6.283185 + 1.0) * 256.0)) & 255u;
  return vec2u(u32(floor(fract(s / round_) * 65536.0)) & 0xffffu, (grade << 8u) | way);
}
/// The rule so far from the middle of the dot, less whole rounds, and how much it changes from one dot to the next.
fn unruled(at: u32, how: u32, off: vec2f) -> vec2f {
  let grade = f32(how >> 8u) / 8.0;
  let per = exp2(grade - 20.0);
  let way = f32(how & 255u) / 256.0 * 6.283185;
  return vec2f((f32(at) + 0.5) / 65536.0 * exp2(floor(grade) - 12.0) + per * dot(vec2f(cos(way), sin(way)), off), per);
}
`,on=`// Makes a plate from what was laid down for it. A plate is a square of the ground as the one angle sees it. It is made
// once and looked at many times, so all that can be found out beforehand is found out here: above all, where its outlines
// are. The room in here is that of the plate, and lengths are told in dots.
//
// A dot is seldom all of one kind. So a plate gets better when it is laid down more than once, each time moved aside by a
// part of a dot, and the mean of all is kept.

@group(1) @binding(0) var r_colour: texture_2d<f32>;
@group(1) @binding(1) var r_face: texture_2d<f32>;
@group(1) @binding(2) var r_what: texture_2d<u32>;
@group(1) @binding(3) var r_high: texture_2d<f32>;
@group(1) @binding(4) var r_made: texture_2d<f32>;
@group(1) @binding(5) var r_rule: texture_2d<u32>;
@group(2) @binding(0) var r_pairs: texture_2d<f32>;
@group(2) @binding(1) var r_crowd: texture_2d<f32>;
@group(2) @binding(2) var s_colour: texture_2d<f32>;
@group(2) @binding(3) var s_face: texture_2d<f32>;
@group(2) @binding(4) var s_lines: texture_2d<f32>;
@group(2) @binding(5) var s_here: texture_2d<f32>;

@vertex fn whole(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  return vec4f(f32(i & 1u) * 4.0 - 1.0, f32(i >> 1u) * 4.0 - 1.0, 0.0, 1.0);
}

/// One dot: where it is, counted in dots from the middle of the plate, and how far along the line of sight.
struct Dot { at: vec3f, far: f32, face: vec3f, what: u32 }

fn dot_at(i: vec2i) -> Dot {
  var o: Dot;
  o.what = textureLoad(r_what, i, 0).r;
  if (o.what == 0u) { return o; }
  let on = (vec2f(i) + 0.5 - 0.5 * room.size) * vec2f(1.0, -1.0);
  let high = (textureLoad(r_high, i, 0).r - room.base) * DOTS / room.metres;
  o.far = (high - room.up.z * on.y) / room.toward.z;
  o.at = room.right * on.x + room.up * on.y + room.toward * o.far;
  o.face = unfolded(textureLoad(r_face, i, 0).xy);
  return o;
}

/// How strong a line there is between two dots that lie side by side: a broad one round a whole thing, and a fine one where
/// a face turns away or where two parts meet.
fn between(a: Dot, b: Dot) -> vec2f {
  if (a.what == 0u && b.what == 0u) { return vec2f(0.0); }
  if (a.what == 0u || b.what == 0u) { return vec2f(1.0, 1.0); }
  // how far the one that lies behind is from the plane of the other
  let n = select(b.face, a.face, a.far < b.far);
  let behind = abs(a.far - b.far);
  let off = abs(dot(b.at - a.at, n)) + behind * 0.2;
  var fine = eased(4.0, 12.0, off);
  // the outline of a whole thing is broad from however far it is seen, and so is that of a part which stands far out
  let whole_ = thing_of(a.what) != thing_of(b.what);
  let broad = max(eased(40.0, 130.0, behind), eased(1.5, 5.0, behind) * f32(whole_)) * max(fine, f32(whole_));
  fine = max(fine, 0.72 * eased(0.75, 0.25, dot(a.face, b.face)));
  let own = number_of(a.what);
  let other = number_of(b.what);
  if (own != other) { fine = max(fine, 0.8); }
  return vec2f(broad, fine);
}

/// For each dot, how strong the line to its right is and the one below it: broad in x and y, fine in z and w.
@fragment fn pairs(@builtin(position) at: vec4f) -> @location(0) vec4f {
  let i = vec2i(at.xy);
  let most = vec2i(room.size) - 1;
  let own = dot_at(i);
  let right = between(own, dot_at(min(i + vec2i(1, 0), most)));
  let below = between(own, dot_at(min(i + vec2i(0, 1), most)));
  return vec4f(right.x, below.x, right.y, below.y);
}

/// How much of each block of four by four dots is taken up by fine lines.
@fragment fn crowd(@builtin(position) at: vec4f) -> @location(0) vec4f {
  let one = 1.0 / vec2f(textureDimensions(r_pairs));
  let uv = floor(at.xy) * 4.0 * one;
  var sum = 0.0;
  for (var i = 0; i < 4; i++) {
    let p = textureSampleLevel(r_pairs, smooth_, uv + vec2f(1.0 + 2.0 * f32(i & 1), 1.0 + 2.0 * f32(i >> 1)) * one, 0.0);
    sum += p.z + p.w;
  }
  return vec4f(sum / 8.0);
}

/// What is added up over all times that a plate is laid down. The chip multiplies each time by how much it counts.
struct Sum {
  @location(0) colour: vec4f,
  /// Which way it faces, and how far it has come to be.
  @location(1) face: vec4f,
  /// How much ink of outlines there is: from edges that stand up in x and y, and from those that lie down in z and w. The
  /// first of each two is for broad lines.
  @location(2) lines: vec4f,
  /// Whether there is anything at all.
  @location(3) here: f32,
}

/// How wide the ink of one stretch of an outline spreads, in dots.
const SPREAD = 1.1;

@fragment fn add(@builtin(position) at: vec4f) -> Sum {
  let i = vec2i(at.xy);
  // The outline goes along the edges of dots, up and down stairs. Each edge leaves a soft blot, and together the blots make
  // a smooth ridge. Edges that stand up and edges that lie down are added up apart, because a slanting line has both.
  var stood = vec2f(0.0);
  var lay = vec2f(0.0);
  for (var y = -3; y <= 3; y++) {
    for (var x = -3; x <= 3; x++) {
      let p = textureLoad(r_pairs, clamp(i + vec2i(x, y), vec2i(0), vec2i(room.size) - 1), 0);
      let o = vec2f(f32(x), f32(y)) - room.aside;
      let r = o + vec2f(0.5, 0.0);
      let b = o + vec2f(0.0, 0.5);
      stood += strong(p.xz) * exp(-dot(r, r) / (2.0 * SPREAD * SPREAD));
      lay += strong(p.yw) * exp(-dot(b, b) / (2.0 * SPREAD * SPREAD));
    }
  }
  // where fine lines would crowd each other, a pen leaves them out
  let block = 1.0 / vec2f(textureDimensions(r_crowd));
  let here = at.xy * 0.25 * block;
  var many = 0.0;
  for (var k = 0; k < 4; k++) {
    many += textureSampleLevel(r_crowd, smooth_, here + (vec2f(f32(k & 1), f32(k >> 1)) - 0.5) * 1.6 * block, 0.0).r * 0.25;
  }
  let much = vec2f(1.0, eased(0.21, 0.13, many));
  var o: Sum;
  o.lines = vec4f(stood * much, lay * much) / (SPREAD * 2.5066);
  if (textureLoad(r_what, i, 0).r == 0u) { return o; }
  o.colour = textureLoad(r_colour, i, 0);
  o.face = vec4f(unfolded(textureLoad(r_face, i, 0).xy), textureLoad(r_made, i, 0).r);
  o.here = 1.0;
  return o;
}

/// A weaker line is a thinner one. So its ridge is lower, by as much as makes it narrower.
fn strong(s: vec2f) -> vec2f {
  let thin = (1.0 - s) * 1.3 / SPREAD;
  return exp(-0.5 * thin * thin) * clamp(s * 5.0, vec2f(0.0), vec2f(1.0));
}

struct Plate {
  @location(0) colour: vec4f,
  /// The height above the sea as it is, and which way the dot faces beside what it is.
  @location(1) high: vec2u,
  /// How close the nearest broad and fine lines are, how far it has come to be, and when it changes.
  @location(2) ink: vec4f,
  @location(3) rule: vec4u,
}

/// What it is and how high comes from the last time, when nothing was moved aside. The rest is the mean of all times that
/// there was something.
@fragment fn plate(@builtin(position) at: vec4f) -> Plate {
  let i = vec2i(at.xy) + SPARE;
  let lines = textureLoad(s_lines, i, 0);
  let ridge = max(sqrt(lines.xy * lines.xy + lines.zw * lines.zw), vec2f(1e-9));
  let away = SPREAD * sqrt(max(-2.0 * log(ridge), vec2f(0.0)));
  let all = max(textureLoad(s_here, i, 0).r, 1e-3);
  let mean = textureLoad(s_face, i, 0) / all;
  let face = vec2u(round(folded(normalize(mean.xyz + vec3f(0.0, 0.0, 1e-6))) * 127.0 + 127.0));
  let what = textureLoad(r_what, i, 0).r;
  var o: Plate;
  o.colour = textureLoad(s_colour, i, 0) / all;
  o.high = vec2u(bitcast<u32>(textureLoad(r_high, i, 0).r), (face.x << 24u) | (face.y << 16u) | (what & 0xffffu));
  o.ink = vec4f(clamp(1.0 - away / NEAREST, vec2f(0.0), vec2f(1.0)), mean.w, textureLoad(r_made, i, 0).g);
  o.rule = textureLoad(r_rule, i, 0);
  return o;
}
`,A=`// The space that a picture is drawn in. Its middle is the point that the view is centred on, and 1 is the width of the
// view. So numbers are never far from 1, whether the view holds an atom or a galaxy.

struct Room {
  /// From the room to the screen.
  clip: mat4x4f,
  /// From the room to the picture of what the lamp sees, and to that of what is seen from straight above.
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
  /// The paper that the picture is drawn on lies still on the ground. This says where on it a pixel is: x and y of the top
  /// left corner, and how much of it a pixel is wide.
  paper: vec3f,
  /// How much is shown of the next finer grain of the paper.
  finer: f32,
  /// The same corner for that finer grain.
  paper_finer: vec2f,
  beat: f32,
  /// Metres in 1 of the room.
  metres: f32,
  /// How high the middle of the room is above the sea, in metres.
  base: f32,
  /// By how many pixels everything is moved to the right and down. Only while a plate is made.
  aside: vec2f,
  /// How far the drawing of the next date has come to take the place of this one. 0 when there is none.
  next: f32,
}

@group(0) @binding(0) var<uniform> room: Room;
@group(0) @binding(1) var smooth_: sampler;
@group(0) @binding(2) var round_: sampler;
@group(0) @binding(3) var chance_: texture_2d<f32>;

/// Four numbers from -1 to 1 that change slowly from place to place, for all that no hand does evenly. They belong to the
/// paper, so they move with the ground. \`px\` counts from the top left.
fn drift(px: vec2f) -> vec4f {
  let first = textureSampleLevel(chance_, round_, room.paper.xy + px * room.paper.z, 0.0);
  if (room.finer <= 0.0) { return first; }
  return mix(first, textureSampleLevel(chance_, round_, room.paper_finer + px * room.paper.z * 2.0, 0.0), room.finer);
}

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
`,sn=`// A solid shape. In front of this stand the words of the contract, the form, and \`room\`, \`thing\`, \`layers\` and \`pen\`.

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

fn point_of(v: Seen, r: vec3f, front: bool) -> Point {
  var at: Point;
  at.at = v.at;
  at.rest = v.rest;
  at.normal = normalize(select(-v.normal, v.normal, front));
  at.uv = v.uv;
  at.colour = v.colour;
  at.toward = from_room(eye_from(r));
  at.pixel = width_at(r) / its.thing.scale;
  at.front = front;
  return at;
}

/// To the screen.
@fragment fn solid_seen(v: Seen, @builtin(front_facing) front: bool) -> Layers {
  begin();
  let at = point_of(v, to_room(v.at), front);
  let s = surface(at);
  if (CUT && s.cover < 0.5) { discard; }

  let p = v.at * its.thing.metres;
  let slanted = dot(p, SLANTED);
  let loose = drift(v.screen.xy);
  let level = level_lines(vec2f(p.z, change(p.z)), vec2f(slanted, change(slanted)), level_of(at.normal), loose);
  let own = own_lines(vec2f(s.rule.x, change(s.rule.x)), vec2f(s.rule.y, change(s.rule.y)), loose);
  let line = select(select(level, own, s.rule.x < 1e29), NO_LINE, s.hand == BARE);

  var o: Layers;
  o.colour = vec4f(s.colour, s.open);
  o.face = folded(normalize(turned_to_room(s.normal)));
  o.ink = vec4f(line, 0.0, s.made);
  let glows = grey(s.glow) > 0.0;
  o.what = named(its.thing.number, s.part, select(s.hand, GLOWS, glows), s.rough, grey(s.through), 1.0, false);
  if (glows) {
    let lit = s.colour * lamp.light * max(dot(s.normal, lamp.toward), 0.0);
    o.colour = light_in(s.glow + lit, fract(52.9829189 * fract(dot(v.screen.xy, vec2f(0.06711056, 0.00583715)))));
  }
  return o;
}

/// To a plate.
@fragment fn solid_kept(v: Seen, @builtin(front_facing) front: bool) -> Raw {
  begin();
  let r = to_room(v.at);
  let s = surface(point_of(v, r, front));
  if (CUT && s.cover < 0.5) { discard; }
  var o: Raw;
  o.colour = vec4f(s.colour, s.open);
  o.face = folded(normalize(turned_to_room(s.normal)));
  o.what = named(its.thing.number, s.part, s.hand, s.rough, grey(s.through), 1.0, true);
  o.high = r.z * room.metres + room.base;
  o.made = vec2f(s.made, its.thing.turn);
  o.rule = ruling(s.rule, dpdx(s.rule), dpdy(s.rule));
  return o;
}

/// How much a number changes from one pixel to the next.
fn change(x: f32) -> f32 {
  return length(vec2f(dpdx(x), dpdy(x)));
}

/// The same shape, as the lamp sees it.
@vertex fn solid_shade(c: Corner) -> @builtin(position) vec4f {
  begin();
  let p = place(Vertex(c.at, c.normal, c.uv, c.colour, c.index));
  if (p.x > 1e29) { return vec4f(2.0, 2.0, 2.0, 1.0); }
  let at = room.shade[SHADE] * vec4f(to_room(p), 1.0);
  // what stands far outside still throws its shadow in, however low the lamp
  return vec4f(at.xy, clamp(at.z, 0.0, 1.0), 1.0);
}
`,j=`// One thing in the room. The engine writes this once for each thing that is drawn.

struct Thing {
  /// From its own space to the room, a row for each number that comes out.
  out_: array<vec4f, 3>,
  /// How wide 1 of its own space is in the room.
  scale: f32,
  /// How many metres that is.
  metres: f32,
  /// Its number in this picture.
  number: u32,
  /// When it changes while one date gives way to the next, from 0 to 1. No two things do it at once.
  turn: f32,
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
`,cn=`// What the pens share: the tone of the dark page, and the way to the screen.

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
`,M=(e,t)=>Math.ceil(e/t)*t,ln={f32:[4,4],u32:[4,4],i32:[4,4],vec2f:[8,8],vec3f:[12,16],vec4f:[16,16],vec2u:[8,8],vec3u:[12,16],vec4u:[16,16],mat4x4f:[64,16],mat3x3f:[48,16],mat3x4f:[48,16]},un=class{known=new Map;constructor(...e){for(let t of e){let e=t.replace(/\/\/[^\n]*/g,``);for(let[,t,n]of e.matchAll(/\bstruct\s+(\w+)\s*\{([^}]*)\}/g))this.known.set(t,this.read(t,n))}}get(e){let t=this.known.get(e);if(!t)throw Error(`No struct ${e}.`);return t}has(e){return this.known.has(e)}read(e,t){let n=new Map,[r,i]=[0,4];for(let[,e,a]of t.matchAll(/(?:@[\w()@, ]+\s+)?(\w+)\s*:\s*([\w]+(?:<[\w<>, ]+>)?)\s*,?/g)){let[t,o]=this.sizeOf(a),s=M(r,o);n.set(e,{at:s,type:a}),r=s+t,i=Math.max(i,o)}return{name:e,size:M(r,i),align:i,fields:n}}sizeOf(e){let t=ln[e];if(t)return t;let n=/^array<\s*(\w+)\s*,\s*(\d+)\s*>$/.exec(e);if(n){let[e,t]=this.sizeOf(n[1]);return[M(e,t)*Number(n[2]),t]}let r=this.known.get(e);return r?[r.size,r.align]:[0,4]}write(e,t,n,r){let i=this.get(n);for(let[a,o]of Object.entries(r)){let r=i.fields.get(a);if(!r)throw Error(`${n} has no field ${a}.`);this.put(e,t+r.at,r.type,o)}}put(e,t,n,r){if(typeof r==`number`||typeof r==`boolean`){n===`u32`?e.setUint32(t,Number(r),!0):n===`i32`?e.setInt32(t,Number(r),!0):e.setFloat32(t,Number(r),!0);return}if(!(`length`in r)){this.write(e,t,n,r);return}if(n===`mat3x3f`){for(let n=0;n<9;n++)e.setFloat32(t+(n+Math.floor(n/3))*4,r[n],!0);return}let i=n.endsWith(`u`)||n.startsWith(`array<u32`),a=n.startsWith(`array`)?M(...this.sizeOf(/<\s*(\w+)/.exec(n)[1])):4;for(let n=0;n<r.length;n++)i?e.setUint32(t+n*a,r[n],!0):e.setFloat32(t+n*a,r[n],!0)}},N=[lt,`// Light, in the measure that everything here is told in: 1 is what comes back from white chalk in full sunlight at the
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
`,`// Chance that is the same every time: the same place always gets the same numbers.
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
`,`// Movement that a person can watch, whatever the pace. See \`beat.ts\`, which has the same for the processor.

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
`,`const APART = 5.0;`].join(`
`),P=e=>{let t=1,n=[];for(let[r,i]of e)n.push({name:r,from:t}),t+=i.split(`
`).length;return{code:e.map(([,e])=>e).join(`
`),parts:n}},dn=e=>{let t=e.gives??Object.fromEntries(Object.keys(e.asks??{}).map(e=>[e,`f32`])),n=Object.entries(t).map(([e,t])=>`  ${e}: ${t},`);return`struct State {
${n.length?n.join(`
`):`  nothing_: f32,`}
}`},er=(e,t=0)=>Object.entries(e.lists??{}).map(([e,{of:n}],r)=>`@group(2) @binding(${t+r}) var<storage, read> ${e}_list: array<${n}>;
fn ${e}(i: u32) -> ${n} { return ${e}_list[i]; }`).join(`
`),tr=(e,t)=>RegExp(`\\bfn\\s+${t}\\s*\\(`).test(e),nr=(e,t,n)=>P([[`the contract`,N],[`the engine: room`,A],[`its state`,dn(e)],[`the engine: thing`,j],[`its lists`,er(e)],[`the form ${e.id}`,t],[`the engine`,[tr(t,`place`)?``:`fn place(v: Vertex) -> vec3f { return v.at; }`,tr(t,`faces`)?``:`fn faces(v: Vertex) -> vec3f { return v.normal; }`,`const CUT = ${n.cut};`,`const SHADE = ${n.shade};`].join(`
`)],[`the engine: layers`,tn],[`the engine: pen`,an],[`the engine: solid`,sn]]),rr={strokes:`// Draws the ways of bits that were kept, each as one stroke of the pen. A bit moves along its way, and the stroke shows where
// it was a little before and will be a little later.

// In front of this stands in how many PIECES each is cut.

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
`,lines:`// Draws fine lines that keep their width on the screen. The form says where each one is, and how wide.

// In front of this stands in how many PIECES each is cut.

struct V {
  @builtin(position) screen: vec4f,
  @location(0) @interpolate(linear) across: f32,
  @location(1) @interpolate(linear) half: f32,
  @location(2) @interpolate(linear) colour: vec3f,
}

@vertex fn vs(@builtin(vertex_index) i: u32, @builtin(instance_index) n: u32) -> V {
  begin();
  var o: V;
  o.screen = vec4f(2.0, 2.0, 2.0, 1.0);
  let k = f32(i >> 1u) / f32(PIECES);
  let t = line(n, k);
  if (t.at.x > 1e29) { return o; }
  // the way it goes, from a spot a little farther on, or a little back at its end
  let on = select(1.0, -1.0, 2u * (i >> 1u) >= PIECES);
  let p = on_screen(t.at);
  let q = on_screen(line(n, k + on * 0.5 / f32(PIECES)).at);
  if (p.w <= 0.0 || q.w <= 0.0) { return o; }
  let half = room.size * 0.5;
  let way = (q.xy / q.w - p.xy / p.w) * half * on;
  let dir = way / max(length(way), 1e-5);
  let ink = inked(t.colour);
  let wide = t.wide * room.fine * t.cover;
  let r = wide * 0.5 + 0.8;
  let e = select(-1.0, 1.0, (i & 1u) == 1u);
  o.screen = vec4f(p.xy + vec2f(-dir.y, dir.x) * e * r / half * p.w, p.zw);
  o.across = e * r;
  o.half = wide * 0.5;
  o.colour = ink.rgb;
  return o;
}

@fragment fn fs(v: V) -> @location(0) vec4f {
  let a = clamp(v.half + 0.5 - abs(v.across), 0.0, 1.0) * clamp(v.half * 2.0, 0.0, 1.0);
  return vec4f(v.colour * a, a);
}
`,sparks:`// Draws points of light, each as a dot of the pen. More light makes a larger dot, and never a paler one.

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
  let s = spark(n);
  if (s.radius <= 0.0) { return o; }
  let p = on_screen(s.at);
  if (p.w <= 0.0) { return o; }
  // all the light that comes from it, against that of a pixel of white chalk in the Sun
  let wide = s.radius / pixel_at(s.at);
  let light = grey(s.light) * wide * wide * room.exposure;
  if (light < 1e-4) { return o; }
  let ink = inked(s.light / max(grey(s.light), 1e-9) * 0.4 / room.exposure);
  // a very bright one grows only a little more
  let much = 1.15 * pow(light, 0.30) / 10.0;
  let r = 10.0 * select(1.0 + 0.6 * log(much), much, much < 1.0) * room.fine;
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
`},ir=(e,t,n)=>P([[`the contract`,N],[`the engine: room`,A],[`the engine: layers`,tn],[`the engine: pen`,an],[`its size`,((e,t)=>Object.entries(e).map(([e,n])=>`const ${e} = ${t.includes(e)?Math.round(n):n.toPrecision(12)};`).join(`
`))(e,[`RIM`,`SPARE`,`RULED`])],[`the engine: ${t}`,n]]),ar=e=>new un(lt,A,e?dn(e):`struct State { nothing_: f32, }`,j,rn,ut,nn),F=[`rgba8unorm-srgb`,`rg16float`,`rgba8unorm`,`r32uint`],I=`depth32float`,or=[`rgba8unorm-srgb`,`rg16float`,`r32uint`,`r32float`,`rg8unorm`,`rgba16uint`],sr=`depth16unorm`,L=async(e,t)=>{let n=e.createShaderModule({code:t.code}),r=((e,t)=>t.messages.filter(e=>e.type===`error`).map(t=>{let n=e.parts.findLast(e=>e.from<=t.lineNum)??e.parts[0],r=e.code.split(`
`)[t.lineNum-1]?.trim()??``;return`${n.name}, line ${t.lineNum-n.from+1}: ${t.message}
    ${r}`}))(t,await n.getCompilationInfo());if(r.length)throw Error(r.join(`
`));return n},cr=`rgb10a2unorm`,lr=async({tray:{device:e},form:t,layout:n},r)=>{let i=r.draw===`strokes`&&`kept`in r.on?r.on:void 0,a=r.draw===`lines`?r.pieces:i?.pieces??16,o=r.draw===`sparks`,s=await L(e,P([[`the contract`,N],[`the engine: room`,A],[`its state`,dn(t)],[`the engine: thing`,j],[`its lists`,er(t)],[`the form ${t.id}`,r.shader],[`the engine: tone`,cn],[`the engine`,`const PIECES = ${a}u;`],[`the engine: ${r.draw}`,rr[r.draw]]])),c=await e.createRenderPipelineAsync({layout:n,vertex:{module:s,entryPoint:`vs`},fragment:{module:s,entryPoint:`fs`,targets:[{format:cr,blend:{color:{srcFactor:`one`,dstFactor:o?`one-minus-src-alpha`:`one-minus-src`},alpha:{srcFactor:o?`one`:`zero`,dstFactor:`one`}}}]},primitive:{topology:`triangle-strip`},depthStencil:{format:I,depthWriteEnabled:!1,depthCompare:`greater`}}),l=i?i.kept:r.count;return{bytes:0,over:!0,draw:(e,t)=>{t===`over`&&(e.setPipeline(c),e.draw(o?4:2*a+2,l))}}},ur=e=>{let[t,n]=[Math.max(2,e),Math.max(3,e*2)],r=[],i=[],a=[];for(let e=0;e<=t;e++)for(let o=0;o<=n;o++){let[s,c]=[o/n*2*Math.PI,e/t*Math.PI];if(r.push(Math.sin(c)*Math.cos(s),Math.sin(c)*Math.sin(s),Math.cos(c)),i.push(o/n,e/t),o===n||e===t)continue;let l=e*(n+1)+o;e>0&&a.push(l,l+n+1,l+1),e<t-1&&a.push(l+1,l+n+1,l+n+2)}let o=Float32Array.from(r);return{at:o,normal:o,uv:Float32Array.from(i),faces:Uint32Array.from(a)}},dr=(e,t)=>{let n=[],r=[],i=[],a=[];for(let o=0;o<=t;o++)for(let s=0;s<=e;s++){if(n.push(s/e,o/t,0),r.push(0,0,1),i.push(s/e,o/t),s===e||o===t)continue;let c=o*(e+1)+s;a.push(c,c+1,c+e+2,c,c+e+2,c+e+1)}return{at:Float32Array.from(n),normal:Float32Array.from(r),uv:Float32Array.from(i),faces:Uint32Array.from(a)}},ei=({at:e,normal:t,uv:n,colour:r,faces:i})=>({at:e,index:e.length/3<=65535?Uint16Array.from(i):i,...t&&{normal:ii(t)},...n&&{uv:n},...r&&{colour:r}}),ti=async(e,t,n)=>{if(`ball`in e)return ei(ur(e.ball));if(`sheet`in e)return ei(dr(...e.sheet));if(`make`in e)return ei(e.make(t));if(`corners`in e)return e;if(`mesh`in e&&`file`in e.mesh)return le(await n(e.mesh.file)).grades[0];throw Error(`The engine cannot draw this shape yet: ${Object.keys(e)[0]}.`)},ni=async(e,t,n,r)=>{let i=await ti(t,n,r);if(`corners`in i&&!(`at`in i))return{count:i.corners,bytes:0,layout:ri({}),destroy:()=>void 0};let a=[],o=(t,n)=>{let r=e.createBuffer({size:Math.ceil(t.byteLength/4)*4,usage:n|GPUBufferUsage.COPY_DST,mappedAtCreation:!0});return new Uint8Array(r.getMappedRange()).set(new Uint8Array(t.buffer,t.byteOffset,t.byteLength)),r.unmap(),a.push(r),r},{at:s,normal:c,uv:l,colour:u,index:d}=i,{VERTEX:f,INDEX:p}=GPUBufferUsage;return{at:o(s,f),...c&&{normal:o(c,f)},...l&&{uv:o(l,f)},...u&&{colour:o(u,f)},index:o(d,p),count:d.length,wide:d instanceof Uint32Array,layout:ri(i),bytes:a.reduce((e,t)=>e+t.size,0),destroy:()=>{for(let e of a)e.destroy()}}},ri=({at:e,normal:t,uv:n,colour:r})=>{let i=t instanceof Int8Array;return[[`float32x3`,12,e],[i?`snorm8x4`:`snorm16x4`,i?4:8,t],[`float32x2`,8,n],[`unorm8x4`,4,r]].map(([e,t,n],r)=>({arrayStride:n?t:0,attributes:[{format:e,offset:0,shaderLocation:r}]}))},ii=e=>{let t=new Int16Array(e.length/3*4);for(let n=0;n<e.length/3;n++)for(let r=0;r<3;r++)t[n*4+r]=Math.round(e[n*3+r]*32767);return t},ai=new WeakMap,oi=e=>{let t=ai.get(e);return t||(t=e.createBuffer({size:16,usage:GPUBufferUsage.VERTEX}),ai.set(e,t)),t},si=async({tray:{device:e,finest:t},form:n,layout:r,files:i},a)=>{let[o,s]=await Promise.all([ni(e,a.shape,t,i),typeof a.shadow==`object`?ni(e,a.shadow,t,i):void 0]),c=s??o,l={topology:`triangle-list`,cullMode:a.cut?`none`:`back`},u={format:I,depthWriteEnabled:!0,depthCompare:`greater`},d={...u,format:sr},f=a.cut??!1,p=await L(e,nr(n,a.shader,{cut:f,shade:0})),m=(t,n)=>e.createRenderPipelineAsync({layout:r,primitive:l,depthStencil:u,vertex:{module:p,entryPoint:`solid_corner`,buffers:o.layout},fragment:{module:p,entryPoint:t,targets:n.map(e=>({format:e}))}}),h=async t=>{if(a.shadow===!1)return;let i=await L(e,nr(n,a.shader,{cut:f,shade:t}));return e.createRenderPipelineAsync({layout:r,depthStencil:d,vertex:{module:i,entryPoint:`solid_shade`,buffers:c.layout},primitive:{topology:`triangle-list`,cullMode:`none`}})},[g,_,v,y]=await Promise.all([m(`solid_seen`,F),m(`solid_kept`,or),h(0),h(1)]),b={screen:g,plate:_,lamp:v,above:y};return{bytes:o.bytes+(c===o?0:c.bytes),draw(t,n){let r=b[n];if(!r)return;t.setPipeline(r);let i=n===`screen`||n===`plate`?o:c,a=oi(e),{at:s=a,normal:l=a,uv:u=a,colour:d=a}=i;for(let[e,n]of[s,l,u,d].entries())t.setVertexBuffer(e,n);i.index?(t.setIndexBuffer(i.index,i.wide?`uint32`:`uint16`),t.drawIndexed(i.count)):t.draw(i.count)}}},ci=(e,t)=>{switch(t.draw){case`solid`:return si(e,t);case`lines`:case`sparks`:return lr(e,t);case`strokes`:if(`kept`in t.on)return lr(e,t)}throw Error(`${e.form.id} has a part that the engine cannot draw yet: ${t.draw}.`)},li=class e{form;structs;size;bytes;#e;lists;constructor(e,t,n,r){this.form=e,this.structs=ar(e),this.size=this.structs.get(`Its`).size,this.#e=t,this.lists=n,this.bytes=t.reduce((e,t)=>e+t.bytes,r)}static async make(t,n,r=di,i={}){let{device:a}=t,o=Object.keys(n.lists??{}),s=a.createBindGroupLayout({entries:o.map((e,t)=>({binding:t,visibility:GPUShaderStage.VERTEX|GPUShaderStage.FRAGMENT,buffer:{type:`read-only-storage`}}))}),c=0,l=await Promise.all(o.map(e=>ui(e,n.lists[e],r,i))),u=a.createBindGroup({layout:s,entries:l.map((e,t)=>{let n=a.createBuffer({size:e.byteLength,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST});return a.queue.writeBuffer(n,0,e.buffer,e.byteOffset,e.byteLength),c+=e.byteLength,{binding:t,resource:{buffer:n}}})}),d={tray:t,form:n,files:r,layout:a.createPipelineLayout({bindGroupLayouts:[t.room,t.thing,s]})},f=await Promise.all(n.parts.map(e=>ci(d,e)));return new e(n,f,{layout:s,set:u},c)}state(e,t,n,r){return this.form.state?.(e,{numbers:r,radius:n,record:t})??r}kept(e,t,n,r){let i=this.form.holds?.(e,{numbers:r,radius:n,record:t});if(!i){let i=this.state(e,t,n,r);return{state:i,key:JSON.stringify(i)}}let a=D((i[0]+i[1])/2);return{state:this.state({...e,when:a},t,n,r),key:i.join(),holds:i}}get ruled(){return this.form.parts.some(e=>/\.rule\b/.test(e.shader))}get glows(){return this.over||this.form.parts.some(e=>/\.glow\b/.test(e.shader))}get over(){return this.#e.some(e=>e.over)}draw(e,t){e.setBindGroup(2,this.lists.set);for(let n of this.#e)n.draw(e,t)}},ui=async(e,t,n,r)=>{if(`make`in t)return t.make();if(`file`in t)return new Uint32Array(await n(t.file));if(`from`in t){let e=r[t.from];if(!e)throw Error(`The record does not say which file holds ${t.from}.`);return new Uint32Array(await n(e))}throw Error(`The engine cannot fill the list ${e} yet.`)},di=e=>Promise.reject(Error(`Nobody said where ${e} is.`)),R=(e,t)=>[e[0]*t,e[1]*t,e[2]*t],z=(e,t)=>e[0]*t[0]+e[1]*t[1]+e[2]*t[2],ea=e=>Math.hypot(e[0],e[1],e[2]),ta=(e,t,n)=>Math.min(n,Math.max(t,e)),na=(e,t,n)=>{let r=ta((n-e)/(t-e),0,1);return r*r*(3-2*r)},B=[[1,0,0],[0,1,0],[0,0,1]],ra=36*Math.PI/180,ia=e=>{let[t,n]=[e.turn*Math.PI/180,e.lift*Math.PI/180],[r,i]=[Math.sin(t),Math.cos(t)];return{right:[i,-r,0],up:[r*Math.sin(n),i*Math.sin(n),Math.cos(n)],toward:[r*Math.cos(n),i*Math.cos(n),-Math.sin(n)]}},aa=(e,t,n,r)=>{let i=t.kind===`globe`&&t.radii?t.radii:void 0,a=i?((e,t)=>na(Math.log(ue[0]),Math.log(ue[1]),Math.log(e/t)))(e.across,i[0]):0,o=i?tt(e.at[0],e.at[1]):B,s=i?et(o[2],i,e.at[2]):e.at,c=((e.turn-n.turn)%360+540)%360-180,l=n.turn+c*(1-a),u=ia({turn:i?l:90-l,lift:((e,t,n)=>e+(t-e)*n)(e.lift,n.lift,a)}),d=ra*(1-a)/2,f=2*Math.sin(d),p=2*Math.cos(d),[m,h]=r,[g,_]=m>h?[p*h/m,p]:[p,p*m/h];return{in:t.id,pose:{at:s,axes:o,by:e.across},flat:a,...u,near:f,wide:g,high:_,deep:sa(f,oa),...i&&{globe:{radii:i,at:e.at,plan:((e,t)=>[(e+180)/360,.5-Math.asinh(Math.tan(t*de))/(2*Math.PI)])(e.at[0],e.at[1]),wide:((e,t)=>2*Math.PI*t*Math.cos(e*de))(e.at[1],i[0])}}}},oa=12,sa=(e,t)=>{let n=e>0?Math.max(-t,-.9995/e):-t,r=1+e*n,i=e>.001?1/0:t;if(i===1/0)return[r,0];let a=r/(n-i);return[-a*i,a]},ca=e=>{let t=[[...R(e.right,e.wide),0],[...R(e.up,e.high),0],[...R(e.toward,e.deep[1]),e.deep[0]],[...R(e.toward,e.near),1]];return[0,1,2,3].flatMap(e=>t.map(t=>t[e]))},la=({level:e,i:t,j:n})=>`${e}/${t}/${n}`,ua=e=>Array.from({length:e},(t,n)=>{if(n===e-1)return[0,0];let[r,i]=[.5*Math.sqrt((n+1)/e),n*2.399963];return[r*Math.cos(i),r*Math.sin(i)]}),V=[`rgba16float`,`rgba16float`,`rgba16float`,`r16float`],da=(e,t)=>({DOTS:512,ROWS:e.rows,RIM:1,SPARE:5,NEAREST:eo,RULED:+!!t,SLANT:e.slant,LEAN:(e=>1/Math.tan(e.lift*Math.PI/180))(e.angle)}),eo=3.4,to=class e{bytes;#e;#t;#n;#r;#i;#a;#o;constructor(e,t,n){let{RENDER_ATTACHMENT:r,TEXTURE_BINDING:i,COPY_SRC:a}=GPUTextureUsage,o=r|i|a,s=[524,t.rows+12],c=t=>e.createTexture({size:s,format:t,usage:o});this.#a=n,this.#e=or.map(c),this.#t=c(I),this.#n=c(`rgba8unorm`),this.#r=e.createTexture({size:s.map(e=>Math.ceil(e/4)),format:`r8unorm`,usage:o}),this.#i=[V.map(c),V.map(c)],this.bytes=s[0]*s[1]*84;let l=(t,n,r,...i)=>e.createBindGroup({layout:t.getBindGroupLayout(n),entries:i.map((e,t)=>({binding:r+t,resource:e.createView()}))});this.#o={raw:l(n.plate,1,0,...this.#e),pairs:l(n.crowd,2,0,this.#n),edges:l(n.add,2,0,this.#n,this.#r),sums:this.#i.map(e=>l(n.plate,2,2,...e))}}static async make(t,n,r,i){let{device:a}=t,o=(e,t=0)=>a.createBindGroupLayout({entries:e.map((e,n)=>({binding:n+t,visibility:GPUShaderStage.FRAGMENT,texture:{sampleType:e}}))}),s=o([`float`,`float`,`uint`,`unfilterable-float`,`float`,`uint`]),c=await L(a,(e=>ir(e,`plate`,on))(da(n,i))),l={srcFactor:`constant`,dstFactor:`one`,operation:`add`},u=(e,n,r,i)=>a.createRenderPipelineAsync({layout:a.createPipelineLayout({bindGroupLayouts:[t.room,s,...n?[n]:[]]}),vertex:{module:c,entryPoint:`whole`},fragment:{module:c,entryPoint:e,targets:r.map(e=>({format:e,...i&&{blend:i}}))}}),[d,f,p,m]=await Promise.all([u(`pairs`,void 0,[`rgba8unorm`]),u(`crowd`,o([`float`]),[`r8unorm`]),u(`add`,o([`float`,`float`]),V,{color:l,alpha:l}),u(`plate`,o([`float`,`float`,`float`,`float`],2),r)]);return new e(a,n,{pairs:d,crowd:f,add:p,plate:m})}laying(e){return{colorAttachments:this.#e.map(e=>({view:e.createView(),loadOp:`clear`,storeOp:`store`})),depthStencilAttachment:{view:this.#t.createView(),depthClearValue:0,depthLoadOp:`clear`,depthStoreOp:`discard`},...e}}run(e,{sum:t,first:n,share:r},i,a,o){let s=(t,n,i,s=`clear`)=>{let c=e.beginRenderPass({...o(),colorAttachments:n.map(e=>({view:e,loadOp:s,storeOp:`store`}))});c.setPipeline(t),c.setBlendConstant([r,r,r,r]),a(c),c.setBindGroup(1,this.#o.raw),i&&c.setBindGroup(2,i),c.draw(3),c.end()},{pairs:c,crowd:l,add:u,plate:d}=this.#a;s(c,[this.#n.createView()]),s(l,[this.#r.createView()],this.#o.pairs),s(u,this.#i[t].map(e=>e.createView()),this.#o.edges,n?`clear`:`load`),i&&s(d,i,this.#o.sums[t])}destroy(){for(let e of[...this.#e,this.#t,this.#n,this.#r,...this.#i.flat()])e.destroy()}},H=[`rgba8unorm-srgb`,`rg32uint`,`rgba8unorm`],no=`rgba16uint`,ro={kept:16,rule:8},io=class{room;bytes;formats;#e=new Map;#t;#n;#r;#i;#a=0;constructor(e,t,n,r){let{RENDER_ATTACHMENT:i,TEXTURE_BINDING:a,COPY_SRC:o}=GPUTextureUsage,s=i|a|o;this.room=n,this.#t=Array.from({length:n},(e,t)=>n-1-t),this.#i=r,this.formats=r?[...H,no]:H,this.#n=H.map(r=>e.createTexture({size:[...t,n],format:r,usage:s})),this.#r=e.createTexture({size:r?[...t,n]:[1,1,1],format:no,usage:s}),this.bytes=t[0]*t[1]*n*(ro.kept+(r?ro.rule:0))}begin(){this.#a++}get(e){let t=this.#e.get(e);return t&&(t.used=this.#a),t}has(e){return this.#e.get(e.name)===e}put(e){let t=this.#t.pop()??this.#o();if(t===void 0)return;let n={name:e,layer:t,times:0,used:this.#a};return this.#e.set(e,n),n}#o(){let e;for(let t of this.#e.values())t.used<this.#a&&(!e||t.used<e.used)&&(e=t);return e&&this.#e.delete(e.name),e?.layer}into(e){let t={dimension:`2d`,baseArrayLayer:e,arrayLayerCount:1};return[...this.#n,...this.#i?[this.#r]:[]].map(e=>e.createView(t))}get views(){return[...this.#n,this.#r].map(e=>e.createView({dimension:`2d-array`}))}destroy(){for(let e of[...this.#n,this.#r])e.destroy()}},ao=1024,oo=.75,so=5,co={made:0,missing:0,soon:0,rough:0,differs:!1},lo=class e{page;press;stack;#e;#t;#n;#r;#i;#a;#o;#s;constructor(...[e,{page:t,times:n=8},r,i,a,o]){let{device:s}=e;this.#e=e,this.page=t,this.#o=ua(n),this.#t=r,this.stack=i,this.press=a,this.#n=o;let{size:c}=r.get(`Sheets`);this.#a=new DataView(new ArrayBuffer(c)),this.#i=s.createBuffer({size:c,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),this.#r=s.createBindGroup({layout:o.getBindGroupLayout(1),entries:[{buffer:this.#i},...i.views].map((e,t)=>({binding:t,resource:e}))})}static async make(t,n,r){let{device:i}=t,{page:a,plates:o,ruled:s=!1}=n,c=GPUShaderStage.FRAGMENT,l=new io(i,[514,a.rows+2],o,s),u=i.createBindGroupLayout({entries:[{binding:0,visibility:c,buffer:{type:`uniform`}},...[`float`,`uint`,`float`,`uint`].map((e,t)=>({binding:t+1,visibility:c,texture:{sampleType:e,viewDimension:`2d-array`}}))]}),d=await L(i,(e=>ir(e,`page`,rn))(da(a,s))),[f,p]=await Promise.all([to.make(t,a,l.formats,s),i.createRenderPipelineAsync({layout:i.createPipelineLayout({bindGroupLayouts:[t.room,u]}),vertex:{module:d,entryPoint:`whole`},fragment:{module:d,entryPoint:`lay`,targets:F.map(e=>({format:e}))},depthStencil:{format:I,depthWriteEnabled:!0,depthCompare:`greater`}})]);return new e(t,n,r,l,f,p)}get bytes(){return this.stack.bytes+this.press.bytes}plan(e,t,n,{most:r,next:i}){let{page:a,stack:o}=this;o.begin();let s=a.seen(e,t),c=Math.max(1,Math.min(...t)/900*oo),{level:l,much:u}=a.level(s.pixel*c,this.#e.finest/so,e.globe.at[1]),d=u<1&&l>1?[l,l-1]:[l],f=(e,t=1)=>{let n=[s.half[0]*t,s.half[1]*t],{i:r,j:i,across:o,along:c}=a.under({...s,half:n},e),l=2**e,u=e=>Math.hypot((e.i+.5)/l-s.right,((e.j+.5)/l-s.ahead)*a.slant);return Array.from({length:o*c},(t,n)=>({level:e,i:r+n%o,j:i+Math.floor(n/o)})).sort((e,t)=>u(e)-u(t))},p=[f(Math.max(1,l-3)),...d.map(e=>f(e))].flat(),m=new Set,h=(e,t=p)=>(e?t:[]).flatMap(t=>{let n=U(e,t);return!n||m.has(n)?[]:(m.add(n),o.get(n)?[]:[{name:n,place:t,ground:e}])}),g=[...h(n.ground),...h(n.next?.ground)],_=h(n.soon),v=[],y=(e,t)=>{for(let{name:n,place:r,ground:i}of e){let e=o.put(n);if(!e)return;e.times=t;for(let[n,a]of ua(t).entries()){let o=n===t-1?e.layer:void 0;v.push({place:r,ground:i,aside:a,share:1/t,sum:0,first:n===0,layer:o})}}},b=[...g,..._].slice(0,r);b.length&&y(b,ta(Math.floor(r/b.length),1,this.#o.length));let x=[];if(!n.next&&!n.soon){for(let e of d.flatMap(e=>f(e))){let t=U(n.ground,e),r=t&&o.get(t);r&&r.times<this.#o.length&&x.push({name:t,place:e,ground:n.ground})}for(;v.length<r&&this.#c(x,v););}return v.length||y(h(n.ground,[...f(l,2),...f(l+1,.5)]).slice(0,i),1),this.#u(e,t,d,u,n),{make:v,made:v.length,missing:Math.max(0,g.length-b.length),soon:Math.min(_.length,g.length+_.length-b.length),rough:x.length,differs:p.some(e=>n.soon&&n.soon.on(e).key!==(n.next?.ground??n.ground).on(e).key)}}#c(e,t){let n=this.#s;if(!n||!this.stack.has(n.plate)){let t=e[0];if(!t)return!1;this.#s={...t,plate:this.stack.get(t.name),time:0}}let{place:r,ground:i,plate:a,time:o,name:s}=this.#s,{length:c}=this.#o,l=o===c-1;if(t.push({place:r,ground:i,aside:this.#o[o],share:1/c,sum:1,first:o===0,layer:l?a.layer:void 0}),this.#s.time++,l){a.times=c,this.#s=void 0;let t=e.findIndex(e=>e.name===s);t>=0&&e.splice(t,1)}return!0}#l(e,{level:t,i:n,j:r}){for(let i=0;i<t&&i<12;i++){let a=2**i,o={level:t-i,i:Math.floor(n/a),j:Math.floor(r/a)},s=U(e,o);if(!s)return uo;let c=this.stack.get(s);if(c?.times)return[c.layer,1/a,(n-o.i*a)/a*512,((o.j+1)*a-(r+1))/a*this.page.rows]}return uo}#u(e,t,n,r,{ground:i,next:a}){let{page:o}=this,s=o.seen(e,t),[c,l]=[this.#t.get(`Sheet`),this.#t.get(`Sheets`).fields.get(`plates`)],u=0;for(let[t,d]of[i,a?.ground].entries())for(let[i,a]of n.entries()){if(!d)continue;let{i:f,j:p,across:m,along:h}=o.under(s,a),g=2**a,_=p+h,v=[((s.right-s.half[0])*g-f)*512,(_-(s.ahead+s.half[1])*g)*o.rows],[y,b]=[f*512,_*o.rows/o.slant],x=y*es[0]+b*es[1];this.#t.write(this.#a,(t*2+i)*c.size,`Sheet`,{corner:v,step:s.pixel*g*512,much:n.length>1?r:1,across:m,down:h,first:u,metres:e.globe.wide/g/512,slanted:x-Math.floor(x/ts)*ts});for(let e=0;e<m*h&&u<ao;e++,u++){let t={level:a,i:f+e%m,j:_-1-Math.floor(e/m)};for(let[e,n]of this.#l(d,t).entries())this.#a.setFloat32(l.at+u*16+e*4,n,!0)}}this.#e.device.queue.writeBuffer(this.#i,0,this.#a.buffer,0,l.at+u*16)}lay(e){e.setPipeline(this.#n),e.setBindGroup(1,this.#r),e.draw(3)}destroy(){this.stack.destroy(),this.press.destroy(),this.#i.destroy()}},U=(e,t)=>{let{key:n}=e.on(t);return n&&`${la(t)} ${n}`},uo=[-1,1,0,0],es=[.9056,.3522],ts=4096,[W,G]=[256,64],ns=(e,t,n)=>{let r=Math.imul(e,668265261)^Math.imul(t,374761393)^Math.imul(n,0x9e3779b1);return r=Math.imul(r^r>>>15,0x85ebca77),((r=Math.imul(r^r>>>13,0xc2b2ae3d))^r>>>16)>>>0},rs=()=>{let e=new Int8Array(W*W*4),t=(e,t,n)=>{let r=ns((e%G+G)%G,(t%G+G)%G,n)/2**32*2*Math.PI;return[Math.cos(r),Math.sin(r)]},n=e=>e*e*e*(e*(e*6-15)+10);for(let r=0;r<4;r++){let i=Array.from({length:G*G},(e,n)=>t(n%G,Math.floor(n/G),r)),a=(e,t)=>i[t%G*G+e%G];for(let t=0;t<W;t++)for(let i=0;i<W;i++){let[o,s]=[(i+.5)*G/W,(t+.5)*G/W],[c,l]=[Math.floor(o),Math.floor(s)],[u,d]=[o-c,s-l],[f,p]=[n(u),n(d)],m=(e,t)=>{let[n,r]=a(c+e,l+t);return n*(u-e)+r*(d-t)},h=m(0,0)+(m(1,0)-m(0,0))*f,g=(h+(m(0,1)+(m(1,1)-m(0,1))*f-h)*p)*1.5;e[(t*W+i)*4+r]=Math.round(Math.max(-1,Math.min(1,g))*127)}}return e},is=e=>{let t=e.createTexture({size:[W,W],format:`rgba8snorm`,usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST});return e.queue.writeTexture({texture:t},rs(),{bytesPerRow:W*4},[W,W]),t},as=(e,t,n,r)=>{let i=Math.log2(n*r*2),a=Math.ceil(i),o=2**a*G,s=(e,t)=>e/t-Math.floor(e/t),c=Math.max(0,Math.min(1,(a-i-.5)*2));return{paper:[s(e,o),s(-t,o),n/o],finer:c*c*(3-2*c),paper_finer:[s(e,o/2),s(-t,o/2)]}},os=[4,8,16,32,64],ss=`rgba16float`,cs=class e{#e;#t;#n;#r;#i;#a=[];#o=[];constructor(e,t,n){this.#e=e,this.#t=t,this.#n=n,this.#r=e.createSampler({magFilter:`linear`,minFilter:`linear`})}static async make(t,n,r){let i=GPUShaderStage.FRAGMENT,a=t.createBindGroupLayout({entries:[{binding:0,visibility:i,sampler:{type:`filtering`}},...[1,2,3,4,5].map(e=>({binding:e,visibility:i,texture:{sampleType:`float`}}))]}),o=await L(t,P([[`the contract`,N],[`the engine: room`,A],[`the engine: halo`,dt]])),s=(e,r)=>t.createRenderPipelineAsync({layout:t.createPipelineLayout({bindGroupLayouts:[n,a]}),vertex:{module:o,entryPoint:`whole`},fragment:{module:o,entryPoint:e,targets:[{format:r}]}}),c=[s(`bright`,ss),s(`smaller`,ss),s(`show`,r)];return new e(t,a,await Promise.all(c))}page(e,t){if(this.#i?.width===e&&this.#i.height===t)return this.#i.createView();for(let e of[this.#i,...this.#a])e?.destroy();let n=GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING,r=(r,i)=>this.#e.createTexture({size:[Math.ceil(e/r),Math.ceil(t/r)],format:i,usage:n}),i=r(1,cr);this.#i=i,this.#a=os.map(e=>r(e,ss));let[a,o,s]=this.#n,c=(e,t=[i,i,i,i])=>this.#e.createBindGroup({layout:this.#t,entries:[{binding:0,resource:this.#r},...[e,...t].map((e,t)=>({binding:t+1,resource:e.createView()}))]});return this.#o=[...this.#a.map((e,t)=>({to:e.createView(),pipe:t?o:a,set:c(t?this.#a[t-1]:i)})),{pipe:s,set:c(i,this.#a.slice(1))}],i.createView()}show(e,t,n,r){for(let{to:i,pipe:a,set:o}of this.#o){let s=e.beginRenderPass({...r.pass(i?`glow`:`show`),colorAttachments:[{view:i??t,loadOp:`clear`,storeOp:`store`}]});s.setPipeline(a),n(s),s.setBindGroup(1,o),s.draw(3),s.end()}}},ls=class{#e;#t;#n;#r;#i=new DataView(new ArrayBuffer(16384));#a=0;#o=256;#s;constructor(e,t,n=[]){this.#e=e,this.#t=t,this.#n=n,this.#r=e.limits.minUniformBufferOffsetAlignment}clear(){this.#a=0}add(e){let t=this.#a;if(this.#a+=Math.ceil(e/this.#r)*this.#r,this.#o=Math.max(this.#o,e),this.#a>this.#i.byteLength){let e=new DataView(new ArrayBuffer(this.#a*2));new Uint8Array(e.buffer).set(new Uint8Array(this.#i.buffer)),this.#i=e}return new Uint8Array(this.#i.buffer,t,this.#a-t).fill(0),{at:t,bytes:this.#i}}send(){let e=Math.max(this.#i.byteLength,this.#a+this.#o);if(!this.#s||this.#s.buffer.size<e||this.#s.most<this.#o){this.#s?.buffer.destroy();let t=this.#e.createBuffer({size:e+this.#o,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),n=this.#e.createBindGroup({layout:this.#t,entries:[{binding:0,resource:{buffer:t,size:this.#o}},...this.#n]});this.#s={buffer:t,set:n,most:this.#o}}return this.#a&&this.#e.queue.writeBuffer(this.#s.buffer,0,this.#i.buffer,0,this.#a),this.#s.set}},us=class{#e;#t;#n;#r=[];#i=[];last=new Map;whole=0;coming=Promise.resolve();constructor(e){this.#e=e,e.features.has(`timestamp-query`)&&(this.#t=e.createQuerySet({type:`timestamp`,count:K*2}),this.#n=e.createBuffer({size:K*16,usage:GPUBufferUsage.QUERY_RESOLVE|GPUBufferUsage.COPY_SRC}))}pass(e){if(!this.#t||this.#r.length>=K)return{};let t=this.#r.push(e)-1;return{timestampWrites:{querySet:this.#t,beginningOfPassWriteIndex:t*2,endOfPassWriteIndex:t*2+1}}}end(e){let t=this.#r;if(this.#r=[],!this.#t||!this.#n||!t.length)return()=>void 0;e.resolveQuerySet(this.#t,0,t.length*2,this.#n,0);let n=this.#i.pop()??this.#e.createBuffer({size:K*16,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});return e.copyBufferToBuffer(this.#n,0,n,0,t.length*16),()=>{this.coming=n.mapAsync(GPUMapMode.READ).then(()=>{let e=new BigUint64Array(n.getMappedRange()),r=new Map,[i,a]=[e[0],e[1]];for(let[n,o]of t.entries()){let[t,s]=[e[n*2],e[n*2+1]];r.set(o,(r.get(o)??0)+Number(s-t)/1e6),t<i&&(i=t),s>a&&(a=s)}this.last=r,this.whole=Number(a-i)/1e6,n.unmap(),this.#i.push(n)},()=>void 0)}}},K=64,ds={most:4,next:1},ec=2048,tc=class e{tray;timer;#e;#t;#n;#r;#i;#a=ar();#o;#s;#c;#l;#u=[0,0];#d=[];#f;#p;#m;bytes=0;constructor(e,[t,n],r,i){let{device:a}=e;this.tray=e,this.#e=a,this.#t=t,this.#n=n,this.#r=r,this.#i=i,this.timer=new us(a);let o={magFilter:`linear`,minFilter:`linear`,mipmapFilter:`linear`};this.#o=new ls(a,e.room,[{binding:1,resource:a.createSampler(o)},{binding:2,resource:a.createSampler({...o,addressModeU:`repeat`,addressModeV:`repeat`})},{binding:3,resource:is(a).createView()}]),this.#s=new ls(a,e.thing),this.#c=a.createTexture({size:[ec,ec,4],format:sr,usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING}),this.#m=a.createSampler({magFilter:`linear`,minFilter:`linear`,compare:`greater-equal`})}static async make(t,n,r=0){let{VERTEX:i,FRAGMENT:a}=GPUShaderStage,o=t.createBindGroupLayout({entries:[{binding:0,visibility:i|a,buffer:{type:`uniform`,hasDynamicOffset:!0}},{binding:1,visibility:i|a,sampler:{type:`filtering`}},{binding:2,visibility:i|a,sampler:{type:`filtering`}},{binding:3,visibility:i|a,texture:{sampleType:`float`}}]}),s=t.createBindGroupLayout({entries:[{binding:0,visibility:i|a,buffer:{type:`uniform`,hasDynamicOffset:!0}}]}),c=t.createBindGroupLayout({entries:[{binding:0,visibility:a,texture:{sampleType:`float`}},{binding:1,visibility:a,texture:{sampleType:`float`}},{binding:2,visibility:a,texture:{sampleType:`float`}},{binding:3,visibility:a,texture:{sampleType:`uint`}},{binding:4,visibility:a,texture:{sampleType:`depth`}},{binding:5,visibility:a,texture:{sampleType:`depth`,viewDimension:`2d-array`}},{binding:6,visibility:a,sampler:{type:`comparison`}}]}),l=await L(t,P([[`the contract`,N],[`the engine: room`,A],[`the engine: layers`,tn],[`the engine: pen`,an],[`the engine: ink`,en]])),{RED:u,GREEN:d,BLUE:f,ALL:p}=GPUColorWrite,m=u|d|f,h=[n,cr].map(e=>t.createRenderPipelineAsync({layout:t.createPipelineLayout({bindGroupLayouts:[o,c]}),vertex:{module:l,entryPoint:`whole`},fragment:{module:l,entryPoint:`ink`,targets:[{format:e,writeMask:e===`rgb10a2unorm`?m:p}]}})),[g,_]=await Promise.all([Promise.all(h),cs.make(t,o,n)]);return new e({device:t,finest:r,room:o,thing:s},g,_,c)}#h(e,t){if(this.#u[0]===e&&this.#u[1]===t)return;for(let e of[...this.#d,this.#f])e?.destroy();this.#u=[e,t];let n=GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_SRC,r=r=>this.#e.createTexture({size:[e,t],format:r,usage:n});this.#d=F.map(r),this.#f=r(I),this.bytes=e*t*4*(F.length+1),this.#p=this.#e.createBindGroup({layout:this.#i,entries:[...[...this.#d,this.#f].map((e,t)=>({binding:t,resource:e.createView()})),{binding:5,resource:this.#c.createView({dimension:`2d-array`})},{binding:6,resource:this.#m}]})}get laid(){return this.#f?[...this.#d,this.#f]:[]}async keep(e){let t=e&&await lo.make(this.tray,e,this.#a);this.#l?.destroy(),this.#l=t||void 0}get plates(){return this.#l}paint(e,t,n,r,i=ds){this.#h(t,n),this.#o.clear(),this.#s.clear();let{room:a,shown:o}=r,s=a.flat===1&&o?this.#l:void 0,c=s?.plan(a,[t,n],o,i),[l,u=[]]=[o?.ground.things??[],o?.next?.ground.things],d=[t,n],f=this.#g(r,a,d),p=(e,t)=>e.map((e,i)=>[e,this.#v(r,a,n,e,t+i)]),m=p(r.things,1),h=p(l,nc),g=(c?.make??[]).map(e=>{let{ground:t,place:n,aside:i}=e,{things:o}=t.on(n),c=o.reduce((e,t)=>e+(t.at[2]??0),0)/Math.max(o.length,1),l=s.page.room(a.in,n,c),u=[524,s.page.rows+12];return{laying:e,room:this.#g(r,l,u,i),things:o.map(e=>[e,this.#v(r,l,u[1],e,nc+t.things.indexOf(e),rc(e.name))])}}),_=o?.next?p(u,nc):[],[v,y]=[this.#o.send(),this.#s.send()],b=this.#e.createCommandEncoder(),x=(e,t,n,r)=>{e.setBindGroup(0,v,[t]);for(let[t,i]of n)e.setBindGroup(1,y,[i]),t.brush.draw(e,r)};for(let[e,t]of(o?.next?[h,_]:[h]).entries())for(let[n,r]of[`lamp`,`above`].entries()){let i={dimension:`2d`,baseArrayLayer:e*2+n,arrayLayerCount:1},a=b.beginRenderPass({...this.timer.pass(n?`the sky from above`:`shadows`),colorAttachments:[],depthStencilAttachment:{view:this.#c.createView(i),depthClearValue:0,depthLoadOp:`clear`,depthStoreOp:`store`}});x(a,f,[...m,...t],r),a.end()}for(let{laying:e,room:t,things:n}of g){let{press:r,stack:i}=s,a=b.beginRenderPass(r.laying(this.timer.pass(`laying plates`)));x(a,t,n,`plate`),a.end(),r.run(b,e,e.layer===void 0?void 0:i.into(e.layer),e=>e.setBindGroup(0,v,[t]),()=>this.timer.pass(`finishing plates`))}let S=b.beginRenderPass({...this.timer.pass(`laying down`),colorAttachments:this.#d.map(e=>({view:e.createView(),loadOp:`clear`,storeOp:`store`})),depthStencilAttachment:{view:this.#f.createView(),depthClearValue:0,depthLoadOp:`clear`,depthStoreOp:`store`}});S.setBindGroup(0,v,[f]),s?.lay(S),x(S,f,s?m:[...m,...h],`screen`),S.end();let C=m.filter(([e])=>e.brush.over),ee=r.light.night>0&&[...m,...h].some(([e])=>e.brush.glows),w=C.length||ee?this.#r.page(t,n):void 0,T=b.beginRenderPass({...this.timer.pass(`light and ink`),colorAttachments:[{view:w??e,loadOp:`clear`,storeOp:`store`}]});if(T.setPipeline(w?this.#n:this.#t),T.setBindGroup(0,v,[f]),T.setBindGroup(1,this.#p),T.draw(3),T.end(),w&&C.length){let e=b.beginRenderPass({...this.timer.pass(`strokes`),colorAttachments:[{view:w,loadOp:`load`,storeOp:`store`}],depthStencilAttachment:{view:this.#f.createView(),depthReadOnly:!0}});x(e,f,C,`over`),e.end()}w&&this.#r.show(b,e,e=>e.setBindGroup(0,v,[f]),this.timer);let E=this.timer.end(b);return this.#e.queue.submit([b.finish()]),E(),c??co}#g({now:e,light:t,shaded:n,hollow:r,shown:i},a,[o,s],c=[0,0]){let{at:l,bytes:u}=this.#o.add(this.#a.get(`Room`).size),d=ac(t.sun,n),f=ac([0,0,1],n),p=Math.max(1,s/900),m=ca(a);m[12]+=2*c[0]/o,m[13]-=2*c[1]/s,this.#a.write(u,l,`Room`,{aside:c,next:i?.next?.much??0,clip:m,right:a.right,up:a.up,toward:a.toward,near:a.near,wide:a.wide,high:a.high,deep:a.deep,size:[o,s],sun:t.sun,sunlight:t.sunlight,sky:t.sky,exposure:t.exposure,night:t.night,fine:p,beat:e.beat,metres:a.pose.by,base:a.globe?.at[2]??0,dot_:[d.dot,f.dot],reach:[0,r],...this.#_(a,[o,s],p)});let{at:h}=this.#a.get(`Room`).fields.get(`shade`);for(let[e,t]of[...d.matrix,...f.matrix].entries())u.setFloat32(l+h+e*4,t,!0);return l}#_(e,t,n){if(e.flat<1||!this.#l)return as(0,0,1,150*n);let{right:r,ahead:i,half:a,pixel:o}=this.#l.page.seen(e,t);return as(r-a[0],(i+a[1])*this.#l.page.slant,o,150*n)}#v(...[{now:e,light:t},n,r,i,a,o=0]){let{brush:s,state:c}=i,{at:l,bytes:u}=this.#s.add(s.size),d=i.pose(n),f=d.by*n.pose.by,p=e=>((e,t)=>[z(e[0],t),z(e[1],t),z(e[2],t)])(d.axes,e),m=p(t.sun),h=p([-d.at[0],-d.at[1],-d.at[2]]).map(e=>e/d.by),g=p(n.toward),_=n.near>0?1/n.near/d.by:0;s.structs.write(u,l,`Its`,{thing:{scale:d.by,metres:f,number:a,turn:o,now:{pace:e.pace,shutter:e.shutter,beat:e.beat,stands:e.stands,across:e.across,here:1,size:d.by*r*n.high},eye:{at:h.map((e,t)=>e-g[t]*_),pixel:ic(n,r)*(n.near>0?n.near:1/d.by),toward:g,unit:f,up:p(n.up),parallel:n.near>0?0:1},lamp:{toward:m,light:t.sunlight,at:m.map(e=>e*1e6),wide:.00465}},state:c});let v=l+s.structs.get(`Thing`).fields.get(`out_`).at;for(let e=0;e<3;e++){for(let t=0;t<3;t++)u.setFloat32(v+(e*4+t)*4,d.axes[t][e]*d.by,!0);u.setFloat32(v+(e*4+3)*4,d.at[e],!0)}return l}},nc=1024,rc=e=>{let t=0x811c9dc5;for(let n=0;n<e.length;n++)t=Math.imul(t^e.charCodeAt(n),16777619);return(((t=Math.imul(t^t>>>15,0x85ebca77))^t>>>13)>>>0)/2**32},ic=(e,t)=>2/(e.high*t),ac=(e,{half:[t,n],low:r,high:i})=>{let a=R(e,1/(ea(e)||1)),o=Math.hypot(a[0],a[1]),s=o<1e-6?[1,0,0]:[-a[1]/o,a[0]/o,0],c=[a[1]*s[2]-a[2]*s[1],a[2]*s[0]-a[0]*s[2],a[0]*s[1]-a[1]*s[0]],l=[r,i].flatMap(e=>[-t,t].flatMap(t=>[-n,n].map(n=>[t,n,e]))),u=[s,c].map(e=>{let t=l.map(t=>t[0]*e[0]+t[1]*e[1]+t[2]*e[2]),[n,r]=[Math.min(...t),Math.max(...t)],i=2**(Math.ceil(Math.log2((r-n)*1.03)*4)/4),a=i/ec,o=Math.round((n+r)/2/a)*a;return{row:[...e.map(e=>e*2/i),-o*2/i],step:a}}),d=2+2*ea([t,n,i]),f=[a[0]/(2*d),a[1]/(2*d),a[2]/(2*d),.5],p=[u[0].row,u[1].row,f,[0,0,0,1]];return{matrix:[0,1,2,3].flatMap(e=>p.map(t=>t[e])),dot:Math.max(u[0].step,u[1].step)}},oc=O(`1 au`),sc=e=>{let[t,n,r]=[e.light,e.warmth,e.radius].map(e=>rt(e));return e=>({light:t(e),warmth:n(e),radius:r(e)})},cc=e=>{let t=[22950,26560,33e3].map(t=>Math.expm1(t/5772)/Math.expm1(t/e)),n=.2126*t[0]+.7152*t[1]+.0722*t[2];return t.map(e=>e/n)},lc=({light:e,warmth:t,radius:n},r)=>{let i=e/(Math.max(r,n)/oc)**2;return cc(t).map(e=>e*i)},uc={id:`star`,about:`A star, as a point of light.`,draws:[],asks:{red:{about:`The light that leaves its face: red`},green:{about:`The same: green`},blue:{about:`The same: blue`}},parts:[{draw:`sparks`,count:1,shader:`fn spark(i: u32) -> Spark { return Spark(vec3f(0.0), 1.0, vec3f(state.red, state.green, state.blue)); }`}]},dc=e=>{let[t,n,r]=lc(e,e.radius);return{red:t,green:n,blue:r}},el={id:`solar-system`,name:`The Solar System`,in:`milky-way`,kind:`space`,across:`2 ly`,time:[`4568.6 Ma`,null],move:{kind:`orbit`,half:`8178 pc`,eccentricity:0,inclination:180,node:180,nearest:0,start:0,days:84e9},turn:{kind:`still`,turn:[-.373820806502,.334192173402,.644789400841,.576905732704]},lamp:{light:{keys:[[`4568.6 Ma`,3.4],[`4568.12 Ma`,3.4],[`4567.42 Ma`,2.2],[`4566.42 Ma`,1.5],[`4563.42 Ma`,.95],[`4530 Ma`,.7],[`3000 Ma`,.79],[`2000 Ma`,.86],[`1000 Ma`,.93],[`0 Ma`,1]],between:`straight`},warmth:{keys:[[`4568.12 Ma`,4050],[`4567.42 Ma`,4150],[`4566.42 Ma`,4250],[`4563.42 Ma`,4350],[`4530 Ma`,5600],[`0 Ma`,5772]],between:`straight`},radius:{keys:[[`4568.12 Ma`,2468e6],[`4567.42 Ma`,187e7],[`4566.42 Ma`,1541e6],[`4563.42 Ma`,1167e6],[`4530 Ma`,61e7],[`0 Ma`,6957e5]],between:`straight`}},sources:[`gravity-2019`,{source:`gough-1981`,where:`the light of the young Sun`}]},tl=O(`1 au`),nl=2.6,rl={id:`solar-system`,kind:`space`},il=async(e,t,n,r,i)=>{let o=await tc.make(e,i),[s,c]=await Promise.all([li.make(o.tray,t,r,n.files),li.make(o.tray,uc)]),l=sc(el.lamp),u=D(n.body.ends),d=(e,t,r)=>{let{before:i,turn:o,lift:d,across:f,at:p=[0,0,0],pace:m=0}=e,h=y(u,-i*a),g=f*tl,_=p.map(e=>e*tl),v=aa({in:`solar-system`,at:_,across:g,when:h,turn:o,lift:d},rl,{turn:0,lift:45},[t,r]),b={in:`solar-system`,at:_,across:g,when:h,pace:0,covers:[h,h],shutter:0,beat:0,stands:1,pace:m,shutter:Math.abs(m)/60},x=s.state(b,n,nl*tl,{}),S=p.map(e=>-e/f);return{room:v,now:b,light:{sun:[0,0,1],sunlight:[.7,.7,.7],sky:[0,0,0],exposure:1,night:1},things:[{brush:s,pose:()=>({at:S,axes:B,by:nl/f}),state:x},{brush:c,state:dc(l(h)),pose:()=>({at:S,axes:B,by:l(h).radius/g})}],shaded:{half:[1,1],low:-1,high:1},hollow:.01}};return{painter:o,bytes:()=>s.bytes+o.bytes,draw(e,t,n,r){o.paint(e,t,n,d(r,t,n))}}},r=e=>document.querySelector(e),J=r(`canvas`),al=r(`output`),Y=r(`input`),[ol,sl]=document.querySelectorAll(`button`),X=new URLSearchParams(location.search),Z=(e,t)=>Number(X.get(e)??t),Q=re.body.before[0],$=4e4,cl=Math.log((Q+$)/$),ll=.22;(async()=>{let e=await navigator.gpu?.requestAdapter({powerPreference:`high-performance`});if(!e)throw Error(`This needs a browser with WebGPU, such as Chrome.`);let t=await e.requestDevice({requiredFeatures:e.features.has(`timestamp-query`)?[`timestamp-query`]:[]}),n=[];t.addEventListener(`uncapturederror`,e=>n.push(e.error.message));let r=J.getContext(`webgpu`),i=navigator.gpu.getPreferredCanvasFormat();r.configure({device:t,format:i});let a={"orbits.bin":at,"meets.bin":ie},o=new Map,s=e=>(o.set(e,o.get(e)??(async()=>{let t=await fetch(a[e]);if(!t.ok)throw Error(`${e} did not come: ${t.status}.`);return t.arrayBuffer()})()),o.get(e)),c=await il(t,ct,re,s,i),l=new Float32Array(await s(`meets.bin`)).filter((e,t)=>t%12==10),u={before:Z(`before`,Q),turn:Z(`turn`,20),lift:Z(`lift`,38),zoom:Z(`zoom`,1),pace:0,goes:!X.has(`hold`),slow:X.has(`slow`)},d=0,f=e=>{let[t,n]=[Math.round(innerWidth*devicePixelRatio),Math.round(innerHeight*devicePixelRatio)];(J.width!==t||J.height!==n)&&([J.width,J.height]=[t,n]);let i=u.slow?ll:(e=>Math.min((Q-e+$)*cl/55,Math.max(.12,e*1.4)))(u.before),a=1-Math.exp(-e*(u.pace>i?5:3.5)),[o,s]=[Math.max(u.pace,.02),u.goes?i:.02];u.pace=o*(s/o)**a,!u.goes&&u.pace<.03&&(u.pace=0),u.before-=u.pace*e,u.before<=0&&(u.before=0,(d+=e)>4&&([u.before,u.pace,d]=[Q,0,0])),c.draw(r.getCurrentTexture().createView(),t,n,{...u,across:3.7*u.zoom})},p=async(e,r)=>{let i={},a=[];for(let n=0;n<e;n++){r?.(n),f(0),await t.queue.onSubmittedWorkDone(),await new Promise(e=>setTimeout(e,0));let e=[...c.painter.timer.last];for(let[t,n]of e)i[t]=[...i[t]??[],n];a.push(e.reduce((e,[,t])=>e+t,0))}let o=e=>[.5,.95,1].map(t=>+((e,t)=>e.toSorted((e,t)=>e-t)[Math.floor((e.length-1)*t)])(e,t).toFixed(2));return{size:[J.width,J.height],all:o(a),megabytes:c.bytes()/1e6,errors:n,...Object.fromEntries(Object.entries(i).map(([e,t])=>[e,o(t)]))}},m=!1;Object.assign(window,{bench:{view:u,draw:f,measure:p,run:c,errors:n,FIRST:Q,hold:()=>{m=!0}}}),J.onpointerdown=e=>J.setPointerCapture(e.pointerId),J.onpointermove=e=>{e.buttons&&(u.turn+=e.movementX*.25,u.lift=Math.max(-89,Math.min(89,u.lift+e.movementY*.25)))},J.addEventListener(`wheel`,e=>{e.preventDefault(),u.zoom=Math.max(.15,Math.min(3,u.zoom*Math.exp(e.deltaY*.0015)))},{passive:!1});let h=()=>{ol.textContent=u.goes?`Hold`:`Go on`,sl.textContent=u.slow?`Faster`:`Year by year`};h(),ol.onclick=()=>{u.goes=!u.goes,h()},sl.onclick=()=>{u.slow=!u.slow,u.goes=!0,h()},Y.oninput=()=>{u.before=(e=>Math.min(Q,Math.max(0,Q+$-$*Math.exp(e*cl))))(Number(Y.value)),u.goes=!1,h()};let g=()=>{let e=re.body.worlds-l.filter(e=>e>=u.before).length,t=u.before;al.textContent=`${t>2e5?`${(4519+t/1e6).toFixed(1).replace(/^4/,`4,`)} million years ago`:t>=1.5?`${Math.round(t).toLocaleString(`en`)} years before the great impact`:`${Math.round(t*365)} days before the great impact`}. ${e} worlds`,(document.activeElement!==Y||u.goes)&&(Y.value=String((e=>Math.log((Q-e+$)/$)/cl)(u.before)))},_=performance.now(),v=e=>{m||f(Math.min(.05,(e-_)/1e3)),g(),_=e,requestAnimationFrame(v)};requestAnimationFrame(v)})().catch(e=>{al.textContent=e.message});