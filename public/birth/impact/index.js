(function(){let e=document.createElement(`link`).relList;if(e&&e.supports&&e.supports(`modulepreload`))return;for(let e of document.querySelectorAll(`link[rel="modulepreload"]`))t(e);new MutationObserver(e=>{for(let n of e)if(n.type===`childList`)for(let e of n.addedNodes)e.tagName===`LINK`&&e.rel===`modulepreload`&&t(e)}).observe(document,{childList:!0,subtree:!0});function t(e){var t;if(e.ep)return;e.ep=!0;let n=(t={},e.integrity&&(t.integrity=e.integrity),e.referrerPolicy&&(t.referrerPolicy=e.referrerPolicy),t.credentials=e.crossOrigin===`use-credentials`?`include`:e.crossOrigin===`anonymous`?`omit`:`same-origin`,t);fetch(e.href,n).catch(()=>{})}})();var oe={id:`assets/great-impact`,kind:`great-impact`,name:`The great impact`,regions:[{role:`at`,region:{in:`earth-moon`,place:{at:[0,0,0],radius:`6371 km`},scale:[`1000 km`,`2.5e6 km`],time:[`4519 Ma - 40 days`,`4519 Ma + 15 hours`]}}],about:`A world a little heavier than Mars ran into the young Earth. Both melted, and rock was thrown out from which the Moon came about.`,sure:`disputed`,sources:[{source:`kegerreis-2022`,where:`the weights, the angle and the speed of the great impact, and how fine a computation must be`},{source:`nimmo-2024`,where:`when the Moon formed, why many of its rocks are 4.35 billion years old, and how far off it was then`}],numbers:{touch:1.12,smaller:2308,heavy:1.02},files:{skin:`skin.bin`,bits:`bits.bin`,middles:`middles.bin`},body:{touched:`4519 Ma`,at:[4.99821,.13592,0],moved:[-2.69406,1.05516,3e-5],disputes:[{about:`When the great impact happened`,shown:{says:`4,519 million years ago, where the computed paths put it. It lies inside the likely range of 4,430 to 4,530`,source:`nimmo-2024`},others:[{says:`about 4,350 million years ago, the age of many of the Moon's rocks`,source:`the older reading of the same rocks, set out in Nimmo, Kleine and Morbidelli 2024`}]},{about:`How the great impact went`,shown:{says:`a world a little heavier than Mars met an almost finished Earth at 45 degrees, at the speed they fell together with`,source:`kegerreis-2022`},others:[{says:`other weights, angles and speeds can also give an Earth and a Moon of the right kind`}]},{about:`How soon the Moon was there`,shown:{says:`within hours. In this run a lump of 0.0144 Earths, a little more than the Moon, stays on a path between 3.7 and 6 Earth radii. The page says that this is disputed`,source:`bake/impact.cpp, in line with Kegerreis and others 2022`},others:[{says:`over months or years, out of a ring of rock and vapour`}]}],computed:[`The great impact: two worlds of rock and iron, as many bits of matter that press on and pull at one another (bake/impact.cpp).`,`How the two fell towards each other before that, as two bodies.`],chosen:[`The weights are 0.887 and 0.133 Earths, and they meet at 45 degrees.`,`The Sun was a third weaker than today, and stands where its light shows the shapes best.`],limits:[`Whether a lump lasts needs about three million bits of matter or more to be settled (Kegerreis and others 2022). This run has 60,000. A run with 24,000 left a lump of 0.016 Earths as well, but it came nearer to the Earth and was torn down to a third of that.`,`In the run the rock keeps no strength, and heat does not leave it as light.`]}},se=new URL(`bits.bin`,import.meta.url).href,ce=new URL(`middles.bin`,import.meta.url).href,ut=new URL(`skin.bin`,import.meta.url).href,i=86400,a=365.2425,o=a*i,s=(e,t=0)=>{if(!Number.isFinite(e))return{day:e,second:0};let n=Math.floor(e),r=t+(e-n)*i,a=Math.floor(r/i),o=r-a*i;return o>=86400?{day:n+a+1,second:0}:{day:n+a+0,second:o+0}},c=e=>e%4==0&&e%100!=0||e%400==0,l=[0,31,59,90,120,151,181,212,243,273,304,334],u=(e,t,n)=>l[t-1]+(c(e)&&t>2?1:0)+n-1,d=(e,t)=>t===12?31:u(e,t+1,1)-u(e,t,1),f=e=>{let t=e-1;return 365*t+Math.floor(t/4)-Math.floor(t/100)+Math.floor(t/400)-730119},p=(e,t=1,n=1,r=0)=>s(f(e)+u(e,t,n),r*3600),m=(e,t,n)=>{let r=+(t<3),[i,a]=[e+4800-r,t+12*r-3];return n+Math.floor((153*a+2)/5)+365*i+Math.floor(i/4)-32083-2451545},h=e=>{if(!Number.isFinite(e))return{day:e,second:0};let t=Math.floor(e);return s(f(t),Math.round((e-t)*(e=>c(e)?366:365)(t)*i*1e3)/1e3)},g=p(-13786998e3),_=(e,t)=>e.day===t.day?e.second-t.second:e.day<t.day?-1:1,v=(e,t)=>e.day===t.day?t.second-e.second:(t.day-e.day)*i+(t.second-e.second),y=(e,t)=>v(e,t)/o,ee=(e,t)=>{let n=Math.trunc(t/i);return s(e.day+n,e.second+(t-n*i))},b=(e,t)=>{let n=t*a,r=Math.trunc(n);return s(e.day+r,e.second+(n-r)*i)},te={ka:1e3,kyr:1e3,ma:1e6,myr:1e6,ga:1e9,gyr:1e9},ne={s:1/o,second:1/o,seconds:1/o,min:60/o,minutes:60/o,h:3600/o,hours:3600/o,d:1/a,day:1/a,days:1/a,yr:1,year:1,years:1,...te},x=e=>{throw Error(`"${e}" is not a moment. Write a year (1754), a date (1754-07-10), "44 BC", "4568 Ma", "12 ka", "Bang + 380 kyr" or "4519 Ma + 16 hours".`)},S=e=>{if(typeof e==`number`)return e;let t=/^\s*([\d.,]+(?:e[+-]?\d+)?)\s*([a-z]+)\s*$/i.exec(e),n=t&&ne[t[2].toLowerCase()];if(!t||!n)throw Error(`"${e}" is not a stretch of time. Write "12 days", "300 years" or "20 Myr".`);return Number(t[1].replaceAll(`,`,``))*n},re=e=>Number(e.replaceAll(`,`,``)),C=e=>[e,e],w=e=>[p(e),p(e+1)],ie=/^(-?\d{1,6})-(\d{2})(?:-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}(?:\.\d+)?))?)?)?(\s*\(?julian\)?)?$/i,ae=e=>{if(typeof e==`number`)return Number.isInteger(e)?w(e):C(h(e));if(typeof e!=`string`)return C(`bang`in e?b(g,e.bang):e);let t=e.trim();if(/^the bang$|^bang$/i.test(t))return C(g);let n=/^bang\s*\+\s*(.+)$/i.exec(t);if(n)return C(b(g,S(n[1])));if(n=/^(.+?)\s+([+-])\s+([\d.,]+(?:e[+-]?\d+)?\s*[a-z]+)$/i.exec(t))return C(b(T(n[1]),S(n[3])*(n[2]===`-`?-1:1)));if(n=/^([\d.,]+(?:e[+-]?\d+)?)\s*(ka|ma|ga)$/i.exec(t))return C(p(Math.round(2e3-re(n[1])*te[n[2].toLowerCase()])));if(n=/^([\d,]+)\s*(?:bc|bce)$/i.exec(t))return w(1-re(n[1]));if(n=/^(?:ad\s*)?(-?\d{1,6})(?:\s*(?:ad|ce))?$/i.exec(t))return w(Number(n[1]));if(!(n=ie.exec(t)))return x(e);let[r,i,a]=[Number(n[1]),Number(n[2]),n[3]?Number(n[3]):0];if(i<1||i>12)return x(e);if(n[7]){let t=i===2?r%4==0?29:28:d(r,i);if(!a||a>t)return x(e)}else if(a>d(r,i))return x(e);if(!a)return[p(r,i),i===12?p(r+1):p(r,i+1)];let o=n[7]?s(m(r,i,a)):p(r,i,a);return n[4]?C(s(o.day,Number(n[4])*3600+Number(n[5])*60+Number(n[6]??0))):[o,s(o.day+1)]},T=e=>ae(e)[0],e=0x219c7bf72246c0,t=0x6da012f95c9e88,E={m:1,km:1e3,cm:.01,mm:.001,um:1e-6,µm:1e-6,μm:1e-6,nm:1e-9,pm:1e-12,fm:1e-15,planck:1616255e-41,au:0x22d4ba5a6c,ly:e,kly:e*1e3,mly:e*1e6,gly:e*1e9,pc:t,kpc:t*1e3,mpc:t*1e6,gpc:t*1e9},n=e=>{if(typeof e==`number`)return e;let t=/^\s*(-?[\d.,]+(?:e[+-]?\d+)?)\s*([a-zµμ]+)\s*$/i.exec(e),n=t&&(E[t[2]]??E[t[2].toLowerCase()]);if(!t||!n)throw Error(`"${e}" is not a length. Write metres, or "30 km", "1.5 au", "0.1 nm".`);return Number(t[1].replaceAll(`,`,``))*n},le={f32x3:[Float32Array,3],s8x4:[Int8Array,4],f32x2:[Float32Array,2],u8x4:[Uint8Array,4],u16:[Uint16Array,3],u32:[Uint32Array,3]},ue=`mesh`,D=8,de=e=>{let t=(t,n)=>new TextDecoder().decode(new Uint8Array(e).subarray(t,n));if(t(0,4)!==ue)throw Error(`This is not a .mesh file.`);let n=`This .mesh file is cut short.`;if(e.byteLength<D)throw Error(n);let r=D+new DataView(e).getUint32(4,!0),i=(e=>Math.ceil(e/4)*4)(r);if(i>e.byteLength)throw Error(n);let{middle:a,radius:o,grades:s}=JSON.parse(t(D,r));return{middle:a,radius:o,grades:s.map(({error:t,corners:r,faces:a,arrays:o})=>{let s=(t,r)=>{let[a,s]=o[t],[c,l]=le[s];if(i+a+r*l*c.BYTES_PER_ELEMENT>e.byteLength)throw Error(n);return new c(e,i+a,r*l)};return{error:t,corners:r,faces:a,at:s(`at`,r),normal:s(`normal`,r),...o.uv&&{uv:s(`uv`,r)},...o.colour&&{colour:s(`colour`,r)},index:s(`index`,a)}}),rows:new Uint8Array(e,i)}},et=[1/6.4,1/64],tt=Math.PI/180,O=Math.PI/180,nt=(e,t,n=0)=>{let r=t[0]*t[0],i=t[1]*t[1],a=1/Math.sqrt(r*(e[0]*e[0]+e[1]*e[1])+i*e[2]*e[2]);return[e[0]*(r*a+n),e[1]*(r*a+n),e[2]*(i*a+n)]},rt=(e,t)=>{let[n,r,i,a]=[Math.sin(e*O),Math.cos(e*O),Math.sin(t*O),Math.cos(t*O)];return[[-n,r,0],[-i*r,-i*n,a],[a*r,a*n,i]]},it=e=>Math.log10(Math.max(1e-60,y(g,e))),at=e=>{if(typeof e==`number`)return()=>e;let t=e.between??`smooth`,n=e.keys.map(([e])=>T(e)),r=e.keys.map(([,e])=>t===`ratio`?Math.log(e):e),i=n.length;if(!i)throw Error(`A track needs at least one key.`);let a=e.powers?(e,t)=>it(t)-it(e):(e,t)=>y(e,t),o=Array.from({length:i-1},(e,t)=>a(n[t],n[t+1])),s=o.findIndex(e=>!(e>0));if(s>=0)throw Error(`The keys of a track have to be in order of time: key ${s+2}.`);let c=t===`smooth`?ot(o,r):[],l=t===`ratio`?Math.exp:e=>e;return e=>{if(_(e,n[0])<=0)return l(r[0]);if(_(e,n[i-1])>=0)return l(r[i-1]);let s=0,u=i-1;for(;u-s>1;){let t=s+u>>1;_(n[t],e)<=0?s=t:u=t}let[d,f]=[r[s],r[u]];if(t===`step`)return d;let p=o[s],m=a(n[s],e)/p;if(t!==`smooth`)return l(d+(f-d)*m);let[h,g]=[1-m,m*m];return(1+2*m)*h*h*d+m*h*h*p*c[s]+g*(3-2*m)*f-g*h*p*c[u]}},ot=(e,t)=>{let n=e.map((e,n)=>(t[n+1]-t[n])/e);return t.map((r,i)=>{if(i===0||i===t.length-1)return 0;let[a,o]=[n[i-1],n[i]];if(a*o<=0)return 0;let[s,c]=[e[i-1],e[i]],[l,u]=[2*c+s,c+2*s];return(l+u)/(l/a+u/o)})},st=19.98,ct=(e,t)=>e[0]*t[0]+e[1]*t[1]+e[2]*t[2],k=(e,t,n,r)=>[e*t[0]+n*r[0],e*t[1]+n*r[1],e*t[2]+n*r[2]],lt=(e,t,n,r)=>{let i=st*n,a=Math.hypot(...e),o=k(Math.sqrt(2*i/a)/Math.hypot(...t),t,0,t),s=ct(e,o),c=Math.sqrt(a**2*ct(o,o)-s**2),l=c**2/i,[u,d]=[l/a-1,s*c/(i*a)],f=k(1/a,e,-s/i,o),p=k(a/c,o,-s/(a*c),e),m=k(d/a,e,u,p),h=d/(1+u),g=h+h**3/3+2*r/Math.sqrt(l**3/i),_=Math.cbrt(1.5*Math.abs(g)+Math.sqrt(2.25*g**2+1)),v=Math.sign(g)*(_-1/_);return k(1,k(l/2*(1-v*v),f,l*v,m),-1,e)},r=`// What was worked out beforehand, and how to find what lies between two moments. Lengths are in radii of the Earth, and time
// is in hours from the first moment that was kept. bake/pack.py says what the numbers in the lists stand for.

/// Rows of \`middles\` for each moment: the Earth, the eight bodies that the smaller world becomes, and what the Earth is like.
const ROWS = 10u;
/// Directions each way, and how many there are in all.
const EARTH = 64u;
const ARM = 28u;
const TILES = 64u * 64u + 8u * 28u * 28u;
/// Bits of rock whose ways are drawn.
const BITS = 6000u;
/// Hours in a year.
const HOURS = 8765.82;

/// Where an hour lies between the kept moments: the first of the two round it, how far it is to the next, and how much each of
/// the four round it counts, so that ways are smooth.
struct Between {
  key: u32,
  part: f32,
  four: vec4u,
  much: vec4f,
}

fn hour_of(key: u32) -> f32 { return middles_list[key * ROWS].w; }

fn round_about(hour: f32) -> Between {
  let count = arrayLength(&middles_list) / ROWS;
  var low = 0u;
  var high = count - 2u;
  while (low < high) {
    let mid = (low + high + 1u) >> 1u;
    if (hour_of(mid) <= hour) { low = mid; } else { high = mid - 1u; }
  }
  let k = low;
  let from_ = hour_of(k);
  let long = hour_of(k + 1u) - from_;
  let f = clamp((hour - from_) / long, 0.0, 1.0);
  let g = f * f;
  let four = vec4u(max(k, 1u) - 1u, k, k + 1u, min(k + 2u, count - 1u));
  // the slope at each of the two comes from the moments beside it
  let one = (g * f - 2.0 * g + f) * long;
  let two = (g * f - g) * long;
  let before = max(from_ - hour_of(four.x), 1e-6);
  let after = max(hour_of(four.w) - hour_of(k + 1u), 1e-6);
  var much = vec4f(0.0, 2.0 * g * f - 3.0 * g + 1.0, 3.0 * g - 2.0 * g * f, 0.0);
  if (k == 0u) { much += one / long * vec4f(0.0, -1.0, 1.0, 0.0); }
  else {
    let p = long / (before + long) / before;
    let q = before / (before + long) / long;
    much += one * vec4f(-p, p - q, q, 0.0);
  }
  if (k + 2u >= count) { much += two / long * vec4f(0.0, -1.0, 1.0, 0.0); }
  else {
    let p = after / (long + after) / long;
    let q = long / (long + after) / after;
    much += two * vec4f(0.0, -p, p - q, q);
  }
  return Between(k, f, four, much);
}

/// The middle of a body. The fourth number says whether it is drawn.
fn middle_of(b: Between, body: u32) -> vec4f {
  var p = vec3f(0.0);
  for (var i = 0u; i < 4u; i++) { p += b.much[i] * middles_list[b.four[i] * ROWS + body].xyz; }
  let there = body == 0u || min(middles_list[b.key * ROWS + body].w, middles_list[(b.key + 1u) * ROWS + body].w) > 0.5;
  return vec4f(p + select(vec3f(0.0), state.off, body > 0u), select(0.0, 1.0, there));
}

/// How hot rock is, from what the lists say.
fn kelvin(warm: f32) -> f32 { return 250.0 * exp2(6.0 * warm); }

/// How hot it looks from outside. Rock that has not melted is dark. The face of melted rock cools as fast as it shines, so it
/// is never nearly as hot as what lies under it.
fn outside(heat: f32) -> f32 {
  let melted = 1150.0 + 1250.0 * (1.0 - exp(-max(heat - 2300.0, 0.0) / 3000.0)) + 300.0 * clamp((heat - 6000.0) / 10000.0, 0.0, 1.0);
  return mix(700.0, melted, smoothstep(2300.0, 2700.0, heat));
}

/// The light that the melted Earth sends out, on average over its face.
fn shine() -> vec3f {
  let b = round_about(state.hour);
  let e = mix(middles_list[b.key * ROWS + 9u], middles_list[(b.key + 1u) * ROWS + 9u], b.part);
  return e.x * blackbody(outside(kelvin(e.y)));
}
`,A=[64,...Array(8).fill(28)],j=A.reduce((e,t)=>e+t*t,0),dt={id:`great-impact`,about:`Two worlds that run into one another, melt, and throw out the rock that a moon is made of.`,draws:[`great-impact`],asks:{touch:{about:`How long after the first kept moment the two worlds touch`,unit:`hours`,usual:1.12},smaller:{about:`How many of the kept bits of rock belong to the smaller world`,usual:0},heavy:{about:`How heavy both worlds are together`,unit:`Earths`,usual:1.02}},gives:{hour:`f32`,smaller:`f32`,off:`vec3f`},state:(e,t)=>{let n=t.numbers.touch+v(T(t.record.body.touched),e.when)/3600,{at:r,moved:i}=t.record.body;return{hour:n,smaller:t.numbers.smaller,off:n<0?lt(r,i,t.numbers.heavy,n):[0,0,0]}},reach:60,tempo:`0.1 hours`,lists:{skin:{from:`skin`,of:`u32`,count:66*j},bits:{from:`bits`,of:`u32`,count:792e3},middles:{from:`middles`,of:`vec4f`,count:660}},parts:[{draw:`solid`,shape:{make:()=>{let e=new Float32Array(j*3),t=new Float32Array(j*2),n=new Uint8Array(j*4),r=[],i=0;for(let[a,o]of A.entries()){for(let s=0;s<o*o;s++){let[c,l]=[s%o,Math.floor(s/o)],[u,d]=[c/(o-1)*2-1,l/(o-1)*2-1],f=1-Math.abs(u)-Math.abs(d),[p,m]=f<0?[(1-Math.abs(d))*(u>=0?1:-1),(1-Math.abs(u))*(d>=0?1:-1)]:[u,d],h=Math.hypot(p,m,f);if(e.set([p/h,m/h,f/h],(i+s)*3),t.set([c/(o-1),l/(o-1)],(i+s)*2),n.set([a,0,0,255],(i+s)*4),c===o-1||l===o-1)continue;let[g,_,v,y]=[i+s,i+s+1,i+s+o,i+s+o+1];c<(o-1)/2==l<(o-1)/2?r.push(g,_,v,_,y,v):r.push(g,_,y,g,y,v)}i+=o*o}return{at:e,normal:e,uv:t,colour:n,faces:Uint32Array.from(r)}}},shader:r+`// The faces of the worlds. Each of the nine balls knows how far the rock reaches from its own middle, in every direction.

fn sides(body: u32) -> u32 { return select(ARM, EARTH, body == 0u); }
fn first_of(body: u32) -> u32 { return select(EARTH * EARTH + (body - 1u) * ARM * ARM, 0u, body == 0u); }

/// The number of a direction. What lies over the edge of the unfolded square is found on the other half of the same edge.
fn tile(body: u32, at: vec2i) -> u32 {
  let n = i32(sides(body));
  var p = at;
  if (p.x < 0 || p.x >= n) { p = vec2i(clamp(p.x, 0, n - 1) + select(1, -1, p.x >= n), n - 1 - p.y); }
  if (p.y < 0 || p.y >= n) { p = vec2i(n - 1 - p.x, clamp(p.y, 0, n - 1) + select(1, -1, p.y >= n)); }
  p = clamp(p, vec2i(0), vec2i(n - 1));
  return first_of(body) + u32(p.y * n + p.x);
}

fn toward_of(body: u32, at: vec2i) -> vec3f {
  let uv = vec2f(at) / f32(sides(body) - 1u) * 2.0 - 1.0;
  // over the edge as well this gives the true direction, because the edge is where the square is folded
  let z = 1.0 - abs(uv.x) - abs(uv.y);
  let q = select((1.0 - abs(uv.yx)) * select(vec2f(-1.0), vec2f(1.0), uv >= vec2f(0.0)), uv, z >= 0.0);
  return normalize(vec3f(q, z));
}

fn reach_of(b: Between, i: u32) -> f32 {
  let two = vec2f(f32(skin_list[b.key * TILES + i] & 4095u), f32(skin_list[(b.key + 1u) * TILES + i] & 4095u));
  return mix(two.x, two.y, b.part) * 2.0 / 4095.0;
}

struct Corner_ { body: u32, at: vec2i }
fn corner_of(index: u32) -> Corner_ {
  let body = select(1u + (index - EARTH * EARTH) / (ARM * ARM), 0u, index < EARTH * EARTH);
  let k = index - first_of(body);
  return Corner_(body, vec2i(i32(k % sides(body)), i32(k / sides(body))));
}

fn place(v: Vertex) -> vec3f {
  let c = corner_of(v.index);
  let b = round_about(state.hour);
  let middle = middle_of(b, c.body);
  let far = reach_of(b, v.index);
  if (middle.w < 0.5 || far < 0.01) { return GONE; }
  return middle.xyz + v.at * far;
}

/// Which way the face looks, from the corners round it.
fn faces(v: Vertex) -> vec3f {
  let c = corner_of(v.index);
  let b = round_about(state.hour);
  var p: array<vec3f, 4>;
  for (var i = 0; i < 4; i++) {
    let at = c.at + array(vec2i(1, 0), vec2i(-1, 0), vec2i(0, 1), vec2i(0, -1))[i];
    let t = tile(c.body, at);
    p[i] = v_toward(c.body, t) * reach_of(b, t);
  }
  let n = cross(p[0] - p[1], p[2] - p[3]);
  return normalize(n * select(-1.0, 1.0, dot(n, v.at) > 0.0) + v.at * 1e-9);
}
fn v_toward(body: u32, t: u32) -> vec3f {
  let k = t - first_of(body);
  return toward_of(body, vec2i(i32(k % sides(body)), i32(k / sides(body))));
}

/// Heat, where the rock lay on its own world, and how well that is still known. Smooth between the directions.
fn told(body: u32, uv: vec2f) -> vec3f {
  let b = round_about(state.hour);
  let n = sides(body);
  let at = uv * f32(n - 1u);
  let low = min(vec2u(at), vec2u(n - 2u));
  let f = at - vec2f(low);
  var sum = vec3f(0.0);
  for (var i = 0u; i < 4u; i++) {
    let o = vec2u(i & 1u, i >> 1u);
    let t = first_of(body) + (low.y + o.y) * n + low.x + o.x;
    let w = mix(1.0 - f, f, vec2f(o));
    let two = array(skin_list[b.key * TILES + t], skin_list[(b.key + 1u) * TILES + t]);
    var s = array<vec3f, 2>();
    for (var j = 0; j < 2; j++) {
      s[j] = vec3f(f32((two[j] >> 12u) & 127u) / 127.0, f32((two[j] >> 19u) & 255u) / 127.5 - 1.0, f32(two[j] >> 27u) / 31.0);
    }
    sum += w.x * w.y * mix(s[0], s[1], b.part);
  }
  return sum;
}

fn surface(at: Point) -> Surface {
  let body = u32(at.colour.r * 255.0 + 0.5);
  let t = told(body, at.uv);
  let heat = kelvin(t.x);
  var s = plain(mix(vec3f(0.17, 0.15, 0.14), vec3f(0.11, 0.115, 0.125), smoothstep(1.35, 1.5, length(at.at))), at.normal);
  s.rough = 0.95;
  // a glowing haze is thinner to look through at the rim
  let rim = 0.30 + 0.70 * clamp(dot(at.normal, at.toward), 0.0, 1.0);
  s.glow = blackbody(outside(heat)) * rim;
  // The lines were level when the worlds were whole. The rock carries them, so they show how it was dragged and stirred, until
  // it has melted
  if (t.z > 0.82 && heat < 3000.0) { s.rule = vec2f(t.y, at.at.z) * eye.unit; } else { s.hand = BARE; }
  return s;
}
`},{draw:`strokes`,on:{kept:18e3},shader:r+`// Melted rock and spray, each bit as the way that it takes in a few minutes.

struct Told { at: vec3f, heat: f32, here: f32, loose: f32 }

fn bit_at(b: Between, i: u32) -> Told {
  var p = vec3f(0.0);
  for (var k = 0u; k < 4u; k++) {
    let q = (b.four[k] * BITS + i) * 2u;
    let v = vec3f(unpack2x16snorm(bits_list[q]), unpack2x16snorm(bits_list[q + 1u]).x) * 6.684613;
    p += b.much[k] * (exp(v) - exp(-v)) * 0.5;
  }
  let one = bits_list[(b.key * BITS + i) * 2u + 1u];
  let two = bits_list[((b.key + 1u) * BITS + i) * 2u + 1u];
  let m = mix(told_of(one), told_of(two), b.part);
  return Told(p + select(vec3f(0.0), state.off, f32(i) < state.smaller), kelvin(m.x), m.y, m.z);
}
fn told_of(v: u32) -> vec3f { return vec3f(f32((v >> 16u) & 127u) / 127.0, f32((v >> 23u) & 15u) / 15.0, f32(v >> 27u) / 31.0); }

fn path(bit: Bit, after: f32) -> Way {
  let i = bit.index % BITS;
  let hour = state.hour + after * HOURS;
  let t = bit_at(round_about(hour), i);
  let away = max(length(t.at), 1.0);
  // a loose bit stands for three, and the other two fly beside the first
  let beside = select(0.0, 1.0, bit.index >= BITS);
  let at = t.at + (bit.chance - 0.5) * 0.24 * pow(away, 0.6) * beside * t.loose;
  // spray glows when it is thrown out and is dark within the hour. Then the melted Earth and the Sun light it
  let fresh = exp(-max(hour - 1.1, 0.0) / 1.0);
  let melted = blackbody(outside(t.heat));
  let spray = blackbody(mix(900.0, 2300.0, fresh)) + 0.15 * shine() / (away * away) + 0.12 * lamp.light;
  let here = t.here * mix(smoothstep(2400.0, 2900.0, t.heat) * (1.0 - beside), 1.0, t.loose);
  // some strokes are bold, and most are fine
  let bold = 0.3 + 0.7 * pow(bit.chance.x, 3.0);
  return Way(at, here * here * bold, mix(melted, spray, t.loose));
}

/// How many years long a stroke is. While time runs so fast that a bit goes farther in one picture, it is as long as that.
fn stay(bit: Bit) -> f32 {
  return max((0.14 + 0.16 * smoothstep(2.0, 7.0, state.hour)) / HOURS, now.shutter);
}
`}]},en=e=>{let[t,n]=[Math.max(2,e),Math.max(3,e*2)],r=[],i=[],a=[];for(let e=0;e<=t;e++)for(let o=0;o<=n;o++){let[s,c]=[o/n*2*Math.PI,e/t*Math.PI];if(r.push(Math.sin(c)*Math.cos(s),Math.sin(c)*Math.sin(s),Math.cos(c)),i.push(o/n,e/t),o===n||e===t)continue;let l=e*(n+1)+o;e>0&&a.push(l,l+n+1,l+1),e<t-1&&a.push(l+1,l+n+1,l+n+2)}let o=Float32Array.from(r);return{at:o,normal:o,uv:Float32Array.from(i),faces:Uint32Array.from(a)}},tn=(e,t)=>{let n=[],r=[],i=[],a=[];for(let o=0;o<=t;o++)for(let s=0;s<=e;s++){if(n.push(s/e,o/t,0),r.push(0,0,1),i.push(s/e,o/t),s===e||o===t)continue;let c=o*(e+1)+s;a.push(c,c+1,c+e+2,c,c+e+2,c+e+1)}return{at:Float32Array.from(n),normal:Float32Array.from(r),uv:Float32Array.from(i),faces:Uint32Array.from(a)}},M=({at:e,normal:t,uv:n,colour:r,faces:i})=>({at:e,index:e.length/3<=65535?Uint16Array.from(i):i,...t&&{normal:on(t)},...n&&{uv:n},...r&&{colour:r}}),nn=async(e,t,n)=>{if(`ball`in e)return M(en(e.ball));if(`sheet`in e)return M(tn(...e.sheet));if(`make`in e)return M(e.make(t));if(`corners`in e)return e;if(`mesh`in e&&`file`in e.mesh)return de(await n(e.mesh.file)).grades[0];throw Error(`The engine cannot draw this shape yet: ${Object.keys(e)[0]}.`)},rn=async(e,t,n,r)=>{let i=await nn(t,n,r);if(`corners`in i&&!(`at`in i))return{count:i.corners,bytes:0,layout:an({}),destroy:()=>void 0};let a=[],o=(t,n)=>{let r=e.createBuffer({size:Math.ceil(t.byteLength/4)*4,usage:n|GPUBufferUsage.COPY_DST,mappedAtCreation:!0});return new Uint8Array(r.getMappedRange()).set(new Uint8Array(t.buffer,t.byteOffset,t.byteLength)),r.unmap(),a.push(r),r},{at:s,normal:c,uv:l,colour:u,index:d}=i,{VERTEX:f,INDEX:p}=GPUBufferUsage;return{at:o(s,f),...c&&{normal:o(c,f)},...l&&{uv:o(l,f)},...u&&{colour:o(u,f)},index:o(d,p),count:d.length,wide:d instanceof Uint32Array,layout:an(i),bytes:a.reduce((e,t)=>e+t.size,0),destroy:()=>{for(let e of a)e.destroy()}}},an=({at:e,normal:t,uv:n,colour:r})=>{let i=t instanceof Int8Array;return[[`float32x3`,12,e],[i?`snorm8x4`:`snorm16x4`,i?4:8,t],[`float32x2`,8,n],[`unorm8x4`,4,r]].map(([e,t,n],r)=>({arrayStride:n?t:0,attributes:[{format:e,offset:0,shaderLocation:r}]}))},on=e=>{let t=new Int16Array(e.length/3*4);for(let n=0;n<e.length/3;n++)for(let r=0;r<3;r++)t[n*4+r]=Math.round(e[n*3+r]*32767);return t},sn=`// Light, in the measure that everything here is told in: 1 is what comes back from white chalk in full sunlight at the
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
`,cn=`// Chance that is the same every time: the same place always gets the same numbers.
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
`,N=`// What the shader of every form can use. The engine puts this in front of it, and fills in the values.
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
`,ln=`// Movement that a person can watch, whatever the pace. See \`beat.ts\`, which has the same for the processor.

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
`,un=`// Light and ink. This goes once over the whole picture, after everything in it has been laid down. It works out the light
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
`,dn=`// What the pen has to know of every pixel. Everything that is drawn is first laid down here, whether it comes from a model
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
`,er=`// Where a pen would go over a surface. The lines lie on the thing, and stay there while the view moves.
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
`,P=`// The space that a picture is drawn in. Its middle is the point that the view is centred on, and 1 is the width of the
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
`,tr=`// A solid shape. In front of this stand the words of the contract, the form, and \`room\`, \`thing\`, \`layers\` and \`pen\`.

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
`,F=`// One thing in the room. The engine writes this once for each thing that is drawn.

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
`,I=(e,t)=>Math.ceil(e/t)*t,nr={f32:[4,4],u32:[4,4],i32:[4,4],vec2f:[8,8],vec3f:[12,16],vec4f:[16,16],vec2u:[8,8],vec3u:[12,16],vec4u:[16,16],mat4x4f:[64,16],mat3x3f:[48,16],mat3x4f:[48,16]},rr=class{known=new Map;constructor(...e){for(let t of e){let e=t.replace(/\/\/[^\n]*/g,``);for(let[,t,n]of e.matchAll(/\bstruct\s+(\w+)\s*\{([^}]*)\}/g))this.known.set(t,this.read(t,n))}}get(e){let t=this.known.get(e);if(!t)throw Error(`No struct ${e}.`);return t}has(e){return this.known.has(e)}read(e,t){let n=new Map,[r,i]=[0,4];for(let[,e,a]of t.matchAll(/(?:@[\w()@, ]+\s+)?(\w+)\s*:\s*([\w]+(?:<[\w<>, ]+>)?)\s*,?/g)){let[t,o]=this.sizeOf(a),s=I(r,o);n.set(e,{at:s,type:a}),r=s+t,i=Math.max(i,o)}return{name:e,size:I(r,i),align:i,fields:n}}sizeOf(e){let t=nr[e];if(t)return t;let n=/^array<\s*(\w+)\s*,\s*(\d+)\s*>$/.exec(e);if(n){let[e,t]=this.sizeOf(n[1]);return[I(e,t)*Number(n[2]),t]}let r=this.known.get(e);return r?[r.size,r.align]:[0,4]}write(e,t,n,r){let i=this.get(n);for(let[a,o]of Object.entries(r)){let r=i.fields.get(a);if(!r)throw Error(`${n} has no field ${a}.`);this.put(e,t+r.at,r.type,o)}}put(e,t,n,r){if(typeof r==`number`||typeof r==`boolean`){n===`u32`?e.setUint32(t,Number(r),!0):n===`i32`?e.setInt32(t,Number(r),!0):e.setFloat32(t,Number(r),!0);return}if(!(`length`in r)){this.write(e,t,n,r);return}if(n===`mat3x3f`){for(let n=0;n<9;n++)e.setFloat32(t+(n+Math.floor(n/3))*4,r[n],!0);return}let i=n.endsWith(`u`)||n.startsWith(`array<u32`),a=n.startsWith(`array`)?I(...this.sizeOf(/<\s*(\w+)/.exec(n)[1])):4;for(let n=0;n<r.length;n++)i?e.setUint32(t+n*a,r[n],!0):e.setFloat32(t+n*a,r[n],!0)}},ir=[N,sn,cn,ln].join(`
`),ar=e=>{let t=1,n=[];for(let[r,i]of e)n.push({name:r,from:t}),t+=i.split(`
`).length;return{code:e.map(([,e])=>e).join(`
`),parts:n}},L=e=>{let t=e.gives??Object.fromEntries(Object.keys(e.asks??{}).map(e=>[e,`f32`])),n=Object.entries(t).map(([e,t])=>`  ${e}: ${t},`);return`struct State {
${n.length?n.join(`
`):`  nothing_: f32,`}
}`},or=e=>Object.entries(e.lists??{}).map(([e,{of:t}],n)=>`@group(2) @binding(${n}) var<storage, read> ${e}_list: array<${t}>;
fn ${e}(i: u32) -> ${t} { return ${e}_list[i]; }`).join(`
`),sr=(e,t)=>RegExp(`\\bfn\\s+${t}\\s*\\(`).test(e),cr=(e,t,n)=>ar([[`the contract`,ir],[`the engine`,P],[`its state`,L(e)],[`the engine`,F],[`its lists`,or(e)],[`the form ${e.id}`,t],[`the engine`,[sr(t,`place`)?``:`fn place(v: Vertex) -> vec3f { return v.at; }`,sr(t,`faces`)?``:`fn faces(v: Vertex) -> vec3f { return v.normal; }`,`const CUT = ${n.cut};`,`const SHADE = ${n.shade};`].join(`
`)],[`the engine`,dn],[`the engine`,er],[`the engine`,tr]]),lr=e=>new rr(N,P,e?L(e):`struct State { nothing_: f32, }`,F),R=[`rgba8unorm-srgb`,`rg16float`,`rgba8unorm`,`r32uint`],z=`depth32float`,ur=new WeakMap,dr=e=>{let t=ur.get(e);return t||(t=e.createBuffer({size:16,usage:GPUBufferUsage.VERTEX}),ur.set(e,t)),t},B=async(e,t)=>{let n=e.createShaderModule({code:t.code}),r=((e,t)=>t.messages.filter(e=>e.type===`error`).map(t=>{let n=e.parts.findLast(e=>e.from<=t.lineNum)??e.parts[0],r=e.code.split(`
`)[t.lineNum-1]?.trim()??``;return`${n.name}, line ${t.lineNum-n.from+1}: ${t.message}
    ${r}`}))(t,await n.getCompilationInfo());if(r.length)throw Error(r.join(`
`));return n},ei=class e{form;structs;size;bytes;#e;lists;constructor(e,t,n,r){this.form=e,this.structs=lr(e),this.size=this.structs.get(`Its`).size,this.#e=t,this.lists=n,this.bytes=r+t.reduce((e,t)=>e+t.shape.bytes+(t.casts===t.shape?0:t.casts.bytes),0)}static async make(t,n,r=ni){let{device:i}=t,a=Object.keys(n.lists??{}),o=i.createBindGroupLayout({entries:a.map((e,t)=>({binding:t,visibility:GPUShaderStage.VERTEX|GPUShaderStage.FRAGMENT,buffer:{type:`read-only-storage`}}))}),s=0,c=await Promise.all(a.map(e=>ti(e,n.lists[e],r))),l=i.createBindGroup({layout:o,entries:c.map((e,t)=>{let n=i.createBuffer({size:e.byteLength,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST});return i.queue.writeBuffer(n,0,e.buffer,e.byteOffset,e.byteLength),s+=e.byteLength,{binding:t,resource:{buffer:n}}})}),u=n.parts.filter(e=>e.draw===`solid`);if(u.length<n.parts.length)throw Error(`${n.id} has parts that cannot be drawn yet.`);let d=i.createPipelineLayout({bindGroupLayouts:[t.room,t.thing,o]}),f=await Promise.all(u.map(e=>ri(t,n,e,d,r)));return new e(n,f,{layout:o,set:l},s)}state(e,t,n,r){return this.form.state?.(e,{numbers:r,radius:n,record:t})??r}draw(e,t){e.setBindGroup(2,this.lists.set);for(let n of this.#e){if(t!==void 0&&!n.shades)continue;e.setPipeline(t===void 0?n.seen:n.shades[t]);let r=t===void 0?n.shape:n.casts,i=dr(n.device),{at:a=i,normal:o=i,uv:s=i,colour:c=i}=r;for(let[t,n]of[a,o,s,c].entries())e.setVertexBuffer(t,n);r.index?(e.setIndexBuffer(r.index,r.wide?`uint32`:`uint16`),e.drawIndexed(r.count)):e.draw(r.count)}}},ti=async(e,t,n)=>{if(`make`in t)return t.make();if(`file`in t)return new Uint32Array(await n(t.file));throw Error(`The engine cannot fill the list ${e} yet.`)},ni=e=>Promise.reject(Error(`Nobody said where ${e} is.`)),ri=async({device:e,finest:t},n,r,i,a)=>{let[o,s]=await Promise.all([rn(e,r.shape,t,a),typeof r.shadow==`object`?rn(e,r.shadow,t,a):void 0]),c=s??o,l={topology:`triangle-list`,cullMode:r.cut?`none`:`back`},u={format:z,depthWriteEnabled:!0,depthCompare:`greater`},d=r.cut??!1,f=await B(e,cr(n,r.shader,{cut:d,shade:0})),p=e.createRenderPipelineAsync({layout:i,primitive:l,depthStencil:u,vertex:{module:f,entryPoint:`solid_corner`,buffers:o.layout},fragment:{module:f,entryPoint:`solid_seen`,targets:R.map(e=>({format:e}))}});if(r.shadow===!1)return{device:e,shape:o,casts:c,seen:await p,shades:void 0};let m=[0,1].map(async t=>{let a=await B(e,cr(n,r.shader,{cut:d,shade:t}));return e.createRenderPipelineAsync({layout:i,depthStencil:u,vertex:{module:a,entryPoint:`solid_shade`,buffers:c.layout},primitive:{topology:`triangle-list`,cullMode:`none`}})}),[h,g]=await Promise.all(m);return{device:e,shape:o,casts:c,seen:await p,shades:[h,g]}},V=(e,t)=>[e[0]*t,e[1]*t,e[2]*t],H=(e,t)=>e[0]*t[0]+e[1]*t[1]+e[2]*t[2],ii=e=>Math.hypot(e[0],e[1],e[2]),ai=e=>V(e,1/(ii(e)||1)),oi=(e,t,n)=>{let r=((e,t,n)=>Math.min(n,Math.max(t,e)))((n-e)/(t-e),0,1);return r*r*(3-2*r)},si=[[1,0,0],[0,1,0],[0,0,1]],ci=(e,t)=>[H(e[0],t),H(e[1],t),H(e[2],t)],li=36*Math.PI/180,ui=e=>{let[t,n]=[e.turn*Math.PI/180,e.lift*Math.PI/180],[r,i]=[Math.sin(t),Math.cos(t)];return{right:[i,-r,0],up:[r*Math.sin(n),i*Math.sin(n),Math.cos(n)],toward:[r*Math.cos(n),i*Math.cos(n),-Math.sin(n)]}},di=(e,t,n,r)=>{let i=t.kind===`globe`&&t.radii?t.radii:void 0,a=i?((e,t)=>oi(Math.log(et[0]),Math.log(et[1]),Math.log(e/t)))(e.across,i[0]):0,o=i?rt(e.at[0],e.at[1]):si,s=i?nt(o[2],i,e.at[2]):e.at,c=((e.turn-n.turn)%360+540)%360-180,l=n.turn+c*(1-a),u=ui({turn:i?l:90-l,lift:((e,t,n)=>e+(t-e)*n)(e.lift,n.lift,a)}),d=li*(1-a)/2,f=2*Math.sin(d),p=2*Math.cos(d),[m,h]=r,[g,_]=m>h?[p*h/m,p]:[p,p*m/h];return{in:t.id,pose:{at:s,axes:o,by:e.across},flat:a,...u,near:f,wide:g,high:_,deep:ta(f,ea),...i&&{globe:{radii:i,at:e.at,plan:((e,t)=>[(e+180)/360,.5-Math.asinh(Math.tan(t*tt))/(2*Math.PI)])(e.at[0],e.at[1]),wide:((e,t)=>2*Math.PI*t*Math.cos(e*tt))(e.at[1],i[0])}}}},ea=12,ta=(e,t)=>{let n=e>0?Math.max(-t,-.9995/e):-t,r=1+e*n,i=e>.001?1/0:t;if(i===1/0)return[r,0];let a=r/(n-i);return[-a*i,a]},na=e=>{let t=[[...V(e.right,e.wide),0],[...V(e.up,e.high),0],[...V(e.toward,e.deep[1]),e.deep[0]],[...V(e.toward,e.near),1]];return[0,1,2,3].flatMap(e=>t.map(t=>t[e]))},ra=class{#e;#t;#n;#r=[];#i=[];last=new Map;constructor(e){this.#e=e,e.features.has(`timestamp-query`)&&(this.#t=e.createQuerySet({type:`timestamp`,count:U*2}),this.#n=e.createBuffer({size:U*16,usage:GPUBufferUsage.QUERY_RESOLVE|GPUBufferUsage.COPY_SRC}))}pass(e){if(!this.#t||this.#r.length>=U)return{};let t=this.#r.push(e)-1;return{timestampWrites:{querySet:this.#t,beginningOfPassWriteIndex:t*2,endOfPassWriteIndex:t*2+1}}}end(e){let t=this.#r;if(this.#r=[],!this.#t||!this.#n||!t.length)return()=>void 0;e.resolveQuerySet(this.#t,0,t.length*2,this.#n,0);let n=this.#i.pop()??this.#e.createBuffer({size:U*16,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});return e.copyBufferToBuffer(this.#n,0,n,0,t.length*16),()=>{n.mapAsync(GPUMapMode.READ).then(()=>{let e=new BigUint64Array(n.getMappedRange()),r=new Map;for(let[n,i]of t.entries()){let t=Number(e[n*2+1]-e[n*2])/1e6;r.set(i,(r.get(i)??0)+t)}this.last=r,n.unmap(),this.#i.push(n)},()=>void 0)}}},U=16,W=2048,ia=class e{tray;timer;#e;#t;#n;#r=lr();#i;#a;#o;#s=[0,0];#c=[];#l;#u;#d;#f;bytes=0;constructor(e,t,n){let{device:r}=e;this.tray=e,this.#e=r,this.#t=t,this.#n=n,this.timer=new ra(r),this.#i=r.createBuffer({size:this.#r.get(`Room`).size,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});let i={magFilter:`linear`,minFilter:`linear`,mipmapFilter:`linear`};this.#a=r.createBindGroup({layout:e.room,entries:[{binding:0,resource:{buffer:this.#i}},{binding:1,resource:r.createSampler(i)},{binding:2,resource:r.createSampler({...i,addressModeU:`repeat`,addressModeV:`repeat`})}]}),this.#o=r.createTexture({size:[W,W,2],format:z,usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING}),this.#f=r.createSampler({magFilter:`linear`,minFilter:`linear`,compare:`greater-equal`})}static async make(t,n,r=0){let{VERTEX:i,FRAGMENT:a}=GPUShaderStage,o=t.createBindGroupLayout({entries:[{binding:0,visibility:i|a,buffer:{type:`uniform`}},{binding:1,visibility:i|a,sampler:{type:`filtering`}},{binding:2,visibility:i|a,sampler:{type:`filtering`}}]}),s=t.createBindGroupLayout({entries:[{binding:0,visibility:i|a,buffer:{type:`uniform`,hasDynamicOffset:!0}}]}),c=t.createBindGroupLayout({entries:[{binding:0,visibility:a,texture:{sampleType:`float`}},{binding:1,visibility:a,texture:{sampleType:`float`}},{binding:2,visibility:a,texture:{sampleType:`float`}},{binding:3,visibility:a,texture:{sampleType:`uint`}},{binding:4,visibility:a,texture:{sampleType:`depth`}},{binding:5,visibility:a,texture:{sampleType:`depth`,viewDimension:`2d-array`}},{binding:6,visibility:a,sampler:{type:`comparison`}}]}),l=await B(t,ar([[`the contract`,ir],[`the engine`,P],[`the engine`,dn],[`the engine`,`const APART = 5.0;`],[`the engine`,un]])),u=await t.createRenderPipelineAsync({layout:t.createPipelineLayout({bindGroupLayouts:[o,c]}),vertex:{module:l,entryPoint:`whole`},fragment:{module:l,entryPoint:`ink`,targets:[{format:n}]}});return new e({device:t,finest:r,room:o,thing:s},u,c)}#p(e,t){if(this.#s[0]===e&&this.#s[1]===t)return;for(let e of[...this.#c,this.#l])e?.destroy();this.#s=[e,t];let n=GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_SRC,r=r=>this.#e.createTexture({size:[e,t],format:r,usage:n});this.#c=R.map(r),this.#l=r(z),this.bytes=e*t*4*(R.length+1),this.#u=this.#e.createBindGroup({layout:this.#n,entries:[...[...this.#c,this.#l].map((e,t)=>({binding:t,resource:e.createView()})),{binding:5,resource:this.#o.createView({dimension:`2d-array`})},{binding:6,resource:this.#f}]})}get laid(){return this.#l?[...this.#c,this.#l]:[]}get sets(){return[this.#a,this.#d?.set]}paint(e,t,n,r){this.#p(t,n),this.#m(r,t,n);let i=this.#h(r),a=this.#e.createCommandEncoder(),o=(e,t)=>{e.setBindGroup(0,this.#a);for(let[n,{brush:a}]of r.things.entries())e.setBindGroup(1,this.#d.set,[i[n]]),a.draw(e,t);e.end()};for(let e of[0,1]){let t=this.#o.createView({dimension:`2d`,baseArrayLayer:e,arrayLayerCount:1});o(a.beginRenderPass({...this.timer.pass(e?`the sky from above`:`shadows`),colorAttachments:[],depthStencilAttachment:{view:t,depthClearValue:0,depthLoadOp:`clear`,depthStoreOp:`store`}}),e)}o(a.beginRenderPass({...this.timer.pass(`laying down`),colorAttachments:this.#c.map(e=>({view:e.createView(),loadOp:`clear`,storeOp:`store`})),depthStencilAttachment:{view:this.#l.createView(),depthClearValue:0,depthLoadOp:`clear`,depthStoreOp:`store`}}));let s=a.beginRenderPass({...this.timer.pass(`light and ink`),colorAttachments:[{view:e,loadOp:`clear`,storeOp:`store`}]});s.setPipeline(this.#t),s.setBindGroup(0,this.#a),s.setBindGroup(1,this.#u),s.draw(3),s.end();let c=this.timer.end(a);this.#e.queue.submit([a.finish()]),c()}#m({room:e,now:t,light:n,shaded:r,hollow:i},a,o){let s=new DataView(new ArrayBuffer(this.#r.get(`Room`).size)),c=oa(n.sun,r),l=oa([0,0,1],r);this.#r.write(s,0,`Room`,{clip:na(e),right:e.right,up:e.up,toward:e.toward,near:e.near,wide:e.wide,high:e.high,deep:e.deep,size:[a,o],sun:n.sun,sunlight:n.sunlight,sky:n.sky,exposure:n.exposure,night:n.night,fine:Math.max(1,o/900),beat:t.beat,metres:e.pose.by,dot_:[c.dot,l.dot],reach:[0,i]});let{at:u}=this.#r.get(`Room`).fields.get(`shade`);for(let[e,t]of[...c.matrix,...l.matrix].entries())s.setFloat32(u+e*4,t,!0);this.#e.queue.writeBuffer(this.#i,0,s.buffer)}#h({things:e,now:t,room:n,light:r}){let{minUniformBufferOffsetAlignment:i}=this.#e.limits,a=0,o=e.map(({brush:e})=>{let t=a;return a+=Math.ceil(e.size/i)*i,t}),s=Math.max(256,...e.map(({brush:e})=>e.size));if(!this.#d||this.#d.count<a+s||this.#d.each<s){this.#d?.buffer.destroy();let e=Math.ceil((a+s)*1.5),t=this.#e.createBuffer({size:e,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),n=this.#e.createBindGroup({layout:this.tray.thing,entries:[{binding:0,resource:{buffer:t,size:s}}]});this.#d={buffer:t,set:n,each:s,count:e}}let c=new DataView(new ArrayBuffer(a));for(let[i,{brush:a,pose:s,state:l}]of e.entries()){let e=s.by*n.pose.by,u=e=>ci(s.axes,e),d=u(r.sun),f=u([-s.at[0],-s.at[1],-s.at[2]]).map(e=>e/s.by),p=u(n.toward),m=n.near>0?1/n.near/s.by:0;a.structs.write(c,o[i],`Its`,{thing:{scale:s.by,metres:e,number:i+1,now:{pace:t.pace,shutter:t.shutter,beat:t.beat,stands:t.stands,across:t.across,here:1,size:s.by*this.#s[1]*n.high/1},eye:{at:f.map((e,t)=>e-p[t]*m),pixel:aa(n,this.#s[1])*(n.near>0?n.near:1/s.by),toward:p,unit:e,up:u(n.up),parallel:n.near>0?0:1},lamp:{toward:d,light:r.sunlight,at:d.map(e=>e*1e6),wide:.00465}},state:l});let h=o[i]+a.structs.get(`Thing`).fields.get(`out_`).at;for(let e=0;e<3;e++){for(let t=0;t<3;t++)c.setFloat32(h+(e*4+t)*4,s.axes[t][e]*s.by,!0);c.setFloat32(h+(e*4+3)*4,s.at[e],!0)}}return a&&this.#e.queue.writeBuffer(this.#d.buffer,0,c.buffer),o}},aa=(e,t)=>2/(e.high*t),oa=(e,{half:[t,n],low:r,high:i})=>{let a=ai(e),o=Math.hypot(a[0],a[1]),s=o<1e-6?[1,0,0]:[-a[1]/o,a[0]/o,0],c=[a[1]*s[2]-a[2]*s[1],a[2]*s[0]-a[0]*s[2],a[0]*s[1]-a[1]*s[0]],l=[r,i].flatMap(e=>[-t,t].flatMap(t=>[-n,n].map(n=>[t,n,e]))),u=[s,c].map(e=>{let t=l.map(t=>t[0]*e[0]+t[1]*e[1]+t[2]*e[2]),[n,r]=[Math.min(...t),Math.max(...t)],i=2**(Math.ceil(Math.log2((r-n)*1.03)*4)/4),a=i/W,o=Math.round((n+r)/2/a)*a;return{row:[...e.map(e=>e*2/i),-o*2/i],step:a}}),d=12+4*ii([t,n,i]),f=[a[0]/(2*d),a[1]/(2*d),a[2]/(2*d),.5],p=[u[0].row,u[1].row,f,[0,0,0,1]];return{matrix:[0,1,2,3].flatMap(e=>p.map(t=>t[e])),dot:Math.max(u[0].step,u[1].step)}},sa=`// Draws points of light, each as a dot of the pen. More light makes a larger dot, and never a paler one.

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
`,ca=`// The light that something bright throws on the page round it. The page is made smaller step by step, and laid over itself.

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
`,la=`// Draws the ways of bits that were kept, each as one stroke of the pen. A bit moves along its way, and the stroke shows where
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
`,ua=`// What the pens share: the tone of the dark page, and the way to the screen.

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
`,G=`rgb10a2unorm`,da=(e,t,n)=>{let r=Object.entries(e.lists??{}).map(([e,n])=>[e,{...n,file:t[e]}]);return{...e,lists:Object.fromEntries(r),parts:n}},eo=async(e,t,n,r,i,a)=>{let o=r.parts.flatMap(e=>{if(e.draw===`strokes`&&`kept`in e.on){let t=`const PIECES = ${i}u;
${la}`;return[{shader:e.shader,own:t,count:e.on.kept,corners:2*i+2,hides:!1}]}return e.draw===`sparks`?[{shader:e.shader,own:`const STAR = ${a?e.count:1e9}u;
fn star() -> Spark { return ${a??`Spark()`}; }
${sa}`,count:e.count+ +!!a,corners:4,hides:!0}]:[]}),s=await Promise.all(o.map(async({shader:i,own:a,count:o,corners:s,hides:c})=>{let l=[N,sn,cn,ln,P,L(r),F,or(r),i,ua,a].join(`
`),u=e.createShaderModule({code:l});for(let e of(await u.getCompilationInfo()).messages)if(e.type===`error`)throw Error(`${e.message}
${l.split(`
`)[e.lineNum-1]?.trim()}`);return{pipe:await e.createRenderPipelineAsync({layout:e.createPipelineLayout({bindGroupLayouts:[t.tray.room,t.tray.thing,n.lists.layout]}),vertex:{module:u,entryPoint:`vs`},fragment:{module:u,entryPoint:`fs`,targets:[{format:G,blend:{color:{srcFactor:`one`,dstFactor:c?`one-minus-src-alpha`:`one-minus-src`},alpha:{srcFactor:`zero`,dstFactor:`one`}}}]},primitive:{topology:`triangle-strip`},depthStencil:{format:`depth32float`,depthWriteEnabled:!1,depthCompare:`greater`}}),count:o,corners:s}}));return e=>{let[r,i]=t.sets;e.setBindGroup(0,r),e.setBindGroup(1,i,[0]),e.setBindGroup(2,n.lists.set);for(let{pipe:t,count:n,corners:r}of s)e.setPipeline(t),e.draw(r,n)}},to=async(e,t,n)=>{let r=e.createShaderModule({code:ca}),i=(t,n)=>e.createRenderPipelineAsync({layout:`auto`,vertex:{module:r,entryPoint:`whole`},fragment:{module:r,entryPoint:t,targets:[{format:n}]}}),[a,o,s]=await Promise.all([i(`bright`,`rgba16float`),i(`smaller`,`rgba16float`),i(`show`,n)]),c=e.createSampler({magFilter:`linear`,minFilter:`linear`}),l=(t,...n)=>e.createBindGroup({layout:t.getBindGroupLayout(0),entries:[{binding:0,resource:c},...n.map((e,t)=>({binding:1+t,resource:e.createView()}))]}),u,d=[],f=[];return{of(t,n){if(u?.width===t&&u.height===n)return u;for(let e of[u,...d])e?.destroy();let r=GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING,i=e.createTexture({size:[t,n],format:G,usage:r});return d=[4,8,16,32,64].map(i=>e.createTexture({size:[Math.ceil(t/i),Math.ceil(n/i)],format:`rgba16float`,usage:r})),f=d.map((e,t)=>{let n=t?o:a;return{to:e,pipe:n,set:l(n,t?d[t-1]:i)}}),f.push({pipe:s,set:l(s,i,...d.slice(1))}),u=i,i},show(n,r){let i=e.createCommandEncoder(),a=i.beginRenderPass({...t.timer.pass(`strokes`),colorAttachments:[{view:u.createView(),loadOp:`load`,storeOp:`store`}],depthStencilAttachment:{view:t.laid.at(-1).createView(),depthReadOnly:!0}});r(a),a.end();for(let{to:e,pipe:r,set:a}of f){let o=i.beginRenderPass({...t.timer.pass(e?`halo`:`show`),colorAttachments:[{view:e?.createView()??n,loadOp:`clear`,storeOp:`store`}]});o.setPipeline(r),o.setBindGroup(0,a),o.draw(3),o.end()}e.queue.submit([i.finish()])}}},K=n(`6371 km`),no=ai([-.62,-.7,.36]),ro=[.7,.7,.7],io={id:`earth-moon`,kind:`space`},ao=async(e,t,n,r,i)=>{let a=await ia.make(e,G),s=t.parts.filter(e=>e.draw===`solid`),c=await ei.make(a.tray,da(t,n.files,s),r),l=Object.fromEntries(Object.entries(t.asks??{}).map(([e,t])=>{let r=n.numbers?.[e];return[e,r===void 0?()=>t.usual:at(r)]})),u=new Float32Array(await r(n.files.middles)),d=e=>{let t=u.length/40,n=0;for(;n<t-2&&u[(n+1)*40+3]<=e;)n++;let[r,i]=[u[n*40+3],u[(n+1)*40+3]],a=Math.min(1,Math.max(0,(e-r)/(i-r))),[o,s]=[36,37].map(e=>u[n*40+e]*(1-a)+u[(n+1)*40+e]*a),c=250*2**(6*s),l=1150+1250*(1-Math.exp(-Math.max(c-2300,0)/3e3));return o*46239*Math.expm1(26560/5772)/Math.expm1(26560/l)},[f,p]=await Promise.all([eo(e,a,c,t,8),to(e,a,i)]),m=T(n.body.touched),h=({hour:e,turn:t,lift:r,across:i,pace:a=0},s,u)=>{let f=ee(m,e*3600),p=i*K,h=di({in:`earth-moon`,at:[0,0,0],across:p,when:f,turn:t,lift:r},io,{turn:0,lift:45},[s,u]),g={...((e,t,n,r)=>({in:r,at:n,across:t,when:e,pace:0,covers:[e,e],shutter:0,beat:0,stands:1}))(f,p,[0,0,0],`earth-moon`),pace:a*3600/o,shutter:Math.abs(a)*60/o},_=Object.fromEntries(Object.entries(l).map(([e,t])=>[e,t(f)])),v=c.state(g,n,K,_);return{room:h,now:g,light:{sun:no,sunlight:ro,sky:[.004,.004,.005],exposure:1.15*(1+d(v.hour)/.3)**-.66,night:1},things:[{brush:c,pose:{at:[0,0,0],axes:si,by:1/i},state:v}],shaded:{half:[7/i,7/i],low:-2/i,high:2/i},hollow:.01}};return{painter:a,bytes:()=>c.bytes+a.bytes,draw(e,t,n,r){a.paint(p.of(t,n).createView(),t,n,h(r,t,n)),p.show(e,f)}}},q=e=>document.querySelector(e),J=q(`canvas`),oo=q(`output`),Y=q(`input`),so=q(`button`),co=new URLSearchParams(location.search),X=(e,t)=>Number(co.get(e)??t),[Z,Q]=[-.6,15],$=e=>{let t=Math.min(1,Math.max(0,e));return t*t*(3-2*t)};(async()=>{let e=await navigator.gpu?.requestAdapter({powerPreference:`high-performance`});if(!e)throw Error(`This needs a browser with WebGPU, such as Chrome.`);let t=await e.requestDevice({requiredFeatures:e.features.has(`timestamp-query`)?[`timestamp-query`]:[]}),n=[];t.addEventListener(`uncapturederror`,e=>n.push(e.error.message));let r=J.getContext(`webgpu`),i=navigator.gpu.getPreferredCanvasFormat();r.configure({device:t,format:i});let a={"skin.bin":ut,"bits.bin":se,"middles.bin":ce},o=await ao(t,dt,oe,async e=>{let t=await fetch(a[e]);if(!t.ok)throw Error(`${e} did not come: ${t.status}.`);return t.arrayBuffer()},i),s={hour:X(`hour`,Z),turn:X(`turn`,0),lift:X(`lift`,32),zoom:X(`zoom`,1),pace:X(`pace`,.35)},c=e=>{let[t,n]=[Math.round(innerWidth*devicePixelRatio),Math.round(innerHeight*devicePixelRatio)];(J.width!==t||J.height!==n)&&([J.width,J.height]=[t,n]),s.hour+=s.pace*e,s.hour>Q&&(s.hour=Z);let i=(3.6+3*$(s.hour/1.2)+5.4*$(s.hour/6))*s.zoom,a=s.turn+20+58*$((s.hour-.3)/1.4);o.draw(r.getCurrentTexture().createView(),t,n,{...s,turn:a,across:i})},l=async(e,r)=>{let i={},a=[];for(let n=0;n<e;n++){r?.(n),c(0),await t.queue.onSubmittedWorkDone(),await new Promise(e=>setTimeout(e,0));let e=[...o.painter.timer.last];for(let[t,n]of e)i[t]=[...i[t]??[],n];a.push(e.reduce((e,[,t])=>e+t,0))}let s=e=>[.5,.95,1].map(t=>+((e,t)=>e.toSorted((e,t)=>e-t)[Math.floor((e.length-1)*t)])(e,t).toFixed(2));return{size:[J.width,J.height],all:s(a),megabytes:o.bytes()/1e6,errors:n,...Object.fromEntries(Object.entries(i).map(([e,t])=>[e,s(t)]))}},u=!1;Object.assign(window,{bench:{view:s,draw:c,measure:l,run:o,errors:n,hold:()=>{u=!0}}}),J.onpointerdown=e=>J.setPointerCapture(e.pointerId),J.onpointermove=e=>{e.buttons&&(s.turn+=e.movementX*.25,s.lift=Math.max(-89,Math.min(89,s.lift+e.movementY*.25)))},J.addEventListener(`wheel`,e=>{e.preventDefault(),s.zoom=Math.max(.15,Math.min(8,s.zoom*Math.exp(e.deltaY*.0015)))},{passive:!1});let d=s.pace,f=e=>{s.pace&&(d=s.pace),s.pace=e?0:d||.35,so.textContent=e?`Go on`:`Hold`};f(!s.pace),so.onclick=()=>f(s.pace!==0),Y.oninput=()=>{f(!0),s.hour=(e=>Z+(Q-Z)*e*e)(Number(Y.value))};let p=()=>{let e=Math.round(Math.abs(s.hour)*60),[t,n]=[Math.floor(e/60),e%60];oo.textContent=`${t?`${t} h ${String(n).padStart(2,`0`)} min`:`${n} min`} ${s.hour<0?`before`:`after`} they touched`,s.pace&&(Y.value=String((e=>Math.sqrt((e-Z)/(Q-Z)))(s.hour)))},m=performance.now(),h=e=>{u||c(Math.min(.05,(e-m)/1e3)),p(),m=e,requestAnimationFrame(h)};requestAnimationFrame(h)})().catch(e=>{oo.textContent=e.message});