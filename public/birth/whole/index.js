(function(){let e=document.createElement(`link`).relList;if(e&&e.supports&&e.supports(`modulepreload`))return;for(let e of document.querySelectorAll(`link[rel="modulepreload"]`))t(e);new MutationObserver(e=>{for(let n of e)if(n.type===`childList`)for(let e of n.addedNodes)e.tagName===`LINK`&&e.rel===`modulepreload`&&t(e)}).observe(document,{childList:!0,subtree:!0});function t(e){var t;if(e.ep)return;e.ep=!0;let n=(t={},e.integrity&&(t.integrity=e.integrity),e.referrerPolicy&&(t.referrerPolicy=e.referrerPolicy),t.credentials=e.crossOrigin===`use-credentials`?`include`:e.crossOrigin===`anonymous`?`omit`:`same-origin`,t);fetch(e.href,n).catch(()=>{})}})();var e=new URL(`bits.bin`,import.meta.url).href,t=new URL(`middles.bin`,import.meta.url).href,n=new URL(`skin.bin`,import.meta.url).href,r=new URL(`blows.bin`,import.meta.url).href,i=new URL(`places.bin`,import.meta.url).href,a=new URL(`rims.bin`,import.meta.url).href,o=new URL(`orbits.bin`,import.meta.url).href,s=new URL(`means.bin`,import.meta.url).href,c=new URL(`wakes.bin`,import.meta.url).href,l=86400,u=365.2425,d=u*l,f=(e,t=0)=>{if(!Number.isFinite(e))return{day:e,second:0};let n=Math.floor(e),r=t+(e-n)*l,i=Math.floor(r/l),a=r-i*l;return a>=86400?{day:n+i+1,second:0}:{day:n+i+0,second:a+0}},p=e=>e%4==0&&e%100!=0||e%400==0,m=[0,31,59,90,120,151,181,212,243,273,304,334],h=(e,t,n)=>m[t-1]+(p(e)&&t>2?1:0)+n-1,g=(e,t)=>t===12?31:h(e,t+1,1)-h(e,t,1),_=e=>{let t=e-1;return 365*t+Math.floor(t/4)-Math.floor(t/100)+Math.floor(t/400)-730119},v=(e,t=1,n=1,r=0)=>f(_(e)+h(e,t,n),r*3600),y=(e,t,n)=>{let r=+(t<3),[i,a]=[e+4800-r,t+12*r-3];return n+Math.floor((153*a+2)/5)+365*i+Math.floor(i/4)-32083-2451545},b=e=>{if(!Number.isFinite(e))return{day:e,second:0};let t=Math.floor(e);return f(_(t),Math.round((e-t)*(e=>p(e)?366:365)(t)*l*1e3)/1e3)},x=v(-13786998e3),S=(e,t)=>e.day===t.day?e.second-t.second:e.day<t.day?-1:1,C=(e,t)=>e.day===t.day?t.second-e.second:(t.day-e.day)*l+(t.second-e.second),w=(e,t)=>C(e,t)/d,T=(e,t)=>{let n=Math.trunc(t/l);return f(e.day+n,e.second+(t-n*l))},E=(e,t)=>{let n=t*u,r=Math.trunc(n);return f(e.day+r,e.second+(n-r)*l)},D={ka:1e3,kyr:1e3,ma:1e6,myr:1e6,ga:1e9,gyr:1e9},O={s:1/d,second:1/d,seconds:1/d,min:60/d,minutes:60/d,h:3600/d,hours:3600/d,d:1/u,day:1/u,days:1/u,yr:1,year:1,years:1,...D},k=e=>{throw Error(`"${e}" is not a moment. Write a year (1754), a date (1754-07-10), "44 BC", "4568 Ma", "12 ka", "Bang + 380 kyr" or "4519 Ma + 16 hours".`)},A=e=>{if(typeof e==`number`)return e;let t=/^\s*([\d.,]+(?:e[+-]?\d+)?)\s*([a-z]+)\s*$/i.exec(e),n=t&&O[t[2].toLowerCase()];if(!t||!n)throw Error(`"${e}" is not a stretch of time. Write "12 days", "300 years" or "20 Myr".`);return Number(t[1].replaceAll(`,`,``))*n},j=e=>Number(e.replaceAll(`,`,``)),M=e=>[e,e],N=e=>[v(e),v(e+1)],P=/^(-?\d{1,6})-(\d{2})(?:-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}(?:\.\d+)?))?)?)?(\s*\(?julian\)?)?$/i,ee=e=>{if(typeof e==`number`)return Number.isInteger(e)?N(e):M(b(e));if(typeof e!=`string`)return M(`bang`in e?E(x,e.bang):e);let t=e.trim();if(/^the bang$|^bang$/i.test(t))return M(x);let n=/^bang\s*\+\s*(.+)$/i.exec(t);if(n)return M(E(x,A(n[1])));if(n=/^(.+?)\s+([+-])\s+([\d.,]+(?:e[+-]?\d+)?\s*[a-z]+)$/i.exec(t))return M(E(F(n[1]),A(n[3])*(n[2]===`-`?-1:1)));if(n=/^([\d.,]+(?:e[+-]?\d+)?)\s*(ka|ma|ga)$/i.exec(t))return M(v(Math.round(2e3-j(n[1])*D[n[2].toLowerCase()])));if(n=/^([\d,]+)\s*(?:bc|bce)$/i.exec(t))return N(1-j(n[1]));if(n=/^(?:ad\s*)?(-?\d{1,6})(?:\s*(?:ad|ce))?$/i.exec(t))return N(Number(n[1]));if(!(n=P.exec(t)))return k(e);let[r,i,a]=[Number(n[1]),Number(n[2]),n[3]?Number(n[3]):0];if(i<1||i>12)return k(e);if(n[7]){let t=i===2?r%4==0?29:28:g(r,i);if(!a||a>t)return k(e)}else if(a>g(r,i))return k(e);if(!a)return[v(r,i),i===12?v(r+1):v(r,i+1)];let o=n[7]?f(y(r,i,a)):v(r,i,a);return n[4]?M(f(o.day,Number(n[4])*3600+Number(n[5])*60+Number(n[6]??0))):[o,f(o.day+1)]},F=e=>ee(e)[0],te=(e,t)=>{let n=e%t;return n>=0?n+0:n+t<t?n+t:0},ne=e=>e>=.5?(4*e*e-1)/3:(1-4*(1-e)*(1-e))/3,re=e=>e>=0?.5*Math.sqrt(1+3*e):1-.5*Math.sqrt(1-3*e),ie=(e,t,n)=>{switch(e){case 0:return[1,t,n];case 1:return[-t,1,n];case 2:return[-t,-n,1];case 3:return[-1,-n,-t];case 4:return[n,-1,-t];default:return[n,t,-1]}},ae=(e,t,n)=>{let r=2**e.level,[i,a,o]=ie(e.face,ne((e.x+t)/r),ne((e.y+n)/r)),s=1/Math.hypot(i,a,o);return[i*s,a*s,o*s]},oe=e=>{let[t,n,r]=e,[i,a,o]=[Math.abs(t),Math.abs(n),Math.abs(r)];return i>=a&&i>=o?t>0?[0,n/t,r/t]:[3,r/t,n/t]:a>=o?n>0?[1,-t/n,r/n]:[4,r/n,-t/n]:r>0?[2,-t/r,-n/r]:[5,-n/r,-t/r]},se=(e,t)=>{let[n,r,i]=oe(e),a=2**t,o=e=>Math.min(a-1,Math.max(0,Math.floor(re(e)*a)));return{face:n,level:t,x:o(r),y:o(i)}},ce=e=>({face:e.face,level:e.level-1,x:Math.floor(e.x/2),y:Math.floor(e.y/2)}),le=e=>[0,1,2,3].map(t=>({face:e.face,level:e.level+1,x:e.x*2+(t&1),y:e.y*2+(t>>1)})),ue=e=>`${e.face}/${e.level}/${e.x}/${e.y}`,de=e=>1.6/2**e,fe=e=>e,pe=0x219c7bf72246c0,me=0x6da012f95c9e88,he={m:1,km:1e3,cm:.01,mm:.001,um:1e-6,µm:1e-6,μm:1e-6,nm:1e-9,pm:1e-12,fm:1e-15,planck:1616255e-41,au:0x22d4ba5a6c,ly:pe,kly:pe*1e3,mly:pe*1e6,gly:pe*1e9,pc:me,kpc:me*1e3,mpc:me*1e6,gpc:me*1e9},ge=e=>{if(typeof e==`number`)return e;let t=/^\s*(-?[\d.,]+(?:e[+-]?\d+)?)\s*([a-zµμ]+)\s*$/i.exec(e),n=t&&(he[t[2]]??he[t[2].toLowerCase()]);if(!t||!n)throw Error(`"${e}" is not a length. Write metres, or "30 km", "1.5 au", "0.1 nm".`);return Number(t[1].replaceAll(`,`,``))*n},_e=-32768,et={f32x3:[Float32Array,3],s8x4:[Int8Array,4],f32x2:[Float32Array,2],u8x4:[Uint8Array,4],u16:[Uint16Array,3],u32:[Uint32Array,3]},tt=`mesh`,nt=8,rt=e=>{let t=(t,n)=>new TextDecoder().decode(new Uint8Array(e).subarray(t,n));if(t(0,4)!==tt)throw Error(`This is not a .mesh file.`);let n=`This .mesh file is cut short.`;if(e.byteLength<nt)throw Error(n);let r=nt+new DataView(e).getUint32(4,!0),i=(e=>Math.ceil(e/4)*4)(r);if(i>e.byteLength)throw Error(n);let{middle:a,radius:o,grades:s}=JSON.parse(t(nt,r));return{middle:a,radius:o,grades:s.map(({error:t,corners:r,faces:a,arrays:o})=>{let s=(t,r)=>{let[a,s]=o[t],[c,l]=et[s];if(i+a+r*l*c.BYTES_PER_ELEMENT>e.byteLength)throw Error(n);return new c(e,i+a,r*l)};return{error:t,corners:r,faces:a,at:s(`at`,r),normal:s(`normal`,r),...o.uv&&{uv:s(`uv`,r)},...o.colour&&{colour:s(`colour`,r)},index:s(`index`,a)}}),rows:new Uint8Array(e,i)}},it=e=>1/Math.tan(e.lift*Math.PI/180),at=[1/6.4,1/64],ot=85.0511287798066,st=Math.PI/180,ct=(e,t)=>[(e+180)/360,.5-Math.asinh(Math.tan(t*st))/(2*Math.PI)],lt=(e,t)=>[e*360-180,Math.atan(Math.sinh((.5-t)*2*Math.PI))/st],ut=(e,t)=>2*Math.PI*t*Math.cos(e*st),dt=Math.PI/180,ft=(e,t,n=0)=>{let r=t[0]*t[0],i=t[1]*t[1],a=1/Math.sqrt(r*(e[0]*e[0]+e[1]*e[1])+i*e[2]*e[2]);return[e[0]*(r*a+n),e[1]*(r*a+n),e[2]*(i*a+n)]},pt=(e,t)=>{let[n,r,i,a]=[Math.sin(e*dt),Math.cos(e*dt),Math.sin(t*dt),Math.cos(t*dt)];return[[-n,r,0],[-i*r,-i*n,a],[a*r,a*n,i]]},mt=(e,t,n=0)=>{let r=Math.abs(t);return{round:te(te(te(e.when.day,r)+e.when.second/l-.5,r)/t+n,1),arc:e.shutter*u/r}},ht=e=>Math.log10(Math.max(1e-60,w(x,e))),I=e=>{if(typeof e==`number`)return()=>e;let t=e.between??`smooth`,n=e.keys.map(([e])=>F(e)),r=e.keys.map(([,e])=>t===`ratio`?Math.log(e):e),i=n.length;if(!i)throw Error(`A track needs at least one key.`);let a=e.powers?(e,t)=>ht(t)-ht(e):(e,t)=>w(e,t),o=Array.from({length:i-1},(e,t)=>a(n[t],n[t+1])),s=o.findIndex(e=>!(e>0));if(s>=0)throw Error(`The keys of a track have to be in order of time: key ${s+2}.`);let c=t===`smooth`?gt(o,r):[],l=t===`ratio`?Math.exp:e=>e;return e=>{if(S(e,n[0])<=0)return l(r[0]);if(S(e,n[i-1])>=0)return l(r[i-1]);let s=0,u=i-1;for(;u-s>1;){let t=s+u>>1;S(n[t],e)<=0?s=t:u=t}let[d,f]=[r[s],r[u]];if(t===`step`)return d;let p=o[s],m=a(n[s],e)/p;if(t!==`smooth`)return l(d+(f-d)*m);let[h,g]=[1-m,m*m];return(1+2*m)*h*h*d+m*h*h*p*c[s]+g*(3-2*m)*f-g*h*p*c[u]}},gt=(e,t)=>{let n=e.map((e,n)=>(t[n+1]-t[n])/e);return t.map((r,i)=>{if(i===0||i===t.length-1)return 0;let[a,o]=[n[i-1],n[i]];if(a*o<=0)return 0;let[s,c]=[e[i-1],e[i]],[l,u]=[2*c+s,c+2*s];return(l+u)/(l/a+u/o)})},_t={f32:Float32Array,f64:Float64Array,u8:Uint8Array,u16:Uint16Array,u32:Uint32Array},en=829451112,tn=e=>e+7&-8;function nn(e){let t=e.byteOffset%8?e.slice():e,n=new DataView(t.buffer,t.byteOffset,t.byteLength);if(t.length<8||n.getUint32(0,!0)!==en)throw Error(`This is not a file of columns`);let r=n.getUint32(4,!0),{columns:i,...a}=JSON.parse(new TextDecoder().decode(t.subarray(8,8+r))),o={},s=t.byteOffset+tn(8+r);for(let[e,n,r]of i){let i=_t[n];if(i&&(o[e]=new i(t.buffer,s,r)),s+=tn(r*(i?.BYTES_PER_ELEMENT??0)),!i)throw Error(`Column ${e} has numbers of a kind that is not known here: ${n}`)}return{head:a,columns:o}}var rn=async(e,t)=>new Uint8Array(await new Response(new Blob([e]).stream().pipeThrough(t)).arrayBuffer()),an=e=>rn(e,new DecompressionStream(`gzip`)),on={day:-1/0,second:0};function sn(e,t){return e==null?{day:t*(1/0),second:0}:typeof e==`number`?{day:e,second:0}:{day:e[0],second:e[1]}}var cn=class extends Error{},ln=class extends Error{};function un(e,{ask:t=(...e)=>fetch(...e),whole:n=8*2**20,gap:r=16384,most:i=2**20,atOnce:a=12,waits:o=[150,600]}={}){let s=new Map,c=new Map,l=0,u=[],d=async e=>{l>=a?await new Promise(e=>u.push(e)):l++;try{return await e()}finally{let e=u.shift();e?e():l--}},f=async({stop:e,again:t},n)=>{for(let r=0;;r++)try{return await d(()=>n(r>0||!!t))}catch(t){if(e?.aborted||t instanceof ln||t instanceof RangeError||r>=o.length)throw t;await new Promise(e=>setTimeout(e,o[r]))}},p=async(n,r,i,a)=>{let o=await t(`${e}/${n}`,{...a&&{headers:{Range:a}},...i&&{signal:i},...r&&{cache:`reload`}});if(o.ok)return o;throw o.body?.cancel(),o.status===404||o.status===410||o.status===416?new ln(`${n} is not there (${o.status})`):new cn(`${n}: the server says ${o.status}`)},m=async(e,t,n)=>{let r=Number(t.headers.get(`Content-Length`)??0);if(r>n)throw t.body?.cancel(),RangeError(`${e} has ${r} bytes, which is too much to take whole`);let i=t.body?.getReader(),a=[],o=0;for(let t=await i?.read();t&&!t.done;t=await i?.read()){if((o+=t.value.length)>n)throw i.cancel(),RangeError(`${e} has more than ${n} bytes, which is too much to take whole`);a.push(t.value)}if(a.length===1)return a[0];let s=new Uint8Array(o),c=0;for(let e of a)s.set(e,c),c+=e.length;return s},h=(e,t)=>{let n=s.get(e);if(!n){n=t(),s.set(e,n),n.catch(()=>s.delete(e));for(let e of s.keys())s.size>8&&s.delete(e)}return n},g=(e,t,n,r)=>{if(n+r>t.length)throw new ln(`${e} is shorter than it should be`);return t.subarray(n,n+r)},_=(e,t,r,i)=>(i.again&&s.delete(e),f(i,async a=>{let o=s.get(e);if(o)return g(e,await o,t,r);let c=await p(e,a,i.stop,`bytes=${t}-${t+r-1}`);if(c.status!==206)return s.has(e)&&c.body?.cancel(),g(e,await h(e,()=>m(e,c,n)),t,r);let l=/bytes (\d+)-(\d+)\//.exec(c.headers.get(`Content-Range`)??``);if(l&&(Number(l[1])!==t||Number(l[2])!==t+r-1))throw c.body?.cancel(),new cn(`${e}: bytes ${l[1]} to ${l[2]} came, and not ${t} to ${t+r-1}`);let u=await m(e,c,r).catch(t=>{throw t instanceof RangeError?new cn(`${e}: more came than was asked for`):t});if(u.length!==r)throw new cn(`${e}: ${u.length} bytes came, and not ${r}`);return u})),v=e=>{let t=c.get(e).sort((e,t)=>e.at-t.at);c.delete(e);for(let n=0;n<t.length;){let[a,o]=[n,t[n].at],s=o;for(;n<t.length;n++){let{at:e,size:c}=t[n];if(n>a&&(e-s>r||e+c-o>i))break;s=Math.max(s,e+c)}let c=t.slice(a,n),l=new AbortController,u=c.length,d=()=>void(--u||l.abort());for(let e of c)e.stop?.addEventListener(`abort`,d,{once:!0});_(e,o,s-o,{stop:l.signal}).then(e=>{for(let t of c)t.done(e.subarray(t.at-o,t.at-o+t.size))}).catch(e=>{for(let t of c)t.fail(e)}).finally(()=>{for(let e of c)e.stop?.removeEventListener(`abort`,d)})}};return(e,t,r={})=>t?r.again?_(e,...t,r):new Promise((n,i)=>{if(r.stop?.aborted){i(r.stop.reason);return}r.stop?.addEventListener(`abort`,()=>i(r.stop.reason),{once:!0});let a=c.get(e);a||(a=[],c.set(e,a),queueMicrotask(()=>v(e))),a.push({at:t[0],size:t[1],stop:r.stop,done:n,fail:i})}):f(r,async t=>m(e,await p(e,t,r.stop),n))}function dn(e){let t=new DataView(e.buffer,e.byteOffset+e.length-8,8);return[t.getUint32(0,!0),t.getUint32(4,!0)]}async function fn(e,[t,n,r,i],a){for(let o of[!1,!0]){let s=await e(t,[n,r],{...a&&{stop:a},again:o});try{if(i!==void 0&&dn(s)[0]!==i)throw Error(`These are other bytes`);return await an(s)}catch(e){if(o)throw new cn(`${t}, ${r} bytes from ${n}: ${e.message}`)}}throw Error(`Nobody comes here`)}var pn=class{#e=new Map;#t;constructor(e){this.#t=e}get(e,t){let n=this.#e.get(e)??t();this.#e.delete(e),this.#e.set(e,n),n.catch(()=>{this.#e.get(e)===n&&this.#e.delete(e)});for(let e of this.#e.keys()){if(this.#e.size<=this.#t)break;this.#e.delete(e)}return n}drop(e){this.#e.delete(e)}},mn=class extends Error{},hn=(e,t)=>de(e)*t/256,L=-(2**31);function gn(e,t){let n=t%259;return t<259?n?e[t-1]:0:n?e[t-1]+e[t-259]-e[t-259-1]:e[t-259]}function _n(e,t,n,r){let i=Math.min(255,Math.floor(n)),a=Math.min(255,Math.floor(r)),o=n-i,s=r-a,c=(a+1)*259+i+1,l=e[c],u=e[c+1],d=e[c+259],f=e[c+259+1];if(l===L||u===L||d===L||f===L){let[e,t]=[o<1,s<1];if(l===L&&e&&t||u===L&&o>0&&t||d===L&&e&&s>0||f===L&&o>0&&s>0)return NaN}return((l*(1-o)+u*o)*(1-s)+(d*(1-o)+f*o)*s)*t}function er(e,t,n,r){let i=e[(Math.round(r)+1)*259+Math.round(n)+1];return i===L?NaN:i*t}function tr(e,[t,n,r]){return e===0?[n/t,r/t]:e===1?[-t/n,r/n]:e===2?[-t/r,-n/r]:e===3?[r/t,n/t]:e===4?[r/n,-t/n]:[-n/r,-t/r]}var nr=(e,t)=>{if(e.level>t.level||e.face!==t.face)return!1;let n=((e,t)=>({face:e.face,level:t,x:Math.floor(e.x/2**(e.level-t)),y:Math.floor(e.y/2**(e.level-t))}))(t,e.level);return e.x===n.x&&e.y===n.y},rr=(e,{from:t,to:n,changes:r})=>({field:e,from:sn(t,-1),to:sn(n,1),holds:r===`in steps`}),R=Math.PI/180,ir=(e,t)=>{let n=Math.cos(t*R);return[n*Math.cos(e*R),n*Math.sin(e*R),Math.sin(t*R)]},ar=class{dot;#e;#t;#n;#r;#i;constructor({level:e,x:t,y:n},r,i,a,o){let s=2**e,c=o/a;[this.#e,this.#t]=[(t-c)/s,(t+1+c)/s],[this.#n,this.#r]=[(n-c)/s,(n+1+c)/s],this.dot=ut(lt(0,(n+.5)/s)[1],i)/s/a;let l=it(r)/ut(0,i);this.#i=[Math.sin(r.turn*R)*l,-Math.cos(r.turn*R)*l]}shows(e,t){if(e.level===0)return!0;let n=function(e){let[t,n]=ae(e,.5,.5),r=Math.atan2(n,t)/R,[i,a]=[[],[]];for(let[t,n]of[[0,0],[1,0],[0,1],[1,1]]){let[o,s,c]=ae(e,t,n),l=Math.hypot(o,s);a.push(Math.atan2(c,l)/R),l>1e-12&&i.push((Math.atan2(s,o)/R-r+540)%360-180)}return{west:r+Math.min(...i),east:r+Math.max(...i),south:Math.min(...a),north:Math.max(...a)}}(e),[r,i]=[Math.max(n.south,-ot),Math.min(n.north,ot)];if(r>i)return!1;let a=this.#a(r,i,t);return function(e,t){if(e.south>t.north||e.north<t.south)return!1;let n=360*Math.ceil((e.west-t.east)/360);return t.west+n<=e.east}(a,n)&&sr(a,e)}#a(e,t,{least:n,most:r}){let i=[e,t,...e<0&&t>0?[0]:[]].map(e=>1/Math.cos(e*R)),a=[Math.min(...i),Math.max(...i)].flatMap(e=>[n*e,r*e]),[o,s]=[Math.min(...a),Math.max(...a)],[c,l]=this.#i.map(e=>[Math.min(e*o,e*s),Math.max(e*o,e*s)]),[u,d]=lt(this.#e-c[1],this.#n-l[1]),[f,p]=lt(this.#t-c[0],this.#r-l[0]);return{west:u,east:f,south:p,north:d}}},or=[0,90,void 0,180,-90,void 0];function sr({west:e,east:t,south:n,north:r},i){let a=or[i.face],o=[];if(a!==void 0)for(let i=a+360*Math.ceil((e-46-a)/360);i-46<=t;i+=360)o.push([Math.max(e,i-46),Math.min(t,i+46),n,r]);else i.face===2?o.push([e,t,Math.max(n,34),r]):o.push([e,t,n,Math.min(r,-34)]);let s=2**i.level;return o.some(([e,t,n,r])=>{if(e>t||n>r)return!1;let a=[e,t];for(let n=Math.ceil(e/90)*90;n<t&&a.length<7;n+=90)a.push(n);let o=a.flatMap(e=>[n,r].map(t=>tr(i.face,ir(e,t)))),c=(e,t)=>{let n=o.map(t=>re(t[e])*s);return Math.min(...n)<=t+1&&Math.max(...n)>=t};return c(0,i.x)&&c(1,i.y)})}var cr=(e,t)=>({face:e.face[t],level:e.level[t],x:e.x[t],y:e.y[t]});function lr(e,t){for(let n=e;;n=ce(n)){let e=t(n);if(e||!n.level)return e}}function ur(e,t,n,r){let i=[],a=o=>{let s=o.cell.level<t;if(s)for(let t of le(o.cell)){if(!e.shows(t,r(t)))continue;let i=n(t);i?a(i):s=!1}s||i.push(o)};for(let e=0;e<6;e++){let t=n({face:e,level:0,x:0,y:0});t&&a(t)}return i}var dr=class{id;#e;#t=new pn(256);#n=new pn(32);constructor(e,t){this.id=e,this.#e=t}get about(){return this.#e.file.fields[this.id]}grain(e){return hn(e,this.about.radius)}levelFor(e){return((e,t)=>Math.max(0,Math.ceil(Math.log2(hn(0,t)/e)-1e-9)))(e,this.about.radius)}#r(e,t){return this.#t.get(e.join(` `),async()=>{let n=function(e){let{head:t,columns:n}=nn(e),r=Array.from(n.face,(e,r)=>{let i=[t.files[n.file[r]],n.at[r],n.size[r],n.check[r]];return{i:r,cell:cr(n,r),part:i}}),i=r.length-t.pages;return{pages:r.slice(i).map(({cell:e,part:t})=>({cell:e,part:t})),lines:r.slice(0,i).map(({i:e,...t})=>({...t,error:n.error[e],least:n.least[e],most:n.most[e],layer:n.layer[e],room:n.room[e]}))}}(await this.#e.open(e,t)),r=new Map(n.lines.map(e=>[ue(e.cell),e]));return{...n,find:e=>r.get(ue(e))}})}async line(e,t){if(!this.about)return;let n=await this.#r(this.about.root,t),r=e.level>3&&n.pages.find(t=>nr(t.cell,e)||nr(e,t.cell));return lr(e,(r?await this.#r(r.part,t):n).find)}under(e,t,{dots:n=512,edge:r=2,heights:i=[this],stop:a}={}){return this.#e.fresh(async()=>{let o=i.includes(this)?i:[...i,this];if(o.some(e=>!e.about))return;let s=i.find(e=>e.about.of!==`height`);if(s||!i.length)throw Error(`"${(s??this).id}" does not say how high the ground is. Name the field that does.`);let c=new ar(e,t,this.about.radius,n,r),l=this.levelFor(c.dot),u=await Promise.all(o.map(e=>e.#r(e.about.root,a))),d=e=>(e=>t=>{let n=e.map(e=>lr(t,e)??{least:0,most:0});return{least:Math.min(...n.map(e=>e.least)),most:Math.max(...n.map(e=>e.most))}})(e.slice(0,i.length)),f=d(u.map(e=>e.find)),p=await Promise.all(o.map((e,t)=>e.#i(c,l,u[t],f,a)));return ur(c,l,p[o.indexOf(this)],d(p))})}async#i(e,t,n,r,i){if(t<=3||!n.pages.length)return n.find;let a=ur(e,3,n.find,r),o=n.pages.filter(t=>a.some(n=>nr(t.cell,n.cell)||nr(n.cell,t.cell)&&e.shows(t.cell,r(t.cell)))),s=[n,...await Promise.all(o.map(e=>this.#r(e.part,i)))];return e=>{for(let t of s){let n=t.find(e);if(n)return n}}}cost(e){let t=this.about.bands.length*259*259*4;return{bytes:e.part[2],room:e.room+t,needs:[],...e.cell.level>0&&{until:ue(ce(e.cell))}}}stands(e){return!!this.about?.layers.some(t=>t.of===e.of)}async grid(e,t){let n=function(e){let{head:t,columns:n}=nn(e),[r,i,a,o]=t.cell,s=Array.from({length:t.bands},(e,t)=>{let r=[0,1,2,3].flatMap(e=>n[`${t}.${e}`]??[]),i=n[`${t}.holes`],a=new Int32Array(67081);for(let e=0;e<a.length;e++){let t=0;for(let n=r.length-1;n>=0;n--)t=t*256+r[n][e];a[e]=gn(a,e)+(t%2?-(t+1)/2:t/2)}if(i)for(let e=0;e<a.length;e++)i[e]&&(a[e]=L);return a});return{cell:{face:r,level:i,x:a,y:o},step:t.step,bands:s}}(await this.#e.open(e.part,t));if(ue(n.cell)!==ue(e.cell))throw Error(`This is not the tile ${ue(e.cell)}`);return n}tile(e,t){return this.#e.fresh(async()=>{let n=await this.line(e,t);if(!n)return;let{step:r,bands:i}=await this.grid(n,t);return{...n,of:this.about.layers[n.layer].of,step:r,bands:i.map(e=>Float32Array.from(e,e=>e===L?NaN:e*r))}})}value(e,t=30){return this.#e.fresh(async()=>{let n=await this.line(se(e,t));if(!n)return;let{step:r,bands:i}=await this.#n.get(n.part.join(` `),()=>this.grid(n)),[a,o]=function(e,t){let[n,r]=tr(e.face,t),i=2**e.level;return[(re(n)*i-e.x)*256,(re(r)*i-e.y)*256]}(n.cell,e),s=this.about.mean===`nearest`?er:_n;return{line:n,is:i.map(e=>s(e,r,a,o))}})}},fr=class e{file;renewed=()=>void 0;#e;#t=new Map;#n;constructor(e,t){if(e.format!==`fields@1`)throw Error(`Not fields that this can read: ${e.format}`);this.file=e,this.#e=t}static async open(t){let n=un(t);return new e(await e.#r(n),n)}static async#r(e){return JSON.parse(new TextDecoder().decode(await e(`fields.json`,void 0,{again:!0})))}get(e){if(!Object.hasOwn(this.file.fields,e))return;let t=this.#t.get(e)??new dr(e,this);return this.#t.set(e,t),t}#i(e,t){this.#n?.of!==this.file&&(this.#n={of:this.file,by:new Map});let n=`${e} ${t}`,r=this.#n.by.get(n);return r||(r=Object.entries(this.file.fields).filter(([,n])=>n.in===e&&n.of===t).map(([e,t])=>rr(this.get(e),t)).sort((e,t)=>S(e.from,t.from)),this.#n.by.set(n,r)),r}at(e,t,n){return function(e,t){let n=e.findLastIndex(e=>S(e.from,t)<=0),[r,i]=[e[n],e[n+1]];if(r){if(r.holds&&i)return{fields:[r.field],share:0,from:r.from,to:i.from};if(S(t,r.to)<=0)return{fields:[r.field],share:0,from:r.from,to:r.to};if(i)return{fields:[r.field,i.field],from:r.to,to:i.from,share:w(r.to,t)/w(r.to,i.from)}}}(this.#i(e,t),n)}next(e,t,n){return this.#i(e,t).find(e=>S(e.from,n)>0)?.field}open(e,t){return fn(this.#e,e,t)}async fresh(t){for(let n=4;;n--){let r=this.file;try{let e=await t();if(this.file===r)return e;if(!n)throw Error(`The fields change faster than they can be read`)}catch(t){if(!(t instanceof ln)||!n)throw t;let i=this.file===r?await e.#r(this.#e):r;if(this.file!==r)continue;if(JSON.stringify(i)===JSON.stringify(r))throw t;if(i.format!==`fields@1`)throw new mn(`There are newer fields, which this cannot read.`);this.file=i,this.renewed()}}}},pr=32767,mr=({bands:e,step:t})=>{let n=e.map(e=>{let[t,n]=[1/0,-1/0];for(let r of e)r!==L&&(r<t&&(t=r),r>n&&(n=r));return t<=n?[t,n]:[0,0]}),r=1;for(;n.some(([e,t])=>(t-e)/r>2*pr-2);)r*=2;let i=n.map(([e,t])=>Math.round((e+t)/2/r));return{layers:e.map((e,t)=>{let n=new Int16Array(e.length),a=i[t];for(let t=0;t<e.length;t++)n[t]=e[t]===L?_e:Math.round(e[t]/r)-a;return n}),middle:i,step:t*r}},hr=e=>{let t=new Map,n=e.file,r=r=>{n!==e.file&&([t,n]=[new Map,e.file]);let i=t.get(r.id);return i||(i=((e,t)=>({id:`${t.id} ${t.about.root.join(` `)}`,mean:t.about.mean,find:(n,r)=>e.fresh(async()=>{let e=await t.line(n,r);return e&&{cell:e.cell,range:[e.least,e.most],load:async n=>mr(await t.grid(e,n))}})}))(e,r),t.set(r.id,i)),i};return{at(t,n,i){let a=e.at(t,n,i);if(!a){let a=e.next(t,n,i);if(!a)return;let o=sn(a.about.from,-1);return{maps:[void 0,r(a)],share:0,passed:0,left:w(i,o),from:on,to:o}}let[o,s]=a.fields,{from:c,to:l,share:u}=a;return{maps:s?[r(o),r(s)]:[r(o)],share:u,from:c,to:l,passed:w(sn(o.about.from,-1),i),left:s?w(i,l):0}}}};`January February March April May June July August September October November December`.split(` `);var gr=`// What the shader of every form can use. The engine puts this in front of it, and fills in the values.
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
`,_r=`// How the cells of a globe lie. The engine writes a row of these for each room that the globe is drawn in.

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
`,ei=`// Follows each line of sight through a volume, and adds up what \`medium\` says of each stretch. In front of this stand the
// space that it fills, and \`stride\`.

/// How far away everything solid is.
@group(3) @binding(0) var solids: texture_depth_2d;

struct Full {
  @builtin(position) at: vec4f,
  @location(0) uv: vec2f,
}
@vertex fn whole(@builtin(vertex_index) i: u32) -> Full {
  let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u));
  return Full(vec4f(p * 2.0 - 1.0, 0.0, 1.0), vec2f(p.x, 1.0 - p.y));
}

/// What a line of sight has met. Distances are told in the room, from where the line begins.
struct Seen {
  @location(0) light: vec4f,
  /// Where the gas begins, where a good part of it has been passed, where hardly anything comes through any more, and where it ends.
  @location(1) marks: vec4f,
}
@fragment fn gas(in: Full) -> Seen {
  begin();
  let px = in.uv * room.size;
  let depth = textureLoad(solids, vec2u(px), 0);
  let ray = ray_at(in.uv);
  // the same line in the space of the thing
  let m = its.thing.out_;
  let from_ = from_room(ray.at - vec3f(m[0].w, m[1].w, m[2].w)) / its.thing.scale;
  let toward = normalize(from_room(ray.toward));
  let scale = its.thing.scale;
  var until = 1e30;
  if (depth > 0.0) { until = distance(place_of(px, depth), ray.at) / scale; }

  let span = through_all(from_, toward);
  let end = min(span.y, until);
  let start = max(span.x, 0.0);
  var t = start;
  var seen = unseen(t);
  var first = NEVER;
  var back = NEVER;
  for (var k = 0; k < 4000; k++) {
    if (t >= end || max(seen.through.x, seen.through.z) < 0.003) { break; }
    let wide = eye.pixel * SHARE * select(t, 1.0, eye.parallel > 0.5);
    let long = min(max(stride(from_ + toward * t, toward), wide * 0.02) * STRETCHED, end - t);
    var g = through_medium(medium(Stretch(from_ + toward * (t + 0.5 * long), long, toward, wide)), long);
    g.depth += t;
    seen = before(seen, g);
    t += long;
    if (first == NEVER && seen.through.y < FIRST) { first = t * scale; }
    if (back == NEVER && seen.through.y < BACK) { back = t * scale; }
  }
  if (t <= start) { return Seen(vec4f(0.0, 0.0, 0.0, 1.0), vec4f(NEVER)); }
  return Seen(vec4f(seen.light, grey(seen.through)), vec4f(start * scale, first, back, t * scale));
}
`,ti=`// The ground of a globe. In front of this stand the words of the contract, the form, \`room\`, \`thing\`, \`cells\`, \`maps\`, \`layers\`,
// \`pen\` and \`surface\`.
//
// The globe is drawn in cells, each a net of small squares. The net is laid on the ball, or on the page, or
// somewhere between the two, and then lifted to the height that the form gives. What is finer than the net is still seen,
// because every pixel asks for its own slope.

/// How many squares a cell is wide.
const NET: i32 = 64;
/// There is one more row round it that is folded down, so that light never shows between two cells.
const ROW: u32 = 67u;

/// Where a spot of the cell lies at a height of 0.
struct Lies {
  /// On the ball, in metres from the middle of the cell.
  ball: vec3f,
  /// On the plan, from there.
  plan: vec2f,
  up: vec3f,
  by: mat2x2f,
}

fn lies_at(spot: vec2f) -> Lies {
  let u = spot * 2.0 - 1.0;
  let x = vec4f(1.0, u.x, u.x * u.x, u.x * u.x * u.x);
  let y = vec4f(1.0, u.y, u.y * u.y, u.y * u.y * u.y);
  let dx = vec4f(0.0, 1.0, 2.0 * u.x, 3.0 * u.x * u.x);
  let dy = vec4f(0.0, 1.0, 2.0 * u.y, 3.0 * u.y * u.y);
  var at = vec4f(0.0);
  var right = vec3f(0.0);
  var ahead = vec3f(0.0);
  var south = 0.0;
  for (var l = 0; l < 4; l++) {
    let row = mat4x4f(
      patches[cell_].ball[l * 4], patches[cell_].ball[l * 4 + 1], patches[cell_].ball[l * 4 + 2], patches[cell_].ball[l * 4 + 3],
    );
    let along = row * x;
    at += along * y[l];
    right += (row * dx).xyz * y[l];
    ahead += along.xyz * dy[l];
    south += dot(patches[cell_].plan[l], x) * y[l];
  }
  var o: Lies;
  o.ball = at.xyz;
  o.plan = vec2f(at.w, south);
  o.up = up_from(o.ball);
  // how far the spot moves on the cell for a metre to the east and one to the north
  let east = east_of(o.up);
  let north = cross(o.up, east);
  let m = 2.0 * vec4f(dot(right, east), dot(ahead, east), dot(right, north), dot(ahead, north));
  o.by = mat2x2f(m.w, -m.z, -m.y, m.x) * (1.0 / (m.x * m.w - m.y * m.z));
  return o;
}

/// Straight up at a spot that lies so far from the middle of the cell.
fn up_from(ball: vec3f) -> vec3f {
  return normalize((patches[cell_].middle + ball) * vec3f(1.0, 1.0, patches[cell_].round_));
}
fn east_of(up: vec3f) -> vec3f {
  let way = vec3f(-up.y, up.x, 0.0);
  return select(vec3f(0.0, 1.0, 0.0), normalize(way), dot(way, way) > 1e-14);
}

/// So many metres above a spot, in the room.
fn ground_in_room(l: Lies, high: f32) -> vec3f {
  let flat_ = patches[cell_].flat_;
  var at = vec3f(0.0);
  if (flat_ < 1.0) {
    let m = its.thing.out_;
    let v = (l.ball + l.up * high) / its.thing.metres;
    at = patches[cell_].at + vec3f(dot(m[0].xyz, v), dot(m[1].xyz, v), dot(m[2].xyz, v));
  }
  if (flat_ > 0.0) {
    let larger = patches[cell_].true_ / max(length(l.up.xy), 0.03);
    let page = vec3f(patches[cell_].page + l.plan * vec2f(1.0, -1.0) * patches[cell_].wide, (high * larger - room.base) / room.metres);
    at = mix(at, page, flat_);
  }
  return at;
}
/// A direction in the axes of the globe, told in those of the room.
fn faced_in_room(n: vec3f, up: vec3f) -> vec3f {
  let flat_ = patches[cell_].flat_;
  let east = east_of(up);
  let page = vec3f(dot(n, east), dot(n, cross(up, east)), dot(n, up));
  return normalize(mix(turned_to_room(n), page, flat_));
}

/// How many metres of the ground lie under a pixel. On ground that is seen at a slant it is more, though not by all of it,
/// because it is only more one way.
fn step_at(r: vec3f, up: vec3f) -> f32 {
  let slant = max(abs(dot(faced_in_room(up, up), eye_from(r))), 0.05);
  return width_at(r) * room.metres * pow(slant, -0.75);
}

/// What the form is told about a spot.
fn spot_of(spot: vec2f, ball: vec3f, up: vec3f, step: f32) -> Ground {
  var at: Ground;
  at.up = up;
  at.lon = degrees(atan2(up.y, up.x));
  at.lat = degrees(atan2(up.z, length(up.xy)));
  let metres = patches[cell_].metres + ball;
  at.metres = metres - floor(metres / 8192.0) * 8192.0;
  at.step = step;
  at.spot = spot;
  at.normal = up;
  return at;
}

fn beside(at: Ground, east: f32, north: f32) -> Ground {
  let e = east_of(at.up);
  let way = e * east + cross(at.up, e) * north;
  var o = at;
  o.up = normalize(at.up + way / length(patches[cell_].middle));
  o.lon = degrees(atan2(o.up.y, o.up.x));
  o.lat = degrees(atan2(o.up.z, length(o.up.xy)));
  o.metres = at.metres + way;
  o.spot = at.spot + by_ * vec2f(east, north);
  return o;
}

/// The slope from the heights at three spots that lie evenly round this one, for a form that does not give it.
fn slope_near(at: Ground) -> vec2f {
  let r = 0.6 * at.step;
  let a = height(beside(at, 0.0, r));
  let b = height(beside(at, -0.866025 * r, -0.5 * r));
  let c = height(beside(at, 0.866025 * r, -0.5 * r));
  return vec2f((c - b) / 1.732051, (2.0 * a - b - c) / 3.0) / r;
}

struct OnGround {
  @builtin(position) screen: vec4f,
  @location(0) spot: vec2f,
  @location(1) ball: vec3f,
  @location(2) at: vec3f,
  @location(3) by: vec4f,
  @location(4) @interpolate(flat) cell: u32,
}

/// A corner of the net, lifted to its height, or to somewhere below it. Hills that are narrower than \`least\` metres are left
/// out, and those that nobody can see from here.
fn corner_at(i: u32, cell: u32, least: f32, below: f32) -> OnGround {
  begin();
  cell_ = cell;
  let ij = vec2i(vec2u(i % ROW, i / ROW)) - 1;
  let on = clamp(ij, vec2i(0), vec2i(NET));
  var o: OnGround;
  o.spot = vec2f(on) / f32(NET);
  let l = lies_at(o.spot);
  by_ = l.by;
  let step = max(step_at(ground_in_room(l, 0.0), l.up) * 256.0 / f32(NET), least);
  var high = height(spot_of(o.spot, l.ball, l.up, step)) - below;
  if (any(ij != on)) { high -= patches[cell_].fold; }
  o.ball = l.ball;
  o.at = ground_in_room(l, high);
  o.by = vec4f(l.by[0], l.by[1]);
  o.cell = cell;
  return o;
}

@vertex fn ground_corner(@builtin(vertex_index) i: u32, @builtin(instance_index) cell: u32) -> OnGround {
  var o = corner_at(i, cell, 0.0, 0.0);
  o.screen = room.clip * vec4f(o.at, 1.0);
  return o;
}
/// The same ground, as the lamp sees it. Its squares are not those of the picture, so between their corners it can lie a little
/// higher or lower than what is seen. It is put a little lower, so that no ground is ever in the shade of itself.
@vertex fn ground_shade(@builtin(vertex_index) i: u32, @builtin(instance_index) cell: u32) -> @builtin(position) vec4f {
  let square = patches[cell].grain * 256.0 / f32(NET);
  let at = room.shade[SHADE] * vec4f(corner_at(i, cell, square, 0.12 * square).at, 1.0);
  return vec4f(at.xy, clamp(at.z, 0.0, 1.0), 1.0);
}

fn asked_at(v: OnGround) -> Ground {
  begin();
  cell_ = v.cell;
  by_ = mat2x2f(v.by.xy, v.by.zw);
  let up = up_from(v.ball);
  var at = spot_of(v.spot, v.ball, up, step_at(v.at, up));
  at.height = height(at);
  let s = slope(at);
  let east = east_of(up);
  at.normal = normalize(up - east * s.x - cross(up, east) * s.y);
  return at;
}

/// To the screen.
@fragment fn ground_seen(v: OnGround) -> Layers {
  let at = asked_at(v);
  let s = ground(at);
  let level = level_of(vec3f(0.0, 0.0, dot(at.normal, at.up)));
  let line = lines_of(s, at.height, dot(patches[cell_].middle + v.ball, SLANTED), level, v.screen.xy);
  return for_screen(s, faced_in_room(s.normal, at.up), line, v.screen.xy);
}

/// To a plate.
@fragment fn ground_kept(v: OnGround) -> Raw {
  let at = asked_at(v);
  let s = ground(at);
  return for_plate(s, faced_in_room(s.normal, at.up), v.at.z * room.metres + room.base);
}
`,ni=`// The light that something bright throws on the dark page round it. The page is made smaller step by step, and laid over
// itself. By day the page is paper, and nothing on it shines.

@group(1) @binding(0) var soft_: sampler;
@group(1) @binding(1) var from_: texture_2d<f32>;
@group(1) @binding(2) var a: texture_2d<f32>;
@group(1) @binding(3) var b: texture_2d<f32>;
@group(1) @binding(4) var c: texture_2d<f32>;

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

/// All of the light that is thrown, from the smaller pages. It is soft, so a quarter of the dots each way is enough for it.
@fragment fn halo(v: Full) -> @location(0) vec4f {
  let light = 0.16 * patch_(from_, v.uv, 1.0) + 0.20 * patch_(a, v.uv, 1.0) + 0.24 * patch_(b, v.uv, 1.0) + 0.24 * patch_(c, v.uv, 1.0);
  return vec4f(light.rgb * vec3f(1.0, 0.72, 0.48) * room.night, 1.0);
}

@fragment fn show(v: Full) -> @location(0) vec4f {
  let page = textureLoad(from_, vec2u(v.at.xy), 0).rgb;
  let light = textureSampleLevel(a, soft_, v.uv, 0.0).rgb;
  return vec4f(page + light * (1.0 - page), 1.0);
}
`,ri=`// Light and ink. This goes once over the whole picture, after everything in it has been laid down. It works out the light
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
  // it asks for spots up to three dots away. The more a face turns away from the lamp, the deeper it falls off from one dot to
  // the next, so it is asked for a spot that lies so much before it. What lies on the picture is only true to a part of a pixel
  let turned_ = dot(n, room.sun);
  let off = room.dot_.x * (0.3 + 2.6 * sqrt(max(1.0 - turned_ * turned_, 0.0))) + 0.2 * width_at(p);
  let s = room.shade[0] * vec4f(p + n * off, 1.0);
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
`,ii=`// What the pen has to know of every pixel. Everything that is drawn is first laid down here, whether it comes from a model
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
`,ai=`// The light that falls on gas and on strokes.

/// The light of the lamp at a point. A lamp far away gives the same everywhere. One that stands inside the thing gives more
/// the closer the point is to it.
fn sunlight(p: vec3f) -> vec3f {
  let d = p - lamp.at;
  return lamp.light * (max(dot(lamp.at, lamp.at), 1.0) / max(dot(d, d), lamp.radius * lamp.radius));
}
fn skylight(n: vec3f) -> vec3f { return room.sky * (0.62 + 0.38 * n.z); }
`,oi=`// The numbers of measured maps. A tile has 256 steps along a side, a number at each end, and one more on every side for the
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

/// Whether something is to come after the date: another map that this one goes over into, or the first of all. The numbers of a
/// date are how far it lies from one map to the next, 0 to 1, how many years are left to the next, how many have gone by since
/// the one before, and 1 if there is none before, so that all of time has gone by.
fn goes_on(date: vec4f) -> bool { return date.x > 0.0 || date.w > 0.0; }

/// How far each of four places has gone over to the next map, which was so for \`age\` years at its date. A place that was made anew
/// between the two dates goes over at once, on its own day. All others are the same on both maps, or as good as the same, and go
/// over so slowly that nobody sees it.
fn gone_over(age: vec4f, date: vec4f) -> vec4f {
  let anew = (age >= vec4f(0.0)) & (age <= vec4f(date.y + date.z));
  return select(vec4f(date.x), select(vec4f(0.0), vec4f(1.0), age >= vec4f(date.y)), anew);
}

/// The looks that say for how long each place was as the next map tells, or less than 0 if they are not told for its date.
fn ages_of(map: u32, ages: u32) -> i32 {
  let same = patches[cell_].dates[map].y == patches[cell_].dates[ages].y;
  return select(-16, i32(patches[cell_].looks + ages * 2u * GRAINS + GRAINS), same);
}

/// The same between two dates. \`ages\` says for each number how many years before the second date its place was made anew. Each
/// number is taken from the one date or the other before they are mixed, so what is mixed is the ground of one moment.
fn read_grain(
  tiles: texture_2d_array<i32>, ages: texture_2d_array<i32>, first: u32, first_age: i32, band: i32, usual: f32,
  at: Ground, date: vec4f,
) -> vec3f {
  let a = looks[first];
  let b = looks[first + GRAINS];
  let alone = date.w > 0.0;
  if (!goes_on(date) || b.layer < 0) { return read_tile(tiles, a, band, usual, at); }
  if (a.layer < 0 && !alone) { return read_tile(tiles, b, band, usual, at); }
  var gone = date.x;
  if (first_age >= 0) {
    let s = looks[first_age];
    if (s.layer >= 0 && (alone || a.scale == b.scale) && s.scale == b.scale && (b.layer >> 16u) != NEAREST_ONE) {
      let n = near_in(b, at.spot);
      let base = base_of(b, band);
      let before = vec4f(usual - base);
      var rows = mat4x4f(before, before, before, before);
      if (!alone) { rows = rows_of(tiles, a, band, n.i, usual, base); }
      let next = rows_of(tiles, b, band, n.i, usual, base);
      let age = rows_of(ages, s, 0, n.i, -1.0, 0.0);
      for (var r = 0; r < 4; r++) { rows[r] = mix(rows[r], next[r], gone_over(age[r], date)); }
      return mixed_from(rows, n.f, b.scale, base, at.step);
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
  let two = goes_on(date);
  let grain = grain_of(at.step);
  var k = u32(grain.x);
  var much = grain.y;
  // where there is nothing finer, two grains are the same tile
  while (k + 1u < GRAINS && is_next(first + k) && (!two || is_next(first + GRAINS + k))) {
    k++;
    much = 1.0;
  }
  // a tile that has only just come takes the place of the coarser one bit by bit
  var fresh = 1.0;
  if (date.w <= 0.0) { fresh = looks[first + k].fresh; }
  if (two) { fresh = min(fresh, looks[first + GRAINS + k].fresh); }
  much *= fresh;
  let own = read_grain(tiles, ages, first + k, first_age + i32(k), band, usual, at, date);
  if (much >= 1.0 || k + 1u >= GRAINS) { return own; }
  return mix(read_grain(tiles, ages, first + k + 1u, first_age + i32(k) + 1, band, usual, at, date), own, much);
}
/// Whether a look is into the same tile as the one after it.
fn is_next(i: u32) -> bool {
  return looks[i].layer == looks[i + 1u].layer && all(looks[i].whole == looks[i + 1u].whole);
}

/// How many years ago the ground of a spot was made anew.
fn read_ago(ages: texture_2d_array<i32>, first: u32, at: Ground, date: vec4f) -> f32 {
  let k = u32(grain_of(at.step).x);
  if (goes_on(date)) {
    let next = read_tile(ages, looks[first + GRAINS + k], 0, -1.0, at).x;
    if (next >= date.y) { return next - date.y; }
  }
  let age = read_tile(ages, looks[first + k], 0, -1.0, at).x;
  return select(age + date.z, LONG_AGO, age < 0.0);
}
`,si=`// Joins several volumes along each line of sight. Two clouds may lie inside each other: where they do, each takes from the
// light of the other. Between two marks a volume is taken to be even.

@group(1) @binding(0) var lights: texture_2d_array<f32>;
@group(1) @binding(1) var marks: texture_2d_array<f32>;

struct Seen { @location(0) light: vec4f, @location(1) marks: vec4f }
@vertex fn whole(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  return vec4f(vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2.0 - 1.0, 0.0, 1.0);
}

@fragment fn mingle(@builtin(position) at: vec4f) -> Seen {
  let px = vec2u(at.xy);
  let count = min(textureNumLayers(lights), MOST);
  var light: array<vec4f, MOST>;
  var mark: array<vec4f, MOST>;
  var stops: array<f32, 4 * MOST>;
  var n = 0u;
  for (var i = 0u; i < count; i++) {
    light[i] = textureLoad(lights, px, i, 0);
    mark[i] = textureLoad(marks, px, i, 0);
    for (var k = 0u; k < 4u; k++) {
      let v = mark[i][k];
      if (v >= NEVER) { continue; }
      // put in its place among those that are there
      var j = n;
      while (j > 0u && stops[j - 1u] > v) { stops[j] = stops[j - 1u]; j--; }
      stops[j] = v;
      n++;
    }
  }
  if (n == 0u) { return Seen(vec4f(0.0, 0.0, 0.0, 1.0), vec4f(NEVER)); }
  var sum = vec3f(0.0);
  var through = 1.0;
  var out = vec4f(stops[0], NEVER, NEVER, stops[n - 1u]);
  for (var j = 1u; j < n; j++) {
    let a = stops[j - 1u];
    let b = stops[j];
    if (b <= a) { continue; }
    var lost = 0.0;
    var gives = vec3f(0.0);
    for (var i = 0u; i < count; i++) {
      if (mark[i].x >= NEVER) { continue; }
      let x = left_at(light[i].w, mark[i], a);
      let y = left_at(light[i].w, mark[i], b);
      let own = log(max(x, 1e-6) / max(y, 1e-6));
      lost += own;
      // of its light, as much as it hides here, or by length where it hides next to nothing
      let share = select((x - y) / max(1.0 - light[i].w, 1e-6), (b - a) / (mark[i].w - mark[i].x), light[i].w > 0.999);
      let there = a >= mark[i].x && b <= mark[i].w;
      if (there) { gives += light[i].rgb * share * select(own / max(x - y, 1e-6), 1.0, own < 1e-3); }
    }
    let kept = select((1.0 - exp(-lost)) / max(lost, 1e-6), 1.0, lost < 1e-3);
    sum += through * gives * kept;
    through *= exp(-lost);
    if (out.y == NEVER && through < FIRST) { out.y = b; }
    if (out.z == NEVER && through < BACK) { out.z = b; }
  }
  return Seen(vec4f(sum, through), out);
}
`,ci=`// Lays the page down from its plates. For every pixel it finds the plate and the dot in it, and works out the ink for just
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
`,li=`// Where a pen would go over a surface. The lines lie on the thing, and stay there while the view moves.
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
`,ui=`// Makes a plate from what was laid down for it. A plate is a square of the ground as the one angle sees it. It is made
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
`,z=`// The space that a picture is drawn in. Its middle is the point that the view is centred on, and 1 is the width of the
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
`,di=`// Strokes on a sheet: the ways of stuff that flows. A tree of tiles is opened over the sheet as far as an eye can tell lines
// apart. For each tile it is worked out which strokes are seen, and those are drawn. In front of this stands the SHEET.

/// The most tiles that are looked at, and the most strokes that are drawn.
const TILES = 8192u;
const STROKES = 65536u;
/// How far apart lines lie on a page that is 900 high, and from how much of that on a size of strokes is used.
const LINES = 3.4;
const LEAST = 0.72;
/// How many strokes of its own length a bit goes in its life.
const TRAVEL = 3.0;

struct Stroke { at: vec2f, after: f32, long: f32, chance: vec3f, much: f32, level: u32, index: u32, free: vec2f }
struct Heads { start: u32, tail: atomic<u32>, chosen: atomic<u32>, strokes: atomic<u32>, end: u32 }
`,fi=`// Draws the strokes that were chosen. The light where a stroke runs decides how hard the pen is pressed.
@group(3) @binding(2) var<storage, read> strokes: array<Stroke>;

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
  let s = strokes[n];
  let k = f32(i >> 1u) / 14.0;
  let e = select(-1.0, 1.0, (i & 1u) == 1u);
  let bit = Bit(s.index, s.at, s.level, s.chance);
  let when = s.after + (k - 0.5) * s.long;
  let way = path(bit, when);
  let p = on_screen(way.at);
  let q = on_screen(path(bit, when + s.long / 28.0).at);
  if (p.w <= 0.0 || q.w <= 0.0) { return o; }
  let half = room.size * 0.5;
  let a = p.xy / p.w;
  let along = (q.xy / q.w - a) * half;
  let dir = along / max(length(along), 1e-6);
  let c = drawn_together(light_of(way, a));
  let t = lifted(grey(c));
  let press = smoothstep(0.03, 0.85, t);
  let wide = mix(0.5, 3.6, pow(press, 1.15)) * room.fine * pow(max(sin(PI * k), 0.0), 0.6) * s.much
    * (0.7 + 0.6 * s.chance.y) * smoothstep(0.015, 0.06, t);
  let r = wide * 0.5 + 0.8;
  o.screen = vec4f((a + vec2f(-dir.y, dir.x) * e * r / half) * p.w, p.zw);
  o.across = e * r;
  o.half = wide * 0.5;
  let hue = mix(vec3f(0.62, 0.86, 1.0), vec3f(1.0, 0.66, 0.34), warm_of(c));
  o.colour = mix(hue, vec3f(1.0, 0.97, 0.90), 0.10 + 0.65 * press) * (0.50 + 0.52 * press);
  return o;
}
@fragment fn fs(v: V) -> @location(0) vec4f {
  let a = clamp(v.half + 0.5 - abs(v.across), 0.0, 1.0) * min(v.half * 2.0, 1.0);
  return vec4f(v.colour * a, a);
}
`,pi=`// Opens the tree. A tile has 16 strokes across the flow and 4 along it. It asks \`path\` where its corners are, so it knows
// nothing of what flows.
@group(3) @binding(0) var<storage, read_write> heads: Heads;
@group(3) @binding(1) var<storage, read_write> tiles: array<vec4u>;
@group(3) @binding(2) var<storage, read_write> chosen: array<vec4u>;

fn push(t: vec4u) {
  let i = atomicAdd(&heads.tail, 1u);
  if (i < TILES) { tiles[i] = t; }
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
  let p = to_room(middle);
  let wide = ball * its.thing.scale;
  let w = 1.0 + room.near * dot(p, room.toward);
  let x = abs(dot(p, room.right)) * room.wide - w;
  let y = abs(dot(p, room.up)) * room.high - w;
  if (w < -wide * room.near || x > wide * length(vec2f(room.wide, room.near)) || y > wide * length(vec2f(room.high, room.near))) { return; }

  var most = 0.0;
  var least = 1e9;
  let far = distance(middle, eye.at);
  let pen = eye.pixel * room.fine * LINES;
  let near_ = select(max(far - ball, 0.02 * far), 1.0, eye.parallel > 0.5) * pen;
  let far_ = select(far + ball, 1.0, eye.parallel > 0.5) * pen;
  for (var k = 0u; k < 9u; k++) {
    most = max(most, gaps[k] / near_);
    least = min(least, gaps[k] * 0.22 / far_);
  }
  if (most > LEAST && least < 2.0) {
    let c = atomicAdd(&heads.chosen, 1u);
    if (c < TILES) { chosen[c] = t; }
  }
  if (most * 0.5 > LEAST && t.x < 13u) {
    for (var k = 0u; k < 4u; k++) { push(vec4u(t.x + 1u, t.yz * 2u + vec2u(k & 1u, k >> 1u), 0u)); }
  }
}
`,mi=`// Says how much there is to do in the next round.
@group(3) @binding(0) var<storage, read_write> heads: Heads;
@group(3) @binding(1) var<storage, read_write> goes: array<u32, 12>;
@compute @workgroup_size(1) fn next() {
  heads.start = heads.end;
  heads.end = min(atomicLoad(&heads.tail), TILES);
  goes[0] = (heads.end - heads.start + 15u) / 16u;
  goes[1] = 1u;
  goes[2] = 1u;
  goes[4] = min(atomicLoad(&heads.chosen), TILES);
  goes[5] = 1u;
  goes[6] = 1u;
  goes[8] = 30u;
  goes[9] = min(atomicLoad(&heads.strokes), STROKES);
  goes[10] = 0u;
  goes[11] = 0u;
}
`,hi=`// Chooses the strokes. A stroke is the way that a bit of stuff takes in a while, and it comes and goes in its own time.
@group(3) @binding(2) var<storage, read> chosen: array<vec4u>;
@group(3) @binding(3) var<storage, read_write> heads: Heads;
@group(3) @binding(4) var<storage, read_write> strokes: array<Stroke>;
@group(3) @binding(5) var<storage, read> clocks: array<vec4f>;

fn put(bit: Bit, after: f32, long: f32, much: f32) {
  if (much <= 0.02) { return; }
  let way = path(bit, after);
  let c = on_screen(way.at);
  if (c.w <= 0.0 || way.here <= 0.02) { return; }
  let s = c.xy / c.w;
  let ends = on_screen(path(bit, after + long * 0.5).at) - on_screen(path(bit, after - long * 0.5).at);
  if (any(abs(s) > 1.1 + abs(ends.xy) / c.w)) { return; }
  // how far apart lines of this size lie here, as the eye sees them
  var beside = bit;
  let step_ = 1.0 / (SHEET.x * f32(1u << bit.level));
  beside.at.x += select(step_, -step_, bit.at.x > 0.5);
  let v = to_eye(way.at);
  let across = path(beside, after).at - way.at;
  let gap = max(length(across - v * dot(across, v)), 0.22 * length(across));
  let apart = gap / (pixel_at(way.at) * room.fine * LINES);
  let on = smoothstep(0.72, 1.0, apart) * (1.0 - smoothstep(1.44, 2.0, apart));
  if (on <= 0.02) { return; }
  let light = grey(drawn_together(light_of(way, s)));
  let there = smoothstep(BACK * 0.8, BACK, through_gas(way.at, s));
  let all = much * on * smoothstep(0.002, 0.02, light) * there * way.here;
  if (all <= 0.02) { return; }
  let i = atomicAdd(&heads.strokes, 1u);
  if (i >= STROKES) { return; }
  strokes[i] = Stroke(bit.at, after, long, bit.chance, all, bit.level, bit.index, vec2f(0.0));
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
`,gi=`// Lines of sight, and what the gas has left of what lies along them.

/// How much still comes through at the second and at the third mark on a line of sight through gas.
const FIRST = 0.60;
const BACK = 0.15;
/// A mark that the line does not come to.
const NEVER = 6e4;

struct Ray { at: vec3f, toward: vec3f }
/// The line of sight through a spot of the picture. \`uv\` goes from 0 to 1, from the top left.
fn ray_at(uv: vec2f) -> Ray {
  let q = (uv * 2.0 - 1.0) * vec2f(1.0, -1.0);
  let mid = room.right * (q.x / room.wide) + room.up * (q.y / room.high);
  if (room.near > 0.0) {
    let from_ = -room.toward / room.near;
    return Ray(from_, normalize(mid - from_));
  }
  return Ray(mid - room.toward * 12.0, room.toward);
}
/// How far along its line of sight a place in the room is.
fn along_ray(p: vec3f) -> f32 {
  return select(dot(p, room.toward) + 12.0, length(p + room.toward / max(room.near, 1e-9)), room.near > 0.0);
}

/// How much of the light of something comes through the gas before it. \`seen\` is how much comes through all of the gas,
/// \`marks\` are those of its line of sight, and \`far\` is how far along it is.
fn left_at(seen: f32, marks: vec4f, far: f32) -> f32 {
  if (far <= marks.x) { return 1.0; }
  // between two marks, what is lost grows evenly with the distance
  var from_ = vec2f(marks.x, 0.0);
  let losses = vec3f(-log(FIRST), -log(BACK), -log(max(seen, 1e-4)));
  for (var i = 0; i < 3; i++) {
    let to_ = vec2f(marks[i + 1], losses[i]);
    if (to_.x >= NEVER) { continue; }
    if (far < to_.x) { return exp(-mix(from_.y, to_.y, (far - from_.x) / max(to_.x - from_.x, 1e-9))); }
    from_ = to_;
  }
  return seen;
}
`,_i=`// A solid shape. In front of this stand the words of the contract, the form, and \`room\`, \`thing\`, \`layers\`, \`pen\` and
// \`surface\`.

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
  let line = lines_of(s, p.z, dot(p, SLANTED), level_of(at.normal), v.screen.xy);
  return for_screen(s, normalize(turned_to_room(s.normal)), line, v.screen.xy);
}

/// To a plate.
@fragment fn solid_kept(v: Seen, @builtin(front_facing) front: bool) -> Raw {
  begin();
  let r = to_room(v.at);
  let s = surface(point_of(v, r, front));
  if (CUT && s.cover < 0.5) { discard; }
  return for_plate(s, normalize(turned_to_room(s.normal)), r.z * room.metres + room.base);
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
`,ea=`// What a surface tells the pen. In front of this stand the words of the contract, \`room\`, \`thing\`, \`layers\` and \`pen\`.

/// Lays a surface down for the screen. \`face\` is which way it faces in the room, \`line\` is the line of the pen there, and \`px\`
/// is the pixel.
fn for_screen(s: Surface, face: vec3f, line: vec2f, px: vec2f) -> Layers {
  var o: Layers;
  let glows = grey(s.glow) > 0.0;
  o.colour = vec4f(s.colour, s.open);
  o.face = folded(face);
  o.ink = vec4f(select(line, NO_LINE, s.hand == BARE), 0.0, s.made);
  o.what = named(its.thing.number, s.part, select(s.hand, GLOWS, glows), s.rough, grey(s.through), 1.0, false);
  if (glows) {
    let lit = s.colour * lamp.light * max(dot(s.normal, lamp.toward), 0.0);
    o.colour = light_in(s.glow + lit, fract(52.9829189 * fract(dot(px, vec2f(0.06711056, 0.00583715)))));
  }
  return o;
}

/// The same for a plate. \`high\` is in metres above the sea.
fn for_plate(s: Surface, face: vec3f, high: f32) -> Raw {
  var o: Raw;
  o.colour = vec4f(s.colour, s.open);
  o.face = folded(face);
  o.what = named(its.thing.number, s.part, s.hand, s.rough, grey(s.through), 1.0, true);
  o.high = high;
  o.made = vec2f(s.made, its.thing.turn);
  o.rule = ruling(s.rule, dpdx(s.rule), dpdy(s.rule));
  return o;
}

/// The lines that a surface has a rule for, or else level ones. \`high\` is the height of the spot and \`slanted\` how far along it
/// lies for the lines that cross them, both in metres.
fn lines_of(s: Surface, high: f32, slanted: f32, level: f32, px: vec2f) -> vec2f {
  let loose = drift(px);
  let along = level_lines(vec2f(high, change(high)), vec2f(slanted, change(slanted)), level, loose);
  let own = own_lines(vec2f(s.rule.x, change(s.rule.x)), vec2f(s.rule.y, change(s.rule.y)), loose);
  return select(along, own, s.rule.x < 1e29);
}

/// How much a number changes from one pixel to the next.
fn change(x: f32) -> f32 {
  return length(vec2f(dpdx(x), dpdy(x)));
}
`,ta=`// One thing in the room. The engine writes this once for each thing that is drawn.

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
/// Where a point is on the screen. Divide the first two by the fourth: they are then from -1 to 1.
fn on_screen(p: vec3f) -> vec4f { return room.clip * vec4f(to_room(p), 1.0); }
`,na=`// What the pens share: the tone of the dark page, and the way to the screen.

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

/// Light as the dark page shows it. A disc of dust is ten thousand times brighter near its star than at its edge, so light is
/// drawn together first: a stop less for about every three.
fn drawn_together(light: vec3f) -> vec3f {
  return shown(light * pow(max(grey(light), 1e-12), -0.36) * room.exposure);
}
/// A pen shows more in the dark than the eye would see.
fn lifted(t: f32) -> f32 { return pow(clamp(t, 0.0, 1.0), 0.70); }
/// Whether a colour is warm, 0 to 1.
fn warm_of(c: vec3f) -> f32 { return smoothstep(0.44, 0.66, c.r / max(c.r + c.b, 0.01)); }

/// The colour of a line or a dot, and how hard the pen is pressed, 0 to 1, for a light.
fn inked(light: vec3f) -> vec4f {
  let c = drawn_together(light);
  let press = smoothstep(0.03, 0.85, lifted(grey(c)));
  let hue = mix(vec3f(0.62, 0.86, 1.0), vec3f(1.0, 0.56, 0.22), warm_of(c));
  return vec4f(mix(hue, vec3f(1.0, 0.93, 0.78), 0.65 * pow(press, 4.0)) * (0.30 + 0.70 * press), press);
}
`,ra=`// Lays the light of gas on the dark page, as a wash in a few tones. What lies behind it shows through.
struct Full {
  @builtin(position) at: vec4f,
  @location(0) uv: vec2f,
}
@vertex fn whole(@builtin(vertex_index) i: u32) -> Full {
  let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u));
  return Full(vec4f(p * 2.0 - 1.0, 0.0, 1.0), vec2f(p.x, 1.0 - p.y));
}
const NIGHT = vec3f(0.032, 0.038, 0.070);
fn in_steps(t: f32, n: f32) -> f32 {
  let x = t * n;
  let e = clamp(fwidth(x), 0.02, 0.5);
  return (floor(x) + smoothstep(0.5 - e, 0.5 + e, fract(x))) / n;
}
fn ramp(t: f32, warm: f32) -> vec3f {
  var w = array<vec3f, 6>(NIGHT, vec3f(0.095, 0.055, 0.105), vec3f(0.300, 0.115, 0.105), vec3f(0.700, 0.320, 0.120), vec3f(0.965, 0.690, 0.340), vec3f(1.0, 0.965, 0.870));
  var c = array<vec3f, 6>(NIGHT, vec3f(0.040, 0.070, 0.125), vec3f(0.085, 0.165, 0.235), vec3f(0.250, 0.400, 0.460), vec3f(0.680, 0.780, 0.770), vec3f(1.0, 0.965, 0.870));
  let x = clamp(t, 0.0, 0.9999) * 5.0;
  let i = u32(x);
  return mix(mix(c[i], c[i + 1u], fract(x)), mix(w[i], w[i + 1u], fract(x)), warm);
}
@fragment fn wash(in: Full) -> @location(0) vec4f {
  let gas = textureSampleLevel(gas_light, smooth_, in.uv, 0.0);
  let s = clamp(drawn_together(gas.rgb), vec3f(0.0), vec3f(1.0));
  let t = grey(s);
  let up = lifted(t);
  let tone = max(mix(up, in_steps(up, 9.0), 0.6) * 0.8, smoothstep(0.55, 0.95, t) * t);
  // the page itself is as dark as the darkest dust
  return vec4f(ramp(tone, warm_of(s)) - NIGHT * gas.a, gas.a);
}
`,ia=(e,t)=>Math.ceil(e/t)*t,aa={f32:[4,4],u32:[4,4],i32:[4,4],vec2f:[8,8],vec3f:[12,16],vec4f:[16,16],vec2u:[8,8],vec3u:[12,16],vec4u:[16,16],mat4x4f:[64,16],mat3x3f:[48,16],mat3x4f:[48,16]},oa=class{known=new Map;constructor(...e){for(let t of e){let e=t.replace(/\/\/[^\n]*/g,``);for(let[,t,n]of e.matchAll(/\bstruct\s+(\w+)\s*\{([^}]*)\}/g))this.known.set(t,this.read(t,n))}}get(e){let t=this.known.get(e);if(!t)throw Error(`No struct ${e}.`);return t}has(e){return this.known.has(e)}read(e,t){let n=new Map,[r,i]=[0,4];for(let[,e,a]of t.matchAll(/(?:@[\w()@, ]+\s+)?(\w+)\s*:\s*([\w]+(?:<[\w<>, ]+>)?)\s*,?/g)){let[t,o]=this.sizeOf(a),s=ia(r,o);n.set(e,{at:s,type:a}),r=s+t,i=Math.max(i,o)}return{name:e,size:ia(r,i),align:i,fields:n}}sizeOf(e){let t=aa[e];if(t)return t;let n=/^array<\s*(\w+)\s*,\s*(\d+)\s*>$/.exec(e);if(n){let[e,t]=this.sizeOf(n[1]);return[ia(e,t)*Number(n[2]),t]}let r=this.known.get(e);return r?[r.size,r.align]:[0,4]}write(e,t,n,r){let i=this.get(n);for(let[a,o]of Object.entries(r)){let r=i.fields.get(a);if(!r)throw Error(`${n} has no field ${a}.`);this.put(e,t+r.at,r.type,o)}}put(e,t,n,r){if(typeof r==`number`||typeof r==`boolean`){n===`u32`?e.setUint32(t,Number(r),!0):n===`i32`?e.setInt32(t,Number(r),!0):e.setFloat32(t,Number(r),!0);return}if(!(`length`in r)){this.write(e,t,n,r);return}if(n===`mat3x3f`){for(let n=0;n<9;n++)e.setFloat32(t+(n+Math.floor(n/3))*4,r[n],!0);return}let i=n.endsWith(`u`)||n.startsWith(`array<u32`),a=n.startsWith(`array`)?ia(...this.sizeOf(/<\s*(\w+)/.exec(n)[1])):4;for(let n=0;n<r.length;n++)i?e.setUint32(t+n*a,r[n],!0):e.setFloat32(t+n*a,r[n],!0)}},B=[gr,`// Light, in the measure that everything here is told in: 1 is what comes back from white chalk in full sunlight at the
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
`),sa=e=>[...e.matchAll(/^(?:@\w+(?:\([^)]*\))?\s*)*(?:fn|const|override|struct|alias|var(?:<[^>]*>)?)\s+(\w+)/gm)].map(e=>e[1]),V=e=>{let t=e=>e.startsWith(`the `)&&!e.startsWith(`the form`),n=new Set(e.filter(([e])=>t(e)).flatMap(([,e])=>sa(e))),r=e.filter(([e])=>!t(e)).flatMap(([,e])=>sa(e)).filter(e=>n.has(e)),i=RegExp(`\\b(${r.join(`|`)})\\b`,`g`),a=e.map(([e,n])=>[e,r.length&&!t(e)?n.replace(i,`$1_own`):n]),o=1,s=[];for(let[e,t]of a)s.push({name:e,from:o}),o+=t.split(`
`).length;return{code:a.map(([,e])=>e).join(`
`),parts:s}},ca=e=>{let t=e.gives??Object.fromEntries(Object.keys(e.asks??{}).map(e=>[e,`f32`])),n=Object.entries(t).map(([e,t])=>`  ${e}: ${t},`);return`struct State {
${n.length?n.join(`
`):`  nothing_: f32,`}
}`},la=(e,t=0)=>Object.entries(e.lists??{}).map(([e,{of:n}],r)=>`@group(2) @binding(${t+r}) var<storage, read> ${e}_list: array<${n}>;
fn ${e}(i: u32) -> ${n} { return ${e}_list[i]; }`).join(`
`),ua={flat:{view:`2d`,type:`texture_2d`,at:`uv: vec2f`,by:`uv`},solid:{view:`3d`,type:`texture_3d`,at:`p: vec3f`,by:`p`},cube:{view:`cube`,type:`texture_cube`,at:`toward: vec3f`,by:`toward`},stack:{view:`2d-array`,type:`texture_2d_array`,at:`uv: vec2f, layer: u32`,by:`uv, layer`}},da=e=>e.shape??`flat`,fa=({maps:e={}})=>{let t=[],n=(e,n)=>{let r=t.find(t=>t.of===e);if(!r)t.push({of:e,bands:n});else if(r.bands!==n)throw Error(`Two maps of "${e}" do not have as many numbers.`)};for(let{of:t,usual:r,since:i}of Object.values(e))n(t,typeof r==`number`?1:r.length),i&&n(i,1);if(t.length>8)throw Error(`A form can ask for no more than eight maps.`);return t},pa=e=>{let t=fa(e),n=t.map((e,t)=>`@group(2) @binding(${3+t}) var tiles_${t}: texture_2d_array<i32>;`),r=e=>`patches[cell_].dates[${e}]`,i=e=>`patches[cell_].looks + ${e*8}u`,a=([e,{of:n,usual:a,since:o}])=>{let s=t.findIndex(e=>e.of===n),c=t.findIndex(e=>e.of===o),l=typeof a==`number`?[a]:a,[u,d]=o?[c,`ages_of(${s}u, ${c}u)`]:[s,`-16`],f=l.map((e,t)=>`read_map(tiles_${s}, tiles_${u}, ${i(s)}, ${d}, ${t}, ${e.toPrecision(9)}, at, ${r(s)})`),p=l.length>1,m=p?`vec${l.length}f`:`vec3f`;return[`var<private> ${e}_told: ${m};`,`var<private> ${e}_spot = vec3f(-1e9);`,`fn ${e}_read(at: Ground) -> ${m} {`,`  let spot = vec3f(at.spot, at.step);`,`  if (any(spot != ${e}_spot)) {`,`    ${e}_spot = spot;`,`    ${e}_told = ${p?`${m}(${f.map(e=>`${e}.x`).join(`, `)})`:f[0]};`,`  }`,`  return ${e}_told;`,`}`,...p?[`fn ${e}(at: Ground) -> ${m} { return ${e}_read(at); }`]:[`fn ${e}(at: Ground) -> f32 { return ${e}_read(at).x; }`,`fn ${e}_slope(at: Ground) -> vec2f { return ${e}_read(at).yz; }`],...o?[`fn ${e}_ago(at: Ground) -> f32 { return read_ago(tiles_${c}, ${i(c)}, at, ${r(c)}); }`]:[]].join(`
`)};return[...n,...Object.entries(e.maps??{}).map(a)].join(`
`)},ma=(e,t)=>RegExp(`\\bfn\\s+${t}\\s*\\(`).test(e),ha=(e,t,n)=>V([[`the contract`,B],[`the engine: room`,z],[`its state`,ca(e)],[`the engine: thing`,ta],[`its lists`,la(e)],[`the form ${e.id}`,t],[`the engine`,[ma(t,`place`)?``:`fn place(v: Vertex) -> vec3f { return v.at; }`,ma(t,`faces`)?``:`fn faces(v: Vertex) -> vec3f { return v.normal; }`,`const CUT = ${n.cut};`,`const SHADE = ${n.shade};`].join(`
`)],[`the engine: layers`,ii],[`the engine: pen`,li],[`the engine: surface`,ea],[`the engine: solid`,_i]]),ga=(e,t,n)=>V([[`the contract`,B],[`the engine: room`,z],[`its state`,ca(e)],[`the engine: thing`,ta],[`the engine: cells`,_r],[`the engine: maps`,oi],[`its maps`,pa(e)],[`its lists`,la(e,3+fa(e).length)],[`the form ${e.id}`,t],[`the engine`,[ma(t,`height`)?``:`fn height(at: Ground) -> f32 { return 0.0; }`,ma(t,`slope`)?``:`fn slope(at: Ground) -> vec2f { return slope_near(at); }`,`const SHADE = ${n};`].join(`
`)],[`the engine: layers`,ii],[`the engine: pen`,li],[`the engine: surface`,ea],[`the engine: ground`,ti]]),_a={strokes:`// Draws the ways of bits that were kept, each as one stroke of the pen. A bit moves along its way, and the stroke shows where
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

  let spot = c.xy / c.w;
  let ink = inked(light_of(mid, spot) * select(1.0, through_gas(mid.at, spot), grey(mid.light) > 0.0));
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
  let ink = inked(t.colour * through_gas(t.at, p.xy / p.w));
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
`,sparks:`// Draws points of light, each as a dot of the pen. More light makes a larger dot, and never a paler one. A very bright
// one is a star: a white disc with rays round it, ruled as an engraver would.

const GAP = 2.2;

struct D {
  @builtin(position) screen: vec4f,
  @location(0) at: vec2f,
  @location(1) @interpolate(flat) radius: f32,
  @location(2) @interpolate(flat) colour: vec3f,
  /** How far its rays may reach, in times its own width. It is 0 when it has none. */
  @location(3) @interpolate(flat) reach: f32,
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
  let light = grey(s.light) * wide * wide * room.exposure * through_gas(s.at, p.xy / p.w);
  if (light < 1e-4) { return o; }
  let ink = inked(s.light / max(grey(s.light), 1e-9) * 0.4 / room.exposure);
  // a very bright one hardly grows, but it has longer rays. A thing that shows its true size is not smaller than that
  let much = 1.15 * pow(light, 0.30) / 6.0;
  let r = max(6.0 * select(1.0 + 0.15 * log(much), much, much < 1.0) * room.fine, wide * smoothstep(1.0, 2.0, much));
  o.reach = 1.6 * smoothstep(1.0, 2.0, much) * (1.0 + 0.5 * log(max(much, 1.0)));
  let c = vec2f(f32(i & 1u), f32(i >> 1u)) * 2.0 - 1.0;
  // a dot keeps the lines behind it a little way off, so that it stands out among them
  o.at = c * (r + max(1.0 + GAP * room.fine, o.reach * 12.0 * r));
  o.radius = r;
  o.colour = ink.rgb;
  o.screen = vec4f(p.xy + o.at / (room.size * 0.5) * p.w, p.zw);
  return o;
}

/** How much of the ink of its rays is here. */
fn rays(at: vec2f, R: f32, reach: f32) -> f32 {
  let far = length(at);
  var ink = 0.0;
  for (var j = 0; j < 2; j++) {
    let n = select(36.0, 96.0, j == 1);
    let a = (atan2(at.y, at.x) / (2.0 * PI) + 0.5) * n;
    let h = random_of(u32(a) % u32(n), u32(j)).x;
    let start = R * (1.7 + 0.9 * h * f32(j));
    let k = (far - start) / (R * reach * select(3.0 + 9.0 * h * h, 1.5 + 3.0 * h, j == 1));
    if (k < 0.0 || k >= 1.0) { continue; }
    let half = (1.0 - k) * select(0.75, 0.45, j == 1) * min(1.0, k * 12.0) * room.fine;
    let off = abs(fract(a) - 0.5) / n * (2.0 * PI) * far;
    ink = max(ink, clamp(half + 0.5 - off, 0.0, 1.0) * min(half * 2.0, 1.0));
  }
  return ink;
}

@fragment fn fs(v: D) -> @location(0) vec4f {
  let far = length(v.at);
  let a = clamp(v.radius + 0.5 - far, 0.0, 1.0) * min(v.radius * 2.0, 1.0);
  // the middle of a bright one is almost white
  let size = v.radius / room.fine;
  let c = mix(v.colour, vec3f(1.0, 0.97, 0.88), 0.7 * smoothstep(1.0, 0.3, far / max(v.radius, 0.01)) * smoothstep(2.0, 6.0, size));
  if (v.reach > 0.0) {
    let ink = max(a, 0.85 * rays(v.at, v.radius, v.reach));
    return vec4f(mix(vec3f(1.0, 0.95, 0.84), c, a) * ink, ink);
  }
  let clear = clamp(v.radius + GAP * room.fine + 0.5 - far, 0.0, 1.0) * smoothstep(0.8, 2.0, size) * smoothstep(6.0, 4.0, size);
  return vec4f(c * a, max(a, clear));
}
`},eo=(e,t)=>[[`the contract`,B],[`the engine: room`,z],[`its state`,ca(e)],[`the engine: thing`,ta],[`the engine: lit`,ai],[`its lists`,la(e)],[`its pictures`,((e,t)=>Object.entries(e.pictures??{}).map(([n,r],i)=>{let{type:a,at:o,by:s}=ua[da(r)],c=n===t?`${n}_last`:n;return`@group(2) @binding(${Object.keys(e.lists??{}).length+i}) var ${c}_map: ${a}<f32>;
fn ${c}(${o}) -> vec4f { return textureSampleLevel(${c}_map, ${r.edge===`repeat`?`round_`:`smooth_`}, ${s}, 0.0); }`}).join(`
`))(e,t)]],to=`@group(3) @binding(0) var gas_light: texture_2d<f32>;
@group(3) @binding(1) var gas_marks: texture_2d<f32>;`,no=[[`the engine: tone`,na],[`the engine: sight`,gi],[`the engine`,to],[`the engine: behind`,`// What gas there is in the picture, for all that is drawn over the page. It is told in \`gas_light\` and \`gas_marks\`, which are
// the first two of group 3.

/// How much of something comes through the gas before it. \`s\` is where it is on the screen, from -1 to 1.
fn through_gas(p: vec3f, s: vec2f) -> f32 {
  let uv = clamp(s * vec2f(0.5, -0.5) + 0.5, vec2f(0.0), vec2f(1.0));
  let seen = textureSampleLevel(gas_light, smooth_, uv, 0.0).w;
  if (seen > 0.999) { return 1.0; }
  // marks are not mixed, because a line of sight that misses the gas has none
  let marks = textureLoad(gas_marks, vec2u(uv * vec2f(textureDimensions(gas_marks)) * 0.9999), 0);
  return left_at(seen, marks, along_ray(to_room(p)));
}
/// The light of the gas at a spot of the screen.
fn light_of_gas(s: vec2f) -> vec3f {
  return textureSampleLevel(gas_light, smooth_, clamp(s * vec2f(0.5, -0.5) + 0.5, vec2f(0.0), vec2f(1.0)), 0.0).rgb;
}
/// The light that a stroke is drawn with: its own, or that of the gas that it lies in.
fn light_of(way: Way, s: vec2f) -> vec3f {
  return select(light_of_gas(s), way.light, grey(way.light) > 0.0);
}
`]],ro=(e,t,n)=>{let r=`const SHEET = vec2f(${n.map(e=>e.toFixed(1)).join(`, `)});
${di}`,i=(n,i,a)=>V([...eo(e),[`the form ${e.id}`,t.shader],...a?no:[],[`the engine: sheet`,r],[`the engine: ${n}`,i]]);return{next:i(`sheet-next`,mi,!1),grow:i(`sheet-grow`,pi,!1),pick:i(`sheet-pick`,hi,!0),draw:i(`sheet-draw`,fi,!0)}},io=(e,t)=>{let n=e.pictures[t.fills],r=da(n)===`solid`;return V([...eo(e,t.fills),[`the engine`,`override LAP: u32 = 0u;
var<private> lap: u32;`],[`the form ${e.id}`,t.shader],[`the engine`,`@group(3) @binding(0) var filled: texture_storage_${r?`3d`:`2d`}<${n.format}, write>;
@compute @workgroup_size(8, 8) fn filling(@builtin(global_invocation_id) id: vec3u) {
  begin();
  lap = LAP;
  textureStore(filled, id${r?``:`.xy`}, fill(id));
}`]])},ao=(e,t,n)=>{let{within:r}=t,i=`box`in r,a=i?`vec3f(${r.box.join(`, `)})`:`${r.ball}`,o=i?2*Math.max(...r.box):2*r.ball;return V([...eo(e),[`the form ${e.id}`,t.shader],[`the engine: sight`,gi],[`the engine`,[`const SHARE = ${n.toFixed(1)};`,`override STRETCHED = 1.0;`,`fn through_all(p: vec3f, toward: vec3f) -> vec2f { return through_${i?`box`:`ball`}(p, toward, ${a}); }`,ma(t.shader,`stride`)?``:`fn stride(at: vec3f, toward: vec3f) -> f32 { return ${(o/64).toPrecision(6)}; }`].join(`
`)],[`the engine: gas`,ei]])},oo=(e,t,n)=>V([[`the contract`,B],[`the engine: room`,z],[`the engine: layers`,ii],[`the engine: pen`,li],[`its size`,((e,t)=>Object.entries(e).map(([e,n])=>`const ${e} = ${t.includes(e)?Math.round(n):n.toPrecision(12)};`).join(`
`))(e,[`RIM`,`SPARE`,`RULED`])],[`the engine: ${t}`,n]]),so=e=>new oa(gr,z,e?ca(e):`struct State { nothing_: f32, }`,ta,ci,_r,oi),co=[`rgba8unorm-srgb`,`rg16float`,`rgba8unorm`,`r32uint`],lo=`depth32float`,uo=[`rgba8unorm-srgb`,`rg16float`,`r32uint`,`r32float`,`rg8unorm`,`rgba16uint`],fo=`depth16unorm`,H=async(e,t)=>{let n=e.createShaderModule({code:t.code}),r=((e,t)=>t.messages.filter(e=>e.type===`error`).map(t=>{let n=e.parts.findLast(e=>e.from<=t.lineNum)??e.parts[0],r=e.code.split(`
`)[t.lineNum-1]?.trim()??``;return`${n.name}, line ${t.lineNum-n.from+1}: ${t.message}
    ${r}`}))(t,await n.getCompilationInfo());if(r.length)throw Error(r.join(`
`));return n},po=`rgba16float`,mo=async({tray:{device:e,room:t,thing:n,solids:r},form:i,own:a},o,s=1)=>{let c=await H(e,ao(i,o,4)),l=await e.createRenderPipelineAsync({layout:e.createPipelineLayout({bindGroupLayouts:[t,n,a,r]}),vertex:{module:c,entryPoint:`whole`},fragment:{module:c,entryPoint:`gas`,constants:{STRETCHED:1/s},targets:[{format:po},{format:po}]}});return{bytes:0,gas:!0,draw:(e,t)=>{t===`gas`&&(e.setPipeline(l),e.draw(3))}}},ho=class{#e;size;reals;wholes;#t=0;#n;constructor(e,t,n=64){this.#e=e,this.size=t/4,this.reals=new Float32Array(this.size*n),this.wholes=new Int32Array(this.reals.buffer)}clear(){this.#t=0}add(e){let t=this.#t;if(this.#t+=e,this.#t*this.size>this.reals.length){let e=new Float32Array(this.#t*this.size*2);e.set(this.reals),this.reals=e,this.wholes=new Int32Array(e.buffer)}return t}send(){return(!this.#n||this.#n.size<this.reals.byteLength)&&(this.#n?.destroy(),this.#n=this.#e.createBuffer({size:this.reals.byteLength,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST})),this.#t&&this.#e.queue.writeBuffer(this.#n,0,this.reals.buffer,0,this.#t*this.size*4),this.#n}},go=(e,t)=>[e[0]+t[0],e[1]+t[1],e[2]+t[2]],_o=(e,t)=>[e[0]-t[0],e[1]-t[1],e[2]-t[2]],U=(e,t)=>[e[0]*t,e[1]*t,e[2]*t],W=(e,t)=>e[0]*t[0]+e[1]*t[1]+e[2]*t[2],G=(e,t)=>[e[1]*t[2]-e[2]*t[1],e[2]*t[0]-e[0]*t[2],e[0]*t[1]-e[1]*t[0]],K=e=>Math.hypot(e[0],e[1],e[2]),q=e=>U(e,1/(K(e)||1)),es=(e,t,n)=>e+(t-e)*n,ts=(e,t,n)=>[es(e[0],t[0],n),es(e[1],t[1],n),es(e[2],t[2],n)],ns=(e,t,n)=>Math.min(n,Math.max(t,e)),rs=(e,t,n)=>{let r=ns((n-e)/(t-e),0,1);return r*r*(3-2*r)},is=[[1,0,0],[0,1,0],[0,0,1]],as=(e,t)=>[e[0][0]*t[0]+e[1][0]*t[1]+e[2][0]*t[2],e[0][1]*t[0]+e[1][1]*t[1]+e[2][1]*t[2],e[0][2]*t[0]+e[1][2]*t[1]+e[2][2]*t[2]],os=(e,t)=>[W(e[0],t),W(e[1],t),W(e[2],t)],ss=(e,t)=>[as(e,t[0]),as(e,t[1]),as(e,t[2])],cs=e=>{let t=(e-Math.floor(e))*2*Math.PI,[n,r]=[Math.cos(t),Math.sin(t)];return[[n,r,0],[-r,n,0],[0,0,1]]},ls=e=>{let[t,n]=[Math.cos(e),Math.sin(e)];return[[1,0,0],[0,t,n],[0,-n,t]]},us=([e,t,n,r])=>[[1-2*(t*t+n*n),2*(e*t+n*r),2*(e*n-t*r)],[2*(e*t-n*r),1-2*(e*e+n*n),2*(t*n+e*r)],[2*(e*n+t*r),2*(t*n-e*r),1-2*(e*e+t*t)]],ds=(e,t,n)=>{if(n<=0)return e;if(n>=1)return t;let r=q(ts(e[2],t[2],n)),i=ts(e[1],t[1],n),a=q(_o(i,U(r,W(i,r))));return[G(a,r),a,r]},fs={at:[0,0,0],axes:is,by:1},ps=(e,t)=>go(e.at,U(as(e.axes,t),e.by)),ms=(e,t)=>({at:ps(e,t.at),axes:ss(e.axes,t.axes),by:e.by*t.by}),hs=e=>({at:U(os(e.axes,e.at),-1/e.by),axes:(e=>[[e[0][0],e[1][0],e[2][0]],[e[0][1],e[1][1],e[2][1]],[e[0][2],e[1][2],e[2][2]]])(e.axes),by:1/e.by}),gs=[-1,-1/3,1/3,1],_s=[[-1,1,9,-9],[9,-27,-9,27],[9,27,-9,-27],[-1,-1,9,9]].map(e=>e.map(e=>e/16)),ec=88,tc=class e{cell;name;over;spots=new Float64Array(72);cubic=new Float32Array(80);#e;#t;constructor(e,t,n){this.cell=e,this.name=ue(e),this.over=n,this.#e=t;let r=this.#n(.5,.5);for(let e=0;e<9;e++)this.spots.set(this.#n(e%3/2,Math.floor(e/3)/2,r[6]),e*8);let i=new Float64Array(80);for(let[e,t]of gs.entries())for(let[n,a]of gs.entries()){let o=this.#n((a+1)/2,(t+1)/2,r[6]);for(let t=0;t<4;t++)for(let a=0;a<4;a++){let s=_s[n][a]*_s[e][t];for(let e=0;e<4;e++)i[(t*4+a)*4+e]+=s*(o[3+e]-r[3+e]);i[64+t*4+a]+=s*(o[7]-r[7])}}this.cubic.set(i)}#n(e,t,n){let r=ae(this.cell,e,t),[i,a]=[Math.atan2(r[1],r[0])/dt,Math.atan2(r[2],Math.hypot(r[0],r[1]))/dt],[o,s]=ct(i,ns(a,-88,ec)),c=n===void 0?0:Math.round(n-o);return[...r,...ft(r,this.#e),o+c,s]}get kids(){return this.#t??=le(this.cell).map(t=>new e(t,this.#e,this)),this.#t}forget(){this.#t=void 0}at(e,t){let[n,r]=[e*2-1,t*2-1],i=[0,0,0,0,0];for(let e=0;e<4;e++)for(let t=0;t<4;t++){let a=n**t*r**e;for(let n=0;n<4;n++)i[n]+=a*this.cubic[(e*4+t)*4+n];i[4]+=a*this.cubic[64+e*4+t]}return i}},nc=e=>({x:[e.right[0]*e.wide,e.right[1]*e.wide,e.right[2]*e.wide,0],y:[e.up[0]*e.high,e.up[1]*e.high,e.up[2]*e.high,0],toward:e.toward,near:e.near,least:.05}),rc=class{lies;rows;wide;own;true_;constructor(e){this.lies=e;let{at:t,axes:n,by:r}=e.globe,i=e=>[n[0][e]*r,n[1][e]*r,n[2][e]*r,t[e]];this.rows=[i(0),i(1),i(2)];let{globe:a,pose:o}=e.room;this.wide=a?a.wide/o.by:0,this.own=a?.plan??[0,0],this.true_=Math.cos((a?.at[1]??0)*Math.PI/180)}ball({spots:e},t,n){let r=t*8+3;for(let[t,i]of this.rows.entries())n[t]=i[0]*e[r]+i[1]*e[r+1]+i[2]*e[r+2]+i[3]}page({spots:e},t,n){let r=t*8+6,i=e[38]-this.own[0];n[0]=(e[r]-this.own[0]-Math.round(i))*this.wide,n[1]=(this.own[1]-e[r+1])*this.wide}},ic=(e,t)=>de(e)*t/256,ac=24,[oc,sc]=[new Float64Array(3),new Float64Array(3)],cc=(e,t,n,r,i,a=()=>void 0)=>{let{room:o,globe:s,flat:c,radius:l}=e.lies,{x:u,y:d,toward:f,near:p,least:m}=t,[h,g]=[Math.min(i[0],0),Math.max(i[1],0)],_=o.pose.by,v,y;if(c>0){let{at:e}=o.globe,[t,n]=[e[0]*Math.PI/180,e[1]*Math.PI/180];v=[Math.cos(n)*Math.cos(t),Math.cos(n)*Math.sin(t),Math.sin(n)],y=(4*_+8*(g-h))/l}else{let e=p>0?1/p:1e6,t=[0,1,2].map(t=>-f[t]*e-s.at[t]),n=K(t);v=[0,1,2].map(e=>W(s.axes[e],t)/n),y=Math.acos(Math.min(1,l*s.by/Math.max(n,1e-30)))+Math.acos(l/(l+g))}let b=Array.from({length:25},(e,t)=>Math.cos(Math.min(Math.PI,y+de(t)*.45))),x=0,S=0,C=(t,[r,i])=>{let{spots:a,cell:{level:h}}=t,g=-1;for(let e=0;e<9;e++){let t=e*8;g=Math.max(g,a[t]*v[0]+a[t+1]*v[1]+a[t+2]*v[2])}if(g<b[h])return!1;let y=de(h),C=p*y*l*s.by*.35;lc.fill(1/0),uc.fill(-1/0),x=1/0,S=1e3;for(let s=0;s<9;s++){let l=s*8,[h,g,v]=[a[l],a[l+1],a[l+2]],[y,b,w,T,E,D]=[0,0,0,0,0,0];if(c<1){e.ball(t,s,oc),[y,b,w]=[oc[0],oc[1],oc[2]];let[n,r,i]=e.rows;T=n[0]*h+n[1]*g+n[2]*v,E=r[0]*h+r[1]*g+r[2]*v,D=i[0]*h+i[1]*g+i[2]*v}if(c>0){e.page(t,s,sc);let n=e.true_/Math.max(Math.hypot(h,g),.03)/_;y+=(sc[0]-y)*c,b+=(sc[1]-b)*c,w+=(-o.globe.at[2]/_-w)*c,T-=T*c,E-=E*c,D+=(n-D)*c}let[O,k,A]=[y*p+f[0],b*p+f[1],w*p+f[2]],j=-(T*O+E*k+D*A)/(Math.hypot(T,E,D)*Math.hypot(O,k,A)),M=1+p*(y*f[0]+b*f[1]+w*f[2])-C;M<1e-4?x=0:j>0&&(x=Math.min(x,n*_*M*Math.max(j,m)**-.75));for(let e=0;e<2;e++){let t=e?i:r,[n,a,o]=[y+T*t,b+E*t,w+D*t],c=1+p*(n*f[0]+a*f[1]+o*f[2]),l=n*u[0]+a*u[1]+o*u[2]+u[3],m=n*d[0]+a*d[1]+o*d[2]+d[3];for(let e=0;e<5;e++){let t=e===0?c+l:e===1?c-l:e===2?c+m:e===3?c-m:c;t<lc[e]&&(lc[e]=t),t>uc[e]&&(uc[e]=t)}s===4&&c>.001&&(S=Math.min(S,Math.hypot(l,m)/c))}}if(x===1/0&&(x=n*_*m**-.75),h<2)return!0;for(let e=0;e<5;e++)if(uc[e]+(uc[e]-lc[e])*y*.15<0)return!1;return!0},w=[],T=r.map(e=>[e,i]);for(;T.length;){let e=w.length+T.length>dc,t=[];for(let[n,r]of T){let i=a(n)??r;if(!C(n,i))continue;let{level:o}=n.cell;if(o>=2&&(e||ic(o,l)<=x*Math.SQRT2)||o>=ac)w.push({patch:n,step:x,off:S});else for(let e of n.kids)t.push([e,i])}T=t}return w.sort((e,t)=>e.off-t.off)},[lc,uc]=[new Float64Array(5),new Float64Array(5)],dc=1024,fc=8,pc=30,mc=.35,hc=16384,gc=class{came=()=>void 0;version=0;missed=0;#e;bands;#t;#n;#r=new Map;#i=[];#a;#o=0;#s=0;#c=0;#l=[];#u=[];#d=0;#f=!1;constructor(e,t,n=1024,r=()=>performance.now()/1e3){this.#e=e,this.bands=t,this.#t=n,this.#n=r,this.#a=this.#p(16)}get texture(){return this.#a}get bytes(){return 134162*this.#o*this.bands}get coming(){return this.#l.length>0||this.#d>0||this.#f}#p(e){let t=Math.ceil(e/16)*this.bands,n=[1036,1036],{TEXTURE_BINDING:r,COPY_DST:i,COPY_SRC:a}=GPUTextureUsage,o=this.#e.createTexture({size:[...n,t],format:`r16sint`,usage:r|i|a});if(this.#o){let e=this.#e.createCommandEncoder(),t=this.#a;e.copyTextureToTexture({texture:t},{texture:o},[...n,t.depthOrArrayLayers]),this.#e.queue.submit([e.finish()]),t.destroy()}for(let t=e-1;t>=this.#o;t--)this.#i.push(t);return this.#o=e,this.version++,o}begin(){this.#s++,this.#c=this.#n(),this.#l=[],this.#f=!1}#m(e){let t=this.#r.get(e.id);return t||(t={map:e,held:new Map,known:new Map,ranges:new Map},this.#r.set(e.id,t)),t}#h(e,t){let n=e.known.get(t),{over:r}=t;if(n||!r)return n;let i=this.#h(e,r);if(i?.state===`known`&&i.tile!==r)return e.known.set(t,i),i}best(e,t){let n=this.#m(e),r=this.#h(n,t);if(r?.state===`known`){if(!r.tile)return;let e=n.held.get(r.tile);if(e)return e.used=this.#s,e}this.missed++,r?.state===`coming`?r.used=this.#s:(r?.state!==`failed`||r.until<=this.#c)&&this.#l.push({patch:t,source:n});for(let e=t.over;e;e=e.over){let t=n.held.get(e);if(t)return t.used=this.#s,t}}fresh({since:e}){let t=(this.#c-e)/mc;return t>=1?1:(this.#f=!0,Math.max(0,t))}range(e,t){return this.#m(e).ranges.get(t)}fetch(){for(let{known:e}of this.#r.values()){if(this.#d)for(let[t,n]of e)n.state!==`coming`||this.#s-n.used<=pc||(e.delete(t),n.stop.abort());if(e.size>hc)for(let[t,n]of[...e].slice(0,hc/2))n.state!==`coming`&&e.delete(t)}this.#u=this.#l.toSorted((e,t)=>t.patch.cell.level-e.patch.cell.level).reverse(),this.#g()}#g(){for(;this.#d<fc&&this.#u.length;){let{source:e,patch:t}=this.#u.pop(),n=this.#h(e,t);n?.state!==`coming`&&(n?.state!==`known`||n.tile&&!e.held.has(n.tile))&&(this.#d++,this.#_(e,t).finally(()=>{this.#d--,this.#g(),this.came()}))}}async#_({map:e,held:t,known:n,ranges:r},i){let a=new AbortController,o={state:`coming`,stop:a,used:this.#s};n.set(i,o);try{let s=await e.find(i.cell,a.signal),c;if(s)for(c=i;c&&c.cell.level>s.cell.level;)c=c.over;if(s&&c&&(r.set(c,s.range),!t.has(c))){let n=await s.load(a.signal);!a.signal.aborted&&!t.has(c)&&this.#v(this.#m(e),c,n)}n.get(i)===o&&n.set(i,{state:`known`,tile:c})}catch(t){if(a.signal.aborted)return;console.warn(`The tile ${i.name} of ${e.id} did not come. ${t.message}`),n.set(i,{state:`failed`,until:this.#n()+10})}}#v(e,t,{layers:n,middle:r,step:i}){let a=this.#i.pop();if(a===void 0){let e=this.#y();this.#o<this.#t&&(!e||e.used>=this.#s-1)?(this.#a=this.#p(Math.min(this.#o*2,this.#t)),a=this.#i.pop()):(e.source.held.delete(e.patch),a=e.slot)}let o={patch:t,source:e,slot:a,middle:r,step:i,since:this.#n(),used:this.#s},{x:s,y:c,layer:l}=_c(o,this.bands);for(let[e,t]of n.entries())this.#e.queue.writeTexture({texture:this.#a,origin:[s,c,l+e]},t,{bytesPerRow:518},[259,259]);e.held.set(t,o)}#y(){let e;for(let{held:t}of this.#r.values())for(let n of t.values())(!e||n.used<e.used)&&(e=n);return e}destroy(){this.#u=[];for(let{known:e}of this.#r.values())for(let t of e.values())t.state===`coming`&&t.stop.abort();this.#a.destroy()}},_c=({slot:e},t)=>({x:e%4*259,y:Math.floor(e/4)%4*259,layer:Math.floor(e/16)*t}),el=64,tl=4,nl=8,rl=1e10,il=[1,4,16],al=new WeakMap,ol=e=>{let t=al.get(e);if(t)return t;let n=il.map(t=>{let n=[-1,...Array.from({length:el/t+1},(e,n)=>n*t),65],r=(e,t)=>(n[t]+1)*67+n[e]+1,i=[];for(let e=0;e+1<n.length;e++)for(let t=0;t+1<n.length;t++){let[n,a,o,s]=[r(t,e),r(t+1,e),r(t+1,e+1),r(t,e+1)];i.push(n,a,o,n,o,s)}let a=e.createBuffer({size:i.length*2,usage:GPUBufferUsage.INDEX|GPUBufferUsage.COPY_DST});return e.queue.writeBuffer(a,0,Uint16Array.from(i)),{index:a,count:i.length}});return al.set(e,n),n},sl=async(e,t)=>{let{tray:n,form:r,lists:i}=e,{device:a,atlas:o}=n,s=fa(r),c=GPUShaderStage.VERTEX|GPUShaderStage.FRAGMENT,l=a.createBindGroupLayout({entries:[{binding:0,visibility:c,buffer:{type:`read-only-storage`}},{binding:1,visibility:c,buffer:{type:`read-only-storage`}},{binding:2,visibility:c,sampler:{type:`non-filtering`}},...s.map((e,t)=>({binding:3+t,visibility:c,texture:{sampleType:`sint`,viewDimension:`2d-array`}})),...i.map((e,t)=>({binding:3+s.length+t,visibility:c,buffer:{type:`read-only-storage`}}))]}),u=a.createPipelineLayout({bindGroupLayouts:[n.room,n.thing,l]}),d={topology:`triangle-list`,cullMode:`back`},f={format:lo,depthWriteEnabled:!0,depthCompare:`greater`},p=await H(a,ga(r,t.shader,0)),m=(e,t)=>a.createRenderPipelineAsync({layout:u,primitive:d,depthStencil:f,vertex:{module:p,entryPoint:`ground_corner`},fragment:{module:p,entryPoint:e,targets:t.map(e=>({format:e}))}}),h=async e=>a.createRenderPipelineAsync({layout:u,primitive:d,depthStencil:{...f,format:fo},vertex:{module:await H(a,ga(r,t.shader,e)),entryPoint:`ground_shade`}}),[g,_,v,y]=await Promise.all([m(`ground_seen`,co),m(`ground_kept`,uo),h(0),h(1)]),b={screen:g,plate:_,lamp:v,above:y},x=so(r),S=new ho(a,x.get(`Patch`).size),C=new ho(a,x.get(`Look`).size),w=ll(x,S,C,s),T=s.map(({bands:e})=>o.tiles(e)),E=a.createSampler(),D=t.follows&&s.findIndex(e=>e.of===r.maps?.[t.follows[0]]?.of),O,k=``;return{bytes:0,begin:()=>{S.clear(),C.clear()},see:({thing:{globe:e},room:n,pose:i,sight:a,pixel:c})=>{if(!e)throw Error(`${r.id} draws the ground of a globe, and nobody said of which.`);let{id:l,radii:u,when:d}=e,f=new rc({room:n,flat:n.globe&&n.in===l?n.flat:0,radius:u[0],globe:{...i,by:1/n.pose.by}}),p=s.map(({of:e})=>o.maps.at(l,e,d)),m=D===void 0?void 0:p[D],h=m&&(e=>{let n=m.maps.map(t=>t&&T[D].range(t,e));if(n.some(e=>!e))return;let{usual:i}=r.maps[t.follows[0]],a=[...n.flatMap(e=>[...e]),i],o=t.follows[1];return[Math.min(...a)-o,Math.max(...a)+o]}),g=cc(f,a,c,o.tops(u),t.between,h);if(!g.length)return;let _=S.add(g.length),v=s.map((e,t)=>({at:p[t],tiles:T[t]}));for(let[e,t]of g.entries())w(_+e,t,f,(u[0]/u[1])**2,v,a.shape);let y=Math.min(...g.map(e=>e.step)),b=Math.log2(y/ic(2,u[0]));return{first:_,count:g.length,net:b<1.5?0:b<3.5?1:2}},send:()=>{let[e,t]=[S.send(),C.send()],n=[...T.map(e=>e.version),e.size,t.size].join();if(O&&k===n)return;k=n;let r=T.map(e=>e.texture.createView({dimension:`2d-array`}));O=a.createBindGroup({layout:l,entries:[{buffer:e},{buffer:t},E,...r,...i.map(e=>({buffer:e}))].map((e,t)=>({binding:t,resource:e}))})},draw:(e,t,n)=>{let r=b[t];if(!r||!n)return;let i=ol(a)[n.net];e.setPipeline(r),e.setBindGroup(2,O),e.setIndexBuffer(i.index,`uint16`),e.drawIndexed(i.count,n.count,0,0,n.first)}}},cl={nearest:1,light:2},ll=(e,t,n,r)=>{let i=(t,n)=>e.get(t).fields.get(n).at/4,a=e=>i(`Patch`,e),o={middle:a(`middle`),grain:a(`grain`),metres:a(`metres`),fold:a(`fold`),at:a(`at`),flat:a(`flat_`),page:a(`page`),wide:a(`wide`),true:a(`true_`),round:a(`round_`),looks:a(`looks`),dates:a(`dates`)},s=e=>i(`Look`,e),c={whole:s(`whole`),part:s(`part`),scale:s(`scale`),step:s(`step`),layer:s(`layer`),fresh:s(`fresh`),middle:s(`middle`)},l=new Float64Array(3),u=(e,t,{cell:r},i,a)=>{let o=e*n.size,{reals:s,wholes:l}=n;if(!t){s.fill(0,o,o+n.size),l[o+c.layer]=-1;return}let u=t.patch.cell,d=2**(r.level-u.level),[f,p]=[(r.x-u.x*d)/d*256,(r.y-u.y*d)/d*256],[m,h]=[Math.floor(f),Math.floor(p)],g=_c(t,i.bands);l[o+c.whole]=g.x+1+m,l[o+c.whole+1]=g.y+1+h,s[o+c.part]=f-m,s[o+c.part+1]=p-h,s[o+c.scale]=256/d,s[o+c.step]=t.step,l[o+c.layer]=g.layer|a<<16,s[o+c.fresh]=i.fresh(t);for(let e=0;e<4;e++)s[o+c.middle+e]=t.middle[e]??0};return(...[e,{patch:i,step:a},s,c,d,f])=>{let p=n.add(r.length*nl),m=ic(i.cell.level,s.lies.radius),h=f?Math.max(a,m)*256/el:a,g=ns(Math.ceil(Math.log2(h/m)-.5),0,3),_=[i];for(let e=1;e<tl;e++)_.push(_[e-1].over??_[e-1]);let v=!1;for(let[e,{at:t,tiles:n}]of d.entries())for(let r=0;r<2;r++){let a=r&&t?.maps[0]&&!t.share?void 0:t?.maps[r],o=a?.mean?cl[a.mean]:0,s=n.missed,c;for(let t=3;t>=0;t--)a&&t>=g&&(c=n.best(a,_[t])),u(p+e*nl+r*tl+t,c,i,n,o);v||=n.missed>s}let y=e*t.size,{reals:b,wholes:x}=t;b.set(i.cubic,y);for(let e=0;e<3;e++){let t=i.spots[35+e];b[y+o.middle+e]=t,b[y+o.metres+e]=t-Math.floor(t/ul)*ul}b[y+o.grain]=m,b[y+o.fold]=2*a+m*(v?32:1),s.ball(i,4,l),b.set(l,y+o.at),s.page(i,4,l),b[y+o.page]=l[0],b[y+o.page+1]=l[1],b[y+o.flat]=s.lies.flat,b[y+o.wide]=s.wide,b[y+o.true]=s.true_,b[y+o.round]=c,x[y+o.looks]=p;for(let[e,{at:t}]of d.entries()){b[y+o.dates+e*4]=t?.share??0,b[y+o.dates+e*4+1]=Math.min(t?.left??0,rl);let n=t&&!t.maps[0];b[y+o.dates+e*4+2]=n?rl:Math.min(t?.passed??0,rl),b[y+o.dates+e*4+3]=+!!n}}},ul=8192,dl=`rgb10a2unorm`,fl=async({tray:{device:e,room:t,thing:n,seen:r},form:i,own:a},o)=>{let s=o.draw===`strokes`&&`kept`in o.on?o.on:void 0,c=o.draw===`lines`?o.pieces:s?.pieces??16,l=o.draw===`sparks`,u=await H(e,V([...eo(i),[`the form ${i.id}`,o.shader],...no,[`the engine`,`const PIECES = ${c}u;`],[`the engine: ${o.draw}`,_a[o.draw]]])),d=await e.createRenderPipelineAsync({layout:e.createPipelineLayout({bindGroupLayouts:[t,n,a,r]}),vertex:{module:u,entryPoint:`vs`},fragment:{module:u,entryPoint:`fs`,targets:[{format:dl,blend:{color:{srcFactor:`one`,dstFactor:l?`one-minus-src-alpha`:`one-minus-src`},alpha:{srcFactor:l?`one`:`zero`,dstFactor:`one`}}}]},primitive:{topology:`triangle-strip`},depthStencil:{format:lo,depthWriteEnabled:!1,depthCompare:`greater`}}),f=s?s.kept:o.count;return{bytes:0,over:!0,draw:(e,t)=>{t===`over`&&(e.setPipeline(d),e.draw(l?4:2*c+2,f))}}},pl=(e,t)=>{let n=e.file??t?.[e.from??``];if(!n)throw Error(`The record does not say which file holds ${e.from}.`);return n},ml=({device:e},t,n,r)=>Promise.all(Object.entries(t.pictures??{}).map(async([i,a])=>{if(a.keys)throw Error(`The engine cannot blend the picture ${i} between dates yet.`);if(!a.size)throw Error(`The picture ${i} does not say how large it is.`);let o=da(a),[s,c,l=1]=a.size,u=`step`in a,{TEXTURE_BINDING:d,COPY_DST:f,STORAGE_BINDING:p}=GPUTextureUsage,m=()=>e.createTexture({label:i,size:[s,c,l],format:a.format,dimension:o===`solid`?`3d`:`2d`,usage:d|(u?p:f)}),h=(t.steps?.find(e=>e.fills===i)?.rounds??1)>1?[m(),m()]:[m()];if(!u){let t=await n(pl(a,r)),i={bytesPerRow:t.byteLength/c/l,rowsPerImage:c};e.queue.writeTexture({texture:h[0]},t,i,[s,c,l])}return{name:i,all:h,view:{dimension:ua[o].view}}})),hl=8192,gl=65536,_l=14,eu=49,tu=async({tray:{device:e,room:t,thing:n},form:r,own:i},a,o)=>{let{VERTEX:s,COMPUTE:c}=GPUShaderStage,{STORAGE:l,COPY_DST:u,INDIRECT:d}=GPUBufferUsage,f=(t,n,r=0)=>e.createBuffer({label:t,size:n,usage:l|u|r}),p=f(`clocks`,784),m=f(`tiles`,hl*16),h=f(`chosen tiles`,hl*16),g=f(`heads`,32),_=f(`goes`,48,d),v=f(`strokes`,gl*48),y=[0,1].map(e=>({binding:e,visibility:c|s,texture:{}})),b=(e,t,...n)=>n.map((n,r)=>({binding:e+r,visibility:t,buffer:{type:n===`read`?`read-only-storage`:`storage`}})),x={next:e.createBindGroupLayout({entries:b(0,c,`write`,`write`)}),grow:e.createBindGroupLayout({entries:b(0,c,`write`,`write`,`write`)}),pick:e.createBindGroupLayout({entries:[...y,...b(2,c,`read`,`write`,`write`,`read`)]}),draw:e.createBindGroupLayout({entries:[...y,...b(2,s,`read`)]})},S=(t,...n)=>e.createBindGroup({layout:t,entries:n.map((e,t)=>({binding:t,resource:e instanceof GPUBuffer?{buffer:e}:e}))}),C=r=>e.createPipelineLayout({bindGroupLayouts:[t,n,i,r]}),w=ro(r,a,o),T=async t=>e.createComputePipelineAsync({layout:C(x[t]),compute:{module:await H(e,w[t])}}),E=await H(e,w.draw),[D,O,k,A]=await Promise.all([T(`next`),T(`grow`),T(`pick`),e.createRenderPipelineAsync({layout:C(x.draw),vertex:{module:E,entryPoint:`vs`},fragment:{module:E,entryPoint:`fs`,targets:[{format:dl,blend:{color:{srcFactor:`one`,dstFactor:`one-minus-src`},alpha:{srcFactor:`zero`,dstFactor:`one`}}}]},primitive:{topology:`triangle-strip`},depthStencil:{format:lo,depthWriteEnabled:!1,depthCompare:`greater`}})]),[j,M]=[S(x.next,g,_),S(x.grow,g,m,h)],N,[P,ee]=[Math.ceil(o[0]/16),Math.ceil(o[1]/4)],F=new Uint32Array(P*ee*4);for(let e=0;e<P*ee;e++)F.set([0,e%P,Math.floor(e/P),0],e*4);let te=new Uint32Array([0,P*ee,0,0,0,0,0,0]);return{bytes:[p,m,h,g,_,v].reduce((e,t)=>e+t.size,0),over:!0,ready({encoder:t,now:n,timer:r,bind:i,seen:a}){if(!a)return;N?.seen!==a&&(N={seen:a,pick:S(x.pick,a.light,a.marks,h,g,v,p),draw:S(x.draw,a.light,a.marks,v)}),e.queue.writeBuffer(p,0,nu(n.when,n.pace)),e.queue.writeBuffer(m,0,F),e.queue.writeBuffer(g,0,te);let o=t.beginComputePass(r.pass(`choosing strokes`));i(o);let s=()=>{o.setPipeline(D),o.setBindGroup(3,j),o.dispatchWorkgroups(1)};for(let e=0;e<_l;e++)s(),o.setPipeline(O),o.setBindGroup(3,M),o.dispatchWorkgroupsIndirect(_,0);s(),o.setPipeline(k),o.setBindGroup(3,N.pick),o.dispatchWorkgroupsIndirect(_,16),s(),o.end()},draw(e,t){t===`over`&&N&&(e.setPipeline(A),e.setBindGroup(3,N.draw),e.drawIndirect(_,32),e.setBindGroup(3,N.seen.set))}}},nu=(e,t)=>{let n=new Float32Array(196);for(let r=0;r<eu;r++){let i=2**(r-24)*(d/86400),a=Math.floor(e.day/i)+0,o=(e.day-a*i+e.second/86400)/i,s=Math.log2(2**(r-24)/Math.max(Math.abs(t),1e-12)),c=t?Math.min(1,Math.max(0,.5-s)):0;n.set([o%1,((a+Math.floor(o))%65536+65536)%65536,c,0],r*4)}return n},ru=e=>{let[t,n]=[Math.max(2,e),Math.max(3,e*2)],r=[],i=[],a=[];for(let e=0;e<=t;e++)for(let o=0;o<=n;o++){let[s,c]=[o/n*2*Math.PI,e/t*Math.PI];if(r.push(Math.sin(c)*Math.cos(s),Math.sin(c)*Math.sin(s),Math.cos(c)),i.push(o/n,e/t),o===n||e===t)continue;let l=e*(n+1)+o;e>0&&a.push(l,l+n+1,l+1),e<t-1&&a.push(l+1,l+n+1,l+n+2)}let o=Float32Array.from(r);return{at:o,normal:o,uv:Float32Array.from(i),faces:Uint32Array.from(a)}},iu=(e,t)=>{let n=[],r=[],i=[],a=[];for(let o=0;o<=t;o++)for(let s=0;s<=e;s++){if(n.push(s/e,o/t,0),r.push(0,0,1),i.push(s/e,o/t),s===e||o===t)continue;let c=o*(e+1)+s;a.push(c,c+1,c+e+2,c,c+e+2,c+e+1)}return{at:Float32Array.from(n),normal:Float32Array.from(r),uv:Float32Array.from(i),faces:Uint32Array.from(a)}},au=({at:e,normal:t,uv:n,colour:r,faces:i})=>({at:e,index:e.length/3<=65535?Uint16Array.from(i):i,...t&&{normal:lu(t)},...n&&{uv:n},...r&&{colour:r}}),ou=async(e,t,n)=>{if(`ball`in e)return au(ru(e.ball));if(`sheet`in e)return au(iu(...e.sheet));if(`make`in e)return au(e.make(t));if(`corners`in e)return e;if(`mesh`in e&&`file`in e.mesh)return rt(await n(e.mesh.file)).grades[0];throw Error(`The engine cannot draw this shape yet: ${Object.keys(e)[0]}.`)},su=async(e,t,n,r)=>{let i=await ou(t,n,r);if(`corners`in i&&!(`at`in i))return{count:i.corners,bytes:0,layout:cu({}),destroy:()=>void 0};let a=[],o=(t,n)=>{let r=e.createBuffer({size:Math.ceil(t.byteLength/4)*4,usage:n|GPUBufferUsage.COPY_DST,mappedAtCreation:!0});return new Uint8Array(r.getMappedRange()).set(new Uint8Array(t.buffer,t.byteOffset,t.byteLength)),r.unmap(),a.push(r),r},{at:s,normal:c,uv:l,colour:u,index:d}=i,{VERTEX:f,INDEX:p}=GPUBufferUsage;return{at:o(s,f),...c&&{normal:o(c,f)},...l&&{uv:o(l,f)},...u&&{colour:o(u,f)},index:o(d,p),count:d.length,wide:d instanceof Uint32Array,layout:cu(i),bytes:a.reduce((e,t)=>e+t.size,0),destroy:()=>{for(let e of a)e.destroy()}}},cu=({at:e,normal:t,uv:n,colour:r})=>{let i=t instanceof Int8Array;return[[`float32x3`,12,e],[i?`snorm8x4`:`snorm16x4`,i?4:8,t],[`float32x2`,8,n],[`unorm8x4`,4,r]].map(([e,t,n],r)=>({arrayStride:n?t:0,attributes:[{format:e,offset:0,shaderLocation:r}]}))},lu=e=>{let t=new Int16Array(e.length/3*4);for(let n=0;n<e.length/3;n++)for(let r=0;r<3;r++)t[n*4+r]=Math.round(e[n*3+r]*32767);return t},uu=new WeakMap,du=e=>{let t=uu.get(e);return t||(t=e.createBuffer({size:16,usage:GPUBufferUsage.VERTEX}),uu.set(e,t)),t},fu=async({tray:{device:e,finest:t},form:n,layout:r,files:i},a)=>{let[o,s]=await Promise.all([su(e,a.shape,t,i),typeof a.shadow==`object`?su(e,a.shadow,t,i):void 0]),c=s??o,l={topology:`triangle-list`,cullMode:a.cut?`none`:`back`},u={format:lo,depthWriteEnabled:!0,depthCompare:`greater`},d={...u,format:fo},f=a.cut??!1,p=await H(e,ha(n,a.shader,{cut:f,shade:0})),m=(t,n)=>e.createRenderPipelineAsync({layout:r,primitive:l,depthStencil:u,vertex:{module:p,entryPoint:`solid_corner`,buffers:o.layout},fragment:{module:p,entryPoint:t,targets:n.map(e=>({format:e}))}}),h=async t=>{if(a.shadow===!1)return;let i=await H(e,ha(n,a.shader,{cut:f,shade:t}));return e.createRenderPipelineAsync({layout:r,depthStencil:d,vertex:{module:i,entryPoint:`solid_shade`,buffers:c.layout},primitive:{topology:`triangle-list`,cullMode:`none`}})},[g,_,v,y]=await Promise.all([m(`solid_seen`,co),m(`solid_kept`,uo),h(0),h(1)]),b={screen:g,plate:_,lamp:v,above:y};return{bytes:o.bytes+(c===o?0:c.bytes),draw(t,n){let r=b[n];if(!r)return;t.setPipeline(r);let i=n===`screen`||n===`plate`?o:c,a=du(e),{at:s=a,normal:l=a,uv:u=a,colour:d=a}=i;for(let[e,n]of[s,l,u,d].entries())t.setVertexBuffer(e,n);i.index?(t.setIndexBuffer(i.index,i.wide?`uint32`:`uint16`),t.drawIndexed(i.count)):t.draw(i.count)}}},pu=class e{#e;#t;#n=``;constructor(e,t){this.#e=t,this.#t=(e.steps??[]).some(e=>/\bnow\./.test(e.shader))}static async make({tray:{device:t,room:n,thing:r},form:i,own:a},o,s){let c=await Promise.all((i.steps??[]).map(async e=>{let c=i.pictures?.[e.fills];if(!c)throw Error(`The engine can only fill pictures yet, and ${e.fills} is not one.`);if(e.when!==`state`)throw Error(`The engine cannot fill ${e.fills} ${e.when} yet.`);let l=da(c)===`solid`,[u,d,f=1]=c.size,p=l?`3d`:`2d`,m=t.createBindGroupLayout({entries:[{binding:0,visibility:GPUShaderStage.COMPUTE,storageTexture:{format:c.format,viewDimension:p}}]}),h=await H(t,io(i,e)),g=t.createPipelineLayout({bindGroupLayouts:[n,r,a,m]}),{all:_}=o.find(t=>t.name===e.fills),v=e.rounds??1,y=t.createTexture({size:[1,1,1],dimension:p,format:`rgba16float`,usage:GPUTextureUsage.TEXTURE_BINDING}),b=Array.from({length:v},async(n,r)=>{let i=_[(v-1-r)%_.length];return{pipe:await t.createComputePipelineAsync({layout:g,compute:{module:h,constants:{LAP:r}}}),own:s(e.fills,_.length>1?_[(v-r)%2]:y),into:t.createBindGroup({layout:m,entries:[{binding:0,resource:i.createView({dimension:p})}]}),size:[Math.ceil(u/8),Math.ceil(d/8),l?f:1]}});return{name:e.fills,rounds:await Promise.all(b)}}));return new e(i,c)}run({encoder:e,now:t,state:n,bind:r,timer:i}){let a=this.#t?[t.pace,t.shutter,t.beat,t.stands,t.across]:[],o=JSON.stringify([n,a]);if(o!==this.#n){this.#n=o;for(let{name:t,rounds:n}of this.#e){let a=e.beginComputePass(i.pass(t));r(a);for(let{pipe:e,own:t,into:r,size:i}of n)a.setPipeline(e),a.setBindGroup(2,t),a.setBindGroup(3,r),a.dispatchWorkgroups(...i);a.end()}}}},mu=(e,t)=>{switch(t.draw){case`solid`:return fu(e,t);case`ground`:return sl(e,t);case`lines`:case`sparks`:return fl(e,t);case`strokes`:return`kept`in t.on?fl(e,t):tu(e,t,t.on.sheet);case`volume`:return mo(e,t,e.finer)}throw Error(`${e.form.id} has a part that the engine cannot draw yet: ${t.draw}.`)},hu=class e{form;structs;size;bytes;#e;#t;#n;constructor(e,t,n,r,i){this.form=e,this.structs=so(e),this.size=this.structs.get(`Its`).size,this.#e=t,this.#t=n,this.#n=r,this.bytes=t.reduce((e,t)=>e+t.bytes,i)}static async make(t,n,r=_u,i={},a=1){let{device:o}=t,s=Object.keys(n.lists??{}),{VERTEX:c,FRAGMENT:l,COMPUTE:u}=GPUShaderStage,d=c|l|u,f=o.createBindGroupLayout({entries:[...s.map((e,t)=>({binding:t,visibility:d,buffer:{type:`read-only-storage`}})),...Object.values(n.pictures??{}).map((e,t)=>({binding:s.length+t,visibility:d,texture:{viewDimension:ua[da(e)].view}}))]}),p=0,[m,h]=await Promise.all([Promise.all(s.map(e=>gu(e,n.lists[e],r,i))),ml(t,n,r,i)]),g=m.map(e=>{let t=o.createBuffer({size:e.byteLength,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST});return o.queue.writeBuffer(t,0,e.buffer,e.byteOffset,e.byteLength),p+=e.byteLength,t}),_=(e,t)=>o.createBindGroup({layout:f,entries:[...g.map((e,t)=>({binding:t,resource:{buffer:e}})),...h.map(({name:n,all:r,view:i},a)=>({binding:s.length+a,resource:(n===e?t:r[0]).createView(i)}))]}),v={tray:t,form:n,files:r,own:f,finer:a,lists:g,layout:o.createPipelineLayout({bindGroupLayouts:[t.room,t.thing,f]})},[y,b]=await Promise.all([n.steps&&pu.make(v,h,_),Promise.all(n.parts.map(e=>mu(v,e)))]);if(b.filter(e=>e.gas).length>1)throw Error(`${n.id} has more than one volume.`);return new e(n,b,y,_(),p)}state(e,t,n,r){return this.form.state?.(e,{numbers:r,radius:n,record:t})??r}kept(e,t,n,r){let i=this.form.holds?.(e,{numbers:r,radius:n,record:t});if(!i){let i=this.state(e,t,n,r);return{state:i,key:JSON.stringify(i)}}let a=F((i[0]+i[1])/2);return{state:this.state({...e,when:a},t,n,r),key:i.join(),holds:i}}get ruled(){return this.form.parts.some(e=>/\.rule\b/.test(e.shader))}get glows(){return this.over||this.form.parts.some(e=>/\.glow\b/.test(e.shader))}get over(){return this.#e.some(e=>e.over)}get gas(){return this.#e.some(e=>e.gas)}begin(){for(let e of this.#e)e.begin?.()}see(e){return this.#e.some(e=>e.see)?this.#e.map(t=>t.see?.(e)):void 0}send(){for(let e of this.#e)e.send?.()}work(e){this.#t?.run(e)}ready(e){let t=t=>{e.bind(t),t.setBindGroup(2,this.#n)};for(let n of this.#e)n.ready?.({...e,bind:t})}draw(e,t,n){for(let[r,i]of this.#e.entries())e.setBindGroup(2,this.#n),i.draw(e,t,n?.[r])}},gu=async(e,t,n,r)=>{if(`make`in t)return t.make();if(`file`in t||`from`in t)return new Uint32Array(await n(pl(t,r)));throw Error(`The engine cannot fill the list ${e} yet.`)},_u=e=>Promise.reject(Error(`Nobody said where ${e} is.`)),ed=class e{#e;#t;#n;#r;#i;#a;#o;bytes=0;#s;#c;constructor(e,t,n){this.#e=e.device,this.#t=e,this.#n=t,this.#r=n;let r=this.#l([1,1,1],GPUTextureUsage.COPY_DST);for(let[e,t]of[new Uint16Array([0,0,0,15360]),new Uint16Array(4).fill(31571)].entries())this.#e.queue.writeTexture({texture:r[e]},t,{},[1,1]);this.#i=this.#u(r)}static async make(t){let{device:n,room:r,seen:i}=t,a={sampleType:`float`,viewDimension:`2d-array`},o=n.createBindGroupLayout({entries:[0,1].map(e=>({binding:e,visibility:GPUShaderStage.FRAGMENT,texture:a}))}),[s,c]=await Promise.all([H(n,V([[`the contract`,B],[`the engine`,`const MOST = 4u;`],[`the engine: room`,z],[`the engine: sight`,gi],[`the engine: mingle`,si]])),H(n,V([[`the contract`,B],[`the engine: room`,z],[`the engine: tone`,na],[`the engine`,to],[`the engine: wash`,ra]]))]),l=n.createBindGroupLayout({entries:[]});return new e(t,...await Promise.all([n.createRenderPipelineAsync({layout:n.createPipelineLayout({bindGroupLayouts:[r,o]}),vertex:{module:s,entryPoint:`whole`},fragment:{module:s,entryPoint:`mingle`,targets:[{format:po},{format:po}]}}),n.createRenderPipelineAsync({layout:n.createPipelineLayout({bindGroupLayouts:[r,l,l,i]}),vertex:{module:c,entryPoint:`whole`},fragment:{module:c,entryPoint:`wash`,targets:[{format:dl,blend:{color:{srcFactor:`one`,dstFactor:`src-alpha`},alpha:{srcFactor:`zero`,dstFactor:`one`}}}]}})]))}#l(e,t=0){let n=GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_SRC,r=()=>this.#e.createTexture({size:[...e],format:po,usage:n|t});return[r(),r()]}#u([e,t]){let[n,r]=[e,t].map(e=>e.createView({dimension:`2d`,arrayLayerCount:1}));return{light:n,marks:r,set:this.#e.createBindGroup({layout:this.#t.seen,entries:[{binding:0,resource:n},{binding:1,resource:r}]})}}get pictures(){return this.#o??this.#a}see({encoder:e,timer:t,room:n},[r,i],a,o){if(!o.length)return this.#i;let[s,c]=[Math.ceil(r/4),Math.ceil(i/4)],l=this.#a?.[0];if(l?.width!==s||l.height!==c||l.depthOrArrayLayers!==o.length){for(let e of[...this.#a??[],...this.#o??[]])e.destroy();let e=this.#l([s,c,o.length]),t=o.length>1?this.#l([s,c,1]):void 0;[this.#a,this.#o]=[e,t],this.bytes=s*c*(o.length+ +!!t)*16,t&&(this.#c=this.#e.createBindGroup({layout:this.#n.getBindGroupLayout(1),entries:e.map((e,t)=>({binding:t,resource:e.createView({dimension:`2d-array`})}))})),this.#s=this.#u(t??e)}let u=(n,r,i)=>e.beginRenderPass({...t.pass(n),colorAttachments:r.map(e=>({view:e.createView({dimension:`2d`,baseArrayLayer:i,arrayLayerCount:1}),loadOp:`clear`,storeOp:`store`}))}),d=this.#e.createBindGroup({layout:this.#t.solids,entries:[{binding:0,resource:a.createView()}]});for(let[e,t]of o.entries()){let r=u(`gas`,this.#a,e);n(r),r.setBindGroup(3,d),t(r),r.end()}if(this.#o){let e=u(`joining gas`,this.#o,0);e.setPipeline(this.#n),n(e),e.setBindGroup(1,this.#c),e.draw(3),e.end()}return this.#s}wash({encoder:e,timer:t,room:n},r,i){let a=e.beginRenderPass({...t.pass(`wash`),colorAttachments:[{view:r,loadOp:`load`,storeOp:`store`}]});a.setPipeline(this.#r),n(a),a.setBindGroup(1,this.#d()),a.setBindGroup(2,this.#d()),a.setBindGroup(3,i.set),a.draw(3),a.end()}#d(){return this.#e.createBindGroup({layout:this.#r.getBindGroupLayout(1),entries:[]})}},td=class{maps;came=()=>void 0;#e;#t=new Map;#n=new Map;constructor(e,t){this.#e=e,this.maps=t}tiles(e){let t=this.#t.get(e);return t||(t=new gc(this.#e,e),t.came=()=>this.came(),this.#t.set(e,t)),t}tops(e){let t=e.join(` `),n=this.#n.get(t);return n||(n=(e=>[0,1,2,3,4,5].map(t=>new tc({face:t,level:0,x:0,y:0},e)))(e),this.#n.set(t,n)),n}begin(){for(let e of this.#t.values())e.begin()}fetch(){for(let e of this.#t.values())e.fetch()}get coming(){return[...this.#t.values()].some(e=>e.coming)}get bytes(){return[...this.#t.values()].reduce((e,t)=>e+t.bytes,0)}destroy(){for(let e of this.#t.values())e.destroy()}},nd=2048,rd=e=>{if(`spots`in e)return e.spots;let{half:[t,n],low:r,high:i}=e;return[r,i].flatMap(e=>[-t,t].flatMap(t=>[-n,n].map(n=>[t,n,e])))},id=(e,t,n)=>{let{on:r=[0,0,0]}=t,i=rd(t),a=q(e),o=Math.hypot(a[0],a[1]),s=o<1e-6?[1,0,0]:[-a[1]/o,a[0]/o,0],c=[a[1]*s[2]-a[2]*s[1],a[2]*s[0]-a[0]*s[2],a[0]*s[1]-a[1]*s[0]],l=e=>{let t=i.map(t=>W(t,e));return[Math.min(...t),Math.max(...t)]},u=[s,c].map(e=>{let[t,i]=l(e),a=2**(Math.ceil(Math.log2((i-t)*1.05*n)*4)/4)/n,o=a/nd,s=W(r,e),c=s+Math.round(((t+i)/2-s)/o)*o;return{row:[...e.map(e=>e*2/a),-c*2/a],step:o}}),[d,f]=l(a),p=(f-d)*1.1+4*Math.max(u[0].step,u[1].step),m=[a[0]/p,a[1]/p,a[2]/p,.5-(f+d)/2/p],h=[u[0].row,u[1].row,m,[0,0,0,1]],[g,_]=u.map(({row:e})=>e);return{matrix:[0,1,2,3].flatMap(e=>h.map(t=>t[e])),dot:Math.max(u[0].step,u[1].step),sight:{x:g,y:_,toward:[-a[0],-a[1],-a[2]],near:0,least:.3,shape:!0}}},ad=[...Array(12).fill(0),2,2,0,1],od=7,sd=(e,t,n,r=0)=>{let{right:i,up:a,toward:o,near:s}=e,c=[];for(let l=0;l<49;l++){let[u,d]=[l%od,Math.floor(l/od)].map(e=>2*e/6-1),f=go(U(i,u/e.wide),U(a,d/e.high)),p=q(go(o,U(f,s))),m=_o(f,t),h=go(m,U(p,-W(m,p))),g=n*n-W(h,h),_=g>0?go(h,U(p,-Math.sqrt(g))):U(h,n/K(h));c.push(go(t,_),go(t,U(_,1+r/n)))}return c},cd=36*Math.PI/180,ld=e=>{let[t,n]=[e.turn*Math.PI/180,e.lift*Math.PI/180],[r,i]=[Math.sin(t),Math.cos(t)];return{right:[i,-r,0],up:[r*Math.sin(n),i*Math.sin(n),Math.cos(n)],toward:[r*Math.cos(n),i*Math.cos(n),-Math.sin(n)]}},ud=(e,t,n,r)=>{let i=t.kind===`globe`&&t.radii?t.radii:void 0,a=i?((e,t)=>rs(Math.log(at[0]),Math.log(at[1]),Math.log(e/t)))(e.across,i[0]):0,o=i?pt(e.at[0],e.at[1]):is,s=i?ft(o[2],i,e.at[2]):e.at,c=((e.turn-n.turn)%360+540)%360-180,l=n.turn+c*(1-a),u=ld({turn:i?l:90-l,lift:es(e.lift,n.lift,a)}),d=cd*(1-a)/2,f=2*Math.sin(d),p=2*Math.cos(d),[m,h]=r,[g,_]=m>h?[p*h/m,p]:[p,p*m/h];return{in:t.id,pose:{at:s,axes:o,by:e.across},flat:a,...u,near:f,wide:g,high:_,deep:fd(f,dd),...i&&{globe:{radii:i,at:e.at,plan:ct(e.at[0],e.at[1]),wide:ut(e.at[1],i[0])}}}},dd=12,fd=(e,t)=>{let n=e>0?Math.max(-t,-.9995/e):-t,r=1+e*n,i=e>.001?1/0:t;if(i===1/0)return[r,0];let a=r/(n-i);return[-a*i,a]},pd=e=>{let t=[[...U(e.right,e.wide),0],[...U(e.up,e.high),0],[...U(e.toward,e.deep[1]),e.deep[0]],[...U(e.toward,e.near),1]];return[0,1,2,3].flatMap(e=>t.map(t=>t[e]))},md=({level:e,i:t,j:n})=>`${e}/${t}/${n}`,hd=e=>Array.from({length:e},(t,n)=>{if(n===e-1)return[0,0];let[r,i]=[.5*Math.sqrt((n+1)/e),n*2.399963];return[r*Math.cos(i),r*Math.sin(i)]}),gd=[`rgba16float`,`rgba16float`,`rgba16float`,`r16float`],_d=(e,t)=>({DOTS:512,ROWS:e.rows,RIM:1,SPARE:5,NEAREST:ef,RULED:+!!t,SLANT:e.slant,LEAN:it(e.angle)}),ef=3.4,tf=class e{bytes;#e;#t;#n;#r;#i;#a;#o;constructor(e,t,n){let{RENDER_ATTACHMENT:r,TEXTURE_BINDING:i,COPY_SRC:a}=GPUTextureUsage,o=r|i|a,s=[524,t.rows+12],c=t=>e.createTexture({size:s,format:t,usage:o});this.#a=n,this.#e=uo.map(c),this.#t=c(lo),this.#n=c(`rgba8unorm`),this.#r=e.createTexture({size:s.map(e=>Math.ceil(e/4)),format:`r8unorm`,usage:o}),this.#i=[gd.map(c),gd.map(c)],this.bytes=s[0]*s[1]*84;let l=(t,n,r,...i)=>e.createBindGroup({layout:t.getBindGroupLayout(n),entries:i.map((e,t)=>({binding:r+t,resource:e.createView()}))});this.#o={raw:l(n.plate,1,0,...this.#e),pairs:l(n.crowd,2,0,this.#n),edges:l(n.add,2,0,this.#n,this.#r),sums:this.#i.map(e=>l(n.plate,2,2,...e))}}static async make(t,n,r,i){let{device:a}=t,o=(e,t=0)=>a.createBindGroupLayout({entries:e.map((e,n)=>({binding:n+t,visibility:GPUShaderStage.FRAGMENT,texture:{sampleType:e}}))}),s=o([`float`,`float`,`uint`,`unfilterable-float`,`float`,`uint`]),c=await H(a,(e=>oo(e,`plate`,ui))(_d(n,i))),l={srcFactor:`constant`,dstFactor:`one`,operation:`add`},u=(e,n,r,i)=>a.createRenderPipelineAsync({layout:a.createPipelineLayout({bindGroupLayouts:[t.room,s,...n?[n]:[]]}),vertex:{module:c,entryPoint:`whole`},fragment:{module:c,entryPoint:e,targets:r.map(e=>({format:e,...i&&{blend:i}}))}}),[d,f,p,m]=await Promise.all([u(`pairs`,void 0,[`rgba8unorm`]),u(`crowd`,o([`float`]),[`r8unorm`]),u(`add`,o([`float`,`float`]),gd,{color:l,alpha:l}),u(`plate`,o([`float`,`float`,`float`,`float`],2),r)]);return new e(a,n,{pairs:d,crowd:f,add:p,plate:m})}laying(e){return{colorAttachments:this.#e.map(e=>({view:e.createView(),loadOp:`clear`,storeOp:`store`})),depthStencilAttachment:{view:this.#t.createView(),depthClearValue:0,depthLoadOp:`clear`,depthStoreOp:`discard`},...e}}run(e,{sum:t,first:n,share:r},i,a,o){let s=(t,n,i,s=`clear`)=>{let c=e.beginRenderPass({...o(),colorAttachments:n.map(e=>({view:e,loadOp:s,storeOp:`store`}))});c.setPipeline(t),c.setBlendConstant([r,r,r,r]),a(c),c.setBindGroup(1,this.#o.raw),i&&c.setBindGroup(2,i),c.draw(3),c.end()},{pairs:c,crowd:l,add:u,plate:d}=this.#a;s(c,[this.#n.createView()]),s(l,[this.#r.createView()],this.#o.pairs),s(u,this.#i[t].map(e=>e.createView()),this.#o.edges,n?`clear`:`load`),i&&s(d,i,this.#o.sums[t])}destroy(){for(let e of[...this.#e,this.#t,this.#n,this.#r,...this.#i.flat()])e.destroy()}},nf=[`rgba8unorm-srgb`,`rg32uint`,`rgba8unorm`],rf=`rgba16uint`,af={kept:16,rule:8},of=class{room;bytes;formats;#e=new Map;#t;#n;#r;#i;#a=0;constructor(e,t,n,r){let{RENDER_ATTACHMENT:i,TEXTURE_BINDING:a,COPY_SRC:o}=GPUTextureUsage,s=i|a|o;this.room=n,this.#t=Array.from({length:n},(e,t)=>n-1-t),this.#i=r,this.formats=r?[...nf,rf]:nf,this.#n=nf.map(r=>e.createTexture({size:[...t,n],format:r,usage:s})),this.#r=e.createTexture({size:r?[...t,n]:[1,1,1],format:rf,usage:s}),this.bytes=t[0]*t[1]*n*(af.kept+(r?af.rule:0))}begin(){this.#a++}get(e){let t=this.#e.get(e);return t&&(t.used=this.#a),t}has(e){return this.#e.get(e.name)===e}put(e){let t=this.#t.pop()??this.#o();if(t===void 0)return;let n={name:e,layer:t,times:0,used:this.#a};return this.#e.set(e,n),n}#o(){let e;for(let t of this.#e.values())t.used<this.#a&&(!e||t.used<e.used)&&(e=t);return e&&this.#e.delete(e.name),e?.layer}into(e){let t={dimension:`2d`,baseArrayLayer:e,arrayLayerCount:1};return[...this.#n,...this.#i?[this.#r]:[]].map(e=>e.createView(t))}get views(){return[...this.#n,this.#r].map(e=>e.createView({dimension:`2d-array`}))}destroy(){for(let e of[...this.#n,this.#r])e.destroy()}},sf=1024,cf=.75,lf=5,uf={made:0,missing:0,soon:0,rough:0,differs:!1},df=class e{page;press;stack;#e;#t;#n;#r;#i;#a;#o;#s;constructor(...[e,{page:t,times:n=8},r,i,a,o]){let{device:s}=e;this.#e=e,this.page=t,this.#o=hd(n),this.#t=r,this.stack=i,this.press=a,this.#n=o;let{size:c}=r.get(`Sheets`);this.#a=new DataView(new ArrayBuffer(c)),this.#i=s.createBuffer({size:c,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),this.#r=s.createBindGroup({layout:o.getBindGroupLayout(1),entries:[{buffer:this.#i},...i.views].map((e,t)=>({binding:t,resource:e}))})}static async make(t,n,r){let{device:i}=t,{page:a,plates:o,ruled:s=!1}=n,c=GPUShaderStage.FRAGMENT,l=new of(i,[514,a.rows+2],o,s),u=i.createBindGroupLayout({entries:[{binding:0,visibility:c,buffer:{type:`uniform`}},...[`float`,`uint`,`float`,`uint`].map((e,t)=>({binding:t+1,visibility:c,texture:{sampleType:e,viewDimension:`2d-array`}}))]}),d=await H(i,(e=>oo(e,`page`,ci))(_d(a,s))),[f,p]=await Promise.all([tf.make(t,a,l.formats,s),i.createRenderPipelineAsync({layout:i.createPipelineLayout({bindGroupLayouts:[t.room,u]}),vertex:{module:d,entryPoint:`whole`},fragment:{module:d,entryPoint:`lay`,targets:co.map(e=>({format:e}))},depthStencil:{format:lo,depthWriteEnabled:!0,depthCompare:`greater`}})]);return new e(t,n,r,l,f,p)}get bytes(){return this.stack.bytes+this.press.bytes}plan(e,t,n,{most:r,next:i}){let{page:a,stack:o}=this;o.begin();let s=a.seen(e,t),c=Math.max(1,Math.min(...t)/900*cf),{level:l,much:u}=a.level(s.pixel*c,this.#e.finest/lf,e.globe.at[1]),d=u<1&&l>1?[l,l-1]:[l],f=(e,t=1)=>{let n=[s.half[0]*t,s.half[1]*t],{i:r,j:i,across:o,along:c}=a.under({...s,half:n},e),l=2**e,u=e=>Math.hypot((e.i+.5)/l-s.right,((e.j+.5)/l-s.ahead)*a.slant);return Array.from({length:o*c},(t,n)=>({level:e,i:r+n%o,j:i+Math.floor(n/o)})).sort((e,t)=>u(e)-u(t))},p=[f(Math.max(1,l-3)),...d.map(e=>f(e))].flat(),m=new Set,h=(e,t=p)=>(e?t:[]).flatMap(t=>{let n=ff(e,t);return!n||m.has(n)?[]:(m.add(n),o.get(n)?[]:[{name:n,place:t,ground:e}])}),g=[...h(n.ground),...h(n.next?.ground)],_=h(n.soon),v=[],y=(e,t)=>{for(let{name:n,place:r,ground:i}of e){let e=o.put(n);if(!e)return;e.times=t;for(let[n,a]of hd(t).entries()){let o=n===t-1?e.layer:void 0;v.push({place:r,ground:i,aside:a,share:1/t,sum:0,first:n===0,layer:o})}}},b=[...g,..._].slice(0,r);b.length&&y(b,ns(Math.floor(r/b.length),1,this.#o.length));let x=[];if(!n.next&&!n.soon){for(let e of d.flatMap(e=>f(e))){let t=ff(n.ground,e),r=t&&o.get(t);r&&r.times<this.#o.length&&x.push({name:t,place:e,ground:n.ground})}for(;v.length<r&&this.#c(x,v););}return v.length||y(h(n.ground,[...f(l,2),...f(l+1,.5)]).slice(0,i),1),this.#u(e,t,d,u,n),{make:v,made:v.length,missing:Math.max(0,g.length-b.length),soon:Math.min(_.length,g.length+_.length-b.length),rough:x.length,differs:p.some(e=>n.soon&&n.soon.on(e).key!==(n.next?.ground??n.ground).on(e).key)}}#c(e,t){let n=this.#s;if(!n||!this.stack.has(n.plate)){let t=e[0];if(!t)return!1;this.#s={...t,plate:this.stack.get(t.name),time:0}}let{place:r,ground:i,plate:a,time:o,name:s}=this.#s,{length:c}=this.#o,l=o===c-1;if(t.push({place:r,ground:i,aside:this.#o[o],share:1/c,sum:1,first:o===0,layer:l?a.layer:void 0}),this.#s.time++,l){a.times=c,this.#s=void 0;let t=e.findIndex(e=>e.name===s);t>=0&&e.splice(t,1)}return!0}#l(e,{level:t,i:n,j:r}){for(let i=0;i<t&&i<12;i++){let a=2**i,o={level:t-i,i:Math.floor(n/a),j:Math.floor(r/a)},s=ff(e,o);if(!s)return pf;let c=this.stack.get(s);if(c?.times)return[c.layer,1/a,(n-o.i*a)/a*512,((o.j+1)*a-(r+1))/a*this.page.rows]}return pf}#u(e,t,n,r,{ground:i,next:a}){let{page:o}=this,s=o.seen(e,t),[c,l]=[this.#t.get(`Sheet`),this.#t.get(`Sheets`).fields.get(`plates`)],u=0;for(let[t,d]of[i,a?.ground].entries())for(let[i,a]of n.entries()){if(!d)continue;let{i:f,j:p,across:m,along:h}=o.under(s,a),g=2**a,_=p+h,v=[((s.right-s.half[0])*g-f)*512,(_-(s.ahead+s.half[1])*g)*o.rows],[y,b]=[f*512,_*o.rows/o.slant],x=y*mf[0]+b*mf[1];this.#t.write(this.#a,(t*2+i)*c.size,`Sheet`,{corner:v,step:s.pixel*g*512,much:n.length>1?r:1,across:m,down:h,first:u,metres:e.globe.wide/g/512,slanted:x-Math.floor(x/hf)*hf});for(let e=0;e<m*h&&u<sf;e++,u++){let t={level:a,i:f+e%m,j:_-1-Math.floor(e/m)};for(let[e,n]of this.#l(d,t).entries())this.#a.setFloat32(l.at+u*16+e*4,n,!0)}}this.#e.device.queue.writeBuffer(this.#i,0,this.#a.buffer,0,l.at+u*16)}lay(e){e.setPipeline(this.#n),e.setBindGroup(1,this.#r),e.draw(3)}destroy(){this.stack.destroy(),this.press.destroy(),this.#i.destroy()}},ff=(e,t)=>{let{key:n}=e.on(t);return n&&`${md(t)} ${n}`},pf=[-1,1,0,0],mf=[.9056,.3522],hf=4096,[J,Y]=[256,64],gf=(e,t,n)=>{let r=Math.imul(e,668265261)^Math.imul(t,374761393)^Math.imul(n,0x9e3779b1);return r=Math.imul(r^r>>>15,0x85ebca77),((r=Math.imul(r^r>>>13,0xc2b2ae3d))^r>>>16)>>>0},_f=()=>{let e=new Int8Array(J*J*4),t=(e,t,n)=>{let r=gf((e%Y+Y)%Y,(t%Y+Y)%Y,n)/2**32*2*Math.PI;return[Math.cos(r),Math.sin(r)]},n=e=>e*e*e*(e*(e*6-15)+10);for(let r=0;r<4;r++){let i=Array.from({length:Y*Y},(e,n)=>t(n%Y,Math.floor(n/Y),r)),a=(e,t)=>i[t%Y*Y+e%Y];for(let t=0;t<J;t++)for(let i=0;i<J;i++){let[o,s]=[(i+.5)*Y/J,(t+.5)*Y/J],[c,l]=[Math.floor(o),Math.floor(s)],[u,d]=[o-c,s-l],[f,p]=[n(u),n(d)],m=(e,t)=>{let[n,r]=a(c+e,l+t);return n*(u-e)+r*(d-t)},h=m(0,0)+(m(1,0)-m(0,0))*f,g=(h+(m(0,1)+(m(1,1)-m(0,1))*f-h)*p)*1.5;e[(t*J+i)*4+r]=Math.round(Math.max(-1,Math.min(1,g))*127)}}return e},ep=e=>{let t=e.createTexture({size:[J,J],format:`rgba8snorm`,usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST});return e.queue.writeTexture({texture:t},_f(),{bytesPerRow:J*4},[J,J]),t},tp=(e,t,n,r)=>{let i=Math.log2(n*r*2),a=Math.ceil(i),o=2**a*Y,s=(e,t)=>e/t-Math.floor(e/t),c=Math.max(0,Math.min(1,(a-i-.5)*2));return{paper:[s(e,o),s(-t,o),n/o],finer:c*c*(3-2*c),paper_finer:[s(e,o/2),s(-t,o/2)]}},np=[4,8,16,32,64],rp=`rgba16float`,ip=class e{#e;#t;#n;#r;#i;bytes=0;#a=[];#o;#s=[];constructor(e,t,n){this.#e=e,this.#t=t,this.#n=n,this.#r=e.createSampler({magFilter:`linear`,minFilter:`linear`})}static async make(t,n,r){let i=GPUShaderStage.FRAGMENT,a=t.createBindGroupLayout({entries:[{binding:0,visibility:i,sampler:{type:`filtering`}},...[1,2,3,4].map(e=>({binding:e,visibility:i,texture:{sampleType:`float`}}))]}),o=await H(t,V([[`the contract`,B],[`the engine: room`,z],[`the engine: halo`,ni]])),s=(e,r)=>t.createRenderPipelineAsync({layout:t.createPipelineLayout({bindGroupLayouts:[n,a]}),vertex:{module:o,entryPoint:`whole`},fragment:{module:o,entryPoint:e,targets:[{format:r}]}}),c=[s(`bright`,rp),s(`smaller`,rp),s(`halo`,rp),s(`show`,r)];return new e(t,a,await Promise.all(c))}page(e,t){if(this.#i?.width===e&&this.#i.height===t)return this.#i.createView();for(let e of[this.#i,this.#o,...this.#a])e?.destroy();let n=GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING,r=(r,i)=>this.#e.createTexture({size:[Math.ceil(e/r),Math.ceil(t/r)],format:i,usage:n}),i=r(1,dl);this.#i=i,this.#a=np.map(e=>r(e,rp));let a=r(np[0],rp);this.#o=a,this.bytes=[...this.#a,a].reduce((e,t)=>e+t.width*t.height*8,e*t*4);let[o,s,c,l]=this.#n,u=(e,t=[i,i,i])=>this.#e.createBindGroup({layout:this.#t,entries:[{binding:0,resource:this.#r},...[e,...t].map((e,t)=>({binding:t+1,resource:e.createView()}))]});return this.#s=[...this.#a.map((e,t)=>({to:e.createView(),pipe:t?s:o,set:u(t?this.#a[t-1]:i)})),{to:a.createView(),pipe:c,set:u(this.#a[1],this.#a.slice(2))},{pipe:l,set:u(i,[a,a,a])}],i.createView()}show(e,t,n,r){for(let{to:i,pipe:a,set:o}of this.#s){let s=e.beginRenderPass({...r.pass(i?`glow`:`show`),colorAttachments:[{view:i??t,loadOp:`clear`,storeOp:`store`}]});s.setPipeline(a),n(s),s.setBindGroup(1,o),s.draw(3),s.end()}}},ap=class{#e;#t;#n;#r;#i=new DataView(new ArrayBuffer(16384));#a=0;#o=256;#s;constructor(e,t,n=[]){this.#e=e,this.#t=t,this.#n=n,this.#r=e.limits.minUniformBufferOffsetAlignment}clear(){this.#a=0}add(e){let t=this.#a;if(this.#a+=Math.ceil(e/this.#r)*this.#r,this.#o=Math.max(this.#o,e),this.#a>this.#i.byteLength){let e=new DataView(new ArrayBuffer(this.#a*2));new Uint8Array(e.buffer).set(new Uint8Array(this.#i.buffer)),this.#i=e}return new Uint8Array(this.#i.buffer,t,this.#a-t).fill(0),{at:t,bytes:this.#i}}send(){let e=Math.max(this.#i.byteLength,this.#a+this.#o);if(!this.#s||this.#s.buffer.size<e||this.#s.most<this.#o){this.#s?.buffer.destroy();let t=this.#e.createBuffer({size:e+this.#o,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),n=this.#e.createBindGroup({layout:this.#t,entries:[{binding:0,resource:{buffer:t,size:this.#o}},...this.#n]});this.#s={buffer:t,set:n,most:this.#o}}return this.#a&&this.#e.queue.writeBuffer(this.#s.buffer,0,this.#i.buffer,0,this.#a),this.#s.set}},op=class{#e;#t;#n;#r=[];#i=[];last=new Map;whole=0;coming=Promise.resolve();constructor(e){this.#e=e,e.features.has(`timestamp-query`)&&(this.#t=e.createQuerySet({type:`timestamp`,count:sp*2}),this.#n=e.createBuffer({size:sp*16,usage:GPUBufferUsage.QUERY_RESOLVE|GPUBufferUsage.COPY_SRC}))}pass(e){if(!this.#t||this.#r.length>=sp)return{};let t=this.#r.push(e)-1;return{timestampWrites:{querySet:this.#t,beginningOfPassWriteIndex:t*2,endOfPassWriteIndex:t*2+1}}}end(e){let t=this.#r;if(this.#r=[],!this.#t||!this.#n||!t.length)return()=>void 0;e.resolveQuerySet(this.#t,0,t.length*2,this.#n,0);let n=this.#i.pop()??this.#e.createBuffer({size:sp*16,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});return e.copyBufferToBuffer(this.#n,0,n,0,t.length*16),()=>{this.coming=n.mapAsync(GPUMapMode.READ).then(()=>{let e=new BigUint64Array(n.getMappedRange()),r=new Map,[i,a]=[e[0],e[1]];for(let[n,o]of t.entries()){let[t,s]=[e[n*2],e[n*2+1]];r.set(o,(r.get(o)??0)+Number(s-t)/1e6),t<i&&(i=t),s>a&&(a=s)}this.last=r,this.whole=Number(a-i)/1e6,n.unmap(),this.#i.push(n)},()=>void 0)}}},sp=64,cp={most:4,next:1},lp={at:()=>void 0},up=class e{tray;timer;#e;#t;#n;#r;#i;#a;#o=so();#s;#c;#l;#u;#d=[0,0];#f=[];#p;#m;#h;#g=0;constructor(e,[t,n],r,i,a){let{device:o}=e;this.tray=e,this.#e=o,this.#t=t,this.#n=n,this.#r=r,this.#i=i,this.#a=a,this.timer=new op(o);let s={magFilter:`linear`,minFilter:`linear`,mipmapFilter:`linear`};this.#s=new ap(o,e.room,[{binding:1,resource:o.createSampler(s)},{binding:2,resource:o.createSampler({...s,addressModeU:`repeat`,addressModeV:`repeat`})},{binding:3,resource:ep(o).createView()}]),this.#c=new ap(o,e.thing),this.#l=o.createTexture({size:[nd,nd,4],format:fo,usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING}),this.#h=o.createSampler({magFilter:`linear`,minFilter:`linear`,compare:`greater-equal`})}static async make(t,n,{finest:r=0,maps:i=lp}={}){let{VERTEX:a,FRAGMENT:o,COMPUTE:s}=GPUShaderStage,c=a|o|s,l=t.createBindGroupLayout({entries:[{binding:0,visibility:c,buffer:{type:`uniform`,hasDynamicOffset:!0}},{binding:1,visibility:c,sampler:{type:`filtering`}},{binding:2,visibility:c,sampler:{type:`filtering`}},{binding:3,visibility:c,texture:{sampleType:`float`}}]}),u=t.createBindGroupLayout({entries:[{binding:0,visibility:c,buffer:{type:`uniform`,hasDynamicOffset:!0}}]}),d=t.createBindGroupLayout({entries:[0,1].map(e=>({binding:e,visibility:a|o,texture:{}}))}),f=t.createBindGroupLayout({entries:[{binding:0,visibility:o,texture:{sampleType:`depth`}}]}),p={device:t,finest:r,room:l,thing:u,atlas:new td(t,i),seen:d,solids:f},m=t.createBindGroupLayout({entries:[{binding:0,visibility:o,texture:{sampleType:`float`}},{binding:1,visibility:o,texture:{sampleType:`float`}},{binding:2,visibility:o,texture:{sampleType:`float`}},{binding:3,visibility:o,texture:{sampleType:`uint`}},{binding:4,visibility:o,texture:{sampleType:`depth`}},{binding:5,visibility:o,texture:{sampleType:`depth`,viewDimension:`2d-array`}},{binding:6,visibility:o,sampler:{type:`comparison`}}]}),h=await H(t,V([[`the contract`,B],[`the engine: room`,z],[`the engine: layers`,ii],[`the engine: pen`,li],[`the engine: ink`,ri]])),{RED:g,GREEN:_,BLUE:v,ALL:y}=GPUColorWrite,b=g|_|v,x=[n,dl].map(e=>t.createRenderPipelineAsync({layout:t.createPipelineLayout({bindGroupLayouts:[l,m]}),vertex:{module:h,entryPoint:`whole`},fragment:{module:h,entryPoint:`ink`,targets:[{format:e,writeMask:e===`rgb10a2unorm`?b:y}]}})),[S,C,w]=await Promise.all([Promise.all(x),ip.make(t,l,n),ed.make(p)]);return new e(p,S,C,w,m)}#_(e,t){if(this.#d[0]===e&&this.#d[1]===t)return;for(let e of[...this.#f,this.#p])e?.destroy();this.#d=[e,t];let n=GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_SRC,r=r=>this.#e.createTexture({size:[e,t],format:r,usage:n});this.#f=co.map(r),this.#p=r(lo),this.#g=e*t*4*(co.length+1),this.#m=this.#e.createBindGroup({layout:this.#a,entries:[...[...this.#f,this.#p].map((e,t)=>({binding:t,resource:e.createView()})),{binding:5,resource:this.#l.createView({dimension:`2d-array`})},{binding:6,resource:this.#h}]})}get bytes(){return this.#g+this.#r.bytes+this.#i.bytes}get laid(){return this.#p?[...this.#f,this.#p]:[]}get gas(){return this.#i}async keep(e){let t=e&&await df.make(this.tray,e,this.#o);this.#u?.destroy(),this.#u=t||void 0}get plates(){return this.#u}paint(e,t,n,r,i=cp){this.#_(t,n),this.#s.clear(),this.#c.clear();let{room:a,shown:o,light:s,shaded:c}=r,l=a.flat===1&&o?this.#u:void 0,u=l?.plan(a,[t,n],o,i),[d,f=[]]=[o?.ground.things??[],o?.next?.ground.things],p=(u?.make??[]).map(e=>({laying:e,on:e.ground.on(e.place).things})),m=new Set([r.things,d,f,...p.map(e=>e.on)].flat().map(e=>e.brush));this.tray.atlas.begin();for(let e of m)e.begin?.();let h=[t,n],g={...c&&{lamp:id(s.sun,c,a.pose.by)},...c&&r.hollow>0&&{above:id([0,0,1],c,a.pose.by)}},_=this.#v(r,a,h,g),v={screen:[nc(a),hp(a,n)],...g.lamp&&{lamp:[g.lamp.sight,g.lamp.dot]},...g.above&&{above:[g.above.sight,g.above.dot]}},y=(e,t,i=v)=>e.map((e,o)=>this.#b(r,a,n,e,t+o,i)),b=y(r.things,1),x=y(d,pp,l?{...v,screen:void 0}:v),S=o?.next?y(f,pp,{...v,screen:void 0}):[],C=p.map(({laying:e,on:t})=>{let{ground:n,place:i,aside:o}=e,s=t.reduce((e,t)=>e+(t.at[2]??0),0)/Math.max(t.length,1),c=l.page.room(a.in,i,s),u=[524,l.page.rows+12],d={plate:[nc(c),hp(c,u[1])]};return{laying:e,room:this.#v(r,c,u,g,o),things:t.map(e=>this.#b(r,c,u[1],e,(e=>pp+n.things.indexOf(e))(e),d,mp(e.name)))}}),[w,T]=[this.#s.send(),this.#c.send()];for(let e of m)e.send?.();this.tray.atlas.fetch();let E=this.#e.createCommandEncoder(),D=(e,t,n,r)=>{e.setBindGroup(0,w,[t]);for(let{thing:t,at:i,seen:a}of n)e.setBindGroup(1,T,[i]),t.brush.draw(e,r,a[r])},O=(e,t)=>({encoder:E,now:r.now,state:e.state,timer:this.timer,bind:e=>{e.setBindGroup(0,w,[_]),e.setBindGroup(1,T,[t])}});for(let{thing:e,at:t}of b)e.brush.work?.(O(e,t));for(let[e,t]of(o?.next?[x,S]:[x]).entries())for(let[n,r]of gp.entries()){if(!g[r])continue;let i={dimension:`2d`,baseArrayLayer:e*2+n,arrayLayerCount:1},a=E.beginRenderPass({...this.timer.pass(n?`the sky from above`:`shadows`),colorAttachments:[],depthStencilAttachment:{view:this.#l.createView(i),depthClearValue:0,depthLoadOp:`clear`,depthStoreOp:`store`}});D(a,_,[...b,...t],r),a.end()}for(let{laying:e,room:t,things:n}of C){let{press:r,stack:i}=l,a=E.beginRenderPass(r.laying(this.timer.pass(`laying plates`)));D(a,t,n,`plate`),a.end(),r.run(E,e,e.layer===void 0?void 0:i.into(e.layer),e=>e.setBindGroup(0,w,[t]),()=>this.timer.pass(`finishing plates`))}let k=E.beginRenderPass({...this.timer.pass(`laying down`),colorAttachments:this.#f.map(e=>({view:e.createView(),loadOp:`clear`,storeOp:`store`})),depthStencilAttachment:{view:this.#p.createView(),depthClearValue:0,depthLoadOp:`clear`,depthStoreOp:`store`}});k.setBindGroup(0,w,[_]),l?.lay(k),D(k,_,l?b:[...b,...x],`screen`),k.end();let A=b.filter(({thing:e})=>e.brush.over),j=b.filter(({thing:e})=>e.brush.gas).map(e=>[e,e.thing.pose(a)]).toSorted(([,e],[,t])=>t.by/dp(a,t.at)-e.by/dp(a,e.at)).slice(0,4).map(([e])=>e),M=s.night>0&&[...b,...x].some(({thing:e})=>e.brush.glows),N=A.length||j.length||M?this.#r.page(t,n):void 0,P=E.beginRenderPass({...this.timer.pass(`light and ink`),colorAttachments:[{view:N??e,loadOp:`clear`,storeOp:`store`}]});if(P.setPipeline(N?this.#n:this.#t),P.setBindGroup(0,w,[_]),P.setBindGroup(1,this.#m),P.draw(3),P.end(),N&&(A.length||j.length)){let e={encoder:E,timer:this.timer,room:e=>e.setBindGroup(0,w,[_])},t=j.map(({thing:e,at:t})=>n=>{n.setBindGroup(1,T,[t]),e.brush.draw(n,`gas`)}),n=this.#i.see(e,h,this.#p,t);j.length&&this.#i.wash(e,N,n);for(let{thing:e,at:t}of A)e.brush.ready?.({...O(e,t),seen:n});if(A.length){let e=E.beginRenderPass({...this.timer.pass(`strokes`),colorAttachments:[{view:N,loadOp:`load`,storeOp:`store`}],depthStencilAttachment:{view:this.#p.createView(),depthReadOnly:!0}});e.setBindGroup(3,n.set),D(e,_,A,`over`),e.end()}}N&&this.#r.show(E,e,e=>e.setBindGroup(0,w,[_]),this.timer);let ee=this.timer.end(E);return this.#e.queue.submit([E.finish()]),ee(),u??uf}#v({now:e,light:t,hollow:n,shown:r},i,[a,o],s,c=[0,0]){let{at:l,bytes:u}=this.#s.add(this.#o.get(`Room`).size),d=Math.max(1,o/900),f=pd(i);f[12]+=2*c[0]/a,f[13]-=2*c[1]/o,this.#o.write(u,l,`Room`,{aside:c,next:r?.next?.much??0,clip:f,right:i.right,up:i.up,toward:i.toward,near:i.near,wide:i.wide,high:i.high,deep:i.deep,size:[a,o],sun:t.sun,sunlight:t.sunlight,sky:t.sky,exposure:t.exposure,night:t.night,fine:d,beat:e.beat,metres:i.pose.by,base:i.globe?.at[2]??0,dot_:gp.map(e=>s[e]?.dot??0),reach:[0,n],...this.#y(i,[a,o],d)});let{at:p}=this.#o.get(`Room`).fields.get(`shade`),m=gp.flatMap(e=>s[e]?.matrix??ad);for(let[e,t]of m.entries())u.setFloat32(l+p+e*4,t,!0);return l}#y(e,t,n){if(e.flat<1||!this.#u)return tp(0,0,1,150*n);let{right:r,ahead:i,half:a,pixel:o}=this.#u.page.seen(e,t);return tp(r-a[0],(i+a[1])*this.#u.page.slant,o,150*n)}#b(...[{now:e,light:t},n,r,i,a,o,s=0]){let{brush:c,state:l}=i,{at:u,bytes:d}=this.#c.add(c.size),f=i.pose(n),p=f.by*n.pose.by,m=e=>os(f.axes,e),h=m(t.sun),g=m([-f.at[0],-f.at[1],-f.at[2]]).map(e=>e/f.by),_=m(n.toward),v=n.near>0?1/n.near/f.by:0;c.structs.write(d,u,`Its`,{thing:{scale:f.by,metres:p,number:a,turn:s,now:{pace:e.pace,shutter:e.shutter,beat:e.beat,stands:e.stands,across:e.across,here:1,size:f.by*r*n.high},eye:{at:g.map((e,t)=>e-_[t]*v),pixel:hp(n,r)*(n.near>0?n.near:1/f.by),toward:_,unit:p,up:m(n.up),parallel:n.near>0?0:1},lamp:fp(f,t,h)},state:l});let y=u+c.structs.get(`Thing`).fields.get(`out_`).at;for(let e=0;e<3;e++){for(let t=0;t<3;t++)d.setFloat32(y+(e*4+t)*4,f.axes[t][e]*f.by,!0);d.setFloat32(y+(e*4+3)*4,f.at[e],!0)}let b={};if(c.see)for(let[e,t]of Object.entries(o)){let r=t&&c.see({thing:i,room:n,pose:f,sight:t[0],pixel:t[1]});r&&(b[e]=r)}return{thing:i,at:u,seen:b}}},dp=(e,t)=>e.near>0?Math.max(K(_o(t,e.toward.map(t=>-t/e.near))),1e-9):1,fp=({at:e,axes:t,by:n},{lamp:r,sunlight:i},a)=>{if(!r)return{toward:a,light:i,at:a.map(e=>e*1e6),wide:.00465};let o=os(t,_o(r.at,e)).map(e=>e/n),s=Math.max(K(o),1);return{at:o,radius:r.radius/n,toward:q(o),light:r.light.map(e=>e/(s*n)**2),wide:r.radius/n/s}},pp=1024,mp=e=>{let t=0x811c9dc5;for(let n=0;n<e.length;n++)t=Math.imul(t^e.charCodeAt(n),16777619);return(((t=Math.imul(t^t>>>15,0x85ebca77))^t>>>13)>>>0)/2**32},hp=(e,t)=>2/(e.high*t),gp=[`lamp`,`above`],_p=ge(`1 au`),em=e=>{let[t,n,r]=[e.light,e.warmth,e.radius].map(e=>I(e));return e=>({light:t(e),warmth:n(e),radius:r(e)})},tm=e=>{let t=[22950,26560,33e3].map(t=>Math.expm1(t/5772)/Math.expm1(t/e)),n=.2126*t[0]+.7152*t[1]+.0722*t[2];return t.map(e=>e/n)},nm=({light:e,warmth:t,radius:n},r)=>{let i=e/(Math.max(r,n)/_p)**2;return tm(t).map(e=>e*i)},rm={id:`star`,about:`A star, as a point of light.`,draws:[],asks:{red:{about:`The light that leaves its face: red`},green:{about:`The same: green`},blue:{about:`The same: blue`}},parts:[{draw:`sparks`,count:1,shader:`fn spark(i: u32) -> Spark { return Spark(vec3f(0.0), 1.0, vec3f(state.red, state.green, state.blue)); }`}]},im=e=>{let[t,n,r]=nm(e,e.radius);return{red:t,green:n,blue:r}},am=class{#e;constructor(e){this.#e=new Map(e.map(e=>[e.id,{frame:e,pose:om(e)}]));for(let t of e)if(t.in!==null&&!this.#e.has(t.in))throw Error(`${t.id} lies in ${t.in}, and there is none.`)}get(e){let t=this.#e.get(e);if(!t)throw Error(`There is no frame ${e}.`);return t.frame}round(e){let t=[];for(let n=e;n!==null;n=this.get(n).in)t.push(n);return t}pose(e,t,n){if(e===t)return fs;let[r,i]=[this.round(e),this.round(t)],a=r.find(e=>i.includes(e));if(!a)throw Error(`${e} and ${t} lie in no frame together.`);return ms(hs(this.#t(i,a,n)),this.#t(r,a,n))}#t(e,t,n){let r=fs;for(let i of e){if(i===t)break;r=ms(this.#e.get(i).pose(n),r)}return r}lampOf(e){for(let t of this.round(e)){let{lamp:e}=this.get(t);if(e)return{in:t,lamp:e}}}},om=e=>{let t=sm(e),n=pm(e),r=e.stretch===void 0?()=>1:I(e.stretch);return e=>({at:t(e),axes:n(e),by:r(e)})},sm=({id:e,move:t})=>{if(!t)return()=>[0,0,0];if(t.kind===`still`){let e=[t.at[0],t.at[1],t.at[2]??0];return()=>e}if(t.kind===`keys`){let e=[0,1,2].map(e=>I({keys:t.keys.map(([t,n])=>[t,n[e]])}));return t=>[e[0](t),e[1](t),e[2](t)]}return dm(e,t)},cm=Math.PI/180,lm=(e,t)=>(e.day%t+e.second/l-.5)%t,um=e=>{let t=I(e.inclination);return n=>{let r=(n.day-.5+n.second/l)/36525,i=e.node+(e.drift?.node??0)*r,a=e.nearest+(e.drift?.nearest??0)*r;return ss(ss(cs(i/360),ls(t(n)*cm)),cs(a/360))}},dm=(e,t)=>{let n=typeof t.half==`object`?I(t.half):()=>ge(t.half),r=t.eccentricity,i=um(t),a=fm(e,t);return e=>{let t=2*Math.PI*a(e),o=Math.atan2(Math.sin(t),Math.cos(t)),s=o+r*Math.sin(o);for(let e=0;e<12;e++){let e=(s-r*Math.sin(s)-o)/(1-r*Math.cos(s));if(s-=e,Math.abs(e)<1e-14)break}let c=n(e),l=[c*(Math.cos(s)-r),c*Math.sqrt(1-r*r)*Math.sin(s),0];return ps({at:[0,0,0],axes:i(e),by:1},l)}},fm=(e,{start:t,days:n})=>{let r=mm(e,n);if(typeof t==`number`)return e=>t/360+r(e);let i=t.map(([e,t])=>{let n=F(e),i=t/360-r(n);return{at:n,off:i-Math.round(i)}});for(let e=i.length-2;e>=0;e--){let[t,n]=[i[e],i[e+1]];t.off-=Math.round(t.off-n.off)}return e=>{let t=Math.max(0,i.findLastIndex(t=>S(t.at,e)<=0)),[n,a]=[i[t],i[t+1]],o=a?ns(w(n.at,e)/w(n.at,a.at),0,1):0;return r(e)+n.off+(a?(a.off-n.off)*o:0)}},pm=({id:e,turn:t,move:n})=>{if(!t)return()=>is;if(t.kind===`still`){let e=us(t.turn);return()=>e}if(t.kind===`keys`){let e=t.keys.map(([e,t])=>[F(e),us(t)]),n=I({keys:t.keys.map(([e],t)=>[e,t]),between:`straight`});return t=>{let r=n(t),i=Math.min(Math.floor(r),e.length-2);return e.length<2?e[0][1]:ds(e[i][1],e[i+1][1],r-i)}}let r=q(t.north);if(t.kind===`locked`){if(n?.kind!==`orbit`)throw Error(`${e} shows one face to what it goes round, and goes round nothing.`);let[t,i]=[um(n),fm(e,n)];return e=>{let n=q(G(ss(t(e),cs(i(e)))[0],r));return[G(n,r),n,r]}}let i=mm(e,t.days),a=q(Math.hypot(r[0],r[1])<1e-12?[1,0,0]:G([0,0,1],r)),o=[a,G(r,a),r],s=(t.sway??0)*u;return e=>ss((e=>s?ss(cs(lm(e,s)/s),o):o)(e),cs(t.start/360+i(e)))},mm=(e,t)=>{if(typeof t==`number`)return e=>lm(e,t)/t;let n=I(t),r=F({day:0,second:43200}),i=[...t.keys.map(([e])=>F(e)),r].toSorted(S),a=[];for(let e=0;e+1<i.length;e++){let[t,n]=[i[e],i[e+1]];for(let e=0;e<hm;e++)a.push({day:t.day+Math.round((n.day-t.day)*e/hm),second:t.second})}a.push(i.at(-1));let o=[0];for(let e=1;e<a.length;e++)o.push((o[e-1]+gm(n,a[e-1],a[e]))%1);let s=o[a.findIndex(e=>S(e,r)===0)];if(s===void 0)throw Error(`The turning of ${e} has no start.`);return e=>{let[t,r]=[0,a.length];for(;r-t>1;){let n=t+r>>1;S(a[n],e)<=0?t=n:r=n}return o[t]-s+gm(n,a[t],e)}},hm=256,gm=(e,t,n)=>{let r=n.day-t.day+(n.second-t.second)/l,i={day:t.day+Math.round((n.day-t.day)/2),second:t.second};return r/6*(1/e(t)+4/e(i)+1/e(n))},_m=(e,t)=>{if((e=>w(x,e))(t)<0)return!1;let[n,r]=e.time??[null,null];return(n===null||S(F(n),t)<=0)&&(r===null||S(t,F(r))<0)},eh=ge(`1 au`),th=e=>e.regions[0].region.time.map(e=>F(e)),nh=async(e,t,n,r,i,a)=>{let o=await up.make(e,t,{maps:hr(i)}),s=new am(r),c=async(e,t)=>{let{record:n,form:r,file:i}=e,{region:c}=n.regions[0],l=s.get(c.in).radii,u=r.parts.some(e=>e.draw===`ground`),d=Object.fromEntries(Object.entries(r.asks??{}).map(([e,t])=>[e,t.usual??0])),f=Object.entries(n.numbers??{}).map(([e,t])=>[e,I(t)]),p=l?.[0]??ge(c.place.radius),[m,h]=th(n),g=await hu.make(o.tray,r,i,n.files);return{n:t,in:c.in,radius:p,from:m,to:h,brush:g,scale:c.scale.map(e=>ge(e)),state:e=>g.state(e,n,p,{...d,...Object.fromEntries(f.map(([t,n])=>[t,n(e.when)]))}),shines:await a[n.kind]?.(e)??(()=>0),globe:u&&l?{id:c.in,radii:[l[0],l.at(-1)]}:void 0}},l=[],u=n.map(async(e,t)=>{l.push(await c(e,t)),l.sort((e,t)=>e.n-t.n)}),f=await hu.make(o.tray,rm),p=(e,t,n,r,i)=>{let a=s.pose(e,t,n);if(r<=0||e===t)return a;let o=Array.from({length:8},(r,a)=>s.pose(e,t,T(n,a*i/8*86400))),c=e=>U(o.map(e).reduce((e,t)=>[e[0]+t[0],e[1]+t[1],e[2]+t[2]]),1/o.length),l=q(ts(a.axes[2],q(c(e=>e.axes[2])),r)),u=q(_o(a.axes[0],U(l,W(a.axes[0],l))));return{at:ts(a.at,c(e=>e.at),r),axes:[u,G(l,u),l],by:a.by}},m=e=>27.55*(K(s.pose(`moon`,`earth-moon`,e).at)/3834e5)**1.5,h=({when:e,eye:t,pace:n},r,i)=>{let{across:a}=t,[o,c,u]=t.axes,h={...ud({in:t.in,at:t.at,across:a,when:e,turn:0,lift:0},{id:t.in,kind:`space`},{turn:0,lift:45},[r,i]),right:o,up:c,toward:U(u,-1)},g={...((e,t,n,r)=>({in:r,at:n,across:t,when:e,pace:0,covers:[e,e],shutter:0,beat:0,stands:1}))(e,a,[0,0,0],t.in),pace:n,shutter:Math.abs(n)/60},_=e=>ms(hs(h.pose),e),v=s.lampOf(t.in),y=em(v.lamp)(e),b=e=>s.pose(v.in,t.in,e).at,x=_(s.pose(v.in,t.in,e)).at,C=K(x),w=rs(.03,.2,(C<100?0:K(_o(q(b(T(e,60))),q(b(e))))/60)*g.shutter*d),E=q([0,1,2].map(e=>-.72*o[e]+.5*c[e]+.48*u[e])),D=q(ts(q(x),E,w)),O=nm(y,Math.max(C,1)*a),k=[],A=0;for(let n of l){if(S(e,n.from)<0||S(n.to,e)<=0||a<n.scale[0]||a>n.scale[1])continue;let r=_(p(n.in,t.in,e,w,n.in===`earth`?m(e):1)),i={...r,by:r.by*n.radius},o=n.globe&&{globe:{...n.globe,when:e}};k.push({brush:n.brush,state:n.state(g),pose:()=>i,...o}),A+=n.shines(e)*Math.min(1,(i.by*2.6)**2)}if(w<1&&_m(s.get(v.in),e)){let e=im(y),[t,n,r]=[e.red,e.green,e.blue].map(e=>e*(1-w)),i={at:x,axes:is,by:y.radius/a};k.push({brush:f,state:{red:t,green:n,blue:r},pose:()=>i})}let j=k.find(e=>e.globe)?.pose(h),M=j?{spots:sd(h,j.at,j.by,.01*j.by),on:j.at}:{half:[1,1],low:-1,high:1};return{room:h,now:g,things:k,light:{sun:D,sunlight:O,sky:[0,0,0],night:1,exposure:oh(e,a,C)*(1+A/.3)**-.66,...C<100&&{lamp:{at:x,radius:y.radius/a,light:nm(y,a)}}},shaded:M,hollow:0}};return{painter:o,where:s,picture:h,coming:u,missing:e=>n.filter(({record:t},n)=>{let[r,i]=th(t);return S(e,r)>=0&&S(i,e)>0&&!l.some(e=>e.n===n)}),bytes:()=>l.reduce((e,t)=>e+t.brush.bytes,o.bytes),draw(e,t,n,r){o.paint(e,t,n,h(r,t,n))}}},rh=[F(`4564.6 Ma`),F(`4563.5 Ma`)],ih=[F(`4519 Ma + 14 hours`),F(`4519 Ma + 100 years`)],ah=([e,t],n)=>rs(0,1,S(n,e)<=0?0:S(n,t)>=0?1:(n.day-e.day)/(t.day-e.day)),oh=(e,t,n)=>{if(n>100)return es(1.15,2.4,ah(ih,e));let r=t/eh/12.7,i=20*Math.min(r,1)**.8*Math.max(r,1)**.55;return Math.exp(es(Math.log(i),0,ah(rh,e)))},X=(e,t,n,r,i)=>{let[a,o]=[r*Math.PI/180,i*Math.PI/180],s=[-Math.cos(o)*Math.cos(a),-Math.cos(o)*Math.sin(a),Math.sin(o)],c=[Math.sin(a),-Math.cos(a),0];return{in:e,at:t,across:n,axes:[c,G(s,c),s]}},sh=(e,t,n)=>{let[r,,i]=e.axes,[a,o]=[Math.cos(t*Math.PI/180),Math.sin(t*Math.PI/180)],s=([e,t,n])=>[a*e-o*t,o*e+a*t,n],[c,l]=[s(r),s(i)],u=Math.asin(Math.min(1,Math.max(-1,l[2]))),d=Math.min(1.5,Math.max(-1.5,u+n*Math.PI/180))-u,f=G(l,c),p=q(ts(U(l,Math.cos(d)),U(f,Math.sin(d)),.5));return{...e,axes:[c,G(p,c),p]}},ch=(e,t,n,r,i)=>{if(i<=0)return t;if(i>=1)return n;let a=t.across<n.across?t.in:n.in,o=t=>{let n=e.pose(t.in,a,r);return{at:[0,1,2].map(e=>n.at[e]+n.by*as(n.axes,t.at)[e]),axes:t.axes.map(e=>as(n.axes,e))}},[s,c]=[o(t),o(n)],l=n.across/t.across,u=t.across*l**i,d=Math.abs(Math.log(l))<.05?i:(t.across-u)/(t.across-n.across);return{in:a,at:ts(s.at,c.at,d),across:u,axes:lh(s.axes,c.axes,i)}},lh=(e,t,n)=>{let r=t.map(t=>os(e,t)),i=Math.min(1,Math.max(-1,(r[0][0]+r[1][1]+r[2][2]-1)/2)),a=Math.acos(i);if(a<1e-6)return t;let o=q([r[1][2]-r[2][1],r[2][0]-r[0][2],r[0][1]-r[1][0]]),[s,c]=[Math.sin(a*n),1-Math.cos(a*n)],l=e=>{let t=G(o,e),n=W(o,e);return[0,1,2].map(r=>e[r]*(1-c)+t[r]*s+o[r]*n*c)};return e.map((t,n)=>as(e,l(is[n])))},uh=0x22d4ba5a6c,dh=6371e3,Z=1737400,fh=F(`4519 Ma`),ph=3600,mh=86400,hh=d,gh=1e6*hh,_h=(e,t)=>n=>e+(t-e)*n,eg=(e,t)=>n=>e*(t/e)**n,tg=-49.090000000000146*gh,ng=-44.432858000000124*gh,rg=4e4*hh,ig=eg(rg,-ng-1e5*hh+rg),ag=[[.2,_h(tg,ng)],[.36,e=>ng+ig(e)-rg],[.41,e=>-eg(1e5*hh,40*mh)(e)],[.435,_h(-40*mh,-14*mh)],[.465,e=>-eg(14*mh,1.5*ph)(e)],[.475,_h(-1.5*ph,0)],[.57,e=>14*ph*e**1.4],[.62,_h(14*ph,22*ph)],[.735,((e,t,n)=>r=>e*(t/e)**(n*r+.973*r*r))(22*ph,69*gh,.027)],[.94,_h(69*gh,719*gh)],[1,_h(719*gh,1468*gh)]],og=e=>{let t=Math.min(1,Math.max(0,e)),n=0;for(let[e,r]of ag){if(t<=e)return T(fh,r((t-n)/(e-n)));n=e}return T(fh,ag.at(-1)[1](1))},sg=e=>{let[t,n]=[0,1];for(let r=0;r<60;r++){let r=(t+n)/2;S(og(r),e)<0?t=r:n=r}return n},Q=[0,0,0],cg=[[0,X(`solar-system`,Q,62*uh,68,40)],[.05,X(`solar-system`,Q,40*uh,80,30)],[.11,X(`solar-system`,Q,12.7*uh,96,15)],[.17,X(`solar-system`,Q,12*uh,110,24)],[.22,X(`solar-system`,Q,5*uh,118,38)],[.36,X(`solar-system`,Q,4*uh,130,36)],[.404,X(`solar-system`,Q,3.4*uh,138,34)],[.417,X(`solar-system`,Q,2.6*uh,142,34)],[.435,X(`earth-moon`,Q,550*dh,148,32)],[.465,X(`earth-moon`,Q,14*dh,162,34)],[.482,X(`earth-moon`,Q,5*dh,180,36)],[.52,X(`earth-moon`,Q,9*dh,186,32)],[.57,X(`earth-moon`,Q,11*dh,190,28)],[.59,X(`earth-moon`,Q,10*dh,190,26)],[.606,X(`moon`,[3*Z,0,0],20*Z,32,22)],[.644,X(`moon`,[1.2*Z,0,0],7*Z,24,14)],[.7,X(`moon`,[.3*Z,0,0],4*Z,17,10)],[.77,X(`moon`,Q,2.6*Z,4,8)],[.84,X(`moon`,Q,2.4*Z,20,-14)],[.92,X(`moon`,Q,2.4*Z,110,4)],[1,X(`moon`,Q,2.4*Z,190,8)]],lg=(e,t,n)=>{let r=e=>cg[Math.min(cg.length-1,Math.max(0,e))],i=e=>(r(e)[0]+r(e+1)[0])/2,a=Math.max(0,cg.findLastIndex((e,n)=>n===0||i(n-1)<=t)),o=(e,n)=>n>e?Math.min(1,Math.max(0,(t-e)/(n-e))):1,[s,c]=[i(a-1),i(a)];return ch(e,ch(e,r(a-1)[1],r(a)[1],n,o(i(a-2),c)),ch(e,r(a)[1],r(a+1)[1],n,o(s,i(a+1))),n,o(s,c))},ug=(e,t,n)=>{let r=og(t),[i,a]=[Math.max(0,t-1e-5),Math.min(1,t+1e-5)],o=C(og(i),og(a))/d*n/(a-i);return{when:r,eye:lg(e,t,r),pace:o}},dg=`This is one way it may have gone. The true paths are not known.`,fg=`The great rings are where they truly lie. The small craters are placed by chance.`,pg=[{from:`4568.09 Ma`,what:`The cloud has fallen in. Most of it is in the Sun, and the rest turns round it as a disc of gas and dust.`,or:`The date is disputed. Some put all of this a million years later.`},{from:`4567.3 Ma`,what:`Out where it is cold, pebbles gather into a core twenty times as heavy as the Earth. It is the start of Jupiter.`},{from:`4566.5 Ma`,what:`Jupiter pulls in gas faster and faster, and begins to clear a lane in the disc.`},{from:`4566 Ma`,what:`Jupiter has cleared its lane. Dust piles up at the edges, and new worlds begin there.`,or:`When it did so is disputed. It may have been one or two million years later.`},{from:`4565.2 Ma`,what:`The gas near the Sun is running out. A hollow opens in the middle and grows.`},{from:`4564.1 Ma`,what:`The gas has gone. Small worlds are left round the Sun. Their paths cross, and they run into one another.`,or:dg},{from:`4550 Ma`,what:`Each blow leaves fewer worlds, and heavier ones. The blue line becomes the Earth.`,or:dg},{from:-960,what:`Two of the young worlds are falling towards each other. One is almost the Earth. The other is about as heavy as Mars.`,or:`When this happened is disputed. It may have been more than a hundred million years later.`},{from:0,what:`They meet at nine kilometres a second, and the rock between them melts.`,or:`How it happened is disputed. This is the blow that has been worked out most often.`},{from:.7,what:`The smaller world is torn open. Its rock flies on past the Earth as a glowing arm.`},{from:2.6,what:`Much of the arm falls back. The blow has set the Earth spinning fast.`},{from:6,what:`The Earth is molten all the way round. A lump a little heavier than the Moon is left in orbit.`,or:`Whether such a lump would last is disputed. The Moon may also have gathered slowly, out of a ring of rock and vapour.`},{from:14,what:`The Earth is a ball of molten rock under hot rock vapour, and glows like a small star. The Moon is close by.`},{from:1314e3,what:`Plates of light rock come up on the molten Moon and grow together. The cracks between them stay hot the longest.`,or:`How long this took is disputed. It may have been ten million years or two hundred million.`},{from:2628e7,what:`On the Earth the rock has set. Steam turns to rain, and the first sea forms.`,or:`How long the Earth stayed molten is disputed. It may have been a few million years.`},{from:`4350 Ma`,what:`The Moon has a hard crust now. What falls on it from here on leaves marks that last.`,or:fg},{from:`4252 Ma`,what:`A blow on the far side leaves the widest ring of all, a quarter of the way round the Moon.`,or:fg},{from:`4190 Ma`,what:`Great blows go on, but fewer and fewer of them.`,or:`This is disputed. Many have held that most of them came in one late storm, 3,900 million years ago.`},{from:`3925 Ma`,what:`The blow that made the ring of Imbrium, on the side that faces the Earth.`,or:fg},{from:`3740 Ma`,what:`Dark lava comes up and fills the low ground. The Moon begins to look as it does now.`,or:`The outlines of the lava plains are only roughly drawn.`}],mg={id:`assets/great-impact`,kind:`great-impact`,name:`The great impact`,regions:[{role:`at`,region:{in:`earth-moon`,place:{at:[0,0,0],radius:`6371 km`},scale:[`1000 km`,`8e6 km`],time:[`4519 Ma - 40 days`,`4519 Ma + 14 hours`]}}],about:`A world a little heavier than Mars ran into the young Earth. Both melted, and rock was thrown out from which the Moon came about.`,sure:`disputed`,sources:[{source:`kegerreis-2022`,where:`the weights, the angle and the speed of the great impact, and how fine a computation must be`},{source:`nimmo-2024`,where:`when the Moon formed, why many of its rocks are 4.35 billion years old, and how far off it was then`}],numbers:{touch:1.12,smaller:2308,heavy:1.02},files:{skin:`skin.bin`,bits:`bits.bin`,middles:`middles.bin`},body:{touched:`4519 Ma`,at:[4.99821,.13592,0],moved:[-2.69406,1.05516,3e-5],disputes:[{about:`When the great impact happened`,shown:{says:`4,519 million years ago, where the computed paths put it. It lies inside the likely range of 4,430 to 4,530`,source:`nimmo-2024`},others:[{says:`about 4,350 million years ago, the age of many of the Moon's rocks`,source:`the older reading of the same rocks, set out in Nimmo, Kleine and Morbidelli 2024`}]},{about:`How the great impact went`,shown:{says:`a world a little heavier than Mars met an almost finished Earth at 45 degrees, at the speed they fell together with`,source:`kegerreis-2022`},others:[{says:`other weights, angles and speeds can also give an Earth and a Moon of the right kind`}]},{about:`How soon the Moon was there`,shown:{says:`within hours. In this run a lump of 0.0144 Earths, a little more than the Moon, stays on a path between 3.7 and 6 Earth radii. The page says that this is disputed`,source:`bake/impact.cpp, in line with Kegerreis and others 2022`},others:[{says:`over months or years, out of a ring of rock and vapour`}]}],computed:[`The great impact: two worlds of rock and iron, as many bits of matter that press on and pull at one another (bake/impact.cpp).`,`How the two fell towards each other before that, as two bodies.`],chosen:[`The weights are 0.887 and 0.133 Earths, and they meet at 45 degrees.`,`The Sun was a third weaker than today, and stands where its light shows the shapes best.`,`In the last three hours that are shown, both worlds draw themselves round and cool a little sooner than in the run, so that they go over into the young Earth and the young Moon.`],limits:[`Whether a lump lasts needs about three million bits of matter or more to be settled (Kegerreis and others 2022). This run has 60,000. A run with 24,000 left a lump of 0.016 Earths as well, but it came nearer to the Earth and was torn down to a third of that.`,`In the run the rock keeps no strength, and heat does not leave it as light.`]}},hg={id:`assets/moon-blows`,kind:`moon-blows`,name:`The blows that marked the Moon`,regions:[{role:`at`,region:{in:`moon`,place:{at:[0,0,0],radius:`1740 km`},scale:[`20 km`,`400000 km`],time:[`4519 Ma + 14 hours`,`3050 Ma`]}}],about:`At first the Moon was a ball of molten rock. A crust grew over it, and stones of all sizes fell on the young Moon, fewer and fewer of them as time went on. The greatest left rings that can still be seen. Later, dark lava filled the low ground.`,sure:`disputed`,sources:[{source:`neumann-2015`,where:`where the great basins lie and how wide they are`},{source:`fassett-2012`,where:`the order in which they formed`},{source:`nesvorny-2023`,where:`how many craters there are on ground of each age, and the age of Imbrium`},{source:`su-2025`,where:`the age of the South Pole-Aitken basin`},{source:`orgel-2018`,where:`the age of Nectaris`},{source:`morbidelli-2018`,where:`blows that grew fewer all the time`},{source:`hiesinger-2011`,where:`the ages of the lava plains`},{source:`pike-1977`,where:`how deep a crater is and how high its rim stands`},{source:`elkins-tanton-2011`,where:`how long the molten rock lay bare, and that light rock then swam on it as a crust`},{source:`nimmo-2024`,where:`when the crust of the Moon was hard for good`}],numbers:{},files:{blows:`blows.bin`,rims:`rims.bin`,places:`places.bin`},body:{formed:`4519 Ma`,basins:[{name:`South Pole-Aitken`,blow:9868,wide:2400,age:4.25,storm:4.25},{name:`Coulomb-Sarton`,blow:10162,wide:672,age:4.245,storm:4.229},{name:`Bailly`,blow:10309,wide:299,age:4.242,storm:4.229},{name:`Dirichlet-Jackson`,blow:10401,wide:452,age:4.24,storm:4.208},{name:`Sikorsky-Rittenhouse`,blow:10633,wide:270,age:4.235,storm:4.202},{name:`Cruger-Sirsalis`,blow:10650,wide:430,age:4.235,storm:4.188},{name:`Milne`,blow:10721,wide:264,age:4.234,storm:4.188},{name:`Smythii`,blow:10880,wide:878,age:4.23,storm:4.167},{name:`Mendel-Rydberg`,blow:10885,wide:650,age:4.23,storm:4.167},{name:`Schiller-Zucchius`,blow:11103,wide:361,age:4.225,storm:4.146},{name:`Amundsen-Ganswindt`,blow:11332,wide:378,age:4.22,storm:4.125},{name:`Vaporum`,blow:11366,wide:410,age:4.219,storm:4.125},{name:`Nubium`,blow:11540,wide:690,age:4.215,storm:4.105},{name:`Asperitatis`,blow:11614,wide:730,age:4.213,storm:4.105},{name:`Poincare`,blow:11729,wide:312,age:4.21,storm:4.084},{name:`Lorentz`,blow:11901,wide:351,age:4.205,storm:4.063},{name:`Fecunditatis`,blow:11977,wide:690,age:4.203,storm:4.063},{name:`Fitzgerald-Jackson`,blow:12060,wide:600,age:4.2,storm:4.042},{name:`Birkhoff`,blow:12217,wide:334,age:4.195,storm:4.022},{name:`Ingenii`,blow:12366,wide:342,age:4.19,storm:4.001},{name:`Balmer-Kapteyn`,blow:12408,wide:265,age:4.188,storm:4.001},{name:`Serenitatis`,blow:12508,wide:923,age:4.185,storm:3.98},{name:`Apollo`,blow:12647,wide:492,age:4.18,storm:3.97},{name:`Freundlich-Sharonov`,blow:12797,wide:582,age:4.175,storm:3.96},{name:`Nectaris`,blow:12934,wide:885,age:4.17,storm:3.95},{name:`Korolev`,blow:13531,wide:417,age:4.145,storm:3.942},{name:`Mendeleev`,blow:13981,wide:331,age:4.12,storm:3.934},{name:`Hertzsprung`,blow:14352,wide:571,age:4.095,storm:3.926},{name:`Grimaldi`,blow:14658,wide:460,age:4.07,storm:3.918},{name:`Planck`,blow:14907,wide:321,age:4.045,storm:3.91},{name:`Moscoviense`,blow:15088,wide:421,age:4.02,storm:3.902},{name:`Crisium`,blow:15282,wide:1076,age:3.995,storm:3.894},{name:`Humorum`,blow:15438,wide:816,age:3.97,storm:3.886},{name:`Humboldtianum`,blow:15544,wide:618,age:3.945,storm:3.878},{name:`Imbrium`,blow:15652,wide:1321,age:3.92,storm:3.87},{name:`Schrodinger`,blow:15842,wide:326,age:3.865,storm:3.845},{name:`Orientale`,blow:15992,wide:937,age:3.81,storm:3.82}],plains:[{name:`Tranquillitatis`,blow:16211,wide:760,age:3.65},{name:`Nectaris`,blow:16212,wide:320,age:3.65},{name:`Fecunditatis`,blow:16252,wide:640,age:3.6},{name:`Australe`,blow:16253,wide:420,age:3.6},{name:`Humboldtianum`,blow:16254,wide:230,age:3.6},{name:`Marginis`,blow:16255,wide:300,age:3.6},{name:`Moscoviense`,blow:16256,wide:250,age:3.6},{name:`Ingenii`,blow:16257,wide:240,age:3.6},{name:`Orientale`,blow:16289,wide:300,age:3.55},{name:`Crisium`,blow:16321,wide:430,age:3.5},{name:`Nubium`,blow:16322,wide:600,age:3.5},{name:`Vaporum`,blow:16323,wide:230,age:3.5},{name:`Frigoris`,blow:16324,wide:330,age:3.5},{name:`Frigoris`,blow:16325,wide:300,age:3.5},{name:`Frigoris`,blow:16326,wide:300,age:3.5},{name:`Frigoris`,blow:16327,wide:260,age:3.5},{name:`Serenitatis`,blow:16345,wide:640,age:3.45},{name:`Humorum`,blow:16346,wide:380,age:3.45},{name:`Cognitum`,blow:16366,wide:370,age:3.4},{name:`Imbrium`,blow:16367,wide:1080,age:3.4},{name:`Insularum`,blow:16368,wide:480,age:3.4},{name:`Procellarum`,blow:16379,wide:560,age:3.35},{name:`Procellarum`,blow:16380,wide:520,age:3.35},{name:`Smythii`,blow:16401,wide:330,age:3.3},{name:`Procellarum`,blow:16402,wide:760,age:3.3},{name:`Procellarum`,blow:16403,wide:700,age:3.3},{name:`Procellarum`,blow:16408,wide:820,age:3.25}],disputes:[{about:`Whether most of the great blows came in one late storm`,shown:{says:`No. They grew fewer all the time from the start`,source:`morbidelli-2018`},others:[{says:`Most of the great basins formed within about 100 million years, some 3.9 billion years ago. This was first proposed from the ages of the rocks that Apollo brought back`,view:"Each basin keeps a second age for this view, under `storm`."}]},{about:`The age of Nectaris`,shown:{says:`4,170 million years`,source:`orgel-2018`},others:[{says:`4,210 to 4,290 million years`,source:`nesvorny-2023`},{says:`about 3,900 million years, if there was a late storm`}]}],measured:[`Where 37 great basins lie, how wide they are, and the order of 29 of them.`,`Where the lava plains lie, roughly how wide they are, and roughly when they came up.`],computed:[`How many craters wider than 20 km there are at each date, and how many there are of each width (bake/craters.py).`,`What the ground was like at 12 dates, how new each part of it was, and which later blow broke each part of a rim (bake/ground.cpp).`],chosen:[`Where each of the 16,373 smaller craters lies, by chance. None of them is a real one.`,`The ages of the basins between those that have been dated, evenly by their order. Eight basins are not in the published order and are taken as older than Nectaris.`,`A crust had closed over all of the molten rock 4,360 million years ago, just before the oldest crater that is shown. Molten rock lay bare for the first thousand years.`,`The ground is drawn 2.6 times too high.`,`The outlines of the lava are rough.`,`The lava stands up to 2 km above the mean ground in the widest plains, so that the old craters under it are covered.`,`Broken rock is bright at first and darkens in about 90 million years.`],limits:[`Craters narrower than 20 km are left out.`,`Every crater is round. A real one is a little longer one way when the stone came in low.`],to_replace:"Measured heights and craters can take the place of these without any change to the form. A map of heights needs the frame `moon` and a date, and a crater needs a place, a width, an age and a kind."}},gg={id:`assets/small-worlds`,kind:`small-worlds`,name:`The small worlds that became the Earth`,regions:[{role:`at`,region:{in:`solar-system`,place:{at:[0,0,0],radius:`2.6 au`},scale:[`0.004 au`,`12 au`],time:[`4564.6 Ma`,`4519 Ma`]}}],about:`When the gas had gone, two dozen small worlds were left between the Sun and Jupiter. They ran into one another until a few were left. One of them became the Earth.`,sure:`guess`,sources:[{source:`wisdom-holman-1991`,where:`how the ways of the small worlds are followed`},{source:`duncan-1998`,where:`the form of it that is used`},{source:`chambers-1999`,where:`how two that come close are followed`},{source:`nimmo-2024`,where:`when the last great blow fell`}],numbers:{},files:{orbits:`orbits.bin`,meets:`meets.bin`},body:{ends:`4519 Ma`,disputes:[{about:`How many small worlds there were`,shown:{says:`24, each about as heavy as Mars. The number, their weights and where they began are chosen. Another choice gives other ways and other dates`},others:[{says:`a few dozen to a hundred, with many smaller ones among them that calm their ways`},{says:`fewer, because the inner worlds grew mostly from pebbles while there was still gas`}]},{about:`When the last great blow to the Earth fell`,shown:{says:`4,519 million years ago, where this run put it. It lies inside the likely range of 4,430 to 4,530`,source:`nimmo-2024`},others:[{says:`about 4,350 million years ago, the age of many of the Moon's rocks`}]}],chosen:[`This run was kept out of four, because its last great blow to the Earth falls inside the likely range.`,`All distances of the run are scaled by 1.19, so that the Earth ends where it is.`,`Two that touch become one. In truth a glancing blow may leave two.`,`Between two of the moments that were kept, the ways are not those of the run. They change evenly from one to the next.`,`The way of each world is bent a little before it meets another, so that both are in the same place when they do.`,`The rubble is not from the run. Its bits leave in every direction, at about the speed that it takes to get away from the new world.`,`Before the gas had gone, each world goes round on the first way that the run gives it. They come into view bit by bit, because nobody knows when each was made.`],worlds:24,earth:7,before:[456e5,44432858,44430727,44430727,44425709,44425709,44412858.019073,44401975,44401975,44392858.038147,44383160,44383160,44372858.05722,44372653,44372653,44352858.076294,44332858.095367,44312858.114441,44292858.133514,44272858.152588,44252858.171661,44249402,44249402,44232858.190735,44212858.209808,44192857.752045,44172857.771118,44152857.790192,44132857.809265,44112857.828339,44092857.847412,44082287,44082287,44072857.866486,44052857.885559,44032857.904633,44028574,44028574,44012857.923706,43992857.94278,43972857.961853,43952857.980927,43932858,43912858.019073,43892858.038147,43872858.05722,43852858.076294,43832858.095367,43822798,43822798,43812858.114441,43792858.133514,43772858.152588,43732858.190735,43712858.209808,43706656,43706656,43692858.228882,43672857.771118,43652857.790192,43632857.809265,43592857.847412,43572857.866486,43552857.885559,43512857.923706,43492857.94278,43472857.961853,43432858,43392858.038147,43372858.05722,43332858.095367,43312858.114441,43272858.152588,43232858.190735,43192858.228882,43152857.790192,43112857.828339,43072857.866486,43032857.904633,42992857.94278,42952857.980927,42912858.019073,42852858.076294,42830850,42830850,42812858.114441,42752858.171661,42712858.209808,42652857.790192,42612857.828339,42552857.885559,42492857.94278,42432858,42372858.05722,42312858.114441,42252858.171661,42172857.771118,42112857.828339,42032857.904633,41972857.961853,41892858.038147,41812858.114441,41776594,41776594,41732858.190735,41652857.790192,41572857.866486,41492857.94278,41392858.038147,41312858.114441,41212857.732971,41112858.305176,41012857.923706,41010612,41010612,40912857.542236,40792857.656677,40692858.228882,40572858.343323,40472857.961853,40352858.076294,40212857.732971,40092857.847412,39972857.961853,39832857.61853,39692858.228882,39552857.885559,39412857.542236,39252857.694824,39092857.847412,38932858,38772858.152588,38704625,38704625,38592857.847412,38432858,38252857.694824,38052857.885559,37872857.580383,37672857.771118,37472857.961853,37272858.152588,37052857.885559,36832857.61853,36592857.847412,36372857.580383,36132857.809265,35872857.580383,35612858.305176,35352858.076294,35092857.847412,34812858.114441,34512857.923706,34506923,34506923,34212857.732971,33912857.542236,33592857.847412,33272858.152588,32952858.457764,32592857.847412,32252857.694824,31872858.534058,31512857.923706,31165480,31165480,31112858.305176,30732857.237061,30312857.160767,29892857.084473,29452858.457764,29310525,29310525,29012857.923706,28552858.839233,28072857.389648,27592857.847412,27092857.847412,26572857.389648,26032858.38147,25492857.465942,24912857.542236,24332857.61853,23732857.237061,23112858.305176,22492857.465942,21965636,21965636,21832857.61853,21152857.313354,20452858.457764,19752857.694824,19012857.923706,18252857.694824,17472858.915527,16672859.678467,15832859.525879,14992859.373291,14112858.305176,13192856.321533,12272858.152588,11312859.068115,10312859.068115,9312859.068115,8252857.694824,7172859.678467,6072857.389648,4932858,3752857.694824,2532856.474121,1292858.610352,12859.831055,.109514,0]}},_g={id:`assets/solar-birth-disc`,kind:`protoplanetary-disc`,name:`The disc the planets formed in`,regions:[{role:`at`,region:{in:`solar-system`,place:{at:[0,0,0],radius:`110 au`},scale:[`0.05 au`,`1000 au`],time:[`4568.1 Ma`,`4563.4 Ma`]}}],about:`A disc of gas and dust went round the young Sun for a few million years. Jupiter cleared a lane in it, dust piled up at the edges of the lane, and then the gas went.`,sure:`disputed`,sources:[{source:`desch-2023`,where:`the age of the first solids`},{source:`connelly-2012`,where:`the younger age of the first solids`},{source:`kruijer-2017`,where:`when Jupiter's core formed, and how long it stayed below 50 Earths`},{source:`srivastava-izidoro-2025`,where:`the set-up of the disc, Jupiter's lane, and the rings of dust`},{source:`weiss-2021`,where:`when the gas had gone, near the Sun and further out`}],numbers:{fine:{keys:[[`4568.12 Ma`,5.5],[`4566.92 Ma`,2.6],[`4565.92 Ma`,1.7],[`4565.02 Ma`,.7],[`4564.22 Ma`,.1],[`4563.42 Ma`,0]]},pebbles:{keys:[[`4568.12 Ma`,.6],[`4566.42 Ma`,2.2],[`4565.02 Ma`,1.8],[`4563.8 Ma`,.85],[`4563.42 Ma`,0]]},inner:{keys:[[`4568.12 Ma`,.09],[`4566.02 Ma`,.12],[`4565.42 Ma`,.6],[`4564.82 Ma`,2.6],[`4564.22 Ma`,4.6],[`4563.42 Ma`,7]]},soft:{keys:[[`4568.12 Ma`,.2],[`4565.42 Ma`,.35],[`4563.42 Ma`,.5]]},outer:{keys:[[`4568.12 Ma`,48],[`4566.42 Ma`,42],[`4564.42 Ma`,34],[`4563.42 Ma`,28]]},snow:{keys:[[`4568.12 Ma`,4.2],[`4566.42 Ma`,2.4],[`4563.42 Ma`,1.7]]},thick:.03,flare:.25,neighbour:12e-5,first_at:5.4,first_round:.1114,first_mark:{keys:[[`4568.02 Ma`,0],[`4567.42 Ma`,1],[`4566.92 Ma`,1.05],[`4566.62 Ma`,2],[`4566.22 Ma`,3]]},first_glow:{keys:[[`4566.92 Ma`,0],[`4566.42 Ma`,4e-4],[`4563.42 Ma`,1e-4]]},second_at:9.6,second_round:.6207,second_mark:{keys:[[`4567.62 Ma`,0],[`4566.62 Ma`,1],[`4566.02 Ma`,1.1],[`4565.42 Ma`,2]]},second_glow:{keys:[[`4566.12 Ma`,0],[`4565.52 Ma`,16e-5],[`4563.42 Ma`,4e-5]]},third_at:15.2,third_round:.8913,third_mark:{keys:[[`4567.42 Ma`,0],[`4565.42 Ma`,.8]]},fourth_at:23,fourth_round:.3183,fourth_mark:{keys:[[`4567.42 Ma`,0],[`4565.02 Ma`,.9]]}},files:{wakes:`wakes.bin`,means:`means.bin`},body:{disputes:[{about:`How long ago the first solids formed`,shown:{says:`4,568.42 million years ago, give or take 0.24`,source:`desch-2023`},others:[{says:`4,567.30 million years ago, give or take 0.16`,source:`connelly-2012`}]},{about:`When Jupiter grew large enough to clear its lane`,shown:{says:`about 2 million years after the first solids, early enough for chondrites to form in its rings at 2 to 3 million years`,source:`srivastava-izidoro-2025`},others:[{says:`not before 3 to 4 million years, when it passed 50 Earths`,source:`kruijer-2017`}]}],computed:[`The gas, the wakes, the lane and the pebbles: a two-dimensional flow round the Sun with a core of 20 Earths, a planet of 100 and one of 330 (bake/disc.cpp).`,`How the light of the Sun falls through the dust, for each picture.`],chosen:[`The eddies are drawn, not computed. They are carried round and pulled out as the gas would do it.`,`How dusty the disc is, its colours, and the cloud behind it. A hot star near by is possible but not known.`,`Where Saturn, Uranus and Neptune formed, and when. They are set near where they are now.`,`At rest years go by slowly enough to see the disc turn. Turns too quick to follow are slowed.`]}},e_={id:`assets/young-earth`,kind:`young-earth`,name:`The young Earth`,regions:[{role:`at`,region:{in:`earth`,place:{at:[0,0,0],radius:`6371 km`},scale:[`300 km`,`3e6 km`],time:[`4519 Ma + 14 hours`,`3050 Ma`]}}],about:`After the great impact the Earth was wrapped in rock vapour. Then its face was molten rock under steam. In a few million years it had a sea.`,sure:`guess`,sources:[{source:`zahnle-2007`,where:`how long the rock vapour, the molten face and the hot sea lasted, in the abstract and figure 5`},{source:`nimmo-2024`,where:`when the great impact fell`}],numbers:{vapour:1e3,molten:2e6,cooled:3e7},body:{struck:`4519 Ma`,disputes:[{about:`How long the sea stayed hot`,shown:{says:`about 30 million years, between the two that the source gives`,source:`zahnle-2007`},others:[{says:`10 to 20 million years, if the seabed sank quickly and took the carbon dioxide with it`,source:`zahnle-2007`},{says:`about 100 million years, if it sank slowly`,source:`zahnle-2007`}]}],chosen:[`Where the clouds and the islands were, and how much land there was: nobody knows`,`How long the day was: about five hours, as the great impact leaves it. It is kept at that, though the Moon made it longer`]}},t_=`// What every part of the disc shares. Lengths in here are in au, the distance from the Earth to the Sun. An angle is a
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
`,n_=ge(`1 au`),r_=86400,i_=[`first`,`second`,`third`,`fourth`],a_=(e,t)=>({[`${e}_at`]:{about:`How far out the ${t} planet goes round`,unit:`au`,usual:5,least:.1},[`${e}_round`]:{about:`How far round the ${t} planet was at noon on 1 January 2000`,usual:0},[`${e}_mark`]:{about:`Which mark the ${t} planet leaves on the gas: a picture of \`wakes\`, counted from 1, or between two`,usual:0,least:0,most:3},[`${e}_glow`]:{about:`The light that the ${t} planet gives off, against the Sun of today`,usual:0,least:0}}),o_=(e,{numbers:t},n)=>{let r=t[`${n}_at`],{round:i,arc:a}=mt(e,r**1.5*d/r_,t[`${n}_round`]);return[r,i,a,t[`${n}_mark`]]},s_=fe({id:`dust-disc`,about:`A disc of gas and dust round a young star, and the lanes that planets clear in it.`,draws:[`protoplanetary-disc`],asks:{fine:{about:`How much fine dust there is. It hides the disc, and shines in the light of the star`,least:0},pebbles:{about:`How many pebbles there are, in the same measure. They lie in a thin sheet`,least:0},inner:{about:`Where the disc begins`,unit:`au`,least:.01},soft:{about:`How soft that edge is, as a share of its distance`,usual:.2,least:.01,most:1},outer:{about:`Where the disc thins out`,unit:`au`},snow:{about:`Outside this the dust has ice on it`,unit:`au`,usual:2},thick:{about:`How thick the disc is at 1 au, as a share of the distance`,usual:.03},flare:{about:`How much thicker it is farther out, as a power of the distance`,usual:.25},neighbour:{about:`Light of a hot star near by, against sunlight at the Earth`,usual:0,least:0},...a_(`first`,`first`),...a_(`second`,`second`),...a_(`third`,`third`),...a_(`fourth`,`fourth`)},gives:{au:`f32`,dust:`vec4f`,edge:`vec4f`,neighbour:`f32`,glows:`vec4f`,first:`vec4f`,second:`vec4f`,third:`vec4f`,fourth:`vec4f`},state:(e,t)=>{let n=t.numbers,[r,i,a,o]=i_.map(n=>o_(e,t,n));return{au:t.radius/n_,dust:[n.fine,n.pebbles,n.thick,n.flare],edge:[n.inner,n.outer,n.soft,n.snow],neighbour:n.neighbour,glows:i_.map(e=>n[`${e}_glow`]),first:r,second:i,third:a,fourth:o}},tempo:`0.125 years`,pictures:{wakes:{from:`wakes`,format:`rg16float`,shape:`stack`,size:[1024,456,3],edge:`repeat`},column:{step:!0,format:`rgba16float`,size:[768,384],edge:`repeat`},face:{step:!0,format:`rgba16float`,size:[256,192],edge:`repeat`},shade:{step:!0,format:`rgba16float`,shape:`solid`,size:[256,24,128],edge:`repeat`}},lists:{means:{from:`means`,of:`vec2f`,count:1368}},steps:[{fills:`column`,when:`state`,shader:t_+`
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
`},{fills:`shade`,when:`state`,rounds:8,shader:t_+`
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
`},{fills:`face`,when:`state`,shader:t_+`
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
`}],parts:[{draw:`volume`,within:{box:[1,1,.42]},shader:t_+`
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
    // close to the star even the thin gas is bright, and it begins all at once
    let near = select(1e9, 0.06 * r / max(flat, 0.02), r < 2.0 * state.edge.x);
    return min(max(over / (steep + rises), 0.4 * h), near) / state.au;
  }
  return min(0.4 * h / max(steep, 0.02), 0.08 * r / max(flat, 0.02)) / state.au;
}
`},{draw:`strokes`,on:{sheet:[56,4]},shader:t_+`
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
`},{draw:`sparks`,count:i_.length,shader:t_+`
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
`}]}),c_=19.98,l_=(e,t)=>e[0]*t[0]+e[1]*t[1]+e[2]*t[2],u_=(e,t,n,r)=>[e*t[0]+n*r[0],e*t[1]+n*r[1],e*t[2]+n*r[2]],d_=(e,t,n,r)=>{let i=c_*n,a=Math.hypot(...e),o=u_(Math.sqrt(2*i/a)/Math.hypot(...t),t,0,t),s=l_(e,o),c=Math.sqrt(a**2*l_(o,o)-s**2),l=c**2/i,[u,d]=[l/a-1,s*c/(i*a)],f=u_(1/a,e,-s/i,o),p=u_(a/c,o,-s/(a*c),e),m=u_(d/a,e,u,p),h=d/(1+u),g=h+h**3/3+2*r/Math.sqrt(l**3/i),_=Math.cbrt(1.5*Math.abs(g)+Math.sqrt(2.25*g**2+1)),v=Math.sign(g)*(_-1/_);return u_(1,u_(l/2*(1-v*v),f,l*v,m),-1,e)},f_=`// What was worked out beforehand, and how to find what lies between two moments. Lengths are in radii of the Earth, and time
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
  // before they touch, two of the bodies lie inside the Earth. They have not come up yet, and do not fly in with the others
  if (body > 0u && dot(state.off, state.off) > 0.0 && dot(p, p) < 4.0) { return vec4f(0.0); }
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

/// In the last hours that are shown both worlds draw themselves round and their faces cool to one heat, 0 to 1. What tells of
/// the young Earth and of the young Moon goes on from there.
fn settled() -> f32 { return eased(11.5, 15.1, state.hour); }
/// How hot rock vapour looks from outside.
const VAPOUR = 2150.0;

/// The light that the melted Earth sends out, on average over its face.
fn shine() -> vec3f {
  let b = round_about(state.hour);
  let e = mix(middles_list[b.key * ROWS + 9u], middles_list[(b.key + 1u) * ROWS + 9u], b.part);
  return e.x * blackbody(outside(kelvin(e.y)));
}
`,p_=[64,...Array(8).fill(28)],m_=p_.reduce((e,t)=>e+t*t,0),h_=fe({id:`great-impact`,about:`Two worlds that run into one another, melt, and throw out the rock that a moon is made of.`,draws:[`great-impact`],asks:{touch:{about:`How long after the first kept moment the two worlds touch`,unit:`hours`,usual:1.12},smaller:{about:`How many of the kept bits of rock belong to the smaller world`,usual:0},heavy:{about:`How heavy both worlds are together`,unit:`Earths`,usual:1.02}},gives:{hour:`f32`,smaller:`f32`,off:`vec3f`},state:(e,t)=>{let n=t.numbers.touch+C(F(t.record.body.touched),e.when)/3600,{at:r,moved:i}=t.record.body;return{hour:n,smaller:t.numbers.smaller,off:n<0?d_(r,i,t.numbers.heavy,n):[0,0,0]}},reach:60,tempo:`0.1 hours`,lists:{skin:{from:`skin`,of:`u32`,count:66*m_},bits:{from:`bits`,of:`u32`,count:792e3},middles:{from:`middles`,of:`vec4f`,count:660}},parts:[{draw:`solid`,shape:{make:()=>{let e=new Float32Array(m_*3),t=new Float32Array(m_*2),n=new Uint8Array(m_*4),r=[],i=0;for(let[a,o]of p_.entries()){for(let s=0;s<o*o;s++){let[c,l]=[s%o,Math.floor(s/o)],[u,d]=[c/(o-1)*2-1,l/(o-1)*2-1],f=1-Math.abs(u)-Math.abs(d),[p,m]=f<0?[(1-Math.abs(d))*(u>=0?1:-1),(1-Math.abs(u))*(d>=0?1:-1)]:[u,d],h=Math.hypot(p,m,f);if(e.set([p/h,m/h,f/h],(i+s)*3),t.set([c/(o-1),l/(o-1)],(i+s)*2),n.set([a,0,0,255],(i+s)*4),c===o-1||l===o-1)continue;let[g,_,v,y]=[i+s,i+s+1,i+s+o,i+s+o+1];c<(o-1)/2==l<(o-1)/2?r.push(g,_,v,_,y,v):r.push(g,_,y,g,y,v)}i+=o*o}return{at:e,normal:e,uv:t,colour:n,faces:Uint32Array.from(r)}}},shader:f_+`// The faces of the worlds. Each of the nine balls knows how far the rock reaches from its own middle, in every direction.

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

/// How far the rock reaches from the middle of its body, in one direction.
fn reach_of(b: Between, body: u32, i: u32) -> f32 {
  let two = vec2f(f32(skin_list[b.key * TILES + i] & 4095u), f32(skin_list[(b.key + 1u) * TILES + i] & 4095u));
  let far = mix(two.x, two.y, b.part) * 2.0 / 4095.0;
  if (state.hour < 11.5 || far < 0.01) { return far; }
  let d = v_toward(body, i);
  // the Earth bulges, because it turns once in a few hours. The lump becomes as large as the Moon
  let round_ = select(0.2727, 1.0 / length(d / vec3f(1.03, 1.03, 0.94)), body == 0u);
  return mix(far, round_, settled());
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
  let far = reach_of(b, c.body, v.index);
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
    p[i] = v_toward(c.body, t) * reach_of(b, c.body, t);
  }
  let n = cross(p[0] - p[1], p[2] - p[3]);
  return normalize(n * select(-1.0, 1.0, dot(n, v.at) > 0.0) + v.at * 1e-9);
}
fn v_toward(body: u32, t: u32) -> vec3f {
  let k = t - first_of(body);
  return toward_of(body, vec2i(i32(k % sides(body)), i32(k / sides(body))));
}

/// Heat, where the rock lay on its own world, and how well that is still known. Smooth between the directions.
fn heard(body: u32, uv: vec2f) -> vec3f {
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
  let t = heard(body, at.uv);
  let heat = kelvin(t.x);
  var s = plain(mix(vec3f(0.17, 0.15, 0.14), vec3f(0.11, 0.115, 0.125), smoothstep(1.35, 1.5, length(at.at))), at.normal);
  s.rough = 0.95;
  // a glowing haze is thinner to look through at the rim
  let rim = 0.30 + 0.70 * clamp(dot(at.normal, at.toward), 0.0, 1.0);
  s.glow = blackbody(mix(outside(heat), VAPOUR, settled())) * rim;
  // The lines were level when the worlds were whole. The rock carries them, so they show how it was dragged and stirred, until
  // it has melted
  if (t.z > 0.82 && heat < 3000.0) { s.rule = vec2f(t.y, at.at.z) * eye.unit; } else { s.hand = BARE; }
  return s;
}
`},{draw:`strokes`,on:{kept:18e3,pieces:8},shader:f_+`// Melted rock and spray, each bit as the way that it takes in a few minutes.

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
  // what still flies about after half a day is cold and dark, and thins out
  let thin = eased(15.1, 9.0, hour);
  return Way(at, here * here * bold * thin, mix(melted, spray, t.loose));
}

/// How many years long a stroke is. While time runs so fast that a bit goes farther in one picture, it is as long as that.
fn stay(bit: Bit) -> f32 {
  return max((0.14 + 0.16 * smoothstep(2.0, 7.0, state.hour)) / HOURS, now.shutter);
}
`}]}),g_=`// The list of blows, the oldest first, and what lava came up among them.

const BLOWS = 16437u;
/// The radius of the Moon in kilometres.
const KM = 1737.4;

struct Blow {
  /// The way to its middle.
  toward: vec3f,
  /// How wide the hole became, in kilometres.
  wide: f32,
  /// A number of its own, from 0 to 255.
  own: f32,
  /// 0 for a crater, 1 for a great basin, 2 for a plain of lava.
  kind: u32,
  /// How wide its inner ring is against the rim. 0 if it has none.
  ring: f32,
  /// How many million years have gone by since. Less than 0 for one that is still to come.
  ago: f32,
}

fn blow_of(i: u32) -> Blow {
  let b = blows(i);
  let z = unpack2x16snorm(b.y).x;
  let bits = b.y >> 16u;
  return Blow(normalize(vec3f(unpack2x16snorm(b.x), z)), bitcast<f32>(b.z), f32(bits & 255u), (bits >> 8u) & 3u,
    f32(bits >> 10u) / 63.0, ago_of(i));
}
fn ago_of(i: u32) -> f32 { return bitcast<f32>(blows(i).w) - state.age; }

/// How far the edge lies from the middle, against a true round. \`much\` is how uneven it is.
fn edge(a: f32, own: f32, much: f32) -> f32 {
  return 1.0 + much * (0.5 * sin(a * 2.0 + own * 1.7) + 0.4 * sin(a * 3.0 + own * 2.9) + 0.35 * sin(a * 5.0 + own * 4.1)
    + 0.25 * sin(a * 8.0 + own * 0.7) + 0.18 * sin(a * 13.0 + own * 3.3));
}

/// How new the ground still looks that is so many million years old, 1 to 0. A blow lights up for a moment when millions of
/// years go by in a second, so that none is missed. When time stands still, there is nothing left of that.
fn molten(ago: f32) -> f32 {
  let rush = abs(now.pace) * 1e-6;
  if (ago < 0.0 || rush <= 0.0) { return 0.0; }
  return exp(-ago / (0.30 * rush));
}
/// The colour of rock that cools down. It is far brighter than all else here, and an eye that takes it in sees it like this.
fn embers(glow: f32) -> vec3f {
  let hot = blackbody(mix(1250.0, 2100.0, glow));
  return hot / max(grey(hot), 1e-9);
}
`,__=F(`0 Ma`),e1=(e,t,n)=>{let r=Math.min(1,Math.max(0,Math.log(e/t)/Math.log(n/t)));return 1-r*r*(3-2*r)},t1=fe({id:`moon-blows`,about:`The face of the Moon while it was struck, and while lava filled its low ground.`,draws:[`moon-blows`],asks:{relief:{about:`How many times too high the ground is drawn`,usual:2.6},bare:{about:`How long it was before a crust swam on the molten rock`,unit:`years`,usual:1e3},hard:{about:`When a crust had closed over the molten rock`,unit:`million years ago`,usual:4360}},gives:{age:`f32`,relief:`f32`,fresh:`f32`,bare:`f32`,heat:`f32`,hard:`f32`},state:({when:e},{numbers:t,record:n})=>{let{formed:r}=n.body,i=Math.max(1e-6,C(F(r),e)/d),a=C(e,__)/d/1e6,o=Math.min(1,Math.max(0,(a-t.hard)/100));return{age:a,relief:t.relief,heat:o*o*(3-2*o),hard:t.hard,fresh:e1(i,.002,1),bare:e1(i,t.bare/10,t.bare*5)}},maps:{rise:{of:`height`,usual:0,since:`since`},lava:{of:`lava`,usual:0,since:`since`}},lists:{blows:{from:`blows`,of:`vec4u`,count:16437},rims:{from:`rims`,of:`vec2u`,count:24315},places:{from:`places`,of:`u32`,count:218835}},parts:[{draw:`ground`,between:[-16e3,16e3],shader:g_+`// The face of the Moon. How high it is, when each place last changed and where lava lies was worked out beforehand.

fn height(at: Ground) -> f32 { return rise(at) * state.relief; }
fn slope(at: Ground) -> vec2f { return rise_slope(at) * state.relief; }

fn ground(at: Ground) -> Surface {
  let dark = lava(at);
  // in million years
  let ago = rise_ago(at) * 1e-6;
  // broken rock is bright at first, and darkens in some hundred million years
  let fresh = exp(-max(ago, 0.0) / 90.0) * (1.0 - dark);
  var s = plain(mix(vec3f(0.135, 0.128, 0.118) * (1.0 + 0.75 * fresh), vec3f(0.052, 0.054, 0.060), dark), at.normal);
  s.rough = 1.0;
  // the lines go round the Moon, and the ground lifts them
  let round_ = asin(clamp(at.up.z, -1.0, 1.0));
  s.rule = vec2f(round_ * KM * 1000.0 + 5.0 * at.height, 1e30);
  // the crust itself is as old as the day on which it closed, and that was no blow
  let struck = select(0.0, molten(ago), state.age + ago < state.hard - 1.0) * (0.80 + 0.30 * noise(at.up * 13.0));
  if (struck > 0.004) {
    s.colour *= 1.0 - 0.95 * eased(0.0, 0.30, struck);
    s.glow = embers(struck) * 0.6 * struck * sqrt(struck) * (0.35 + 0.65 * clamp(dot(at.up, to_eye(at.up)), 0.0, 1.0));
  }
  if (state.heat > 0.0) {
    let melt = melt_at(at.up);
    s.colour *= 1.0 - 0.8 * melt.w;
    s.glow += melt.rgb * (0.30 + 0.70 * clamp(dot(at.up, to_eye(at.up)), 0.0, 1.0));
  }
  return s;
}

/// How molten rock shines through at a place, and how much of it lies bare. At first there is only a thin dark skin on it that
/// keeps breaking up. Then plates of light rock come up and grow together, and the cracks between them stay hot the longest.
fn melt_at(up: vec3f) -> vec4f {
  let bent = up + 0.05 * noise(up * 9.0);
  let large = cells(bent * 4.2);
  let small = cells(bent * 10.0 + 7.0);
  let gaps = vec2f(large.next - large.near, small.next - small.near);
  let torn = max(eased(0.18, 0.02, gaps.x), 0.6 * eased(0.16, 0.02, gaps.y));
  let sea = mix(blackbody(1150.0) * 0.4, blackbody(1650.0), torn) + blackbody(2100.0) * state.fresh;
  let wide = vec2f(0.20, 0.10) * state.heat;
  let crack = max(eased(wide.x, 0.2 * wide.x, gaps.x), 0.5 * eased(wide.y, 0.2 * wide.y, gaps.y)) * eased(0.0, 0.2, state.heat);
  return vec4f(mix(blackbody(1500.0) * crack, sea, state.bare), mix(crack, 1.0, state.bare));
}
`},{draw:`lines`,count:24315,pieces:16,shader:g_+`// The rims of the craters, each as a few strokes of the pen. Where a later blow has broken a rim, or lava has covered it, the
// stroke has a gap from that day on.

/// The places along a stroke at which it is known how high the rim stands and what broke it.
const PLACES = 9u;
const NEVER = 0xffffu;

/// How much of a rim is left at one of its places, and how high it stands there in metres.
fn left_at(place_: u32) -> vec2f {
  let p = places(place_);
  let who = p & 0xffffu;
  let whole = who == NEVER || ago_of(min(who, BLOWS - 1u)) < 0.0;
  return vec2f(select(0.0, 1.0, whole), f32(bitcast<i32>(p) >> 16u) * 0.5);
}

fn line(i: u32, along: f32) -> Thread {
  let none = Thread(GONE, 0.0, vec3f(0.0), 0.0);
  let r = rims(i);
  let b = blow_of(r.x & 0xffffu);
  if (b.ago < 0.0) { return none; }
  let which = r.y >> 24u;
  let radius = 0.5 * b.wide / KM * select(select(1.45, b.ring, which == 1u), 1.0, which == 0u);
  // what is only a few pixels wide is left to the ground
  let size = 0.5 * b.wide / KM / pixel_at(b.toward);
  let seen = eased(2.5, 6.0, size);
  if (seen <= 0.0 || dot(to_eye(b.toward), b.toward) < -0.35 - radius) { return none; }

  let a = 6.28318530718 * (f32((r.x >> 16u) & 255u) + along) / f32((r.x >> 24u) + 1u);
  let c = b.toward;
  let t = normalize(cross(select(vec3f(0.0, 0.0, 1.0), vec3f(1.0, 0.0, 0.0), abs(c.z) > 0.9), c));
  let out_ = t * cos(a) + cross(c, t) * sin(a);
  let uneven = select(edge(a, b.own, select(0.03, 0.02, b.wide > 250.0)), edge(a, b.own + 9.0, 0.06), which == 1u);
  let d = c * cos(radius * uneven) + out_ * sin(radius * uneven);

  let step_ = along * f32(PLACES - 1u);
  let low = min(u32(step_), PLACES - 2u);
  let first = r.y & 0xffffffu;
  let there = mix(left_at(first + low), left_at(first + low + 1u), step_ - f32(low));
  let front = eased(0.0, 0.12, dot(to_eye(d), d));

  // the wall that faces the Sun is the far one, and there the pen presses hardest
  let up = dot(d, lamp.toward);
  let day = eased(-0.03, 0.10, up);
  let sunny = max(-dot(out_, normalize(lamp.toward - d * up)), 0.0);
  let grazing = 1.0 - 0.6 * eased(0.2, 0.9, up);
  let hot = molten(b.ago);
  let wide = (0.30 + 1.7 * sunny * grazing * eased(3.0, 40.0, size)) * day * select(0.6, 1.0, which == 0u) + 2.0 * hot;
  let light = lamp.light * mix(vec3f(0.20, 0.215, 0.235), vec3f(0.62, 0.58, 0.50), sunny) + embers(hot) * hot;
  return Thread(d * (1.0 + there.y * state.relief / (KM * 1000.0) + 2.0 * pixel_at(d)), wide * seen * front * there.x, light, 1.0);
}
`}]}),n1=`// Where the small worlds are. Lengths are in au and times in years, so that a world at 1 au goes round once in 1.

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
`,r1=(e,{ends:t,before:n})=>{let r=C(e.when,F(t))/d,[i,a]=[0,n.length-1];for(;a-i>1;){let e=i+a>>1;n[e]>=r?i=e:a=e}let o=n[i]-n[i+1],s=Math.min(1,Math.max(0,(n[i]-r)/o)),c=s*o;return{row:i,part:s,gone:c,left:o-c,until:n[i],next:n[i+1]}},i1=2**24,a1=fe({id:`small-worlds`,about:`Small worlds that go round a young star and run into one another, with the rubble that each blow throws out.`,draws:[`small-worlds`],asks:{},gives:{au:`f32`,row:`u32`,part:`f32`,steps:`u32`,rest:`f32`,gone:`f32`,left:`f32`,until:`f32`,next:`f32`,earth:`u32`,clear:`f32`},state:(e,t)=>{let n=t.record.body,r=r1(e,n),i=Math.min(i1-1,Math.floor(r.part*i1));return{...r,au:t.radius/ge(`1 au`),steps:i,rest:r.part*i1-i,earth:n.earth,clear:r.row>0?1:r.part}},tempo:`0.1 years`,lists:{orbits:{from:`orbits`,of:`vec4f`,count:15408},meets:{from:`meets`,of:`vec4f`,count:57}},parts:[{draw:`strokes`,on:{kept:1080,pieces:96},shader:n1+`// The ways of the worlds, and of the rubble that was thrown out where two of them met.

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
  let here = near_by() * (0.40 + 0.75 * sqrt(r.heavy)) * mix(1.0, 0.24 + 0.22 * r.heavy, many) * select(1.0, many, q > 0u);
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
  let here = near_by() * (0.08 + 0.28 * bit.chance.z) * left * (0.5 + sqrt(m.heavy));
  return Way(at / state.au, here, mix(0.10 * lamp.light * vec3f(1.0, 0.8, 0.6), embers(glow), glow));
}

/// A way is as wide as the pen makes it. Close to a world that would be far too wide, so there the ways give way to the world.
/// Before that they come up out of the last gas.
fn near_by() -> f32 { return eased(0.03, 0.15, now.across * state.au) * eased(0.0, 1.0, state.clear); }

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
`},{draw:`sparks`,count:43,shader:n1+`// The worlds themselves, as points. One that goes round too quickly to be seen is a ring, which its way shows.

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
  // from close by it is a ball, and that is drawn by what tells of the blow
  let wide = now.across * state.au;
  let far = eased(0.0, 1.0, state.clear) * eased(0.006, 0.02, wide) * pow(min(wide / 2.0, 1.0), 1.5);
  return Spark(at / state.au, radius / state.au, light * 3e6 * far);
}
`}]}),o1=(e,t,n)=>{let r=Math.min(1,Math.max(0,Math.log(e/t)/Math.log(n/t)));return r*r*(3-2*r)},s1=fe({id:`young-earth`,about:`A world that was melted by a great impact, while it cools, gathers clouds and gets a sea.`,draws:[`young-earth`],asks:{vapour:{about:`How long hot rock vapour lay all round it`,unit:`years`,usual:1e3},molten:{about:`How long its face stayed molten`,unit:`years`,usual:2e6},cooled:{about:`How long the sea stayed hot`,unit:`years`,usual:3e7},day:{about:`How long a day was`,unit:`hours`,usual:5},land:{about:`How much of it stood above the sea`,usual:.03,least:0,most:1}},gives:{vapour:`f32`,molten:`f32`,hot:`f32`,land:`f32`,smear:`f32`,bulge:`f32`},state:({when:e,shutter:t},{numbers:n,record:r})=>{let i=F(r.body.struck),a=Math.max(1e-6,C(i,e)/d);return{vapour:1-o1(a,n.vapour/2,n.vapour*2),molten:1-o1(a,n.molten/2,n.molten*1.6),hot:1-o1(a,n.molten*2,n.cooled),land:n.land,smear:Math.min(1,t*u*24/n.day*2),bulge:.06*(1-.85*o1(a,1e5,1e9))}},parts:[{draw:`solid`,shape:{ball:96},shader:`// The face of the young Earth. Its lines go round it, and the clouds bend them.

fn place(v: Vertex) -> vec3f { return v.at * vec3f(vec2f(1.0 + 0.5 * state.bulge), 1.0 - state.bulge); }

/// A place in the pattern of the clouds. What lies side by side on one round runs together while it turns too quickly.
fn carried(p: vec3f, wide: vec2f) -> vec3f {
  return vec3f(p.xy * wide.x * (1.0 - state.smear) + 5.0 * state.smear, p.z * wide.y);
}

/// How much cloud there is, about 0 to 1. Winds draw it out along the rounds, and it curls where two of them meet.
fn cloud(p: vec3f, pixel: f32) -> f32 {
  let bent = p + 0.10 * swirl(carried(p, vec2f(2.2, 3.0))) + 0.030 * swirl(carried(p, vec2f(6.0, 8.0)) + 9.0);
  return 0.5 + 0.72 * fbm(carried(bent, vec2f(2.4, 5.0)) + 3.0, pixel * 5.0) + 0.07 * sin(p.z * 15.0 + 3.0 * noise(carried(p, vec2f(1.5, 2.0))));
}

fn surface(at: Point) -> Surface {
  let p = normalize(at.at);
  let pixel = pixel_at(at.at);
  let c = cloud(p, pixel);
  let rim = 0.30 + 0.70 * clamp(dot(at.normal, at.toward), 0.0, 1.0);

  // below the clouds: molten rock with a thin crust that breaks up, or a sea with a little land
  let bent = p + 0.05 * noise(p * 9.0);
  let plates = cells(bent * 5.0);
  let crack = eased(0.16, 0.02, plates.next - plates.near) * (1.0 - state.smear);
  let ember = mix(blackbody(1150.0) * 0.4, blackbody(1650.0), crack + 0.22 * state.smear) * state.molten;
  let high = fbm(p * 2.6 + 40.0, pixel * 2.6);
  let shore = eased(0.0, 0.03, high - mix(0.62, 0.0, sqrt(state.land))) * (1.0 - state.smear) * (1.0 - state.molten);
  let ground = mix(mix(vec3f(0.030, 0.052, 0.066), vec3f(0.13, 0.115, 0.095), shore), vec3f(0.045), state.molten);

  // steam hides most of it at first, and draws back as the sea cools
  let open = mix(0.46, mix(0.56, 0.30, state.hot), 1.0 - state.molten);
  let soft = 1.0 + 2.0 * state.smear;
  let hides = eased(open - 0.10 * soft, open + 0.14 * soft, c) * (1.0 - state.vapour);
  let white = vec3f(0.62, 0.60, 0.56) * (0.62 + 0.5 * eased(open, 1.0, c));
  var s = plain(mix(ground, white, hides), at.normal);
  s.rough = 1.0;
  s.glow = ember * (1.0 - hides) * rim * (1.0 - state.vapour);
  // at first it is wrapped in rock vapour, as hot as the filament of a lamp
  s.glow += blackbody(2120.0 + 900.0 * (c - 0.5)) * rim * state.vapour;
  s.rule = vec2f((asin(clamp(p.z, -1.0, 1.0)) + 0.055 * (c - 0.5)) * eye.unit, 1e30);
  return s;
}
`}]}),c1=[{id:`universe`,name:`The universe`,in:null,kind:`space`,across:`200 Gly`,stretch:{keys:[[{bang:758971e-42},1e-24],[{bang:240008e-41},177828e-29],[{bang:758971e-41},316228e-29],[{bang:240008e-40},562341e-29],[{bang:758971e-40},1e-23],[{bang:240008e-39},177828e-28],[{bang:758971e-39},316228e-28],[{bang:240008e-38},562341e-28],[{bang:758971e-38},1e-22],[{bang:240008e-37},177828e-27],[{bang:758971e-37},316228e-27],[{bang:240008e-36},562341e-27],[{bang:758971e-36},1e-21],[{bang:240008e-35},177828e-26],[{bang:758971e-35},316228e-26],[{bang:240008e-34},562341e-26],[{bang:758971e-34},1e-20],[{bang:240008e-33},177828e-25],[{bang:758971e-33},316228e-25],[{bang:240008e-32},562341e-25],[{bang:758971e-32},1e-19],[{bang:240008e-31},177828e-24],[{bang:758971e-31},316228e-24],[{bang:240008e-30},562341e-24],[{bang:758971e-30},1e-18],[{bang:240008e-29},177828e-23],[{bang:758971e-29},316228e-23],[{bang:240008e-28},562341e-23],[{bang:758971e-28},1e-17],[{bang:240008e-27},177828e-22],[{bang:758971e-27},316228e-22],[{bang:240008e-26},562341e-22],[{bang:758971e-26},1e-16],[{bang:240008e-25},177828e-21],[{bang:758971e-25},316228e-21],[{bang:240008e-24},562341e-21],[{bang:758971e-24},1e-15],[{bang:240008e-23},177828e-20],[{bang:758971e-23},316228e-20],[{bang:240008e-22},562341e-20],[{bang:758971e-22},1e-14],[{bang:240008e-21},177828e-19],[{bang:758971e-21},316228e-19],[{bang:240008e-20},562341e-19],[{bang:758971e-20},1e-13],[{bang:240008e-19},177828e-18],[{bang:758971e-19},316228e-18],[{bang:240008e-18},562341e-18],[{bang:758971e-18},1e-12],[{bang:240008e-17},177828e-17],[{bang:758971e-17},316228e-17],[{bang:240008e-16},562341e-17],[{bang:758971e-16},1e-11],[{bang:240008e-15},177828e-16],[{bang:758971e-15},316228e-16],[{bang:2.40008e-9},562341e-16],[{bang:7.58971e-9},1e-10],[{bang:2.40008e-8},177828e-15],[{bang:7.5897e-8},316228e-15],[{bang:2.40007e-7},562341e-15],[{bang:7.5897e-7},1e-9],[{bang:240007e-11},1.77828e-9],[{bang:758968e-11},3.16228e-9],[{bang:240006e-10},5.62341e-9],[{bang:758962e-10},1e-8],[{bang:240003e-9},1.77828e-8],[{bang:758943e-9},3.16228e-8],[{bang:.00239992},5.62341e-8],[{bang:.00758884},1e-7],[{bang:.0239959},1.77828e-7],[{bang:.0758696},3.16228e-7],[{bang:.239853},5.62341e-7],[{bang:.758104},1e-6],[{bang:2.39521},177828e-11],[{bang:7.56242},316228e-11],[{bang:23.848},562341e-11],[{bang:75.0453},1e-5],[{bang:235.286},177828e-10],[{bang:733.079},316228e-10],[{bang:2260.55},562341e-10],[{bang:6858.36},1e-4],[{bang:20319.8},177828e-9],[{bang:58347},316228e-9],[{bang:161532},562341e-9],[{bang:430848},.001],[{bang:1111370},.00177828],[{bang:2790520},.00316228],[{bang:6868540},.00562341],[{bang:0xfe7054},.01],[{bang:40116900},.0177828],[{bang:95960500},.0316228],[{bang:228719e3},.0562341],[{bang:543847e3},.1],[{bang:128972e4},.177828],[{bang:303311e4},.316228],[{bang:687044e4},.562341],[{bang:74913e5},.6],[{bang:913689e4},.7],[{bang:107493e5},.8],[{bang:123038e5},.9],[{bang:13787e6},1],[{bang:151936e5},1.1],[{bang:171601e5},1.25],[{bang:200858e5},1.5],[{bang:229055e5},1.77828],[{bang:248857e5},2],[{bang:318342e5},3],[{bang:327446e5},3.16228],[{bang:406919e5},5],[{bang:42735e6},5.62341],[{bang:527532e5},10]],between:`ratio`,powers:!0},sources:[{source:`planck-2018`,where:`table 2`}]},{id:`milky-way`,name:`The Milky Way`,in:`universe`,kind:`space`,across:`600 kly`,turn:{kind:`still`,turn:[.483210692504,-.196253760601,-.699229748831,.488947488438]},sources:[`gravity-2019`]},{id:`solar-system`,name:`The Solar System`,in:`milky-way`,kind:`space`,across:`2 ly`,time:[`4568.6 Ma`,null],move:{kind:`orbit`,half:`8178 pc`,eccentricity:0,inclination:180,node:180,nearest:0,start:0,days:84e9},turn:{kind:`still`,turn:[-.373820806502,.334192173402,.644789400841,.576905732704]},lamp:{light:{keys:[[`4568.6 Ma`,3.4],[`4568.12 Ma`,3.4],[`4567.42 Ma`,2.2],[`4566.42 Ma`,1.5],[`4563.42 Ma`,.95],[`4530 Ma`,.7],[`3000 Ma`,.79],[`2000 Ma`,.86],[`1000 Ma`,.93],[`0 Ma`,1]],between:`straight`},warmth:{keys:[[`4568.12 Ma`,4050],[`4567.42 Ma`,4150],[`4566.42 Ma`,4250],[`4563.42 Ma`,4350],[`4530 Ma`,5600],[`0 Ma`,5772]],between:`straight`},radius:{keys:[[`4568.12 Ma`,2468e6],[`4567.42 Ma`,187e7],[`4566.42 Ma`,1541e6],[`4563.42 Ma`,1167e6],[`4530 Ma`,61e7],[`0 Ma`,6957e5]],between:`straight`}},sources:[`gravity-2019`,{source:`gough-1981`,where:`the light of the young Sun`}]},{id:`earth-moon`,name:`The Earth and the Moon`,in:`solar-system`,kind:`space`,across:`3000000 km`,time:[`4540 Ma`,null],move:{kind:`orbit`,half:`1.00000261 au`,eccentricity:.01671123,inclination:-1531e-8,node:0,nearest:102.93768193,start:357.52688973,days:365.259647155,drift:{node:0,nearest:.32327364}},sources:[{source:`standish-approx-pos`,where:`table 1`}]},{id:`earth`,name:`The Earth`,in:`earth-moon`,kind:`globe`,radii:[6378137,6356752.314245],across:`150000 km`,time:[`4540 Ma`,null],turn:{kind:`spin`,north:[0,.397777156,.917482062],days:.997269566329,start:100.460618,sway:-25772},sources:[`wgs84`]},{id:`moon`,name:`The Moon`,in:`earth-moon`,kind:`globe`,radii:[1737400,1737400],across:`70000 km`,time:[`4519 Ma + 14 hours`,null],move:{kind:`orbit`,half:{keys:[[`4519 Ma + 14 hours`,23927690],[`4519 Ma + 300 years`,24167373],[`4519 Ma + 3000 years`,25890310],[`4519 Ma + 30000 years`,32750963],[`4519 Ma + 300000 years`,45788603],[`4519 Ma + 3000000 years`,65119705],[`4519 Ma + 20000000 years`,87173170],[`4519 Ma + 70000000 years`,0x64cda90],[`4350 Ma`,121049e3],[`3200 Ma`,295932950],[`2460 Ma`,320079040],[`1400 Ma`,339383170],[`620 Ma`,370919620],[`270 Ma`,375570450],[`0 Ma`,383397800]],between:`ratio`},eccentricity:.0549006,inclination:{keys:[[`4519 Ma`,0],[`4350 Ma`,5.1453964]]},node:125.0445479,nearest:318.3086986,start:[[`4519 Ma + 14 hours`,338.8586],[`2000-01-01 12:00`,134.9632012]],days:{keys:[[`4519 Ma + 14 hours`,.429605721343],[`4519 Ma + 300 years`,.436076882104],[`4519 Ma + 3000 years`,.483531500386],[`4519 Ma + 30000 years`,.687947042405],[`4519 Ma + 300000 years`,1.13724748892],[`4519 Ma + 3000000 years`,1.92880149075],[`4519 Ma + 20000000 years`,2.98739847532],[`4519 Ma + 70000000 years`,3.98869913197],[`4350 Ma`,4.88833212634],[`3200 Ma`,18.6856788954],[`2460 Ma`,21.0186466896],[`1400 Ma`,22.9485024004],[`620 Ma`,26.2203573086],[`270 Ma`,26.7150516445],[`0 Ma`,27.554549886]],between:`ratio`},drift:{node:-1935.5332601,nearest:6003.1500178}},turn:{kind:`locked`,north:[-.022608914,-.015480555,.999624524]},sources:[{source:`meeus-1998`,where:`chapter 47`},{source:`archinal-2018`,where:`tables 1, 2 and 4`},{source:`nimmo-2024`,where:`how far off it was 4.35 billion years ago`},{source:`farhat-2022`,where:`tables 2 and 3, how far off it was at five later dates`}]}],l1=e=>46239*Math.expm1(26560/5772)/Math.expm1(26560/e),u1=(e,t,n)=>{let r={record:t,radius:n,numbers:{...Object.fromEntries(Object.entries(e.asks).map(([e,t])=>[e,t.usual??0])),...t.numbers}};return t=>e.state({when:t,shutter:0},r)},d1={"great-impact":async({file:e,record:t})=>{let n=new Float32Array(await e(t.files.middles)),r=n.length/40,i=F(t.body.touched),a=t.numbers.touch;return e=>{let t=a+C(i,e)/3600,o=0;for(;o<r-2&&n[(o+1)*40+3]<=t;)o++;let[s,c]=[n[o*40+3],n[(o+1)*40+3]],l=Math.min(1,Math.max(0,(t-s)/(c-s))),[u,d]=[36,37].map(e=>n[o*40+e]*(1-l)+n[(o+1)*40+e]*l),f=250*2**(6*d),p=rs(11.5,15.1,t);return u*l1(es(1150+1250*(1-Math.exp(-Math.max(f-2300,0)/3e3)),2150,p))}},"moon-blows":async({form:e,record:t})=>{let n=u1(e,t,1737400);return e=>{let{fresh:t,bare:r}=n(e);return t*l1(2100)+r*.05}},"young-earth":async({form:e,record:t})=>{let n=u1(e,t,6371e3);return e=>{let{vapour:t,molten:r}=n(e);return t*l1(2150)+(1-t)*r*.05}}},f1=e=>document.querySelector(e),$=f1(`canvas`),p1=f1(`h1`),[m1,h1]=document.querySelectorAll(`main p`),g1=f1(`output`),_1=f1(`button`),e0=f1(`input`),t0=new URLSearchParams(location.search),n0=(e,t)=>Number(t0.get(e)??t),r0=Object.assign({"../../../content/assets/great-impact/bits.bin":e,"../../../content/assets/great-impact/middles.bin":t,"../../../content/assets/great-impact/skin.bin":n,"../../../content/assets/moon-blows/blows.bin":r,"../../../content/assets/moon-blows/places.bin":i,"../../../content/assets/moon-blows/rims.bin":a,"../../../content/assets/small-worlds/meets.bin":`data:application/octet-stream;base64,1qhyP8i0gb/Am706Q5AjPprgdECZVHBAg/swPQAAAAAAAJBBAACYQWJ9KUwAAAAAmeAXv7O5Hj/AO2y5QZ8oPkUvm8D7kpTA/fXxOwAAAAAAAOBAAAAAQXt4KUwAAAAAZ68aPw7K7r6tGoQ6FqRZPp++iEDUa7tAeZuVvQAAAAAAAKBAAACAQE5hKUwAAAAAKLmLvvZ2ED+N6OI6hSUePiO64sBDIlvASn3avQAAAAAAAIA/AAAAAO5OKUwAAAAA/Zs6vqfohT8EeN07hZlWPjVMvsDW2oS/z7VOPQAAAAAAAEBBAAAwQatEKUwAAAAA+o2CPzZfj7zi6NG8MZRzPvmt0j3BatBAtftBOwAAAAAAACBBAAAQQU7MKEwAAAAAopitP2t25D2dBaI73QdgPmIJML43TrRAgyDaPQAAAAAAAJBBAAC4QRwpKEwAAAAAu81Kv/yV3j42i4k7NWORPrtXUMBkKL7AEyCrPAAAAAAAAOBAAABwQaj0J0wAAAAABFTAvnQbBD9Z5r08N09VPrHLz8A8YovAj33QOwAAAAAAAIA/AADAQLQrJ0wAAAAAJ8wav6p1rb0mSi27t3qOPjIkpz9gAAHBtGSPPQAAAAAAAIA/AAAAQEi6JkwAAAAAqjpGP0XNmb4DOAC8PzX+PkLbI0Ainc5A9Fp1PgAAAAAAAOBAAACgQABjI0wAAAAA7flIv0f3Ej8q56Y9bZCJPtWQjMD/epvAyweIvgAAAAAAAEBBAACAQXRdH0wAAAAAckdVP0mIVDzS8Py8AcEUP3PbRr4nJt9ArNt4ugAAAAAAAOBAAABAQG1xHEwAAAAAuldsv781KT9ZcTw9DJP5PlREWMAStZbANnqlvQAAAAAAAEBBAACQQXylE0wAAAAAMCTXP1AFDD2v1z+9IhqtPnI1+b40hpZA65bvPQAAAAAAACBBAABgQSuiA0wAAAAAOyMUv8cNKj84y2Y7Q8WIP6TCn8B21ZPACAvGPgAAAAAAAOBAAABAQRTG7UsAAAAAxerAPoN5xL4nZm28/kO6PkFSnUCwvOxAD+yOvwAAAAAAAIA/AACgQR6f30sAAAAAFinMPo5nYj+M+Bw8B3yWP800u8ATIh5ASCchvgAAAAAAAOBAAABQQaKVp0sAAAAAzUUtPKPnez+SKY20YyijPyxJzMBx/xU9ixwosgAAAAAAAOBAAACIQQAAAAAAAAAA`,"../../../content/assets/small-worlds/orbits.bin":o,"../../../content/assets/solar-birth-disc/means.bin":s,"../../../content/assets/solar-birth-disc/wakes.bin":c}),i0=F(`4519 Ma`),a0=pg.map(({from:e,...t})=>({...t,from:typeof e==`string`?F(e):T(i0,e*3600)})),o0=(e,t)=>{let n=e<10?e:Number(e.toPrecision(2)),r=Math.max(1,Math.round(n));return`${r.toLocaleString(`en`)} ${t}${r===1?``:`s`}`},s0=e=>{let t=C(i0,e),n=Math.abs(t),r=(C(e,F(`0 Ma`))/d/1e6).toLocaleString(`en`,{maximumFractionDigits:0});if(n>47335428e6)return`${r} million years ago`;let[i,a]=[[31556952,`year`],[86400,`day`],[3600,`hour`],[60,`minute`]].find(([e])=>n>=2*e)??[60,`minute`];return n<60?`The great impact`:`${o0(n/i,a)} ${t<0?`before`:`after`} the great impact`},c0=e=>{let t=e/1e3,[n,r]=t>2e6?[t/1e6,` million`]:[t,``];return`${Number(n.toPrecision(2)).toLocaleString(`en`)}${r} km across`};m1.textContent=`Loading: the disc of dust`,(async()=>{let e=await navigator.gpu?.requestAdapter({powerPreference:`high-performance`});if(!e)throw Error(`This page draws with WebGPU. Open it in a current Chrome or Edge on a computer.`);let t=await e.requestDevice({requiredFeatures:e.features.has(`timestamp-query`)?[`timestamp-query`]:[]}),n=[];t.addEventListener(`uncapturederror`,e=>n.push(e.error.message));let r=$.getContext(`webgpu`),i=navigator.gpu.getPreferredCanvasFormat();r.configure({device:t,format:i});let a=async(e,t)=>{let n=await fetch(r0[`../../../content/assets/${e}/${t}`]);if(!n.ok)throw Error(`${t} did not come: ${n.status}.`);return n.arrayBuffer()},o=await fr.open(new URL(`../moon-maps`,location.href).href),s=await nh(t,i,(e=>[[`solar-birth-disc`,_g,s_],[`small-worlds`,gg,a1],[`great-impact`,mg,h_],[`young-earth`,e_,s1],[`moon-blows`,hg,t1]].map(([t,n,r])=>({record:n,form:r,file:n=>e(t,n)})))(a),c1,o,d1),c=``;for(let e of s.coming)e.catch(e=>c=e.message);let l=t0.get(`date`),u={x:l?sg(F(l)):n0(`at`,0),speed:0,goes:!t0.has(`hold`),turn:n0(`turn`,0),lift:n0(`lift`,0),zoom:n0(`zoom`,1)},d=ug(s.where,u.x,0),f=0,p=e=>{let[t,n]=[Math.round(innerWidth*devicePixelRatio),Math.round(innerHeight*devicePixelRatio)];($.width!==t||$.height!==n)&&([$.width,$.height]=[t,n]);let i=s.missing(d.when).length>0,a=u.goes&&!i&&u.x<1?1/170:0;u.speed+=(a-u.speed)*(1-Math.exp(-e*4)),!a&&u.speed<.004/170&&(u.speed=0),u.x=Math.min(1,u.x+u.speed*e),u.goes&&u.x>=1&&(f+=e)>8&&([u.x,u.speed,f]=[0,0,0]),d=ug(s.where,u.x,u.speed);let o=sh(d.eye,u.turn,u.lift);d={...d,eye:{...o,across:o.across*u.zoom}},s.draw(r.getCurrentTexture().createView(),t,n,d)},m=async(e,r)=>{let[i,a]=[[],[]];for(let n=0;n<e;n++){r?.(n);let e=performance.now();p(0),a.push(performance.now()-e),await t.queue.onSubmittedWorkDone(),await new Promise(e=>setTimeout(e,0)),i.push(s.painter.timer.whole)}let o=e=>[.5,.95,1].map(t=>+((e,t)=>e.toSorted((e,t)=>e-t)[Math.floor((e.length-1)*t)])(e,t).toFixed(2));return{size:[$.width,$.height],whole:o(i),before:o(a),megabytes:s.bytes()/1e6,errors:n}},h=!1;Object.assign(window,{bench:{view:u,draw:p,measure:m,scene:s,errors:n,look:()=>d,hold:()=>{h=!0}}}),$.onpointerdown=e=>$.setPointerCapture(e.pointerId),$.onpointermove=e=>{e.buttons&&(u.turn-=e.movementX*.25,u.lift=Math.max(-120,Math.min(120,u.lift+e.movementY*.25)))},$.addEventListener(`wheel`,e=>{e.preventDefault(),u.zoom=Math.max(.5,Math.min(30,u.zoom*Math.exp(e.deltaY*.0015)))},{passive:!1}),_1.onclick=()=>{u.goes=!u.goes},e0.oninput=()=>{u.x=Number(e0.value),u.goes=!1,f=0};let g=(e,t)=>{e.textContent!==t&&(e.textContent=t)},_=()=>{let e=a0.findLast(e=>S(e.from,d.when)<=0)??a0[0],t=s.missing(d.when)[0];g(p1,s0(d.when)),g(m1,c||(t?`Loading: ${t.record.name}`:e.what)),g(h1,t||c?``:e.or??``),g(g1,c0(d.eye.across)),g(_1,u.goes?`Hold`:`Go on`),(document.activeElement!==e0||u.goes)&&(e0.value=String(u.x))},v=performance.now(),y=e=>{h||p(Math.min(.05,(e-v)/1e3)),_(),v=e,requestAnimationFrame(y)};requestAnimationFrame(y)})().catch(e=>{m1.textContent=e.message});