(function(){let e=document.createElement(`link`).relList;if(e&&e.supports&&e.supports(`modulepreload`))return;for(let e of document.querySelectorAll(`link[rel="modulepreload"]`))t(e);new MutationObserver(e=>{for(let n of e)if(n.type===`childList`)for(let e of n.addedNodes)e.tagName===`LINK`&&e.rel===`modulepreload`&&t(e)}).observe(document,{childList:!0,subtree:!0});function t(e){var t;if(e.ep)return;e.ep=!0;let n=(t={},e.integrity&&(t.integrity=e.integrity),e.referrerPolicy&&(t.referrerPolicy=e.referrerPolicy),t.credentials=e.crossOrigin===`use-credentials`?`include`:e.crossOrigin===`anonymous`?`omit`:`same-origin`,t);fetch(e.href,n).catch(()=>{})}})();var O={id:`assets/solar-birth-disc`,kind:`protoplanetary-disc`,name:`The disc the planets formed in`,regions:[{role:`at`,region:{in:`solar-system`,place:{at:[0,0,0],radius:`110 au`},scale:[`0.05 au`,`1000 au`],time:[`4568.1 Ma`,`4563.4 Ma`]}}],about:`A disc of gas and dust went round the young Sun for a few million years. Jupiter cleared a lane in it, dust piled up at the edges of the lane, and then the gas went.`,sure:`disputed`,sources:[{source:`desch-2023`,where:`the age of the first solids`},{source:`connelly-2012`,where:`the younger age of the first solids`},{source:`kruijer-2017`,where:`when Jupiter's core formed, and how long it stayed below 50 Earths`},{source:`srivastava-izidoro-2025`,where:`the set-up of the disc, Jupiter's lane, and the rings of dust`},{source:`weiss-2021`,where:`when the gas had gone, near the Sun and further out`}],numbers:{fine:{keys:[[`4568.12 Ma`,5.5],[`4566.92 Ma`,2.6],[`4565.92 Ma`,1.7],[`4565.02 Ma`,.7],[`4564.22 Ma`,.1],[`4563.42 Ma`,.02]]},pebbles:{keys:[[`4568.12 Ma`,.6],[`4566.42 Ma`,2.2],[`4565.02 Ma`,1.8],[`4563.42 Ma`,.7]]},inner:{keys:[[`4568.12 Ma`,.09],[`4566.02 Ma`,.12],[`4565.42 Ma`,.6],[`4564.82 Ma`,2.6],[`4564.22 Ma`,4.6],[`4563.42 Ma`,7]]},soft:{keys:[[`4568.12 Ma`,.2],[`4565.42 Ma`,.35],[`4563.42 Ma`,.5]]},outer:{keys:[[`4568.12 Ma`,48],[`4566.42 Ma`,42],[`4564.42 Ma`,34],[`4563.42 Ma`,28]]},snow:{keys:[[`4568.12 Ma`,4.2],[`4566.42 Ma`,2.4],[`4563.42 Ma`,1.7]]},thick:.03,flare:.25,neighbour:12e-5,first_at:5.4,first_round:.1114,first_mark:{keys:[[`4568.02 Ma`,0],[`4567.42 Ma`,1],[`4566.92 Ma`,1.05],[`4566.62 Ma`,2],[`4566.22 Ma`,3]]},first_glow:{keys:[[`4566.92 Ma`,0],[`4566.42 Ma`,4e-4],[`4563.42 Ma`,1e-4]]},second_at:9.6,second_round:.6207,second_mark:{keys:[[`4567.62 Ma`,0],[`4566.62 Ma`,1],[`4566.02 Ma`,1.1],[`4565.42 Ma`,2]]},second_glow:{keys:[[`4566.12 Ma`,0],[`4565.52 Ma`,16e-5],[`4563.42 Ma`,4e-5]]},third_at:15.2,third_round:.8913,third_mark:{keys:[[`4567.42 Ma`,0],[`4565.42 Ma`,.8]]},fourth_at:23,fourth_round:.3183,fourth_mark:{keys:[[`4567.42 Ma`,0],[`4565.02 Ma`,.9]]}},files:{wakes:`wakes.bin`,means:`means.bin`},body:{disputes:[{about:`How long ago the first solids formed`,shown:{says:`4,568.42 million years ago, give or take 0.24`,source:`desch-2023`},others:[{says:`4,567.30 million years ago, give or take 0.16`,source:`connelly-2012`}]},{about:`When Jupiter grew large enough to clear its lane`,shown:{says:`about 2 million years after the first solids, early enough for chondrites to form in its rings at 2 to 3 million years`,source:`srivastava-izidoro-2025`},others:[{says:`not before 3 to 4 million years, when it passed 50 Earths`,source:`kruijer-2017`}]}],computed:[`The gas, the wakes, the lane and the pebbles: a two-dimensional flow round the Sun with a core of 20 Earths, a planet of 100 and one of 330 (bake/disc.cpp).`,`How the light of the Sun falls through the dust, for each picture.`],chosen:[`The eddies are drawn, not computed. They are carried round and pulled out as the gas would do it.`,`How dusty the disc is, its colours, and the cloud behind it. A hot star near by is possible but not known.`,`Where Saturn, Uranus and Neptune formed, and when. They are set near where they are now.`,`At rest years go by slowly enough to see the disc turn. Turns too quick to follow are slowed.`]}},k=86400,P=365.2425,R=P*k,i=(e,t=0)=>{if(!Number.isFinite(e))return{day:e,second:0};let n=Math.floor(e),r=t+(e-n)*k,i=Math.floor(r/k),a=r-i*k;return a>=86400?{day:n+i+1,second:0}:{day:n+i+0,second:a+0}},a=e=>e%4==0&&e%100!=0||e%400==0,o=[0,31,59,90,120,151,181,212,243,273,304,334],s=(e,t,n)=>o[t-1]+(a(e)&&t>2?1:0)+n-1,c=(e,t)=>t===12?31:s(e,t+1,1)-s(e,t,1),l=e=>{let t=e-1;return 365*t+Math.floor(t/4)-Math.floor(t/100)+Math.floor(t/400)-730119},u=(e,t=1,n=1,r=0)=>i(l(e)+s(e,t,n),r*3600),d=(e,t,n)=>{let r=+(t<3),[i,a]=[e+4800-r,t+12*r-3];return n+Math.floor((153*a+2)/5)+365*i+Math.floor(i/4)-32083-2451545},f=e=>{if(!Number.isFinite(e))return{day:e,second:0};let t=Math.floor(e);return i(l(t),Math.round((e-t)*(e=>a(e)?366:365)(t)*k*1e3)/1e3)},p=u(-13786998e3),m=(e,t)=>e.day===t.day?e.second-t.second:e.day<t.day?-1:1,h=(e,t)=>(e.day===t.day?t.second-e.second:(t.day-e.day)*k+(t.second-e.second))/R,g=(e,t)=>{let n=t*P,r=Math.trunc(n);return i(e.day+r,e.second+(n-r)*k)},_={ka:1e3,kyr:1e3,ma:1e6,myr:1e6,ga:1e9,gyr:1e9},v={s:1/R,second:1/R,seconds:1/R,min:60/R,minutes:60/R,h:3600/R,hours:3600/R,d:1/P,day:1/P,days:1/P,yr:1,year:1,years:1,..._},y=e=>{throw Error(`"${e}" is not a moment. Write a year (1754), a date (1754-07-10), "44 BC", "4568 Ma", "12 ka", "Bang + 380 kyr" or "4519 Ma + 16 hours".`)},b=e=>{if(typeof e==`number`)return e;let t=/^\s*([\d.,]+(?:e[+-]?\d+)?)\s*([a-z]+)\s*$/i.exec(e),n=t&&v[t[2].toLowerCase()];if(!t||!n)throw Error(`"${e}" is not a stretch of time. Write "12 days", "300 years" or "20 Myr".`);return Number(t[1].replaceAll(`,`,``))*n},x=e=>Number(e.replaceAll(`,`,``)),S=e=>[e,e],C=e=>[u(e),u(e+1)],w=/^(-?\d{1,6})-(\d{2})(?:-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}(?:\.\d+)?))?)?)?(\s*\(?julian\)?)?$/i,T=e=>{if(typeof e==`number`)return Number.isInteger(e)?C(e):S(f(e));if(typeof e!=`string`)return S(`bang`in e?g(p,e.bang):e);let t=e.trim();if(/^the bang$|^bang$/i.test(t))return S(p);let n=/^bang\s*\+\s*(.+)$/i.exec(t);if(n)return S(g(p,b(n[1])));if(n=/^(.+?)\s+([+-])\s+([\d.,]+(?:e[+-]?\d+)?\s*[a-z]+)$/i.exec(t))return S(g(E(n[1]),b(n[3])*(n[2]===`-`?-1:1)));if(n=/^([\d.,]+(?:e[+-]?\d+)?)\s*(ka|ma|ga)$/i.exec(t))return S(u(Math.round(2e3-x(n[1])*_[n[2].toLowerCase()])));if(n=/^([\d,]+)\s*(?:bc|bce)$/i.exec(t))return C(1-x(n[1]));if(n=/^(?:ad\s*)?(-?\d{1,6})(?:\s*(?:ad|ce))?$/i.exec(t))return C(Number(n[1]));if(!(n=w.exec(t)))return y(e);let[r,a,o]=[Number(n[1]),Number(n[2]),n[3]?Number(n[3]):0];if(a<1||a>12)return y(e);if(n[7]){let t=a===2?r%4==0?29:28:c(r,a);if(!o||o>t)return y(e)}else if(o>c(r,a))return y(e);if(!o)return[u(r,a),a===12?u(r+1):u(r,a+1)];let s=n[7]?i(d(r,a,o)):u(r,a,o);return n[4]?S(i(s.day,Number(n[4])*3600+Number(n[5])*60+Number(n[6]??0))):[s,i(s.day+1)]},E=e=>T(e)[0],ee=4096,te=(e,t,n=1)=>{let{step:r,mix:i}=ne(Math.abs(t)*R/n),a=t=>{let r=n*2**t,i=ee*r;return D(D(e.day*k,i)+e.second,i)/r};return{beat:a(r),stands:n*2**r,next:a(r+1),mix:i}},ne=e=>{let t=e>0?Math.log2(e)+.5:0;if(!(t>0))return{step:0,mix:0};let n=Math.floor(t),r=Math.max(0,(t-n-.75)*4);return{step:n,mix:r*r*(3-2*r)}},D=(e,t)=>{let n=e%t;return n>=0?n+0:n+t<t?n+t:0},e=0x219c7bf72246c0,t=0x6da012f95c9e88,A={m:1,km:1e3,cm:.01,mm:.001,um:1e-6,µm:1e-6,μm:1e-6,nm:1e-9,pm:1e-12,fm:1e-15,planck:1616255e-41,au:0x22d4ba5a6c,ly:e,kly:e*1e3,mly:e*1e6,gly:e*1e9,pc:t,kpc:t*1e3,mpc:t*1e6,gpc:t*1e9},j=e=>{if(typeof e==`number`)return e;let t=/^\s*(-?[\d.,]+(?:e[+-]?\d+)?)\s*([a-zµμ]+)\s*$/i.exec(e),n=t&&(A[t[2]]??A[t[2].toLowerCase()]);if(!t||!n)throw Error(`"${e}" is not a length. Write metres, or "30 km", "1.5 au", "0.1 nm".`);return Number(t[1].replaceAll(`,`,``))*n},M=(e,t,n=0)=>{let r=Math.abs(t);return{round:D(D(D(e.when.day,r)+e.when.second/k-.5,r)/t+n,1),arc:e.shutter*P/r}},re=e=>Math.log10(Math.max(1e-60,h(p,e))),N=e=>{if(typeof e==`number`)return()=>e;let t=e.between??`smooth`,n=e.keys.map(([e])=>E(e)),r=e.keys.map(([,e])=>t===`ratio`?Math.log(e):e),i=n.length;if(!i)throw Error(`A track needs at least one key.`);let a=e.powers?(e,t)=>re(t)-re(e):(e,t)=>h(e,t),o=Array.from({length:i-1},(e,t)=>a(n[t],n[t+1])),s=o.findIndex(e=>!(e>0));if(s>=0)throw Error(`The keys of a track have to be in order of time: key ${s+2}.`);let c=t===`smooth`?ie(o,r):[],l=t===`ratio`?Math.exp:e=>e;return e=>{if(m(e,n[0])<=0)return l(r[0]);if(m(e,n[i-1])>=0)return l(r[i-1]);let s=0,u=i-1;for(;u-s>1;){let t=s+u>>1;m(n[t],e)<=0?s=t:u=t}let[d,f]=[r[s],r[u]];if(t===`step`)return d;let p=o[s],h=a(n[s],e)/p;if(t!==`smooth`)return l(d+(f-d)*h);let[g,_]=[1-h,h*h];return(1+2*h)*g*g*d+h*g*g*p*c[s]+_*(3-2*h)*f-_*g*p*c[u]}},ie=(e,t)=>{let n=e.map((e,n)=>(t[n+1]-t[n])/e);return t.map((r,i)=>{if(i===0||i===t.length-1)return 0;let[a,o]=[n[i-1],n[i]];if(a*o<=0)return 0;let[s,c]=[e[i-1],e[i]],[l,u]=[2*c+s,c+2*s];return(l+u)/(l/a+u/o)})},n=`// What every part of the disc shares. Lengths in here are in au, the distance from the Earth to the Sun. An angle is a
// round, from 0 to 1. \`u\` is how far out something is, from 0 at 0.07 au to 1 at 110 au, in even steps of the logarithm.

const TAU: f32 = 6.283185307;
const NEAREST: f32 = -2.6592600;
const FARTHEST: f32 = 4.7004804;
const REACH: f32 = FARTHEST - NEAREST;

/// How opaque a column of dust of 1 is, looked at from above.
const HIDES: f32 = 3.0;
/// How far up the light is worked out, as a share of the distance from the star.
const HIGHEST: f32 = 0.34;
/// How much thin gas and dust rises off the face, against the bell.
const THIN: f32 = 0.0015;
/// Blue is taken away more than red.
const TAKES: vec3f = vec3f(0.66, 1.0, 1.67);

fn out_at(r: f32) -> f32 { return (log(max(r, 1e-6)) - NEAREST) / REACH; }
fn far_at(u: f32) -> f32 { return exp(NEAREST + REACH * u); }

/// Pictures round the disc repeat with the angle, and must not repeat with the distance.
fn inside(u: f32, cells: f32) -> f32 { return clamp(u, 0.5 / cells, 1.0 - 0.5 / cells); }

/// How thick the disc is where nothing stirs it, as a share of the distance.
fn thick_at(r: f32) -> f32 { return state.dust.z * pow(r, state.dust.w); }

/// The height at which a share of a bell lies above. For shares up to a half (Abramowitz and Stegun, 26.2.22).
fn height_of(share: f32) -> f32 {
  let t = sqrt(-2.0 * log(clamp(share, 1e-9, 0.5)));
  return t - (2.30753 + 0.27061 * t) / (1.0 + (0.99229 + 0.04481 * t) * t);
}

/// How much of a bell lies above a height, counted in its own width. Exact to seven places.
fn above(x: f32) -> f32 {
  let a = abs(x);
  let t = 1.0 / (1.0 + 0.2316419 * a);
  let tail = 0.39894228 * exp(-0.5 * a * a) * t
    * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return select(tail, 1.0 - tail, x < 0.0);
}

/// How dense a bell is on average between two heights. The whole bell holds 1. A bell that is thinner than the stretch
/// counts in full, so nothing is stepped over.
fn bell(z: f32, half: f32, wide: f32) -> f32 {
  let x = abs(z) / wide;
  let h = half / wide;
  if (h < 0.15) { return 0.39894228 / wide * exp(-0.5 * x * x) * (1.0 + h * h * (x * x - 1.0) / 6.0); }
  return (above(x - h) - above(x + h)) / (2.0 * half);
}
`,F=j(`1 au`),I=86400,L=[`first`,`second`,`third`,`fourth`],r=(e,t)=>({[`${e}_at`]:{about:`How far out the ${t} planet goes round`,unit:`au`,usual:5,least:.1},[`${e}_round`]:{about:`How far round the ${t} planet was at noon on 1 January 2000`,usual:0},[`${e}_mark`]:{about:`Which mark the ${t} planet leaves on the gas: a picture of \`wakes\`, counted from 1, or between two`,usual:0,least:0,most:3},[`${e}_glow`]:{about:`The light that the ${t} planet gives off, against the Sun of today`,usual:0,least:0}}),ae=(e,{numbers:t},n)=>{let r=t[`${n}_at`],{round:i,arc:a}=M(e,r**1.5*R/I,t[`${n}_round`]);return[r,i,a,t[`${n}_mark`]]},z={id:`dust-disc`,about:`A disc of gas and dust round a young star, and the lanes that planets clear in it.`,draws:[`protoplanetary-disc`],asks:{fine:{about:`How much fine dust there is. It hides the disc, and shines in the light of the star`,least:0},pebbles:{about:`How many pebbles there are, in the same measure. They lie in a thin sheet`,least:0},inner:{about:`Where the disc begins`,unit:`au`,least:.01},soft:{about:`How soft that edge is, as a share of its distance`,usual:.2,least:.01,most:1},outer:{about:`Where the disc thins out`,unit:`au`},snow:{about:`Outside this the dust has ice on it`,unit:`au`,usual:2},thick:{about:`How thick the disc is at 1 au, as a share of the distance`,usual:.03},flare:{about:`How much thicker it is farther out, as a power of the distance`,usual:.25},neighbour:{about:`Light of a hot star near by, against sunlight at the Earth`,usual:0,least:0},...r(`first`,`first`),...r(`second`,`second`),...r(`third`,`third`),...r(`fourth`,`fourth`)},gives:{au:`f32`,dust:`vec4f`,edge:`vec4f`,neighbour:`f32`,glows:`vec4f`,first:`vec4f`,second:`vec4f`,third:`vec4f`,fourth:`vec4f`},state:(e,t)=>{let n=t.numbers,[r,i,a,o]=L.map(n=>ae(e,t,n));return{au:t.radius/F,dust:[n.fine,n.pebbles,n.thick,n.flare],edge:[n.inner,n.outer,n.soft,n.snow],neighbour:n.neighbour,glows:L.map(e=>n[`${e}_glow`]),first:r,second:i,third:a,fourth:o}},tempo:`0.125 years`,pictures:{wakes:{from:`wakes`,format:`rg16float`,shape:`stack`,size:[1024,456,3],edge:`repeat`},column:{step:!0,format:`rgba16float`,size:[768,384],edge:`repeat`},face:{step:!0,format:`rgba16float`,size:[256,192],edge:`repeat`},shade:{step:!0,format:`rgba16float`,shape:`solid`,size:[256,24,128],edge:`repeat`}},lists:{means:{from:`means`,of:`vec2f`,count:1368}},steps:[{fills:`column`,when:`state`,shader:n+`
// The disc from above: how much fine dust and how many pebbles stand over each spot, how thick the disc is there, and
// how much gas there is against a disc without planets, as a power of ten.

const ACROSS: vec2f = vec2f(768.0, 384.0);
/// The pictures of the marks go from 0.28 to 4.6 times the distance of the planet.
const MARK_FROM: f32 = -1.2729657;
const MARK_LONG: f32 = 2.7990218;

/// The mark of one planet, for its gas and for its pebbles, as powers of ten.
fn mark(planet: vec4f, r: f32, round_: f32) -> vec2f {
  let x = (log(r / planet.x) - MARK_FROM) / MARK_LONG;
  if (x <= 0.0 || x >= 1.0 || planet.w <= 0.0) { return vec2f(0.0); }
  let stage = clamp(planet.w, 0.0, 3.0);
  let low = min(u32(stage), 2u);
  let share = stage - f32(low);
  // while the planet goes a good part of the way round in one picture, its mark is spread along the way it goes
  let all = smoothstep(0.15, 0.5, planet.z);
  let looks = select(select(1.0, 8.0, planet.z > 0.003), 0.0, all >= 1.0);
  var a = vec2f(0.0);
  var b = vec2f(0.0);
  for (var i = 0.0; i < looks; i += 1.0) {
    let at = vec2f(round_ - planet.y - ((i + 0.5) / looks - 0.5) * planet.z, inside(x, 456.0));
    if (low > 0u) { a += wakes(at, low - 1u).xy; }
    b += wakes(at, low).xy;
  }
  a /= max(looks, 1.0);
  b /= max(looks, 1.0);
  if (all > 0.0) {
    let g = clamp(x * 456.0 - 0.5, 0.0, 454.999);
    let j = u32(g);
    if (low > 0u) {
      let o = (low - 1u) * 456u + j;
      a = mix(a, mix(means(o), means(o + 1u), g - f32(j)), all);
    }
    let o = low * 456u + j;
    b = mix(b, mix(means(o), means(o + 1u), g - f32(j)), all);
  }
  return mix(a, b, share) * smoothstep(0.0, 0.12, x) * smoothstep(1.0, 0.85, x);
}

/// Eddies: nobody knows where one was, so they go by the beat. The gas carries them round and pulls them out, faster near
/// the star. Each lasts about half a round and gives way to another, before it is wound up. Where a round is over in less than eight beats, they
/// are slowed until they can be followed. The small ones are left to the strokes.
fn eddies(r: f32, round_: f32) -> vec2f {
  let period = pow(r, 1.5) * YEAR / now.stands;
  let zone = log2(period);
  let near = floor(zone);
  let next = smoothstep(0.25, 0.75, zone - near);
  var sum = vec2f(0.0);
  var strength = 0.0;
  for (var j = 0.0; j < 2.0; j += 1.0) {
    let part = mix(1.0 - next, next, j);
    if (part <= 0.0) { continue; }
    let lasts = 0.5 * exp2(near + j);
    let every = clamp(lasts, 8.0, 4096.0);
    let turn = min(lasts, every) / (period * every);
    let f = flowing(every);
    for (var k = 0; k < 2; k++) {
      let much = part * select(1.0 - f.mix, f.mix, k == 1);
      if (much <= 0.0) { continue; }
      let beats = select(f.first, f.second, k == 1) + 0.85 * every;
      let seed = select(f.first_seed, f.second_seed, k == 1) + 13.7 * (near + j);
      let at = vec3f(log(r) * 5.0 + seed, (round_ - turn * beats) * 4.0, seed * 0.37);
      let large = bumps(at, vec3i(1048576, 4, 1048576)).w;
      let small = bumps(vec3f(at.x * 1.8, at.y * 2.0, at.z + 40.0), vec3i(1048576, 8, 1048576)).w;
      sum += much * vec2f(large, small);
      strength += much * much;
    }
  }
  return sum / sqrt(max(strength, 1e-4));
}

fn fill(at: vec3u) -> vec4f {
  let uv = (vec2f(at.xy) + 0.5) / ACROSS;
  let r = far_at(uv.y);
  let w = mark(state.first, r, uv.x) + mark(state.second, r, uv.x) + mark(state.third, r, uv.x)
    + mark(state.fourth, r, uv.x);
  let begins = smoothstep(state.edge.x * (1.0 - state.edge.z), state.edge.x * (1.0 + state.edge.z), r);
  let there = begins * exp(-pow(r / state.edge.y, 2.2)) / r;
  let e = eddies(r, uv.x);
  // fine dust goes with the gas, and thins where pebbles have swept it up. Pebbles gather in rings
  let fine = state.dust.x * there * pow(max(r, 0.5) / 5.4, 0.45)
    * pow(10.0, clamp(w.x * 1.15 + 0.25 * min(w.y, 0.0), -3.0, 1.2)) * exp(1.2 * e.x + 1.4 * e.y);
  let pebbles = state.dust.y * there * pow(10.0, clamp(w.y, -3.0, 1.6));
  let swell = clamp(1.0 + 1.6 * e.x + 0.4 * e.y, 0.4, 2.0);
  return vec4f(fine * HIDES, pebbles, thick_at(r) * swell * pow(10.0, clamp(w.x, -1.0, 1.0) * 0.08), w.x);
}
`},{fills:`shade`,when:`state`,rounds:8,shader:n+`
// How much dust lies between each spot and the star. The star is at the middle, so its light runs along lines of one
// slope, and the sum along such a line gives every shadow in the disc. The first round looks at each ring by itself.
// Then each round adds what twice as many rings before it hold, so seven rounds go all the way through 128 rings.
//
// On the way, x is all the dust up to the far side of the ring, and y is what the ring itself holds. The last round leaves
// the logarithm of the dust up to the middle of the ring. It is close to a straight line between two heights, so a few
// heights are enough.

const CELLS: vec3f = vec3f(256.0, 24.0, 128.0);

fn fill(at: vec3u) -> vec4f {
  let p = (vec3f(at) + 0.5) / CELLS;
  if (lap == 0u) {
    let slope = HIGHEST * p.y * sqrt(p.y);
    let wide = 1.0 / CELLS.z;
    var sum = 0.0;
    for (var k = -1.0; k <= 1.0; k += 1.0) {
      let c = column(vec2f(p.x, inside(p.z + k * wide / 3.0, 384.0)));
      let x = slope / c.z;
      sum += c.x / c.z * (0.39894228 * exp(-0.5 * x * x) + THIN * exp(-0.7 * x));
    }
    let own = sum / 3.0 * wide * REACH * sqrt(1.0 + slope * slope);
    return vec4f(min(own, 6e4), min(own, 6e4), 0.0, 0.0);
  }
  let here = shade_last(p);
  let back = 1u << (lap - 1u);
  var all = here.x;
  if (at.z >= back) { all += shade_last(vec3f(p.xy, p.z - f32(back) / CELLS.z)).x; }
  if (lap == 7u) { return vec4f(log(max(all - 0.5 * here.y, 1e-9)), 0.0, 0.0, 0.0); }
  return vec4f(min(all, 6e4), here.y, 0.0, 0.0);
}
`},{fills:`face`,when:`state`,shader:n+`
// The face of the disc, which the strokes lie on: how high it is where the dust begins to hide what is under it, as a
// share of the distance. The small lumps are taken out, so that a line runs over it as a hand would draw it. y is how
// much dust there is.

fn fill(at: vec3u) -> vec4f {
  let uv = (vec2f(at.xy) + 0.5) / vec2f(256.0, 192.0);
  var sum = vec4f(0.0);
  var all = 0.0;
  for (var y = -2.0; y <= 2.0; y += 1.0) {
    for (var x = -2.0; x <= 2.0; x += 1.0) {
      let c = column(vec2f(uv.x + x * 0.012, inside(uv.y + y * 0.0045, 384.0)));
      let much = exp(-0.35 * (x * x + y * y));
      let high = height_of(min(0.45, c.x * 0.5) / max(c.x, 1e-6)) * c.z;
      sum += much * vec4f(high * smoothstep(0.02, 0.25, c.x), c.x, c.z, 0.0);
      all += much;
    }
  }
  return sum / all;
}
`}],parts:[{draw:`volume`,within:{box:[1,1,.42]},shader:n+`
// The dust itself: what a short stretch of a line of sight takes from the light, and what it sends to the eye.

/// Bare rock inside the snow line, and ice on it outside.
fn colour_at(r: f32) -> vec3f {
  return mix(vec3f(0.92, 0.57, 0.31), vec3f(0.94, 0.80, 0.66), smoothstep(state.edge.w * 0.7, state.edge.w * 2.2, r));
}

/// The same as \`bell\` for the thin gas that rises off the face, which gives way more slowly.
fn thin(z: f32, half: f32, wide: f32) -> f32 {
  let a = z - half;
  let b = z + half;
  let high = 1.0 - exp(-0.7 * abs(vec2f(a, b)) / wide);
  if (half < 0.05 * wide) { return exp(-0.7 * abs(z) / wide) / wide; }
  return (sign(b) * high.y - sign(a) * high.x) / (1.4 * half);
}

/// How much dust lies between a point and the star.
fn sun_dust(p: vec3f) -> f32 {
  let r = length(p.xy);
  let high = pow(min(abs(p.z) / (r * HIGHEST), 1.0), 0.6667);
  return exp(shade(vec3f(atan2(p.y, p.x) / TAU, inside(high, 24.0), inside(out_at(r), 128.0))).x);
}

/// How much of a light still falls on the dust of a stretch, as the eye sees it: the near end counts more, because the
/// dust hides what lies behind it. \`a\` and \`b\` are the dust that the light has gone through at the near and at the far
/// end, and \`hides\` is what the stretch hides. All three grow in step with the dust, so the sum over the stretch is known
/// exactly, and a long stretch is as right as many short ones.
fn falls(a: vec3f, b: vec3f, hides: vec3f) -> vec3f {
  let d = hides + b - a;
  let sum = select((exp(-a) - exp(-b - hides)) / d, exp(-0.5 * (a + b + hides)), abs(d) < vec3f(1e-2));
  return sum * select(hides / (1.0 - exp(-hides)), 1.0 + 0.5 * hides, hides < vec3f(1e-2));
}

fn medium(s: Stretch) -> Medium {
  let p = s.at * state.au;
  let r = length(p.xy);
  let u = out_at(r);
  if (u <= 0.0 || u >= 1.0) { return nothing(); }
  let round_ = atan2(p.y, p.x) / TAU;
  let c = column(vec2f(round_, inside(u, 384.0)));
  let wide = c.z * r;
  let half = 0.5 * s.long * state.au * abs(s.toward.z);
  let fine = c.x * (bell(p.z, half, wide) + THIN * thin(p.z, half, wide));
  // pebbles have sunk to the middle
  let pebbles = 2.0 * c.y * bell(p.z, half, 0.08 * wide);
  if ((fine + pebbles) * s.long * state.au < 1e-5) { return nothing(); }

  let takes = fine * TAKES;
  let peb_takes = pebbles * TAKES;
  let hides = (takes + peb_takes) * s.long * state.au;
  // how much dust the light goes through on its way to both ends of the stretch, from the star and from straight above
  let ends = 0.5 * s.long * state.au * s.toward;
  let sun_a = sun_dust(p - ends) * TAKES;
  let sun_b = sun_dust(p + ends) * TAKES;
  let up_a = c.x * above(abs(p.z - ends.z) / wide) * TAKES;
  let up_b = c.x * above(abs(p.z + ends.z) / wide) * TAKES;
  let toward = -normalize(p);
  let turn = dot(s.toward, -toward);

  // the star, through the dust on the way, and thrown from grain to grain a few times
  var thrown = vec3f(0.0);
  var much = 1.0;
  var deep = 1.0;
  var ahead = 1.0;
  for (var k = 0; k < 3; k++) {
    thrown += much * falls(sun_a * deep, sun_b * deep, hides) * (0.72 * scatter(turn, 0.62 * ahead) + 0.28 * scatter(turn, -0.22 * ahead));
    much *= 0.35;
    deep *= 0.25;
    ahead *= 0.45;
  }
  let light = sunlight(s.at);
  let colour = colour_at(r);
  var gives = light * (thrown + falls(0.5 * up_a, 0.5 * up_b, hides) * 0.01) * colour;
  // a hot star near by lights one side of the disc
  if (state.neighbour > 0.0) {
    let hot = vec3f(0.62, 0.86, 1.35) * state.neighbour;
    let side = select(0.0, 1.0, p.z > 0.0);
    gives += hot * colour
      * (side * falls(up_a / NEIGHBOUR.z, up_b / NEIGHBOUR.z, hides) * scatter(dot(s.toward, -NEIGHBOUR), 0.5) * 1.6 + falls(0.3 * up_a, 0.3 * up_b, hides) * 0.047);
  }
  // its own heat, which is seen only close to the star
  gives += blackbody(clamp(290.0 / sqrt(r), 10.0, 1500.0));
  gives += warmth(p, state.first, state.glows.x) + warmth(p, state.second, state.glows.y);

  let peb_light = light * colour * vec3f(0.80, 0.62, 0.48)
    * (falls(0.16 * sun_a, 0.16 * sun_b, hides) * (0.09 + 0.31 * scatter(turn, 0.35)) + 0.04 * falls(0.4 * up_a, 0.4 * up_b, hides));
  // told for each 1 of this space
  return Medium((takes + peb_takes) * state.au, (takes * gives + peb_takes * peb_light) * state.au);
}

/// Where the light of the hot neighbour comes from.
const NEIGHBOUR: vec3f = vec3f(-0.5495, 0.6194, 0.5594);

/// A growing planet is hot, and lights the dust round it. While it is a ring to the eye, so is its light.
fn warmth(p: vec3f, planet: vec4f, glow: f32) -> vec3f {
  if (glow <= 0.0) { return vec3f(0.0); }
  let a = planet.y * TAU;
  let off = p - planet.x * vec3f(cos(a), sin(a), 0.0);
  let d = dot(off, off);
  // the nearest of it is left to the planet itself, because it is too small for a line of sight to meet it every time
  let near = exp(-d / (0.005 * planet.x * planet.x)) / (d + 4e-4 * planet.x * planet.x);
  return vec3f(1.0, 0.42, 0.16) * glow * 0.25 * near * (1.0 - smoothstep(0.02, 0.1, planet.z));
}

/// Long steps where there is nothing, and short ones on the lit face, where the light changes quickest.
fn stride(at: vec3f, toward: vec3f) -> f32 {
  let p = at * state.au;
  let r = max(length(p.xy), 0.03);
  let h = thick_at(r) * r;
  let over = abs(p.z) - 4.4 * h;
  let flat = length(toward.xy);
  let steep = abs(toward.z);
  if (over > 0.0) {
    // the disc gets thicker outwards, so a line that runs outwards may meet it sooner
    let rises = 5.5 * thick_at(r + over) * flat;
    return max(over / (steep + rises), 0.4 * h) / state.au;
  }
  return min(0.4 * h / max(steep, 0.02), 0.08 * r / max(flat, 0.02)) / state.au;
}
`},{draw:`strokes`,on:{sheet:[56,4]},shader:n+`
// How the dust goes round the star: on the face of the disc, faster near the middle.

fn path(bit: Bit, after: f32) -> Way {
  let u = bit.at.x;
  let r = far_at(u);
  let round_ = bit.at.y + after * pow(r, -1.5);
  // lines draw together on the crests, and along the marks of the planets, as the flow itself does
  let e = 1.5 / 192.0;
  let leans = (face(vec2f(round_, inside(u + e, 192.0))).x - face(vec2f(round_, inside(u - e, 192.0))).x) / (2.0 * e * REACH);
  let v = u + clamp(leans * 0.05, -0.05, 0.05) / REACH;
  let far = far_at(v);
  let f = face(vec2f(round_, inside(v, 192.0)));
  // on the side that the eye sees, with some on the other when the disc is seen from its edge
  let steep = abs(to_eye(vec3f(0.0)).z);
  let up = select(-1.0, 1.0, to_eye(vec3f(0.0)).z >= 0.0);
  let side = up * select(1.0, -1.0, bit.chance.x < 0.45 * smoothstep(0.35, 0.05, steep));
  let lifted = select(1.0, 1.0 + 0.8 * bit.chance.y, bit.chance.z < 0.25);
  let a = round_ * TAU;
  let at = vec3f(far * cos(a), far * sin(a), f.x * far * side * lifted);
  return Way(at / state.au, smoothstep(0.02, 0.2, f.y) * smoothstep(1.0, 0.98, u), vec3f(0.0));
}

/// As long as it takes to go three strokes of this size, so that what goes round quicker inside is not wound up.
fn stay(bit: Bit) -> f32 {
  return 0.75 * exp2(-f32(bit.level)) * pow(far_at(bit.at.x), 1.5);
}
`},{draw:`sparks`,count:L.length,shader:n+`
// The planets that are still hot from growing. One that goes round too quickly to be seen is a ring, which its lane shows.
fn spark(i: u32) -> Spark {
  let planet = array(state.first, state.second, state.third, state.fourth)[i];
  let a = planet.y * TAU;
  let wide = 0.0009;
  let light = state.glows[i] * vec3f(1.0, 0.42, 0.16) / (wide * wide);
  return Spark(
    planet.x * vec3f(cos(a), sin(a), 0.0) / state.au,
    wide / state.au,
    light * (1.0 - smoothstep(0.02, 0.1, planet.z)),
  );
}
`}]},oe=`// Light, in the measure that everything here is told in: 1 is what comes back from white chalk in full sunlight at the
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
`,se=`// Chance that is the same every time: the same place always gets the same numbers.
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
`,ce=`// What the shader of every form can use. The engine puts this in front of it, and fills in the values.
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
`,le=`// Movement that a person can watch, whatever the pace. See \`beat.ts\`, which has the same for the processor.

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
`,ue=`// Follows each line of sight through the gas, and adds up what \`medium\` says of each stretch.

struct Full {
  @builtin(position) at: vec4f,
  @location(0) uv: vec2f,
}
@vertex fn vs(@builtin(vertex_index) i: u32) -> Full {
  let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u));
  return Full(vec4f(p * 2.0 - 1.0, 0.0, 1.0), vec2f(p.x, 1.0 - p.y));
}

struct Along {
  seen: Glow,
  /// How far away hardly anything comes through any more.
  back: f32,
  steps: f32,
}
fn along(toward: vec3f, wide: f32, until: f32) -> Along {
  let span = through_box(eye.at, toward, BOX);
  let end = min(span.y, until);
  var t = max(span.x, 0.0);
  var out = Along(unseen(t), 1e9, 0.0);
  for (var k = 0; k < 4000; k++) {
    if (t >= end || max(out.seen.through.x, out.seen.through.z) < 0.003) { break; }
    let long = min(max(stride(eye.at + toward * t, toward), t * wide * 0.02) * STRETCHED, end - t);
    let s = Stretch(eye.at + toward * (t + 0.5 * long), long, toward, wide * t);
    var g = through_medium(medium(s), long);
    g.depth += t;
    out.seen = before(out.seen, g);
    t += long;
    out.steps += 1.0;
    if (out.back > 1e8 && out.seen.through.y < 0.15) { out.back = t; }
  }
  return out;
}

struct Out {
  @location(0) light: vec4f,
  @location(1) depth: vec4f,
}
@fragment fn fs(in: Full) -> Out {
  begin();
  let q = in.uv * 2.0 - 1.0;
  let toward = normalize(raw[10].xyz + raw[8].xyz * q.x - raw[9].xyz * q.y);
  let wide = eye.pixel * raw[9].w / f32(textureSize());
  let hit = through_ball(eye.at, toward, lamp.radius);
  let a = along(toward, wide, select(1e9, hit.x, hit.y > hit.x && hit.x > 0.0));
  return Out(vec4f(a.seen.light, grey(a.seen.through)), vec4f(a.seen.depth, min(a.back, 6e4), a.steps, 1.0));
}
/// How many rows this picture has.
fn textureSize() -> u32 { return u32(ceil(raw[9].w * SHARE)); }

/// How much of the light of the star, and of each spark, comes through to the eye.
struct Lit { at: vec3f, radius: f32, light: vec3f, through: f32 }
@group(1) @binding(0) var<storage, read_write> lamps_out: array<Lit, 5>;
@compute @workgroup_size(5) fn lamps_through(@builtin(global_invocation_id) id: vec3u) {
  begin();
  let s = lamps_out[id.x];
  let way = s.at - eye.at;
  let a = along(normalize(way), 0.0, length(way) - s.radius);
  lamps_out[id.x].through = grey(a.seen.through);
}
`,de=`// Says how much there is to do in the next round.
struct Heads { start: u32, tail: u32, chosen: u32, strokes: u32, end: u32 }
@group(1) @binding(0) var<storage, read_write> heads: Heads;
@group(1) @binding(1) var<storage, read_write> goes: array<u32, 12>;
@compute @workgroup_size(1) fn next() {
  heads.start = heads.end;
  heads.end = min(heads.tail, MOST_TILES);
  goes[0] = (heads.end - heads.start + 15u) / 16u;
  goes[1] = 1u;
  goes[2] = 1u;
  goes[4] = min(heads.chosen, MOST_TILES);
  goes[5] = 1u;
  goes[6] = 1u;
  goes[8] = 30u;
  goes[9] = min(heads.strokes, MOST_STROKES);
  goes[10] = 0u;
  goes[11] = 0u;
}
`,et=`// The page under the strokes: dark paper, with the light laid on it as a wash in a few tones, and the star.
@group(1) @binding(0) var seen_light: texture_2d<f32>;
@group(1) @binding(1) var seen_depth: texture_2d<f32>;
@group(1) @binding(2) var<storage, read> lamps: array<Lit, 5>;
struct Lit { at: vec3f, radius: f32, light: vec3f, through: f32 }
struct Full {
  @builtin(position) at: vec4f,
  @location(0) uv: vec2f,
}
@vertex fn vs(@builtin(vertex_index) i: u32) -> Full {
  let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u));
  return Full(vec4f(p * 2.0 - 1.0, 0.0, 1.0), vec2f(p.x, 1.0 - p.y));
}
const PAPER: vec3f = vec3f(0.032, 0.038, 0.070);
fn steps(t: f32, n: f32) -> f32 {
  let x = t * n;
  let e = clamp(fwidth(x), 0.02, 0.5);
  return (floor(x) + smoothstep(0.5 - e, 0.5 + e, fract(x))) / n;
}
fn ramp(t: f32, warm: f32) -> vec3f {
  var w = array<vec3f, 6>(PAPER, vec3f(0.095, 0.055, 0.105), vec3f(0.300, 0.115, 0.105), vec3f(0.700, 0.320, 0.120), vec3f(0.965, 0.690, 0.340), vec3f(1.0, 0.965, 0.870));
  var c = array<vec3f, 6>(PAPER, vec3f(0.040, 0.070, 0.125), vec3f(0.085, 0.165, 0.235), vec3f(0.250, 0.400, 0.460), vec3f(0.680, 0.780, 0.770), vec3f(1.0, 0.965, 0.870));
  let x = clamp(t, 0.0, 0.9999) * 5.0;
  let i = u32(x);
  return mix(mix(c[i], c[i + 1u], fract(x)), mix(w[i], w[i + 1u], fract(x)), warm);
}
@fragment fn fs(in: Full) -> @location(0) vec4f {
  begin();
  let s = toned(textureSampleLevel(seen_light, stops, in.uv, 0.0).rgb);
  let t = grey(s);
  let tl = lifted(t);
  let tone = max(mix(tl, steps(tl, 9.0), 0.6) * 0.8, smoothstep(0.55, 0.95, t) * t);
  let warm = smoothstep(0.46, 0.68, s.r / max(s.r + s.b, 0.01));
  var o = ramp(tone, warm);
  // the star: a white disc, and rays ruled as an engraver would
  let u = raw[10].w;
  let p = on_page(lamp.at);
  let w = p.z;
  if (w > 0.0) {
    let at = p.xy / w;
    let d = (in.uv - (at * vec2f(0.5, -0.5) + 0.5)) * vec2f(raw[8].w, raw[9].w) / u;
    let far = length(d);
    let R = max(lamp.radius / (w * length(raw[9].xyz)) * 450.0, 3.6);
    let seen = smoothstep(0.0, 0.5, lamps[0].through);
    var ink = 0.0;
    for (var j = 0; j < 2; j++) {
      let n = select(36.0, 96.0, j == 1);
      let a = (atan2(d.y, d.x) / 6.2831853 + 0.5) * n;
      let h = random_of(u32(a) % u32(n), u32(j)).x;
      let start = R * (1.7 + 0.9 * h * f32(j));
      let k = (far - start) / (R * select(3.0 + 9.0 * h * h, 1.5 + 3.0 * h, j == 1));
      if (k >= 0.0 && k < 1.0) {
        let half = (1.0 - k) * select(0.75, 0.45, j == 1) * min(1.0, k * 12.0);
        ink = max(ink, clamp(half * u + 0.5 - abs(fract(a) - 0.5) / n * 6.2831853 * far * u, 0.0, 1.0) * min(half * u * 2.0, 1.0));
      }
    }
    o += (vec3f(1.0, 0.55, 0.22) * 0.55 * exp(-far / (R * 3.0)) + vec3f(0.5, 0.18, 0.10) * 0.35 * exp(-far / (R * 11.0))) * seen;
    o = mix(o, vec3f(1.0, 0.95, 0.84), max(ink * 0.85, clamp((R - far) * u + 0.5, 0.0, 1.0)) * seen);
  }
  // a spark: a small bright dot with a few fine rings of light round it
  for (var i = 1; i < 5; i++) {
    let l = lamps[i];
    let q = on_page(l.at);
    if (q.z <= 0.0 || grey(l.light) <= 0.0) { continue; }
    let far = length((q.xy / q.z * vec2f(0.5, -0.5) + 0.5 - in.uv) * vec2f(raw[8].w, raw[9].w)) / u;
    let R = max(l.radius / (q.z * length(raw[9].xyz)) * 450.0, 2.6);
    if (far > R * 9.0) { continue; }
    var ink = clamp((R - far) * u + 0.5, 0.0, 1.0);
    for (var j = 1.0; j < 4.0; j += 1.0) {
      ink = max(ink, clamp((0.75 - 0.15 * j) * u * 0.5 + 0.5 - abs(far - R * (1.2 + 1.5 * j)) * u, 0.0, 1.0) * (0.62 - 0.17 * j));
    }
    o = mix(o, mix(vec3f(1.0, 0.62, 0.30), vec3f(1.0, 0.93, 0.80), smoothstep(1.2, 0.0, far / R)), ink * smoothstep(0.02, 0.6, l.through));
  }
  return vec4f(o, 1.0);
}
`,tt=`// Puts the finished page on the screen.
@group(1) @binding(0) var finished: texture_2d<f32>;
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  return vec4f(vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2.0 - 1.0, 0.0, 1.0);
}
@fragment fn fs(@builtin(position) at: vec4f) -> @location(0) vec4f {
  return textureLoad(finished, vec2u(at.xy), 0);
}
`,nt=`// Where the star and the sparks are. How much of their light comes through is worked out next.
struct Lit { at: vec3f, radius: f32, light: vec3f, through: f32 }
@group(1) @binding(0) var<storage, read_write> lamps_out: array<Lit, 5>;
@compute @workgroup_size(5) fn sparks(@builtin(global_invocation_id) id: vec3u) {
  begin();
  var s = Spark(lamp.at, lamp.radius, vec3f(1.0));
  if (id.x > 0u) { s = spark(id.x - 1u); }
  lamps_out[id.x] = Lit(s.at, s.radius, s.light, 0.0);
}
`,rt=`// Chooses the strokes and draws them. A stroke is the way that a bit of stuff takes in a while. The light where it runs
// decides how hard the pen is pressed.

struct Stroke { at: vec2f, after: f32, long: f32, chance: vec3f, much: f32, level: u32, index: u32, free: f32, spare: f32 }
struct Heads { start: u32, tail: u32, chosen: u32, strokes: atomic<u32> }
@group(1) @binding(0) var<storage, read> chosen: array<vec4u>;
@group(1) @binding(1) var<storage, read_write> heads: Heads;
@group(1) @binding(2) var<storage, read_write> strokes: array<Stroke>;
@group(1) @binding(3) var<storage, read> clocks: array<vec4f>;
@group(1) @binding(4) var seen_light: texture_2d<f32>;
@group(1) @binding(5) var seen_depth: texture_2d<f32>;

const APART: f32 = 3.4;
const TRAVEL: f32 = 3.0;

fn put(bit: Bit, after: f32, long: f32, much: f32) {
  if (much <= 0.02) { return; }
  let way = path(bit, after);
  let c = on_page(way.at);
  if (c.z <= 0.0 || way.here <= 0.02) { return; }
  let s = c.xy / c.z;
  let ends = on_page(path(bit, after + long * 0.5).at) - on_page(path(bit, after - long * 0.5).at);
  if (any(abs(s) > 1.1 + abs(ends.xy) / c.z)) { return; }
  // how far apart lines of this size lie here, as the eye sees them
  var beside = bit;
  let step = 1.0 / (SHEET.x * f32(1u << bit.level));
  beside.at.x += select(step, -step, bit.at.x > 0.5);
  let far = distance(way.at, eye.at);
  let v = (way.at - eye.at) / far;
  let across = path(beside, after).at - way.at;
  let gap = max(length(across - v * dot(across, v)), 0.22 * length(across));
  let apart = gap / (far * eye.pixel * raw[10].w * APART);
  let on = smoothstep(0.72, 1.0, apart) * (1.0 - smoothstep(1.44, 2.0, apart));
  if (on <= 0.02) { return; }
  let uv = clamp(s * vec2f(0.5, -0.5) + 0.5, vec2f(0.0), vec2f(1.0));
  let light = grey(toned(textureSampleLevel(seen_light, stops, uv, 0.0).rgb));
  let lit = smoothstep(0.002, 0.02, light);
  let back = textureSampleLevel(seen_depth, stops, uv, 0.0).y;
  let there = 1.0 - smoothstep(1.0, 1.03, far / back);
  let all = much * on * lit * there * way.here;
  if (all <= 0.02) { return; }
  let i = atomicAdd(&heads.strokes, 1u);
  if (i >= MOST_STROKES) { return; }
  strokes[i] = Stroke(bit.at, after, long, bit.chance, all, bit.level, bit.index, 1.0, 0.0);
}

@compute @workgroup_size(64) fn pick(@builtin(workgroup_id) g: vec3u, @builtin(local_invocation_index) i: u32) {
  begin();
  let t = chosen[g.x];
  let cell = 1.0 / (SHEET * f32(1u << t.x));
  let row = t.y * 16u + i / 4u;
  let col = t.z * 4u + i % 4u;
  let own = random_of(row * 65599u + col, t.x * 31u + 7u);
  let rest = vec2f(f32(row) + 0.15 + 0.7 * own.x, f32(col) + 0.5 + 0.5 * f32(row % 2u)) * cell;
  if (rest.x >= 1.0) { return; }
  let index = row * 65536u + col;
  var bit = Bit(index, rest, t.x, own);
  let years = stay(bit);
  let clock = clocks[u32(clamp(floor(log2(years)) + 24.0, 0.0, 48.0))];
  let long = years / TRAVEL;
  // while lives are too short to be followed, strokes stand still. They show the ring that the stuff would sweep
  if (clock.z > 0.0) {
    bit.at.y = rest.y + (own.y - 0.5) * 0.3 * cell.y;
    put(bit, 0.0, long * 1.3, clock.z);
  }
  if (clock.z < 1.0) {
    let age = clock.x + own.z;
    let life = u32(clock.y) + u32(age);
    let new_ = random_of(index + life * 7919u, t.x * 31u + 11u);
    let lasts = exp2(floor(log2(years)));
    bit = Bit(index, rest + vec2f((new_.z - 0.5) * 0.6, new_.x - 0.5) * cell, t.x, new_);
    put(bit, (fract(age) - 0.5) * lasts, long * (0.7 + 0.8 * new_.y), (1.0 - clock.z) * sqrt(sin(PI * fract(age))));
  }
}

// ---- drawing ----
@group(1) @binding(0) var<storage, read> drawn: array<Stroke>;
@group(1) @binding(1) var page_light: texture_2d<f32>;
struct V {
  @builtin(position) at: vec4f,
  @location(0) @interpolate(linear) across: f32,
  @location(1) @interpolate(linear) half: f32,
  @location(2) @interpolate(linear) colour: vec3f,
}
@vertex fn vs(@builtin(vertex_index) i: u32, @builtin(instance_index) n: u32) -> V {
  begin();
  let s = drawn[n];
  let k = f32(i >> 1u) / 14.0;
  let e = select(-1.0, 1.0, (i & 1u) == 1u);
  let bit = Bit(s.index, s.at, s.level, s.chance);
  let when = s.after + (k - 0.5) * s.long;
  let p = on_page(path(bit, when).at);
  let q = on_page(path(bit, when + s.long / 28.0).at);
  if (p.z <= 0.0 || q.z <= 0.0) { return V(vec4f(2.0, 2.0, 2.0, 1.0), 0.0, 0.0, vec3f(0.0)); }
  let half = vec2f(raw[8].w, raw[9].w) * 0.5;
  let a = p.xy / p.z;
  let along = (q.xy / q.z - a) * half;
  let dir = along / max(length(along), 1e-6);
  let c = toned(textureSampleLevel(page_light, stops, a * vec2f(0.5, -0.5) + 0.5, 0.0).rgb);
  let t = lifted(grey(c));
  let press = smoothstep(0.03, 0.85, t);
  let wide = mix(0.5, 3.6, pow(press, 1.15)) * raw[10].w * pow(max(sin(PI * k), 0.0), 0.6) * s.much
    * (0.7 + 0.6 * s.chance.y) * smoothstep(0.015, 0.06, t);
  let r = wide * 0.5 + 0.8;
  let at = a + vec2f(-dir.y, dir.x) * e * r / half;
  let warm = smoothstep(0.46, 0.68, c.r / max(c.r + c.b, 0.01));
  let hue = mix(vec3f(0.62, 0.86, 1.0), vec3f(1.0, 0.66, 0.34), warm);
  return V(vec4f(at, 0.0, 1.0), e * r, wide * 0.5,
    mix(hue, vec3f(1.0, 0.97, 0.90), 0.10 + 0.65 * press) * (0.50 + 0.52 * press));
}
@fragment fn fs(v: V) -> @location(0) vec4f {
  let a = clamp(v.half + 0.5 - abs(v.across), 0.0, 1.0) * min(v.half * 2.0, 1.0);
  return vec4f(v.colour * a, a);
}
`,it=`// Where a point lies on the page, and what its light looks like there.

/// Across, up and ahead. Divide the first two by the third.
fn on_page(p: vec3f) -> vec3f {
  let d = p - eye.at;
  let w = dot(d, raw[10].xyz);
  let tx = raw[8].xyz / dot(raw[8].xyz, raw[8].xyz);
  let ty = raw[9].xyz / dot(raw[9].xyz, raw[9].xyz);
  return vec3f(dot(d, tx), dot(d, ty), w);
}

/// From true light to the page. The disc is ten thousand times brighter near the star than at its edge, so light is drawn
/// together first: a stop less for about every three.
fn toned(light: vec3f) -> vec3f {
  let v = light * pow(max(grey(light), 1e-12), -0.36) * raw[1].w;
  return clamp(agx(v), vec3f(0.0), vec3f(1.0));
}
/// AgX, after Troy Sobotka, in Benjamin Wrensch's short form, with a little more contrast.
fn agx(v0: vec3f) -> vec3f {
  let m = mat3x3f(0.842479062253094, 0.0423282422610123, 0.0423756549057051, 0.0784335999999992, 0.878468636469772, 0.0784336, 0.0792237451477643, 0.0791661274605434, 0.879142973793104);
  let i = mat3x3f(1.19687900512017, -0.0528968517574562, -0.0529716355144438, -0.0980208811401368, 1.15190312990417, -0.0980434501171241, -0.0990297440797205, -0.0989611768448433, 1.15107367264116);
  var v = m * max(v0, vec3f(0.0));
  v = (clamp(log2(max(v, vec3f(1e-10))), vec3f(-12.47393), vec3f(4.026069)) + 12.47393) / 16.5;
  let x2 = v * v;
  let x4 = x2 * x2;
  v = 15.5 * x4 * x2 - 40.14 * x4 * v + 31.96 * x4 - 6.868 * x2 * v + 0.4298 * x2 + 0.1191 * v - 0.00232;
  v = pow(max(v, vec3f(0.0)), vec3f(1.4));
  let l = grey(v);
  return i * (l + 1.45 * (v - l));
}
/// A pen shows more in the dark than the eye would see.
fn lifted(t: f32) -> f32 { return pow(t, 0.70); }
`,at=`// Which strokes a view needs: a tree of tiles over the sheet, opened as far as the eye can tell lines apart. A tile has
// 16 strokes across the flow and 4 along it. It asks \`path\` where its corners are, so it knows nothing of the disc.

struct Heads { start: u32, tail: atomic<u32>, chosen: atomic<u32>, strokes: u32, end: u32 }
@group(1) @binding(0) var<storage, read_write> heads: Heads;
@group(1) @binding(1) var<storage, read_write> tiles: array<vec4u>;
@group(1) @binding(2) var<storage, read_write> chosen: array<vec4u>;

/// How far apart lines lie on a page that is 900 high, and from how much of that on a size of strokes is used.
const APART: f32 = 3.4;
const LEAST: f32 = 0.72;

fn push(t: vec4u) {
  let i = atomicAdd(&heads.tail, 1u);
  if (i < MOST_TILES) { tiles[i] = t; }
}
@compute @workgroup_size(16) fn grow(@builtin(global_invocation_id) id: vec3u) {
  begin();
  let i = heads.start + id.x;
  if (i >= heads.end) { return; }
  let t = tiles[i];
  let cell = 1.0 / (SHEET * f32(1u << t.x));
  let from_ = vec2f(t.yz) * vec2f(16.0, 4.0) * cell;
  if (from_.x >= 1.0) { return; }
  let size = vec2f(min(16.0 * cell.x, 1.0 - from_.x), 4.0 * cell.y);

  var spots: array<vec3f, 9>;
  var gaps: array<f32, 9>;
  var middle = vec3f(0.0);
  for (var k = 0u; k < 9u; k++) {
    let share = vec2f(f32(k % 3u), f32(k / 3u)) * 0.5;
    var bit = Bit(0u, from_ + share * size, t.x, vec3f(0.5));
    // the ends go as far as a bit can be carried from there
    let carried = (share.y - 0.5) * stay(bit) * 1.4;
    spots[k] = path(bit, carried).at;
    bit.at.x += select(cell.x, -cell.x, share.x > 0.75);
    gaps[k] = distance(path(bit, carried).at, spots[k]);
    middle += spots[k] / 9.0;
  }
  var ball = 0.0;
  for (var k = 0u; k < 9u; k++) { ball = max(ball, distance(spots[k], middle)); }
  ball *= 1.15;
  // outside the view
  let d = middle - eye.at;
  let ahead = dot(d, raw[10].xyz);
  let tx = length(raw[8].xyz);
  let ty = length(raw[9].xyz);
  let x = abs(dot(d, raw[8].xyz)) / tx;
  let y = abs(dot(d, raw[9].xyz)) / ty;
  if (ahead < -ball || x - ahead * tx > ball * sqrt(1.0 + tx * tx) || y - ahead * ty > ball * sqrt(1.0 + ty * ty)) { return; }

  var most = 0.0;
  var least = 1e9;
  let far = length(d);
  for (var k = 0u; k < 9u; k++) {
    let pen = eye.pixel * raw[10].w * APART;
    most = max(most, gaps[k] / (max(far - ball, 0.02 * far) * pen));
    least = min(least, gaps[k] * 0.22 / ((far + ball) * pen));
  }
  if (most > LEAST && least < 2.0) {
    let c = atomicAdd(&heads.chosen, 1u);
    if (c < MOST_TILES) { chosen[c] = t; }
  }
  if (most * 0.5 > LEAST && t.x < 13u) {
    for (var k = 0u; k < 4u; k++) { push(vec4u(t.x + 1u, t.yz * 2u + vec2u(k & 1u, k >> 1u), 0u)); }
  }
}
`,ot=j(`1 au`),B=`rgba16float`,st=`rgb10a2unorm`,V=12,H=49,ct=8192,lt=65536,ut=14,U=e=>e.shape??`flat`,dt={flat:`2d`,solid:`3d`,cube:`cube`,stack:`2d-array`},en={flat:`texture_2d`,solid:`texture_3d`,cube:`texture_cube`,stack:`texture_2d_array`};async function tn(e,t,n,r,i,a=.25,o=1){let s=Object.entries(t.pictures??{}),c=Object.entries(t.lists??{}),l=Object.entries(t.gives??{}),u=GPUShaderStage.VERTEX|GPUShaderStage.FRAGMENT|GPUShaderStage.COMPUTE,d=e=>{let t=3,n=[ce,le,se,oe];n.push(`struct State { ${l.map(([e,t])=>`${e}: ${t}`).join(`, `)} }`,`var<private> state: State;`),n.push(`@group(0) @binding(0) var<uniform> raw: array<vec4f, ${V+l.length}>;
@group(0) @binding(1) var stops: sampler;
@group(0) @binding(2) var repeats: sampler;`);let r={f32:`.x`,vec2f:`.xy`,vec3f:`.xyz`,vec4f:``,u32:`.x`};n.push(`fn begin() {
  now = Now(raw[0].x, raw[0].y, raw[0].z, raw[0].w, raw[1].x, raw[1].y, raw[1].z);
  eye = Eye(raw[2].xyz, raw[2].w, raw[3].xyz, raw[3].w, raw[4].xyz, raw[4].w);
  lamp = Lamp(raw[5].xyz, raw[5].w, raw[6].xyz, raw[6].w, raw[7].xyz);
  state = State(${l.map(([,e],t)=>`raw[${V+t}]${r[e]}`).join(`, `)});
}
fn sunlight(p: vec3f) -> vec3f { let d = p - lamp.at; return lamp.light / max(dot(d, d), lamp.radius * lamp.radius); }
fn skylight(n: vec3f) -> vec3f { return vec3f(0.0); }`);let i=(e,t,n)=>{let r=t.edge===`repeat`?`repeats`:`stops`;return{flat:`fn ${e}(uv: vec2f) -> vec4f { return textureSampleLevel(${n}, ${r}, uv, 0.0); }`,solid:`fn ${e}(p: vec3f) -> vec4f { return textureSampleLevel(${n}, ${r}, p, 0.0); }`,cube:`fn ${e}(toward: vec3f) -> vec4f { return textureSampleLevel(${n}, ${r}, toward, 0.0); }`,stack:`fn ${e}(uv: vec2f, layer: u32) -> vec4f { return textureSampleLevel(${n}, ${r}, uv, layer, 0.0); }`}[U(t)]};for(let[r,a]of s){let o=r===e?`${r}_last`:r;n.push(`@group(0) @binding(${t++}) var ${o}_map: ${en[U(a)]}<f32>;`,i(o,a,`${o}_map`))}for(let[e,r]of c)n.push(`@group(0) @binding(${t++}) var<storage, read> ${e}_list: array<${r.of}>;`),n.push(`fn ${e}(i: u32) -> ${r.of} { return ${e}_list[i]; }`);return n.join(`
`)},f=d(),p=e=>r(e.from?n.files[e.from]:e.file),m=new Map;for(let[n,r]of s){let[i,a,o=1]=r.size,s=()=>e.createTexture({label:n,size:[i,a,o],format:r.format,dimension:U(r)===`solid`?`3d`:`2d`,usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST|(`step`in r?GPUTextureUsage.STORAGE_BINDING:0)}),c=(t.steps?.find(e=>e.fills===n)?.rounds??1)>1?[s(),s()]:[s()];if(m.set(n,c),`step`in r)continue;let l=await p(r),u=l.byteLength/a/o;e.queue.writeTexture({texture:c[0]},l,{bytesPerRow:u,rowsPerImage:a},[i,a,o])}let h=(t,n,r=``)=>e.createBuffer({size:t,usage:n|GPUBufferUsage.COPY_DST,label:r}),_=new Map;for(let[t,n]of c){if(`step`in n||`make`in n)throw Error(`This proof has only lists that come from a file.`);let r=await p(n),i=h(r.byteLength,GPUBufferUsage.STORAGE,t);e.queue.writeBuffer(i,0,r),_.set(t,i)}let v=new Float32Array((V+l.length)*4),y=h(v.byteLength,GPUBufferUsage.UNIFORM),x=t=>e.createSampler({magFilter:`linear`,minFilter:`linear`,addressModeU:t,addressModeV:t,addressModeW:t}),[S,C]=[x(`clamp-to-edge`),x(`repeat`)],w=e.createBindGroupLayout({entries:[{binding:0,visibility:u,buffer:{}},{binding:1,visibility:u,sampler:{}},{binding:2,visibility:u,sampler:{}},...s.map(([,e],t)=>({binding:3+t,visibility:u,texture:{viewDimension:dt[U(e)]}})),...c.map((e,t)=>({binding:3+s.length+t,visibility:u,buffer:{type:`read-only-storage`}}))]}),T=new Map,E=(t,n)=>e.createBindGroup({layout:w,entries:[{binding:0,resource:{buffer:y}},{binding:1,resource:S},{binding:2,resource:C},...s.map(([r,i],a)=>{let o=m.get(r)[0];if(r===t){if(!n&&!T.has(r)){let[t,n]=[[1,1,1],U(i)===`solid`?`3d`:`2d`];T.set(r,e.createTexture({size:t,dimension:n,format:B,usage:GPUTextureUsage.TEXTURE_BINDING}))}o=n??T.get(r)}return{binding:3+a,resource:o.createView({dimension:dt[U(i)]})}}),...c.map(([e],t)=>({binding:3+s.length+t,resource:{buffer:_.get(e)}}))]}),ee=E(),ne=[];for(let n of t.steps??[]){let r=t.pictures[n.fills],i=U(r)===`solid`,a=i?`3d`:`2d`,[o,s,c=1]=r.size,l=e.createBindGroupLayout({entries:[{binding:0,visibility:GPUShaderStage.COMPUTE,storageTexture:{format:r.format,viewDimension:a}}]}),u=e.createShaderModule({label:n.fills,code:`${d(n.fills)}
override LAP: u32 = 0u;
var<private> lap: u32;
@group(1) @binding(0) var filled: texture_storage_${a}<${r.format}, write>;
${n.shader}
@compute @workgroup_size(8, 8) fn filling(@builtin(global_invocation_id) id: vec3u) {
  begin();
  lap = LAP;
  textureStore(filled, id${i?``:`.xy`}, fill(id));
}`}),f=n.rounds??1,p=m.get(n.fills);ne.push({name:n.fills,rounds:Array.from({length:f},(t,r)=>{let i=p[(f-1-r)%p.length],d=p.length>1?p[(f-r)%2]:void 0;return{pipeline:e.createComputePipeline({layout:e.createPipelineLayout({bindGroupLayouts:[w,l]}),compute:{module:u,constants:{LAP:r}}}),groups:[E(n.fills,d),e.createBindGroup({layout:l,entries:[{binding:0,resource:i.createView({dimension:a})}]})],size:[Math.ceil(o/8),Math.ceil(s/8),c]}})})}let D=t.parts.find(e=>e.draw===`volume`),O=t.parts.find(e=>e.draw===`strokes`),k=t.parts.find(e=>e.draw===`sparks`);if(!(`box`in D.within)||!(`sheet`in O.on))throw Error(`This proof needs a box and a sheet.`);let A=O.on.sheet,M=(e,t=0,n=``)=>h(e,GPUBufferUsage.STORAGE|t,n),re=M(784,0,`clocks`),ie=M(ct*16,0,`tiles`),P=M(ct*16,0,`chosen`),F=M(32,GPUBufferUsage.COPY_SRC,`heads`),I=M(48,GPUBufferUsage.INDIRECT,`goes`),L=M(lt*64,0,`strokes`),ae=M(160,0,`lamps`),z=(t,...n)=>e.createBindGroupLayout({entries:n.map((e,n)=>({binding:n,visibility:t,...e===`texture`?{texture:{}}:{buffer:{type:e===`read`?`read-only-storage`:`storage`}}}))}),H=(t,...n)=>e.createBindGroup({layout:t,entries:n.map((e,t)=>({binding:t,resource:`createView`in e?e.createView():{buffer:e}}))}),tn=t=>e.createPipelineLayout({bindGroupLayouts:[w,t]}),W=(t,n,r,i)=>e.createComputePipeline({label:t,layout:tn(i),compute:{module:e.createShaderModule({label:t,code:`${f}
${n}`}),entryPoint:r}}),G=(t,n,r,i,a=`triangle-list`)=>{let o=e.createShaderModule({label:t,code:`${f}
${n}`});return e.createRenderPipeline({label:t,layout:tn(r),primitive:{topology:a},vertex:{module:o},fragment:{module:o,targets:i}})},sn=GPUShaderStage.FRAGMENT,cn=GPUShaderStage.VERTEX,K=GPUShaderStage.COMPUTE,q={gas:z(sn),lamps:z(K,`write`),tree:z(K,`write`,`write`,`write`),next:z(K,`write`,`write`),pick:z(K,`read`,`write`,`write`,`read`,`texture`,`texture`),lines:z(cn,`read`,`texture`),page:z(sn,`texture`,`texture`,`read`),show:z(sn,`texture`)},ln=`const BOX: vec3f = vec3f(${D.within.box.join(`, `)});
const STRETCHED: f32 = ${o.toFixed(4)};
const SHARE: f32 = ${a.toFixed(4)};`,un=`const SHEET: vec2f = vec2f(${A.join(`.0, `)}.0);
const MOST_TILES: u32 = ${ct}u;
const MOST_STROKES: u32 = ${lt}u;`,J={gas:G(`gas`,`${D.shader}
${ln}
${ue}`,q.gas,[{format:B},{format:B}]),lamps:W(`lamps`,`${D.shader}
${ln}
${ue}`,`lamps_through`,q.lamps),sparks:W(`sparks`,`${k.shader}
${nt}`,`sparks`,q.lamps),next:W(`next`,`${un}
${de}`,`next`,q.next),grow:W(`grow`,`${O.shader}
${un}
${at}`,`grow`,q.tree),pick:W(`pick`,`${O.shader}
${un}
${it}
${rt}`,`pick`,q.pick),page:G(`page`,`${it}
${et}`,q.page,[{format:st}]),show:G(`show`,tt,q.show,[{format:i}]),lines:G(`lines`,`${O.shader}
${un}
${it}
${rt}`,q.lines,[{format:st,blend:{color:{srcFactor:`one`,dstFactor:`one-minus-src`},alpha:{srcFactor:`one`,dstFactor:`one-minus-src-alpha`}}}],`triangle-strip`)},dn={gas:H(q.gas),lamps:H(q.lamps,ae),next:H(q.next,F,I),tree:H(q.tree,F,ie,P)},[er,Y]=[0,0],X,tr=(t,n)=>{[er,Y]=[t,n];let r=GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.COPY_SRC;if(X)for(let e of[X.light,X.depth,X.paper])e.destroy();let i=()=>e.createTexture({size:[Math.ceil(t*a),Math.ceil(n*a)],format:B,usage:r}),[o,s]=[i(),i()],c=e.createTexture({size:[t,n],format:st,usage:r});X={light:o,depth:s,page:H(q.page,o,s,ae),pick:H(q.pick,P,F,L,re,o,s),lines:H(q.lines,L,o),paper:c,show:H(q.show,c)}},nr=Object.fromEntries(Object.entries(t.asks??{}).map(([e,t])=>[e,t.usual??0])),rr=Object.entries(n.numbers??{}).map(([e,t])=>[e,N(t)]),Z=j(n.regions[0].region.place.radius),ir=t.tempo===void 0?1:b(t.tempo)*R,ar=(e,t,n)=>{let r=Math.abs(t)*n/2,{beat:i,stands:a}=te(e,t,ir);return{in:`solar-system`,at:[0,0,0],across:ot,when:e,pace:t,beat:i,stands:a,shutter:r*2,covers:[g(e,-r),g(e,r)]}},or=e.features.has(`timestamp-query`),Q=[],$=or?{set:e.createQuerySet({type:`timestamp`,count:32}),solved:e.createBuffer({size:256,usage:GPUBufferUsage.QUERY_RESOLVE|GPUBufferUsage.COPY_SRC})}:void 0,sr=e=>{if(!$)return{};let t=Q.push(e)*2-2;return{timestampWrites:{querySet:$.set,beginningOfPassWriteIndex:t,endOfPassWriteIndex:t+1}}},cr=``,lr=(r,i,a,o,s=0,c=1/60)=>{let u=ar(i,s,c),d={...nr,...Object.fromEntries(rr.map(([e,t])=>[e,t(i)]))},f=t.state(u,{numbers:d,radius:Z,record:n}),p=ot/Z,m=a.eye.map(e=>e*p),h=rn(a.target.map((e,t)=>e*p-m[t])),g=rn(an(h,[0,0,1])),_=an(g,h),b=Math.tan(a.fov*Math.PI/360),x=b*er/Y,S=on(o.warmth),C=.2126*S[0]+.7152*S[1]+.0722*S[2],w=S.map(e=>e/C*o.light*p*p),T=Math.hypot(...m);v.set([s,u.shutter,u.beat,u.stands]);let E=Math.hypot(...a.eye)/15,te=20*Math.min(E,1)**.8*Math.max(E,1)**.55;v.set([2*b*T*Z,1,2/(2*b*T)*Y,te],4),v.set([...m,2*b/Y,...h,Z,..._,0],8),v.set([0,0,0,o.radius/Z,...h.map(e=>-e),0,...w,0],20),v.set([...g.map(e=>e*x),er,..._.map(e=>e*b),Y,...h,Y/900],32),l.forEach(([e],t)=>{let n=f[e];v.set(typeof n==`number`?[n]:[...n],(V+t)*4)}),e.queue.writeBuffer(y,0,v),e.queue.writeBuffer(re,0,nn(i,s));let[D,O]=[Math.ceil(A[0]/16),Math.ceil(A[1]/4)],k=new Uint32Array(D*O*4);for(let e=0;e<D*O;e++)k.set([0,e%D,Math.floor(e/D),0],e*4);e.queue.writeBuffer(ie,0,k),e.queue.writeBuffer(F,0,new Uint32Array([0,D*O,0,0,0,0,0,0])),Q.length=0;let j=e.createCommandEncoder(),M=[...v.subarray(0,4),...v.subarray(48)].join();if(M!==cr){cr=M;for(let e of ne){let t=j.beginComputePass(sr(e.name));for(let n of e.rounds)t.setPipeline(n.pipeline),n.groups.forEach((e,n)=>void t.setBindGroup(n,e)),t.dispatchWorkgroups(n.size[0],n.size[1],n.size[2]);t.end()}}let N=(e,t,n,r,i=!1)=>{let a=j.beginRenderPass({...sr(e),colorAttachments:t.map(e=>({view:e.createView(),loadOp:`clear`,storeOp:`store`}))}),o=(e,t)=>{a.setPipeline(e),a.setBindGroup(0,ee),a.setBindGroup(1,t)};o(n,r),a.draw(3),i&&(o(J.lines,X.lines),a.drawIndirect(I,32)),a.end()};N(`gas`,[X.light,X.depth],J.gas,dn.gas);let P=j.beginComputePass(sr(`strokes`));P.setBindGroup(0,ee),P.setBindGroup(1,dn.lamps);for(let e of[J.sparks,J.lamps])P.setPipeline(e),P.dispatchWorkgroups(1);let L=()=>{P.setPipeline(J.next),P.setBindGroup(1,dn.next),P.dispatchWorkgroups(1)};for(let e=0;e<ut;e++)L(),P.setPipeline(J.grow),P.setBindGroup(1,dn.tree),P.dispatchWorkgroupsIndirect(I,0);return L(),P.setPipeline(J.pick),P.setBindGroup(1,X.pick),P.dispatchWorkgroupsIndirect(I,16),L(),P.end(),N(`page`,[X.paper],J.page,X.page,!0),N(`show`,[r],J.show,X.show),$&&j.resolveQuerySet($.set,0,Q.length*2,$.solved,0),j},ur=async(t,n)=>{let r=e.createBuffer({size:n,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ}),i=e.createCommandEncoder();i.copyBufferToBuffer(t,0,r,0,n),e.queue.submit([i.finish()]),await r.mapAsync(GPUMapMode.READ);let a=r.getMappedRange().slice(0);return r.destroy(),a};return{frame:lr,resize:tr,nowAt:ar,seen:()=>X,counts:async()=>[...new Uint32Array(await ur(F,32))].slice(1,4),spent:async()=>{if(!$)return{};let e=new BigInt64Array(await ur($.solved,256));return Object.fromEntries(Q.map((t,n)=>[t,Number(e[n*2+1]-e[n*2])/1e6]))}}}var nn=(e,t)=>{let n=new Float32Array(196);for(let r=0;r<H;r++){let i=2**(r-24)*(R/86400),a=Math.floor(e.day/i)+0,o=(e.day-a*i+e.second/86400)/i,s=Math.log2(2**(r-24)/Math.max(Math.abs(t),1e-12)),c=t?Math.min(1,Math.max(0,.5-s)):0;n.set([o%1,((a+Math.floor(o))%65536+65536)%65536,c,0],r*4)}return n},rn=e=>e.map(t=>t/Math.hypot(...e)),an=(e,t)=>[e[1]*t[2]-e[2]*t[1],e[2]*t[0]-e[0]*t[2],e[0]*t[1]-e[1]*t[0]],on=e=>[22950,26560,33e3].map(t=>(Math.exp(t/5772)-1)/(Math.exp(t/e)-1)),W=Object.fromEntries(Object.entries({light:{keys:[[`4568.12 Ma`,3.4],[`4567.42 Ma`,2.2],[`4566.42 Ma`,1.5],[`4563.42 Ma`,.95]]},warmth:{keys:[[`4568.12 Ma`,4050],[`4566.42 Ma`,4250],[`4563.42 Ma`,4350]]},radius:{keys:[[`4568.12 Ma`,.0165],[`4567.42 Ma`,.0125],[`4566.42 Ma`,.0103],[`4563.42 Ma`,.0078]]}}).map(([e,t])=>[e,N(t)])),G=document.querySelector(`canvas`),sn=document.querySelector(`p`),cn=new URLSearchParams(location.search),K=(e,t)=>Number(cn.get(e)??t);(async()=>{let e=await navigator.gpu?.requestAdapter({powerPreference:`high-performance`});if(!e)throw Error(`This needs a browser with WebGPU, such as Chrome.`);let t=await e.requestDevice({requiredFeatures:e.features.has(`timestamp-query`)?[`timestamp-query`]:[]}),n=[];t.addEventListener(`uncapturederror`,e=>n.push(e.error.message));let r=G.getContext(`webgpu`),i=navigator.gpu.getPreferredCanvasFormat();r.configure({device:t,format:i});let a=await tn(t,z,O,async e=>(await fetch(`../data/${e}`)).arrayBuffer(),i,K(`share`,.25)),o={m:K(`m`,2.2),az:K(`az`,118),el:K(`el`,17),d:K(`d`,15)},s=K(`pace`,.28),c=0,l=e=>{let[n,i]=[Math.round(innerWidth*devicePixelRatio),Math.round(innerHeight*devicePixelRatio)];G.width===n&&G.height===i&&a.seen()||([G.width,G.height]=[n,i],a.resize(n,i)),c+=s*e;let l=(e=>E(`${4568.42-e} Ma`))(o.m+c/1e6),[u,d]=[o.az*Math.PI/180,o.el*Math.PI/180],f=[Math.cos(d)*Math.cos(u),Math.cos(d)*Math.sin(u),Math.sin(d)].map(e=>e*o.d),p=a.frame(r.getCurrentTexture(),l,{eye:f,target:[0,0,0],fov:48},{light:W.light(l),warmth:W.warmth(l),radius:W.radius(l)*ot},s);t.queue.submit([p.finish()])};Object.assign(window,{bench:{view:o,draw:l,measure:async(e,r)=>{let i={},o=[];for(let n=0;n<e;n++){r?.(n),l(1/60),await t.queue.onSubmittedWorkDone();let e=await a.spent();for(let[t,n]of Object.entries(e))i[t]=[...i[t]??[],n];o.push(Object.values(e).reduce((e,t)=>e+t,0))}let s=e=>[.5,.95,1].map(t=>+((e,t)=>e.toSorted((e,t)=>e-t)[Math.floor((e.length-1)*t)])(e,t).toFixed(2));return{size:[G.width,G.height],all:s(o),counts:await a.counts(),errors:n,...Object.fromEntries(Object.entries(i).map(([e,t])=>[e,s(t)]))}},run:a,errors:n,set pace(e){s=e},get years(){return c}}}),G.onpointermove=e=>{e.buttons&&(o.az-=e.movementX*.25,o.el=Math.max(-89,Math.min(89,o.el+e.movementY*.25)))},G.onwheel=e=>{o.d=Math.max(.3,Math.min(200,o.d*Math.exp(e.deltaY*.0015)))};let u=performance.now(),d=e=>{l(Math.min(.05,(e-u)/1e3)),u=e,requestAnimationFrame(d)};requestAnimationFrame(d)})().catch(e=>{sn.textContent=e.message});