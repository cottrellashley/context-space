(function(){let e=document.createElement(`link`).relList;if(e&&e.supports&&e.supports(`modulepreload`))return;for(let e of document.querySelectorAll(`link[rel="modulepreload"]`))t(e);new MutationObserver(e=>{for(let n of e)if(n.type===`childList`)for(let e of n.addedNodes)e.tagName===`LINK`&&e.rel===`modulepreload`&&t(e)}).observe(document,{childList:!0,subtree:!0});function t(e){var t;if(e.ep)return;e.ep=!0;let n=(t={},e.integrity&&(t.integrity=e.integrity),e.referrerPolicy&&(t.referrerPolicy=e.referrerPolicy),t.credentials=e.crossOrigin===`use-credentials`?`include`:e.crossOrigin===`anonymous`?`omit`:`same-origin`,t);fetch(e.href,n).catch(()=>{})}})();var L=86400,te=365.2425,R=te*L,H=(e,t=0)=>{if(!Number.isFinite(e))return{day:e,second:0};let n=Math.floor(e),r=t+(e-n)*L,i=Math.floor(r/L),a=r-i*L;return a>=86400?{day:n+i+1,second:0}:{day:n+i+0,second:a+0}},i=e=>e%4==0&&e%100!=0||e%400==0,a=[0,31,59,90,120,151,181,212,243,273,304,334],o=(e,t,n)=>a[t-1]+(i(e)&&t>2?1:0)+n-1,s=(e,t)=>t===12?31:o(e,t+1,1)-o(e,t,1),c=e=>{let t=e-1;return 365*t+Math.floor(t/4)-Math.floor(t/100)+Math.floor(t/400)-730119},l=(e,t=1,n=1,r=0)=>H(c(e)+o(e,t,n),r*3600),u=(e,t,n)=>{let r=+(t<3),[i,a]=[e+4800-r,t+12*r-3];return n+Math.floor((153*a+2)/5)+365*i+Math.floor(i/4)-32083-2451545},d=e=>{if(!Number.isFinite(e))return{day:e,second:0};let t=Math.floor(e);return H(c(t),Math.round((e-t)*(e=>i(e)?366:365)(t)*L*1e3)/1e3)},f=l(-13786998e3),p=(e,t)=>e.day===t.day?e.second-t.second:e.day<t.day?-1:1,m=(e,t)=>e.day===t.day?t.second-e.second:(t.day-e.day)*L+(t.second-e.second),h=(e,t)=>m(e,t)/R,g=(e,t)=>{let n=Math.trunc(t/L);return H(e.day+n,e.second+(t-n*L))},_=(e,t)=>{let n=t*te,r=Math.trunc(n);return H(e.day+r,e.second+(n-r)*L)},v={ka:1e3,kyr:1e3,ma:1e6,myr:1e6,ga:1e9,gyr:1e9},y={s:1/R,second:1/R,seconds:1/R,min:60/R,minutes:60/R,h:3600/R,hours:3600/R,d:1/te,day:1/te,days:1/te,yr:1,year:1,years:1,...v},b=e=>{throw Error(`"${e}" is not a moment. Write a year (1754), a date (1754-07-10), "44 BC", "4568 Ma", "12 ka", "Bang + 380 kyr" or "4519 Ma + 16 hours".`)},x=e=>{if(typeof e==`number`)return e;let t=/^\s*([\d.,]+(?:e[+-]?\d+)?)\s*([a-z]+)\s*$/i.exec(e),n=t&&y[t[2].toLowerCase()];if(!t||!n)throw Error(`"${e}" is not a stretch of time. Write "12 days", "300 years" or "20 Myr".`);return Number(t[1].replaceAll(`,`,``))*n},S=e=>Number(e.replaceAll(`,`,``)),C=e=>[e,e],w=e=>[l(e),l(e+1)],T=/^(-?\d{1,6})-(\d{2})(?:-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}(?:\.\d+)?))?)?)?(\s*\(?julian\)?)?$/i,E=e=>{if(typeof e==`number`)return Number.isInteger(e)?w(e):C(d(e));if(typeof e!=`string`)return C(`bang`in e?_(f,e.bang):e);let t=e.trim();if(/^the bang$|^bang$/i.test(t))return C(f);let n=/^bang\s*\+\s*(.+)$/i.exec(t);if(n)return C(_(f,x(n[1])));if(n=/^(.+?)\s+([+-])\s+([\d.,]+(?:e[+-]?\d+)?\s*[a-z]+)$/i.exec(t))return C(_(D(n[1]),x(n[3])*(n[2]===`-`?-1:1)));if(n=/^([\d.,]+(?:e[+-]?\d+)?)\s*(ka|ma|ga)$/i.exec(t))return C(l(Math.round(2e3-S(n[1])*v[n[2].toLowerCase()])));if(n=/^([\d,]+)\s*(?:bc|bce)$/i.exec(t))return w(1-S(n[1]));if(n=/^(?:ad\s*)?(-?\d{1,6})(?:\s*(?:ad|ce))?$/i.exec(t))return w(Number(n[1]));if(!(n=T.exec(t)))return b(e);let[r,i,a]=[Number(n[1]),Number(n[2]),n[3]?Number(n[3]):0];if(i<1||i>12)return b(e);if(n[7]){let t=i===2?r%4==0?29:28:s(r,i);if(!a||a>t)return b(e)}else if(a>s(r,i))return b(e);if(!a)return[l(r,i),i===12?l(r+1):l(r,i+1)];let o=n[7]?H(u(r,i,a)):l(r,i,a);return n[4]?C(H(o.day,Number(n[4])*3600+Number(n[5])*60+Number(n[6]??0))):[o,H(o.day+1)]},D=e=>E(e)[0],O=e=>e>=.5?(4*e*e-1)/3:(1-4*(1-e)*(1-e))/3,k=e=>e>=0?.5*Math.sqrt(1+3*e):1-.5*Math.sqrt(1-3*e),A=(e,t,n)=>{switch(e){case 0:return[1,t,n];case 1:return[-t,1,n];case 2:return[-t,-n,1];case 3:return[-1,-n,-t];case 4:return[n,-1,-t];default:return[n,t,-1]}},j=(e,t,n)=>{let r=2**e.level,[i,a,o]=A(e.face,O((e.x+t)/r),O((e.y+n)/r)),s=1/Math.hypot(i,a,o);return[i*s,a*s,o*s]},ee=e=>{let[t,n,r]=e,[i,a,o]=[Math.abs(t),Math.abs(n),Math.abs(r)];return i>=a&&i>=o?t>0?[0,n/t,r/t]:[3,r/t,n/t]:a>=o?n>0?[1,-t/n,r/n]:[4,r/n,-t/n]:r>0?[2,-t/r,-n/r]:[5,-n/r,-t/r]},M=(e,t)=>{let[n,r,i]=ee(e),a=2**t,o=e=>Math.min(a-1,Math.max(0,Math.floor(k(e)*a)));return{face:n,level:t,x:o(r),y:o(i)}},N=e=>({face:e.face,level:e.level-1,x:Math.floor(e.x/2),y:Math.floor(e.y/2)}),P=e=>[0,1,2,3].map(t=>({face:e.face,level:e.level+1,x:e.x*2+(t&1),y:e.y*2+(t>>1)})),F=e=>`${e.face}/${e.level}/${e.x}/${e.y}`,I=e=>1.6/2**e,e=0x219c7bf72246c0,t=0x6da012f95c9e88,ne={m:1,km:1e3,cm:.01,mm:.001,um:1e-6,µm:1e-6,μm:1e-6,nm:1e-9,pm:1e-12,fm:1e-15,planck:1616255e-41,au:0x22d4ba5a6c,ly:e,kly:e*1e3,mly:e*1e6,gly:e*1e9,pc:t,kpc:t*1e3,mpc:t*1e6,gpc:t*1e9},n=e=>{if(typeof e==`number`)return e;let t=/^\s*(-?[\d.,]+(?:e[+-]?\d+)?)\s*([a-zµμ]+)\s*$/i.exec(e),n=t&&(ne[t[2]]??ne[t[2].toLowerCase()]);if(!t||!n)throw Error(`"${e}" is not a length. Write metres, or "30 km", "1.5 au", "0.1 nm".`);return Number(t[1].replaceAll(`,`,``))*n},re=-32768,ie={f32x3:[Float32Array,3],s8x4:[Int8Array,4],f32x2:[Float32Array,2],u8x4:[Uint8Array,4],u16:[Uint16Array,3],u32:[Uint32Array,3]},ae=`mesh`,oe=8,se=e=>{let t=(t,n)=>new TextDecoder().decode(new Uint8Array(e).subarray(t,n));if(t(0,4)!==ae)throw Error(`This is not a .mesh file.`);let n=`This .mesh file is cut short.`;if(e.byteLength<oe)throw Error(n);let r=oe+new DataView(e).getUint32(4,!0),i=(e=>Math.ceil(e/4)*4)(r);if(i>e.byteLength)throw Error(n);let{middle:a,radius:o,grades:s}=JSON.parse(t(oe,r));return{middle:a,radius:o,grades:s.map(({error:t,corners:r,faces:a,arrays:o})=>{let s=(t,r)=>{let[a,s]=o[t],[c,l]=ie[s];if(i+a+r*l*c.BYTES_PER_ELEMENT>e.byteLength)throw Error(n);return new c(e,i+a,r*l)};return{error:t,corners:r,faces:a,at:s(`at`,r),normal:s(`normal`,r),...o.uv&&{uv:s(`uv`,r)},...o.colour&&{colour:s(`colour`,r)},index:s(`index`,a)}}),rows:new Uint8Array(e,i)}},ce=e=>1/Math.tan(e.lift*Math.PI/180),le=[1/6.4,1/64],ue=85.0511287798066,de=Math.PI/180,et=(e,t)=>[(e+180)/360,.5-Math.asinh(Math.tan(t*de))/(2*Math.PI)],tt=(e,t)=>[e*360-180,Math.atan(Math.sinh((.5-t)*2*Math.PI))/de],nt=(e,t)=>2*Math.PI*t*Math.cos(e*de),z=Math.PI/180,rt=(e,t,n=0)=>{let r=t[0]*t[0],i=t[1]*t[1],a=1/Math.sqrt(r*(e[0]*e[0]+e[1]*e[1])+i*e[2]*e[2]);return[e[0]*(r*a+n),e[1]*(r*a+n),e[2]*(i*a+n)]},it=(e,t)=>{let[n,r,i,a]=[Math.sin(e*z),Math.cos(e*z),Math.sin(t*z),Math.cos(t*z)];return[[-n,r,0],[-i*r,-i*n,a],[a*r,a*n,i]]},at={f32:Float32Array,f64:Float64Array,u8:Uint8Array,u16:Uint16Array,u32:Uint32Array},ot=829451112,st=e=>e+7&-8;function ct(e){let t=e.byteOffset%8?e.slice():e,n=new DataView(t.buffer,t.byteOffset,t.byteLength);if(t.length<8||n.getUint32(0,!0)!==ot)throw Error(`This is not a file of columns`);let r=n.getUint32(4,!0),{columns:i,...a}=JSON.parse(new TextDecoder().decode(t.subarray(8,8+r))),o={},s=t.byteOffset+st(8+r);for(let[e,n,r]of i){let i=at[n];if(i&&(o[e]=new i(t.buffer,s,r)),s+=st(r*(i?.BYTES_PER_ELEMENT??0)),!i)throw Error(`Column ${e} has numbers of a kind that is not known here: ${n}`)}return{head:a,columns:o}}var lt=async(e,t)=>new Uint8Array(await new Response(new Blob([e]).stream().pipeThrough(t)).arrayBuffer()),ut=e=>lt(e,new DecompressionStream(`gzip`)),dt={day:-1/0,second:0};function en(e,t){return e==null?{day:t*(1/0),second:0}:typeof e==`number`?{day:e,second:0}:{day:e[0],second:e[1]}}var tn=class extends Error{},nn=class extends Error{};function rn(e,{ask:t=(...e)=>fetch(...e),whole:n=8*2**20,gap:r=16384,most:i=2**20,atOnce:a=12,waits:o=[150,600]}={}){let s=new Map,c=new Map,l=0,u=[],d=async e=>{l>=a?await new Promise(e=>u.push(e)):l++;try{return await e()}finally{let e=u.shift();e?e():l--}},f=async({stop:e,again:t},n)=>{for(let r=0;;r++)try{return await d(()=>n(r>0||!!t))}catch(t){if(e?.aborted||t instanceof nn||t instanceof RangeError||r>=o.length)throw t;await new Promise(e=>setTimeout(e,o[r]))}},p=async(n,r,i,a)=>{let o=await t(`${e}/${n}`,{...a&&{headers:{Range:a}},...i&&{signal:i},...r&&{cache:`reload`}});if(o.ok)return o;throw o.body?.cancel(),o.status===404||o.status===410||o.status===416?new nn(`${n} is not there (${o.status})`):new tn(`${n}: the server says ${o.status}`)},m=async(e,t,n)=>{let r=Number(t.headers.get(`Content-Length`)??0);if(r>n)throw t.body?.cancel(),RangeError(`${e} has ${r} bytes, which is too much to take whole`);let i=t.body?.getReader(),a=[],o=0;for(let t=await i?.read();t&&!t.done;t=await i?.read()){if((o+=t.value.length)>n)throw i.cancel(),RangeError(`${e} has more than ${n} bytes, which is too much to take whole`);a.push(t.value)}if(a.length===1)return a[0];let s=new Uint8Array(o),c=0;for(let e of a)s.set(e,c),c+=e.length;return s},h=(e,t)=>{let n=s.get(e);if(!n){n=t(),s.set(e,n),n.catch(()=>s.delete(e));for(let e of s.keys())s.size>8&&s.delete(e)}return n},g=(e,t,n,r)=>{if(n+r>t.length)throw new nn(`${e} is shorter than it should be`);return t.subarray(n,n+r)},_=(e,t,r,i)=>(i.again&&s.delete(e),f(i,async a=>{let o=s.get(e);if(o)return g(e,await o,t,r);let c=await p(e,a,i.stop,`bytes=${t}-${t+r-1}`);if(c.status!==206)return s.has(e)&&c.body?.cancel(),g(e,await h(e,()=>m(e,c,n)),t,r);let l=/bytes (\d+)-(\d+)\//.exec(c.headers.get(`Content-Range`)??``);if(l&&(Number(l[1])!==t||Number(l[2])!==t+r-1))throw c.body?.cancel(),new tn(`${e}: bytes ${l[1]} to ${l[2]} came, and not ${t} to ${t+r-1}`);let u=await m(e,c,r).catch(t=>{throw t instanceof RangeError?new tn(`${e}: more came than was asked for`):t});if(u.length!==r)throw new tn(`${e}: ${u.length} bytes came, and not ${r}`);return u})),v=e=>{let t=c.get(e).sort((e,t)=>e.at-t.at);c.delete(e);for(let n=0;n<t.length;){let[a,o]=[n,t[n].at],s=o;for(;n<t.length;n++){let{at:e,size:c}=t[n];if(n>a&&(e-s>r||e+c-o>i))break;s=Math.max(s,e+c)}let c=t.slice(a,n),l=new AbortController,u=c.length,d=()=>void(--u||l.abort());for(let e of c)e.stop?.addEventListener(`abort`,d,{once:!0});_(e,o,s-o,{stop:l.signal}).then(e=>{for(let t of c)t.done(e.subarray(t.at-o,t.at-o+t.size))}).catch(e=>{for(let t of c)t.fail(e)}).finally(()=>{for(let e of c)e.stop?.removeEventListener(`abort`,d)})}};return(e,t,r={})=>t?r.again?_(e,...t,r):new Promise((n,i)=>{if(r.stop?.aborted){i(r.stop.reason);return}r.stop?.addEventListener(`abort`,()=>i(r.stop.reason),{once:!0});let a=c.get(e);a||(a=[],c.set(e,a),queueMicrotask(()=>v(e))),a.push({at:t[0],size:t[1],stop:r.stop,done:n,fail:i})}):f(r,async t=>m(e,await p(e,t,r.stop),n))}function an(e){let t=new DataView(e.buffer,e.byteOffset+e.length-8,8);return[t.getUint32(0,!0),t.getUint32(4,!0)]}async function on(e,[t,n,r,i],a){for(let o of[!1,!0]){let s=await e(t,[n,r],{...a&&{stop:a},again:o});try{if(i!==void 0&&an(s)[0]!==i)throw Error(`These are other bytes`);return await ut(s)}catch(e){if(o)throw new tn(`${t}, ${r} bytes from ${n}: ${e.message}`)}}throw Error(`Nobody comes here`)}var sn=class{#e=new Map;#t;constructor(e){this.#t=e}get(e,t){let n=this.#e.get(e)??t();this.#e.delete(e),this.#e.set(e,n),n.catch(()=>{this.#e.get(e)===n&&this.#e.delete(e)});for(let e of this.#e.keys()){if(this.#e.size<=this.#t)break;this.#e.delete(e)}return n}drop(e){this.#e.delete(e)}},cn=class extends Error{},ln=(e,t)=>I(e)*t/256,B=-(2**31);function un(e,t){let n=t%259;return t<259?n?e[t-1]:0:n?e[t-1]+e[t-259]-e[t-259-1]:e[t-259]}function dn(e,t,n,r){let i=Math.min(255,Math.floor(n)),a=Math.min(255,Math.floor(r)),o=n-i,s=r-a,c=(a+1)*259+i+1,l=e[c],u=e[c+1],d=e[c+259],f=e[c+259+1];if(l===B||u===B||d===B||f===B){let[e,t]=[o<1,s<1];if(l===B&&e&&t||u===B&&o>0&&t||d===B&&e&&s>0||f===B&&o>0&&s>0)return NaN}return((l*(1-o)+u*o)*(1-s)+(d*(1-o)+f*o)*s)*t}function er(e,t,n,r){let i=e[(Math.round(r)+1)*259+Math.round(n)+1];return i===B?NaN:i*t}function tr(e,[t,n,r]){return e===0?[n/t,r/t]:e===1?[-t/n,r/n]:e===2?[-t/r,-n/r]:e===3?[r/t,n/t]:e===4?[r/n,-t/n]:[-n/r,-t/r]}var nr=(e,t)=>{if(e.level>t.level||e.face!==t.face)return!1;let n=((e,t)=>({face:e.face,level:t,x:Math.floor(e.x/2**(e.level-t)),y:Math.floor(e.y/2**(e.level-t))}))(t,e.level);return e.x===n.x&&e.y===n.y},rr=(e,{from:t,to:n,changes:r})=>({field:e,from:en(t,-1),to:en(n,1),holds:r===`in steps`}),V=Math.PI/180,ir=(e,t)=>{let n=Math.cos(t*V);return[n*Math.cos(e*V),n*Math.sin(e*V),Math.sin(t*V)]},ar=class{dot;#e;#t;#n;#r;#i;constructor({level:e,x:t,y:n},r,i,a,o){let s=2**e,c=o/a;[this.#e,this.#t]=[(t-c)/s,(t+1+c)/s],[this.#n,this.#r]=[(n-c)/s,(n+1+c)/s],this.dot=nt(tt(0,(n+.5)/s)[1],i)/s/a;let l=ce(r)/nt(0,i);this.#i=[Math.sin(r.turn*V)*l,-Math.cos(r.turn*V)*l]}shows(e,t){if(e.level===0)return!0;let n=function(e){let[t,n]=j(e,.5,.5),r=Math.atan2(n,t)/V,[i,a]=[[],[]];for(let[t,n]of[[0,0],[1,0],[0,1],[1,1]]){let[o,s,c]=j(e,t,n),l=Math.hypot(o,s);a.push(Math.atan2(c,l)/V),l>1e-12&&i.push((Math.atan2(s,o)/V-r+540)%360-180)}return{west:r+Math.min(...i),east:r+Math.max(...i),south:Math.min(...a),north:Math.max(...a)}}(e),[r,i]=[Math.max(n.south,-ue),Math.min(n.north,ue)];if(r>i)return!1;let a=this.#a(r,i,t);return function(e,t){if(e.south>t.north||e.north<t.south)return!1;let n=360*Math.ceil((e.west-t.east)/360);return t.west+n<=e.east}(a,n)&&sr(a,e)}#a(e,t,{least:n,most:r}){let i=[e,t,...e<0&&t>0?[0]:[]].map(e=>1/Math.cos(e*V)),a=[Math.min(...i),Math.max(...i)].flatMap(e=>[n*e,r*e]),[o,s]=[Math.min(...a),Math.max(...a)],[c,l]=this.#i.map(e=>[Math.min(e*o,e*s),Math.max(e*o,e*s)]),[u,d]=tt(this.#e-c[1],this.#n-l[1]),[f,p]=tt(this.#t-c[0],this.#r-l[0]);return{west:u,east:f,south:p,north:d}}},or=[0,90,void 0,180,-90,void 0];function sr({west:e,east:t,south:n,north:r},i){let a=or[i.face],o=[];if(a!==void 0)for(let i=a+360*Math.ceil((e-46-a)/360);i-46<=t;i+=360)o.push([Math.max(e,i-46),Math.min(t,i+46),n,r]);else i.face===2?o.push([e,t,Math.max(n,34),r]):o.push([e,t,n,Math.min(r,-34)]);let s=2**i.level;return o.some(([e,t,n,r])=>{if(e>t||n>r)return!1;let a=[e,t];for(let n=Math.ceil(e/90)*90;n<t&&a.length<7;n+=90)a.push(n);let o=a.flatMap(e=>[n,r].map(t=>tr(i.face,ir(e,t)))),c=(e,t)=>{let n=o.map(t=>k(t[e])*s);return Math.min(...n)<=t+1&&Math.max(...n)>=t};return c(0,i.x)&&c(1,i.y)})}var cr=(e,t)=>({face:e.face[t],level:e.level[t],x:e.x[t],y:e.y[t]});function lr(e,t){for(let n=e;;n=N(n)){let e=t(n);if(e||!n.level)return e}}function ur(e,t,n,r){let i=[],a=o=>{let s=o.cell.level<t;if(s)for(let t of P(o.cell)){if(!e.shows(t,r(t)))continue;let i=n(t);i?a(i):s=!1}s||i.push(o)};for(let e=0;e<6;e++){let t=n({face:e,level:0,x:0,y:0});t&&a(t)}return i}var dr=class{id;#e;#t=new sn(256);#n=new sn(32);constructor(e,t){this.id=e,this.#e=t}get about(){return this.#e.file.fields[this.id]}grain(e){return ln(e,this.about.radius)}levelFor(e){return((e,t)=>Math.max(0,Math.ceil(Math.log2(ln(0,t)/e)-1e-9)))(e,this.about.radius)}#r(e,t){return this.#t.get(e.join(` `),async()=>{let n=function(e){let{head:t,columns:n}=ct(e),r=Array.from(n.face,(e,r)=>{let i=[t.files[n.file[r]],n.at[r],n.size[r],n.check[r]];return{i:r,cell:cr(n,r),part:i}}),i=r.length-t.pages;return{pages:r.slice(i).map(({cell:e,part:t})=>({cell:e,part:t})),lines:r.slice(0,i).map(({i:e,...t})=>({...t,error:n.error[e],least:n.least[e],most:n.most[e],layer:n.layer[e],room:n.room[e]}))}}(await this.#e.open(e,t)),r=new Map(n.lines.map(e=>[F(e.cell),e]));return{...n,find:e=>r.get(F(e))}})}async line(e,t){if(!this.about)return;let n=await this.#r(this.about.root,t),r=e.level>3&&n.pages.find(t=>nr(t.cell,e)||nr(e,t.cell));return lr(e,(r?await this.#r(r.part,t):n).find)}under(e,t,{dots:n=512,edge:r=2,heights:i=[this],stop:a}={}){return this.#e.fresh(async()=>{let o=i.includes(this)?i:[...i,this];if(o.some(e=>!e.about))return;let s=i.find(e=>e.about.of!==`height`);if(s||!i.length)throw Error(`"${(s??this).id}" does not say how high the ground is. Name the field that does.`);let c=new ar(e,t,this.about.radius,n,r),l=this.levelFor(c.dot),u=await Promise.all(o.map(e=>e.#r(e.about.root,a))),d=e=>(e=>t=>{let n=e.map(e=>lr(t,e)??{least:0,most:0});return{least:Math.min(...n.map(e=>e.least)),most:Math.max(...n.map(e=>e.most))}})(e.slice(0,i.length)),f=d(u.map(e=>e.find)),p=await Promise.all(o.map((e,t)=>e.#i(c,l,u[t],f,a)));return ur(c,l,p[o.indexOf(this)],d(p))})}async#i(e,t,n,r,i){if(t<=3||!n.pages.length)return n.find;let a=ur(e,3,n.find,r),o=n.pages.filter(t=>a.some(n=>nr(t.cell,n.cell)||nr(n.cell,t.cell)&&e.shows(t.cell,r(t.cell)))),s=[n,...await Promise.all(o.map(e=>this.#r(e.part,i)))];return e=>{for(let t of s){let n=t.find(e);if(n)return n}}}cost(e){let t=this.about.bands.length*259*259*4;return{bytes:e.part[2],room:e.room+t,needs:[],...e.cell.level>0&&{until:F(N(e.cell))}}}stands(e){return!!this.about?.layers.some(t=>t.of===e.of)}async grid(e,t){let n=function(e){let{head:t,columns:n}=ct(e),[r,i,a,o]=t.cell,s=Array.from({length:t.bands},(e,t)=>{let r=[0,1,2,3].flatMap(e=>n[`${t}.${e}`]??[]),i=n[`${t}.holes`],a=new Int32Array(67081);for(let e=0;e<a.length;e++){let t=0;for(let n=r.length-1;n>=0;n--)t=t*256+r[n][e];a[e]=un(a,e)+(t%2?-(t+1)/2:t/2)}if(i)for(let e=0;e<a.length;e++)i[e]&&(a[e]=B);return a});return{cell:{face:r,level:i,x:a,y:o},step:t.step,bands:s}}(await this.#e.open(e.part,t));if(F(n.cell)!==F(e.cell))throw Error(`This is not the tile ${F(e.cell)}`);return n}tile(e,t){return this.#e.fresh(async()=>{let n=await this.line(e,t);if(!n)return;let{step:r,bands:i}=await this.grid(n,t);return{...n,of:this.about.layers[n.layer].of,step:r,bands:i.map(e=>Float32Array.from(e,e=>e===B?NaN:e*r))}})}value(e,t=30){return this.#e.fresh(async()=>{let n=await this.line(M(e,t));if(!n)return;let{step:r,bands:i}=await this.#n.get(n.part.join(` `),()=>this.grid(n)),[a,o]=function(e,t){let[n,r]=tr(e.face,t),i=2**e.level;return[(k(n)*i-e.x)*256,(k(r)*i-e.y)*256]}(n.cell,e),s=this.about.mean===`nearest`?er:dn;return{line:n,is:i.map(e=>s(e,r,a,o))}})}},ei=class e{file;renewed=()=>void 0;#e;#t=new Map;#n;constructor(e,t){if(e.format!==`fields@1`)throw Error(`Not fields that this can read: ${e.format}`);this.file=e,this.#e=t}static async open(t){let n=rn(t);return new e(await e.#r(n),n)}static async#r(e){return JSON.parse(new TextDecoder().decode(await e(`fields.json`,void 0,{again:!0})))}get(e){if(!Object.hasOwn(this.file.fields,e))return;let t=this.#t.get(e)??new dr(e,this);return this.#t.set(e,t),t}#i(e,t){this.#n?.of!==this.file&&(this.#n={of:this.file,by:new Map});let n=`${e} ${t}`,r=this.#n.by.get(n);return r||(r=Object.entries(this.file.fields).filter(([,n])=>n.in===e&&n.of===t).map(([e,t])=>rr(this.get(e),t)).sort((e,t)=>p(e.from,t.from)),this.#n.by.set(n,r)),r}at(e,t,n){return function(e,t){let n=e.findLastIndex(e=>p(e.from,t)<=0),[r,i]=[e[n],e[n+1]];if(r){if(r.holds&&i)return{fields:[r.field],share:0,from:r.from,to:i.from};if(p(t,r.to)<=0)return{fields:[r.field],share:0,from:r.from,to:r.to};if(i)return{fields:[r.field,i.field],from:r.to,to:i.from,share:h(r.to,t)/h(r.to,i.from)}}}(this.#i(e,t),n)}next(e,t,n){return this.#i(e,t).find(e=>p(e.from,n)>0)?.field}open(e,t){return on(this.#e,e,t)}async fresh(t){for(let n=4;;n--){let r=this.file;try{let e=await t();if(this.file===r)return e;if(!n)throw Error(`The fields change faster than they can be read`)}catch(t){if(!(t instanceof nn)||!n)throw t;let i=this.file===r?await e.#r(this.#e):r;if(this.file!==r)continue;if(JSON.stringify(i)===JSON.stringify(r))throw t;if(i.format!==`fields@1`)throw new cn(`There are newer fields, which this cannot read.`);this.file=i,this.renewed()}}}},ti=32767,ni=({bands:e,step:t})=>{let n=e.map(e=>{let[t,n]=[1/0,-1/0];for(let r of e)r!==B&&(r<t&&(t=r),r>n&&(n=r));return t<=n?[t,n]:[0,0]}),r=1;for(;n.some(([e,t])=>(t-e)/r>2*ti-2);)r*=2;let i=n.map(([e,t])=>Math.round((e+t)/2/r));return{layers:e.map((e,t)=>{let n=new Int16Array(e.length),a=i[t];for(let t=0;t<e.length;t++)n[t]=e[t]===B?re:Math.round(e[t]/r)-a;return n}),middle:i,step:t*r}},ri=e=>{let t=new Map,n=e.file,r=r=>{n!==e.file&&([t,n]=[new Map,e.file]);let i=t.get(r.id);return i||(i=((e,t)=>({id:`${t.id} ${t.about.root.join(` `)}`,mean:t.about.mean,find:(n,r)=>e.fresh(async()=>{let e=await t.line(n,r);return e&&{cell:e.cell,range:[e.least,e.most],load:async n=>ni(await t.grid(e,n))}})}))(e,r),t.set(r.id,i)),i};return{at(t,n,i){let a=e.at(t,n,i);if(!a){let a=e.next(t,n,i);if(!a)return;let o=en(a.about.from,-1);return{maps:[void 0,r(a)],share:0,passed:0,left:h(i,o),from:dt,to:o}}let[o,s]=a.fields,{from:c,to:l,share:u}=a;return{maps:s?[r(o),r(s)]:[r(o)],share:u,from:c,to:l,passed:h(en(o.about.from,-1),i),left:s?h(i,l):0}}}};`January February March April May June July August September October November December`.split(` `);var ii={id:`assets/moon-blows`,kind:`moon-blows`,name:`The blows that marked the Moon`,regions:[{role:`at`,region:{in:`moon`,place:{at:[0,0,0],radius:`1740 km`},scale:[`20 km`,`400000 km`],time:[`4519 Ma + 14 hours`,`3050 Ma`]}}],about:`At first the Moon was a ball of molten rock. A crust grew over it, and stones of all sizes fell on the young Moon, fewer and fewer of them as time went on. The greatest left rings that can still be seen. Later, dark lava filled the low ground.`,sure:`disputed`,sources:[{source:`neumann-2015`,where:`where the great basins lie and how wide they are`},{source:`fassett-2012`,where:`the order in which they formed`},{source:`nesvorny-2023`,where:`how many craters there are on ground of each age, and the age of Imbrium`},{source:`su-2025`,where:`the age of the South Pole-Aitken basin`},{source:`orgel-2018`,where:`the age of Nectaris`},{source:`morbidelli-2018`,where:`blows that grew fewer all the time`},{source:`hiesinger-2011`,where:`the ages of the lava plains`},{source:`pike-1977`,where:`how deep a crater is and how high its rim stands`},{source:`elkins-tanton-2011`,where:`how long the molten rock lay bare, and that light rock then swam on it as a crust`},{source:`nimmo-2024`,where:`when the crust of the Moon was hard for good`}],numbers:{},files:{blows:`blows.bin`,rims:`rims.bin`,places:`places.bin`},body:{formed:`4519 Ma`,basins:[{name:`South Pole-Aitken`,blow:9868,wide:2400,age:4.25,storm:4.25},{name:`Coulomb-Sarton`,blow:10162,wide:672,age:4.245,storm:4.229},{name:`Bailly`,blow:10309,wide:299,age:4.242,storm:4.229},{name:`Dirichlet-Jackson`,blow:10401,wide:452,age:4.24,storm:4.208},{name:`Sikorsky-Rittenhouse`,blow:10633,wide:270,age:4.235,storm:4.202},{name:`Cruger-Sirsalis`,blow:10650,wide:430,age:4.235,storm:4.188},{name:`Milne`,blow:10721,wide:264,age:4.234,storm:4.188},{name:`Smythii`,blow:10880,wide:878,age:4.23,storm:4.167},{name:`Mendel-Rydberg`,blow:10885,wide:650,age:4.23,storm:4.167},{name:`Schiller-Zucchius`,blow:11103,wide:361,age:4.225,storm:4.146},{name:`Amundsen-Ganswindt`,blow:11332,wide:378,age:4.22,storm:4.125},{name:`Vaporum`,blow:11366,wide:410,age:4.219,storm:4.125},{name:`Nubium`,blow:11540,wide:690,age:4.215,storm:4.105},{name:`Asperitatis`,blow:11614,wide:730,age:4.213,storm:4.105},{name:`Poincare`,blow:11729,wide:312,age:4.21,storm:4.084},{name:`Lorentz`,blow:11901,wide:351,age:4.205,storm:4.063},{name:`Fecunditatis`,blow:11977,wide:690,age:4.203,storm:4.063},{name:`Fitzgerald-Jackson`,blow:12060,wide:600,age:4.2,storm:4.042},{name:`Birkhoff`,blow:12217,wide:334,age:4.195,storm:4.022},{name:`Ingenii`,blow:12366,wide:342,age:4.19,storm:4.001},{name:`Balmer-Kapteyn`,blow:12408,wide:265,age:4.188,storm:4.001},{name:`Serenitatis`,blow:12508,wide:923,age:4.185,storm:3.98},{name:`Apollo`,blow:12647,wide:492,age:4.18,storm:3.97},{name:`Freundlich-Sharonov`,blow:12797,wide:582,age:4.175,storm:3.96},{name:`Nectaris`,blow:12934,wide:885,age:4.17,storm:3.95},{name:`Korolev`,blow:13531,wide:417,age:4.145,storm:3.942},{name:`Mendeleev`,blow:13981,wide:331,age:4.12,storm:3.934},{name:`Hertzsprung`,blow:14352,wide:571,age:4.095,storm:3.926},{name:`Grimaldi`,blow:14658,wide:460,age:4.07,storm:3.918},{name:`Planck`,blow:14907,wide:321,age:4.045,storm:3.91},{name:`Moscoviense`,blow:15088,wide:421,age:4.02,storm:3.902},{name:`Crisium`,blow:15282,wide:1076,age:3.995,storm:3.894},{name:`Humorum`,blow:15438,wide:816,age:3.97,storm:3.886},{name:`Humboldtianum`,blow:15544,wide:618,age:3.945,storm:3.878},{name:`Imbrium`,blow:15652,wide:1321,age:3.92,storm:3.87},{name:`Schrodinger`,blow:15842,wide:326,age:3.865,storm:3.845},{name:`Orientale`,blow:15992,wide:937,age:3.81,storm:3.82}],plains:[{name:`Tranquillitatis`,blow:16211,wide:760,age:3.65},{name:`Nectaris`,blow:16212,wide:320,age:3.65},{name:`Fecunditatis`,blow:16252,wide:640,age:3.6},{name:`Australe`,blow:16253,wide:420,age:3.6},{name:`Humboldtianum`,blow:16254,wide:230,age:3.6},{name:`Marginis`,blow:16255,wide:300,age:3.6},{name:`Moscoviense`,blow:16256,wide:250,age:3.6},{name:`Ingenii`,blow:16257,wide:240,age:3.6},{name:`Orientale`,blow:16289,wide:300,age:3.55},{name:`Crisium`,blow:16321,wide:430,age:3.5},{name:`Nubium`,blow:16322,wide:600,age:3.5},{name:`Vaporum`,blow:16323,wide:230,age:3.5},{name:`Frigoris`,blow:16324,wide:330,age:3.5},{name:`Frigoris`,blow:16325,wide:300,age:3.5},{name:`Frigoris`,blow:16326,wide:300,age:3.5},{name:`Frigoris`,blow:16327,wide:260,age:3.5},{name:`Serenitatis`,blow:16345,wide:640,age:3.45},{name:`Humorum`,blow:16346,wide:380,age:3.45},{name:`Cognitum`,blow:16366,wide:370,age:3.4},{name:`Imbrium`,blow:16367,wide:1080,age:3.4},{name:`Insularum`,blow:16368,wide:480,age:3.4},{name:`Procellarum`,blow:16379,wide:560,age:3.35},{name:`Procellarum`,blow:16380,wide:520,age:3.35},{name:`Smythii`,blow:16401,wide:330,age:3.3},{name:`Procellarum`,blow:16402,wide:760,age:3.3},{name:`Procellarum`,blow:16403,wide:700,age:3.3},{name:`Procellarum`,blow:16408,wide:820,age:3.25}],disputes:[{about:`Whether most of the great blows came in one late storm`,shown:{says:`No. They grew fewer all the time from the start`,source:`morbidelli-2018`},others:[{says:`Most of the great basins formed within about 100 million years, some 3.9 billion years ago. This was first proposed from the ages of the rocks that Apollo brought back`,view:"Each basin keeps a second age for this view, under `storm`."}]},{about:`The age of Nectaris`,shown:{says:`4,170 million years`,source:`orgel-2018`},others:[{says:`4,210 to 4,290 million years`,source:`nesvorny-2023`},{says:`about 3,900 million years, if there was a late storm`}]}],measured:[`Where 37 great basins lie, how wide they are, and the order of 29 of them.`,`Where the lava plains lie, roughly how wide they are, and roughly when they came up.`],computed:[`How many craters wider than 20 km there are at each date, and how many there are of each width (bake/craters.py).`,`What the ground was like at 12 dates, how new each part of it was, and which later blow broke each part of a rim (bake/ground.cpp).`],chosen:[`Where each of the 16,373 smaller craters lies, by chance. None of them is a real one.`,`The ages of the basins between those that have been dated, evenly by their order. Eight basins are not in the published order and are taken as older than Nectaris.`,`A crust had closed over all of the molten rock 4,360 million years ago, just before the oldest crater that is shown. Molten rock lay bare for the first thousand years.`,`The ground is drawn 2.6 times too high.`,`The outlines of the lava are rough.`,`The lava stands up to 2 km above the mean ground in the widest plains, so that the old craters under it are covered.`,`Broken rock is bright at first and darkens in about 90 million years.`],limits:[`Craters narrower than 20 km are left out.`,`Every crater is round. A real one is a little longer one way when the stone came in low.`],to_replace:"Measured heights and craters can take the place of these without any change to the form. A map of heights needs the frame `moon` and a date, and a crater needs a place, a width, an age and a kind."}},ai=new URL(`blows.bin`,import.meta.url).href,oi=new URL(`places.bin`,import.meta.url).href,si=new URL(`rims.bin`,import.meta.url).href,r=`// The list of blows, the oldest first, and what lava came up among them.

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
`,ci=D(`0 Ma`),li=(e,t,n)=>{let r=Math.min(1,Math.max(0,Math.log(e/t)/Math.log(n/t)));return 1-r*r*(3-2*r)},ui={id:`moon-blows`,about:`The face of the Moon while it was struck, and while lava filled its low ground.`,draws:[`moon-blows`],asks:{relief:{about:`How many times too high the ground is drawn`,usual:2.6},bare:{about:`How long it was before a crust swam on the molten rock`,unit:`years`,usual:1e3},hard:{about:`When a crust had closed over the molten rock`,unit:`million years ago`,usual:4360}},gives:{age:`f32`,relief:`f32`,fresh:`f32`,bare:`f32`,heat:`f32`,hard:`f32`},state:({when:e},{numbers:t,record:n})=>{let{formed:r}=n.body,i=Math.max(1e-6,m(D(r),e)/R),a=m(e,ci)/R/1e6,o=Math.min(1,Math.max(0,(a-t.hard)/100));return{age:a,relief:t.relief,heat:o*o*(3-2*o),hard:t.hard,fresh:li(i,.002,1),bare:li(i,t.bare/10,t.bare*5)}},maps:{rise:{of:`height`,usual:0,since:`since`},lava:{of:`lava`,usual:0,since:`since`}},lists:{blows:{from:`blows`,of:`vec4u`,count:16437},rims:{from:`rims`,of:`vec2u`,count:24315},places:{from:`places`,of:`u32`,count:218835}},parts:[{draw:`ground`,between:[-16e3,16e3],shader:r+`// The face of the Moon. How high it is, when each place last changed and where lava lies was worked out beforehand.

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
`},{draw:`lines`,count:24315,pieces:16,shader:r+`// The rims of the craters, each as a few strokes of the pen. Where a later blow has broken a rim, or lava has covered it, the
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
`}]},di=`// What the shader of every form can use. The engine puts this in front of it, and fills in the values.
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
`,ea=`// How the cells of a globe lie. The engine writes a row of these for each room that the globe is drawn in.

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
`,ta=`// Follows each line of sight through a volume, and adds up what \`medium\` says of each stretch. In front of this stand the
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
`,na=`// The ground of a globe. In front of this stand the words of the contract, the form, \`room\`, \`thing\`, \`cells\`, \`maps\`, \`layers\`,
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
`,ra=`// The light that something bright throws on the dark page round it. The page is made smaller step by step, and laid over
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
`,ia=`// Light and ink. This goes once over the whole picture, after everything in it has been laid down. It works out the light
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
`,aa=`// What the pen has to know of every pixel. Everything that is drawn is first laid down here, whether it comes from a model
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
`,oa=`// The light that falls on gas and on strokes.

/// The light of the lamp at a point. A lamp far away gives the same everywhere. One that stands inside the thing gives more
/// the closer the point is to it.
fn sunlight(p: vec3f) -> vec3f {
  let d = p - lamp.at;
  return lamp.light * (max(dot(lamp.at, lamp.at), 1.0) / max(dot(d, d), lamp.radius * lamp.radius));
}
fn skylight(n: vec3f) -> vec3f { return room.sky * (0.62 + 0.38 * n.z); }
`,sa=`// The numbers of measured maps. A tile has 256 steps along a side, a number at each end, and one more on every side for the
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

/// Of the four numbers round a spot the one that counts most there. Those that are the same count together, so what was measured
/// on a coarse net does not show its squares from close by.
fn most_near(tiles: texture_2d_array<i32>, l: Look, band: i32, spot: vec2f) -> i32 {
  let n = near_in(l, spot);
  let first = vec2i(l.whole) / TILE * TILE + n.i;
  let v = textureGather(0, tiles, plain_, vec2f(first + 1) / vec2f(textureDimensions(tiles).xy), (l.layer & 0xffff) + band);
  let f = clamp(n.f, vec2f(0.0), vec2f(1.0));
  let each = vec4f((1.0 - f.x) * f.y, f.x * f.y, f.x * (1.0 - f.y), (1.0 - f.x) * (1.0 - f.y));
  var best = v.x;
  var most = 0.0;
  for (var k = 0; k < 4; k++) {
    let much = dot(each, select(vec4f(0.0), vec4f(1.0), v == vec4i(v[k])));
    if (much > most) {
      most = much;
      best = v[k];
    }
  }
  return best;
}

/// What one tile says at a spot. \`usual\` stands where nobody measured.
fn read_tile(tiles: texture_2d_array<i32>, l: Look, band: i32, usual: f32, at: Ground) -> vec3f {
  if (l.layer < 0) { return vec3f(usual, 0.0, 0.0); }
  if ((l.layer >> 16u) == NEAREST_ONE) {
    let v = most_near(tiles, l, band, at.spot);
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
`,ca=`// Joins several volumes along each line of sight. Two clouds may lie inside each other: where they do, each takes from the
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
`,la=`// Lays the page down from its plates. For every pixel it finds the plate and the dot in it, and works out the ink for just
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
`,ua=`// Where a pen would go over a surface. The lines lie on the thing, and stay there while the view moves.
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
`,da=`// Makes a plate from what was laid down for it. A plate is a square of the ground as the one angle sees it. It is made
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
`,U=`// The space that a picture is drawn in. Its middle is the point that the view is centred on, and 1 is the width of the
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
`,eo=`// Strokes on a sheet: the ways of stuff that flows. A tree of tiles is opened over the sheet as far as an eye can tell lines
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
`,to=`// Draws the strokes that were chosen. The light where a stroke runs decides how hard the pen is pressed.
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
`,no=`// Opens the tree. A tile has 16 strokes across the flow and 4 along it. It asks \`path\` where its corners are, so it knows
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
`,ro=`// Says how much there is to do in the next round.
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
`,io=`// Chooses the strokes. A stroke is the way that a bit of stuff takes in a while, and it comes and goes in its own time.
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
`,ao=`// Lines of sight, and what the gas has left of what lies along them.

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
`,oo=`// A solid shape. In front of this stand the words of the contract, the form, and \`room\`, \`thing\`, \`layers\`, \`pen\` and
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
`,so=`// What a surface tells the pen. In front of this stand the words of the contract, \`room\`, \`thing\`, \`layers\` and \`pen\`.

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
`,co=`// One thing in the room. The engine writes this once for each thing that is drawn.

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
`,lo=`// What the pens share: the tone of the dark page, and the way to the screen.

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
`,uo=`// Lays the light of gas on the dark page, as a wash in a few tones. What lies behind it shows through.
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
`,es=(e,t)=>Math.ceil(e/t)*t,ts={f32:[4,4],u32:[4,4],i32:[4,4],vec2f:[8,8],vec3f:[12,16],vec4f:[16,16],vec2u:[8,8],vec3u:[12,16],vec4u:[16,16],mat4x4f:[64,16],mat3x3f:[48,16],mat3x4f:[48,16]},ns=class{known=new Map;constructor(...e){for(let t of e){let e=t.replace(/\/\/[^\n]*/g,``);for(let[,t,n]of e.matchAll(/\bstruct\s+(\w+)\s*\{([^}]*)\}/g))this.known.set(t,this.read(t,n))}}get(e){let t=this.known.get(e);if(!t)throw Error(`No struct ${e}.`);return t}has(e){return this.known.has(e)}read(e,t){let n=new Map,[r,i]=[0,4];for(let[,e,a]of t.matchAll(/(?:@[\w()@, ]+\s+)?(\w+)\s*:\s*([\w]+(?:<[\w<>, ]+>)?)\s*,?/g)){let[t,o]=this.sizeOf(a),s=es(r,o);n.set(e,{at:s,type:a}),r=s+t,i=Math.max(i,o)}return{name:e,size:es(r,i),align:i,fields:n}}sizeOf(e){let t=ts[e];if(t)return t;let n=/^array<\s*(\w+)\s*,\s*(\d+)\s*>$/.exec(e);if(n){let[e,t]=this.sizeOf(n[1]);return[es(e,t)*Number(n[2]),t]}let r=this.known.get(e);return r?[r.size,r.align]:[0,4]}write(e,t,n,r){let i=this.get(n);for(let[a,o]of Object.entries(r)){let r=i.fields.get(a);if(!r)throw Error(`${n} has no field ${a}.`);this.put(e,t+r.at,r.type,o)}}put(e,t,n,r){if(typeof r==`number`||typeof r==`boolean`){n===`u32`?e.setUint32(t,Number(r),!0):n===`i32`?e.setInt32(t,Number(r),!0):e.setFloat32(t,Number(r),!0);return}if(!(`length`in r)){this.write(e,t,n,r);return}if(n===`mat3x3f`){for(let n=0;n<9;n++)e.setFloat32(t+(n+Math.floor(n/3))*4,r[n],!0);return}let i=n.endsWith(`u`)||n.startsWith(`array<u32`),a=n.startsWith(`array`)?es(...this.sizeOf(/<\s*(\w+)/.exec(n)[1])):4;for(let n=0;n<r.length;n++)i?e.setUint32(t+n*a,r[n],!0):e.setFloat32(t+n*a,r[n],!0)}},W=[di,`// Light, in the measure that everything here is told in: 1 is what comes back from white chalk in full sunlight at the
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
`),rs=e=>[...e.matchAll(/^(?:@\w+(?:\([^)]*\))?\s*)*(?:fn|const|override|struct|alias|var(?:<[^>]*>)?)\s+(\w+)/gm)].map(e=>e[1]),G=e=>{let t=e=>e.startsWith(`the `)&&!e.startsWith(`the form`),n=new Set(e.filter(([e])=>t(e)).flatMap(([,e])=>rs(e))),r=e.filter(([e])=>!t(e)).flatMap(([,e])=>rs(e)).filter(e=>n.has(e)),i=RegExp(`\\b(${r.join(`|`)})\\b`,`g`),a=e.map(([e,n])=>[e,r.length&&!t(e)?n.replace(i,`$1_own`):n]),o=1,s=[];for(let[e,t]of a)s.push({name:e,from:o}),o+=t.split(`
`).length;return{code:a.map(([,e])=>e).join(`
`),parts:s}},is=e=>{let t=e.gives??Object.fromEntries(Object.keys(e.asks??{}).map(e=>[e,`f32`])),n=Object.entries(t).map(([e,t])=>`  ${e}: ${t},`);return`struct State {
${n.length?n.join(`
`):`  nothing_: f32,`}
}`},as=(e,t=0)=>Object.entries(e.lists??{}).map(([e,{of:n}],r)=>`@group(2) @binding(${t+r}) var<storage, read> ${e}_list: array<${n}>;
fn ${e}(i: u32) -> ${n} { return ${e}_list[i]; }`).join(`
`),os={flat:{view:`2d`,type:`texture_2d`,at:`uv: vec2f`,by:`uv`},solid:{view:`3d`,type:`texture_3d`,at:`p: vec3f`,by:`p`},cube:{view:`cube`,type:`texture_cube`,at:`toward: vec3f`,by:`toward`},stack:{view:`2d-array`,type:`texture_2d_array`,at:`uv: vec2f, layer: u32`,by:`uv, layer`}},ss=e=>e.shape??`flat`,cs=({maps:e={}})=>{let t=[],n=(e,n)=>{let r=t.find(t=>t.of===e);if(!r)t.push({of:e,bands:n});else if(r.bands!==n)throw Error(`Two maps of "${e}" do not have as many numbers.`)};for(let{of:t,usual:r,since:i}of Object.values(e))n(t,typeof r==`number`?1:r.length),i&&n(i,1);if(t.length>8)throw Error(`A form can ask for no more than eight maps.`);return t},ls=e=>{let t=cs(e),n=t.map((e,t)=>`@group(2) @binding(${3+t}) var tiles_${t}: texture_2d_array<i32>;`),r=e=>`patches[cell_].dates[${e}]`,i=e=>`patches[cell_].looks + ${e*8}u`,a=([e,{of:n,usual:a,since:o}])=>{let s=t.findIndex(e=>e.of===n),c=t.findIndex(e=>e.of===o),l=typeof a==`number`?[a]:a,[u,d]=o?[c,`ages_of(${s}u, ${c}u)`]:[s,`-16`],f=l.map((e,t)=>`read_map(tiles_${s}, tiles_${u}, ${i(s)}, ${d}, ${t}, ${e.toPrecision(9)}, at, ${r(s)})`),p=l.length>1,m=p?`vec${l.length}f`:`vec3f`;return[`var<private> ${e}_told: ${m};`,`var<private> ${e}_spot = vec3f(-1e9);`,`fn ${e}_read(at: Ground) -> ${m} {`,`  let spot = vec3f(at.spot, at.step);`,`  if (any(spot != ${e}_spot)) {`,`    ${e}_spot = spot;`,`    ${e}_told = ${p?`${m}(${f.map(e=>`${e}.x`).join(`, `)})`:f[0]};`,`  }`,`  return ${e}_told;`,`}`,...p?[`fn ${e}(at: Ground) -> ${m} { return ${e}_read(at); }`]:[`fn ${e}(at: Ground) -> f32 { return ${e}_read(at).x; }`,`fn ${e}_slope(at: Ground) -> vec2f { return ${e}_read(at).yz; }`],...o?[`fn ${e}_ago(at: Ground) -> f32 { return read_ago(tiles_${c}, ${i(c)}, at, ${r(c)}); }`]:[]].join(`
`)};return[...n,...Object.entries(e.maps??{}).map(a)].join(`
`)},us=(e,t)=>RegExp(`\\bfn\\s+${t}\\s*\\(`).test(e),ds=(e,t,n)=>G([[`the contract`,W],[`the engine: room`,U],[`its state`,is(e)],[`the engine: thing`,co],[`its lists`,as(e)],[`the form ${e.id}`,t],[`the engine`,[us(t,`place`)?``:`fn place(v: Vertex) -> vec3f { return v.at; }`,us(t,`faces`)?``:`fn faces(v: Vertex) -> vec3f { return v.normal; }`,`const CUT = ${n.cut};`,`const SHADE = ${n.shade};`].join(`
`)],[`the engine: layers`,aa],[`the engine: pen`,ua],[`the engine: surface`,so],[`the engine: solid`,oo]]),ec=(e,t,n)=>G([[`the contract`,W],[`the engine: room`,U],[`its state`,is(e)],[`the engine: thing`,co],[`the engine: cells`,ea],[`the engine: maps`,sa],[`its maps`,ls(e)],[`its lists`,as(e,3+cs(e).length)],[`the form ${e.id}`,t],[`the engine`,[us(t,`height`)?``:`fn height(at: Ground) -> f32 { return 0.0; }`,us(t,`slope`)?``:`fn slope(at: Ground) -> vec2f { return slope_near(at); }`,`const SHADE = ${n};`].join(`
`)],[`the engine: layers`,aa],[`the engine: pen`,ua],[`the engine: surface`,so],[`the engine: ground`,na]]),tc={strokes:`// Draws the ways of bits that were kept, each as one stroke of the pen. A bit moves along its way, and the stroke shows where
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
`},nc=(e,t)=>[[`the contract`,W],[`the engine: room`,U],[`its state`,is(e)],[`the engine: thing`,co],[`the engine: lit`,oa],[`its lists`,as(e)],[`its pictures`,((e,t)=>Object.entries(e.pictures??{}).map(([n,r],i)=>{let{type:a,at:o,by:s}=os[ss(r)],c=n===t?`${n}_last`:n;return`@group(2) @binding(${Object.keys(e.lists??{}).length+i}) var ${c}_map: ${a}<f32>;
fn ${c}(${o}) -> vec4f { return textureSampleLevel(${c}_map, ${r.edge===`repeat`?`round_`:`smooth_`}, ${s}, 0.0); }`}).join(`
`))(e,t)]],rc=`@group(3) @binding(0) var gas_light: texture_2d<f32>;
@group(3) @binding(1) var gas_marks: texture_2d<f32>;`,ic=[[`the engine: tone`,lo],[`the engine: sight`,ao],[`the engine`,rc],[`the engine: behind`,`// What gas there is in the picture, for all that is drawn over the page. It is told in \`gas_light\` and \`gas_marks\`, which are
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
`]],ac=(e,t,n)=>{let r=`const SHEET = vec2f(${n.map(e=>e.toFixed(1)).join(`, `)});
${eo}`,i=(n,i,a)=>G([...nc(e),[`the form ${e.id}`,t.shader],...a?ic:[],[`the engine: sheet`,r],[`the engine: ${n}`,i]]);return{next:i(`sheet-next`,ro,!1),grow:i(`sheet-grow`,no,!1),pick:i(`sheet-pick`,io,!0),draw:i(`sheet-draw`,to,!0)}},oc=(e,t)=>{let n=e.pictures[t.fills],r=ss(n)===`solid`;return G([...nc(e,t.fills),[`the engine`,`override LAP: u32 = 0u;
var<private> lap: u32;`],[`the form ${e.id}`,t.shader],[`the engine`,`@group(3) @binding(0) var filled: texture_storage_${r?`3d`:`2d`}<${n.format}, write>;
@compute @workgroup_size(8, 8) fn filling(@builtin(global_invocation_id) id: vec3u) {
  begin();
  lap = LAP;
  textureStore(filled, id${r?``:`.xy`}, fill(id));
}`]])},sc=(e,t,n)=>{let{within:r}=t,i=`box`in r,a=i?`vec3f(${r.box.join(`, `)})`:`${r.ball}`,o=i?2*Math.max(...r.box):2*r.ball;return G([...nc(e),[`the form ${e.id}`,t.shader],[`the engine: sight`,ao],[`the engine`,[`const SHARE = ${n.toFixed(1)};`,`override STRETCHED = 1.0;`,`fn through_all(p: vec3f, toward: vec3f) -> vec2f { return through_${i?`box`:`ball`}(p, toward, ${a}); }`,us(t.shader,`stride`)?``:`fn stride(at: vec3f, toward: vec3f) -> f32 { return ${(o/64).toPrecision(6)}; }`].join(`
`)],[`the engine: gas`,ta]])},cc=(e,t,n)=>G([[`the contract`,W],[`the engine: room`,U],[`the engine: layers`,aa],[`the engine: pen`,ua],[`its size`,((e,t)=>Object.entries(e).map(([e,n])=>`const ${e} = ${t.includes(e)?Math.round(n):n.toPrecision(12)};`).join(`
`))(e,[`RIM`,`SPARE`,`RULED`])],[`the engine: ${t}`,n]]),lc=e=>new ns(di,U,e?is(e):`struct State { nothing_: f32, }`,co,la,ea,sa),uc=[`rgba8unorm-srgb`,`rg16float`,`rgba8unorm`,`r32uint`],K=`depth32float`,dc=[`rgba8unorm-srgb`,`rg16float`,`r32uint`,`r32float`,`rg8unorm`,`rgba16uint`],el=`depth16unorm`,q=async(e,t)=>{let n=e.createShaderModule({code:t.code}),r=((e,t)=>t.messages.filter(e=>e.type===`error`).map(t=>{let n=e.parts.findLast(e=>e.from<=t.lineNum)??e.parts[0],r=e.code.split(`
`)[t.lineNum-1]?.trim()??``;return`${n.name}, line ${t.lineNum-n.from+1}: ${t.message}
    ${r}`}))(t,await n.getCompilationInfo());if(r.length)throw Error(r.join(`
`));return n},tl=`rgba16float`,nl=async({tray:{device:e,room:t,thing:n,solids:r},form:i,own:a},o,s=1)=>{let c=await q(e,sc(i,o,4)),l=await e.createRenderPipelineAsync({layout:e.createPipelineLayout({bindGroupLayouts:[t,n,a,r]}),vertex:{module:c,entryPoint:`whole`},fragment:{module:c,entryPoint:`gas`,constants:{STRETCHED:1/s},targets:[{format:tl},{format:tl}]}});return{bytes:0,gas:!0,draw:(e,t)=>{t===`gas`&&(e.setPipeline(l),e.draw(3))}}},rl=class{#e;size;reals;wholes;#t=0;#n;constructor(e,t,n=64){this.#e=e,this.size=t/4,this.reals=new Float32Array(this.size*n),this.wholes=new Int32Array(this.reals.buffer)}clear(){this.#t=0}add(e){let t=this.#t;if(this.#t+=e,this.#t*this.size>this.reals.length){let e=new Float32Array(this.#t*this.size*2);e.set(this.reals),this.reals=e,this.wholes=new Int32Array(e.buffer)}return t}send(){return(!this.#n||this.#n.size<this.reals.byteLength)&&(this.#n?.destroy(),this.#n=this.#e.createBuffer({size:this.reals.byteLength,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST})),this.#t&&this.#e.queue.writeBuffer(this.#n,0,this.reals.buffer,0,this.#t*this.size*4),this.#n}},J=(e,t)=>[e[0]+t[0],e[1]+t[1],e[2]+t[2]],il=(e,t)=>[e[0]-t[0],e[1]-t[1],e[2]-t[2]],Y=(e,t)=>[e[0]*t,e[1]*t,e[2]*t],X=(e,t)=>e[0]*t[0]+e[1]*t[1]+e[2]*t[2],al=e=>Math.hypot(e[0],e[1],e[2]),ol=e=>Y(e,1/(al(e)||1)),sl=(e,t,n)=>Math.min(n,Math.max(t,e)),cl=(e,t,n)=>{let r=sl((n-e)/(t-e),0,1);return r*r*(3-2*r)},ll=[[1,0,0],[0,1,0],[0,0,1]],ul=(e,t)=>[X(e[0],t),X(e[1],t),X(e[2],t)],dl=[-1,-1/3,1/3,1],eu=[[-1,1,9,-9],[9,-27,-9,27],[9,27,-9,-27],[-1,-1,9,9]].map(e=>e.map(e=>e/16)),tu=88,nu=class e{cell;name;over;spots=new Float64Array(72);cubic=new Float32Array(80);#e;#t;constructor(e,t,n){this.cell=e,this.name=F(e),this.over=n,this.#e=t;let r=this.#n(.5,.5);for(let e=0;e<9;e++)this.spots.set(this.#n(e%3/2,Math.floor(e/3)/2,r[6]),e*8);let i=new Float64Array(80);for(let[e,t]of dl.entries())for(let[n,a]of dl.entries()){let o=this.#n((a+1)/2,(t+1)/2,r[6]);for(let t=0;t<4;t++)for(let a=0;a<4;a++){let s=eu[n][a]*eu[e][t];for(let e=0;e<4;e++)i[(t*4+a)*4+e]+=s*(o[3+e]-r[3+e]);i[64+t*4+a]+=s*(o[7]-r[7])}}this.cubic.set(i)}#n(e,t,n){let r=j(this.cell,e,t),[i,a]=[Math.atan2(r[1],r[0])/z,Math.atan2(r[2],Math.hypot(r[0],r[1]))/z],[o,s]=et(i,sl(a,-88,tu)),c=n===void 0?0:Math.round(n-o);return[...r,...rt(r,this.#e),o+c,s]}get kids(){return this.#t??=P(this.cell).map(t=>new e(t,this.#e,this)),this.#t}forget(){this.#t=void 0}at(e,t){let[n,r]=[e*2-1,t*2-1],i=[0,0,0,0,0];for(let e=0;e<4;e++)for(let t=0;t<4;t++){let a=n**t*r**e;for(let n=0;n<4;n++)i[n]+=a*this.cubic[(e*4+t)*4+n];i[4]+=a*this.cubic[64+e*4+t]}return i}},ru=e=>({x:[e.right[0]*e.wide,e.right[1]*e.wide,e.right[2]*e.wide,0],y:[e.up[0]*e.high,e.up[1]*e.high,e.up[2]*e.high,0],toward:e.toward,near:e.near,least:.05}),iu=class{lies;rows;wide;own;true_;constructor(e){this.lies=e;let{at:t,axes:n,by:r}=e.globe,i=e=>[n[0][e]*r,n[1][e]*r,n[2][e]*r,t[e]];this.rows=[i(0),i(1),i(2)];let{globe:a,pose:o}=e.room;this.wide=a?a.wide/o.by:0,this.own=a?.plan??[0,0],this.true_=Math.cos((a?.at[1]??0)*Math.PI/180)}ball({spots:e},t,n){let r=t*8+3;for(let[t,i]of this.rows.entries())n[t]=i[0]*e[r]+i[1]*e[r+1]+i[2]*e[r+2]+i[3]}page({spots:e},t,n){let r=t*8+6,i=e[38]-this.own[0];n[0]=(e[r]-this.own[0]-Math.round(i))*this.wide,n[1]=(this.own[1]-e[r+1])*this.wide}},au=(e,t)=>I(e)*t/256,ou=24,[su,cu]=[new Float64Array(3),new Float64Array(3)],lu=(e,t,n,r,i,a=()=>void 0)=>{let{room:o,globe:s,flat:c,radius:l}=e.lies,{x:u,y:d,toward:f,near:p,least:m}=t,[h,g]=[Math.min(i[0],0),Math.max(i[1],0)],_=o.pose.by,v,y;if(c>0){let{at:e}=o.globe,[t,n]=[e[0]*Math.PI/180,e[1]*Math.PI/180];v=[Math.cos(n)*Math.cos(t),Math.cos(n)*Math.sin(t),Math.sin(n)],y=(4*_+8*(g-h))/l}else{let e=p>0?1/p:1e6,t=[0,1,2].map(t=>-f[t]*e-s.at[t]),n=al(t);v=[0,1,2].map(e=>X(s.axes[e],t)/n),y=Math.acos(Math.min(1,l*s.by/Math.max(n,1e-30)))+Math.acos(l/(l+g))}let b=Array.from({length:25},(e,t)=>Math.cos(Math.min(Math.PI,y+I(t)*.45))),x=0,S=0,C=(t,[r,i])=>{let{spots:a,cell:{level:h}}=t,g=-1;for(let e=0;e<9;e++){let t=e*8;g=Math.max(g,a[t]*v[0]+a[t+1]*v[1]+a[t+2]*v[2])}if(g<b[h])return!1;let y=I(h),C=p*y*l*s.by*.35;uu.fill(1/0),du.fill(-1/0),x=1/0,S=1e3;for(let s=0;s<9;s++){let l=s*8,[h,g,v]=[a[l],a[l+1],a[l+2]],[y,b,w,T,E,D]=[0,0,0,0,0,0];if(c<1){e.ball(t,s,su),[y,b,w]=[su[0],su[1],su[2]];let[n,r,i]=e.rows;T=n[0]*h+n[1]*g+n[2]*v,E=r[0]*h+r[1]*g+r[2]*v,D=i[0]*h+i[1]*g+i[2]*v}if(c>0){e.page(t,s,cu);let n=e.true_/Math.max(Math.hypot(h,g),.03)/_;y+=(cu[0]-y)*c,b+=(cu[1]-b)*c,w+=(-o.globe.at[2]/_-w)*c,T-=T*c,E-=E*c,D+=(n-D)*c}let[O,k,A]=[y*p+f[0],b*p+f[1],w*p+f[2]],j=-(T*O+E*k+D*A)/(Math.hypot(T,E,D)*Math.hypot(O,k,A)),ee=1+p*(y*f[0]+b*f[1]+w*f[2])-C;ee<1e-4?x=0:j>0&&(x=Math.min(x,n*_*ee*Math.max(j,m)**-.75));for(let e=0;e<2;e++){let t=e?i:r,[n,a,o]=[y+T*t,b+E*t,w+D*t],c=1+p*(n*f[0]+a*f[1]+o*f[2]),l=n*u[0]+a*u[1]+o*u[2]+u[3],m=n*d[0]+a*d[1]+o*d[2]+d[3];for(let e=0;e<5;e++){let t=e===0?c+l:e===1?c-l:e===2?c+m:e===3?c-m:c;t<uu[e]&&(uu[e]=t),t>du[e]&&(du[e]=t)}s===4&&c>.001&&(S=Math.min(S,Math.hypot(l,m)/c))}}if(x===1/0&&(x=n*_*m**-.75),h<2)return!0;for(let e=0;e<5;e++)if(du[e]+(du[e]-uu[e])*y*.15<0)return!1;return!0},w=[],T=r.map(e=>[e,i]);for(;T.length;){let e=w.length+T.length>ed,t=[];for(let[n,r]of T){let i=a(n)??r;if(!C(n,i))continue;let{level:o}=n.cell;if(o>=2&&(e||au(o,l)<=x*Math.SQRT2)||o>=ou)w.push({patch:n,step:x,off:S});else for(let e of n.kids)t.push([e,i])}T=t}return w.sort((e,t)=>e.off-t.off)},[uu,du]=[new Float64Array(5),new Float64Array(5)],ed=1024,td=8,nd=30,rd=.35,id=16384,ad=class{came=()=>void 0;version=0;missed=0;#e;bands;#t;#n;#r=new Map;#i=[];#a;#o=0;#s=0;#c=0;#l=[];#u=[];#d=0;#f=!1;constructor(e,t,n=1024,r=()=>performance.now()/1e3){this.#e=e,this.bands=t,this.#t=n,this.#n=r,this.#a=this.#p(16)}get texture(){return this.#a}get bytes(){return 134162*this.#o*this.bands}get coming(){return this.#l.length>0||this.#d>0||this.#f}#p(e){let t=Math.ceil(e/16)*this.bands,n=[1036,1036],{TEXTURE_BINDING:r,COPY_DST:i,COPY_SRC:a}=GPUTextureUsage,o=this.#e.createTexture({size:[...n,t],format:`r16sint`,usage:r|i|a});if(this.#o){let e=this.#e.createCommandEncoder(),t=this.#a;e.copyTextureToTexture({texture:t},{texture:o},[...n,t.depthOrArrayLayers]),this.#e.queue.submit([e.finish()]),t.destroy()}for(let t=e-1;t>=this.#o;t--)this.#i.push(t);return this.#o=e,this.version++,o}begin(){this.#s++,this.#c=this.#n(),this.#l=[],this.#f=!1}#m(e){let t=this.#r.get(e.id);return t||(t={map:e,held:new Map,known:new Map,ranges:new Map},this.#r.set(e.id,t)),t}#h(e,t){let n=e.known.get(t),{over:r}=t;if(n||!r)return n;let i=this.#h(e,r);if(i?.state===`known`&&i.tile!==r)return e.known.set(t,i),i}best(e,t){let n=this.#m(e),r=this.#h(n,t);if(r?.state===`known`){if(!r.tile)return;let e=n.held.get(r.tile);if(e)return e.used=this.#s,e}this.missed++,r?.state===`coming`?r.used=this.#s:(r?.state!==`failed`||r.until<=this.#c)&&this.#l.push({patch:t,source:n});for(let e=t.over;e;e=e.over){let t=n.held.get(e);if(t)return t.used=this.#s,t}}fresh({since:e}){let t=(this.#c-e)/rd;return t>=1?1:(this.#f=!0,Math.max(0,t))}range(e,t){return this.#m(e).ranges.get(t)}fetch(){for(let{known:e}of this.#r.values()){if(this.#d)for(let[t,n]of e)n.state!==`coming`||this.#s-n.used<=nd||(e.delete(t),n.stop.abort());if(e.size>id)for(let[t,n]of[...e].slice(0,id/2))n.state!==`coming`&&e.delete(t)}this.#u=this.#l.toSorted((e,t)=>t.patch.cell.level-e.patch.cell.level).reverse(),this.#g()}#g(){for(;this.#d<td&&this.#u.length;){let{source:e,patch:t}=this.#u.pop(),n=this.#h(e,t);n?.state!==`coming`&&(n?.state!==`known`||n.tile&&!e.held.has(n.tile))&&(this.#d++,this.#_(e,t).finally(()=>{this.#d--,this.#g(),this.came()}))}}async#_({map:e,held:t,known:n,ranges:r},i){let a=new AbortController,o={state:`coming`,stop:a,used:this.#s};n.set(i,o);try{let s=await e.find(i.cell,a.signal),c;if(s)for(c=i;c&&c.cell.level>s.cell.level;)c=c.over;if(s&&c&&(r.set(c,s.range),!t.has(c))){let n=await s.load(a.signal);!a.signal.aborted&&!t.has(c)&&this.#v(this.#m(e),c,n)}n.get(i)===o&&n.set(i,{state:`known`,tile:c})}catch(t){if(a.signal.aborted)return;console.warn(`The tile ${i.name} of ${e.id} did not come. ${t.message}`),n.set(i,{state:`failed`,until:this.#n()+10})}}#v(e,t,{layers:n,middle:r,step:i}){let a=this.#i.pop();if(a===void 0){let e=this.#y();this.#o<this.#t&&(!e||e.used>=this.#s-1)?(this.#a=this.#p(Math.min(this.#o*2,this.#t)),a=this.#i.pop()):(e.source.held.delete(e.patch),a=e.slot)}let o={patch:t,source:e,slot:a,middle:r,step:i,since:this.#n(),used:this.#s},{x:s,y:c,layer:l}=od(o,this.bands);for(let[e,t]of n.entries())this.#e.queue.writeTexture({texture:this.#a,origin:[s,c,l+e]},t,{bytesPerRow:518},[259,259]);e.held.set(t,o)}#y(){let e;for(let{held:t}of this.#r.values())for(let n of t.values())(!e||n.used<e.used)&&(e=n);return e}destroy(){this.#u=[];for(let{known:e}of this.#r.values())for(let t of e.values())t.state===`coming`&&t.stop.abort();this.#a.destroy()}},od=({slot:e},t)=>({x:e%4*259,y:Math.floor(e/4)%4*259,layer:Math.floor(e/16)*t}),sd=64,cd=4,ld=8,ud=1e10,dd=[1,4,16],ef=new WeakMap,tf=e=>{let t=ef.get(e);if(t)return t;let n=dd.map(t=>{let n=[-1,...Array.from({length:sd/t+1},(e,n)=>n*t),65],r=(e,t)=>(n[t]+1)*67+n[e]+1,i=[];for(let e=0;e+1<n.length;e++)for(let t=0;t+1<n.length;t++){let[n,a,o,s]=[r(t,e),r(t+1,e),r(t+1,e+1),r(t,e+1)];i.push(n,a,o,n,o,s)}let a=e.createBuffer({size:i.length*2,usage:GPUBufferUsage.INDEX|GPUBufferUsage.COPY_DST});return e.queue.writeBuffer(a,0,Uint16Array.from(i)),{index:a,count:i.length}});return ef.set(e,n),n},nf=async(e,t)=>{let{tray:n,form:r,lists:i}=e,{device:a,atlas:o}=n,s=cs(r),c=GPUShaderStage.VERTEX|GPUShaderStage.FRAGMENT,l=a.createBindGroupLayout({entries:[{binding:0,visibility:c,buffer:{type:`read-only-storage`}},{binding:1,visibility:c,buffer:{type:`read-only-storage`}},{binding:2,visibility:c,sampler:{type:`non-filtering`}},...s.map((e,t)=>({binding:3+t,visibility:c,texture:{sampleType:`sint`,viewDimension:`2d-array`}})),...i.map((e,t)=>({binding:3+s.length+t,visibility:c,buffer:{type:`read-only-storage`}}))]}),u=a.createPipelineLayout({bindGroupLayouts:[n.room,n.thing,l]}),d={topology:`triangle-list`,cullMode:`back`},f={format:K,depthWriteEnabled:!0,depthCompare:`greater`},p=await q(a,ec(r,t.shader,0)),m=(e,t)=>a.createRenderPipelineAsync({layout:u,primitive:d,depthStencil:f,vertex:{module:p,entryPoint:`ground_corner`},fragment:{module:p,entryPoint:e,targets:t.map(e=>({format:e}))}}),h=async e=>a.createRenderPipelineAsync({layout:u,primitive:d,depthStencil:{...f,format:el},vertex:{module:await q(a,ec(r,t.shader,e)),entryPoint:`ground_shade`}}),[g,_,v,y]=await Promise.all([m(`ground_seen`,uc),m(`ground_kept`,dc),h(0),h(1)]),b={screen:g,plate:_,lamp:v,above:y},x=lc(r),S=new rl(a,x.get(`Patch`).size),C=new rl(a,x.get(`Look`).size),w=af(x,S,C,s),T=s.map(({bands:e})=>o.tiles(e)),E=a.createSampler(),D=t.follows&&s.findIndex(e=>e.of===r.maps?.[t.follows[0]]?.of),O,k=``;return{bytes:0,begin:()=>{S.clear(),C.clear()},see:({thing:{globe:e},room:n,pose:i,sight:a,pixel:c})=>{if(!e)throw Error(`${r.id} draws the ground of a globe, and nobody said of which.`);let{id:l,radii:u,when:d}=e,f=new iu({room:n,flat:n.globe&&n.in===l?n.flat:0,radius:u[0],globe:{...i,by:1/n.pose.by}}),p=s.map(({of:e})=>o.maps.at(l,e,d)),m=D===void 0?void 0:p[D],h=m&&(e=>{let n=m.maps.map(t=>t&&T[D].range(t,e));if(n.some(e=>!e))return;let{usual:i}=r.maps[t.follows[0]],a=[...n.flatMap(e=>[...e]),i],o=t.follows[1];return[Math.min(...a)-o,Math.max(...a)+o]}),g=lu(f,a,c,o.tops(u),t.between,h);if(!g.length)return;let _=S.add(g.length),v=s.map((e,t)=>({at:p[t],tiles:T[t]}));for(let[e,t]of g.entries())w(_+e,t,f,(u[0]/u[1])**2,v,a.shape);let y=Math.min(...g.map(e=>e.step)),b=Math.log2(y/au(2,u[0]));return{first:_,count:g.length,net:b<1.5?0:b<3.5?1:2}},send:()=>{let[e,t]=[S.send(),C.send()],n=[...T.map(e=>e.version),e.size,t.size].join();if(O&&k===n)return;k=n;let r=T.map(e=>e.texture.createView({dimension:`2d-array`}));O=a.createBindGroup({layout:l,entries:[{buffer:e},{buffer:t},E,...r,...i.map(e=>({buffer:e}))].map((e,t)=>({binding:t,resource:e}))})},draw:(e,t,n)=>{let r=b[t];if(!r||!n)return;let i=tf(a)[n.net];e.setPipeline(r),e.setBindGroup(2,O),e.setIndexBuffer(i.index,`uint16`),e.drawIndexed(i.count,n.count,0,0,n.first)}}},rf={nearest:1,light:2},af=(e,t,n,r)=>{let i=(t,n)=>e.get(t).fields.get(n).at/4,a=e=>i(`Patch`,e),o={middle:a(`middle`),grain:a(`grain`),metres:a(`metres`),fold:a(`fold`),at:a(`at`),flat:a(`flat_`),page:a(`page`),wide:a(`wide`),true:a(`true_`),round:a(`round_`),looks:a(`looks`),dates:a(`dates`)},s=e=>i(`Look`,e),c={whole:s(`whole`),part:s(`part`),scale:s(`scale`),step:s(`step`),layer:s(`layer`),fresh:s(`fresh`),middle:s(`middle`)},l=new Float64Array(3),u=(e,t,{cell:r},i,a)=>{let o=e*n.size,{reals:s,wholes:l}=n;if(!t){s.fill(0,o,o+n.size),l[o+c.layer]=-1;return}let u=t.patch.cell,d=2**(r.level-u.level),[f,p]=[(r.x-u.x*d)/d*256,(r.y-u.y*d)/d*256],[m,h]=[Math.floor(f),Math.floor(p)],g=od(t,i.bands);l[o+c.whole]=g.x+1+m,l[o+c.whole+1]=g.y+1+h,s[o+c.part]=f-m,s[o+c.part+1]=p-h,s[o+c.scale]=256/d,s[o+c.step]=t.step,l[o+c.layer]=g.layer|a<<16,s[o+c.fresh]=i.fresh(t);for(let e=0;e<4;e++)s[o+c.middle+e]=t.middle[e]??0};return(...[e,{patch:i,step:a},s,c,d,f])=>{let p=n.add(r.length*ld),m=au(i.cell.level,s.lies.radius),h=f?Math.max(a,m)*256/sd:a,g=sl(Math.ceil(Math.log2(h/m)-.5),0,3),_=[i];for(let e=1;e<cd;e++)_.push(_[e-1].over??_[e-1]);let v=!1;for(let[e,{at:t,tiles:n}]of d.entries())for(let r=0;r<2;r++){let a=r&&t?.maps[0]&&!t.share?void 0:t?.maps[r],o=a?.mean?rf[a.mean]:0,s=n.missed,c;for(let t=3;t>=0;t--)a&&t>=g&&(c=n.best(a,_[t])),u(p+e*ld+r*cd+t,c,i,n,o);v||=n.missed>s}let y=e*t.size,{reals:b,wholes:x}=t;b.set(i.cubic,y);for(let e=0;e<3;e++){let t=i.spots[35+e];b[y+o.middle+e]=t,b[y+o.metres+e]=t-Math.floor(t/of)*of}b[y+o.grain]=m,b[y+o.fold]=2*a+m*(v?32:1),s.ball(i,4,l),b.set(l,y+o.at),s.page(i,4,l),b[y+o.page]=l[0],b[y+o.page+1]=l[1],b[y+o.flat]=s.lies.flat,b[y+o.wide]=s.wide,b[y+o.true]=s.true_,b[y+o.round]=c,x[y+o.looks]=p;for(let[e,{at:t}]of d.entries()){b[y+o.dates+e*4]=t?.share??0,b[y+o.dates+e*4+1]=Math.min(t?.left??0,ud);let n=t&&!t.maps[0];b[y+o.dates+e*4+2]=n?ud:Math.min(t?.passed??0,ud),b[y+o.dates+e*4+3]=+!!n}}},of=8192,sf=`rgb10a2unorm`,cf=async({tray:{device:e,room:t,thing:n,seen:r},form:i,own:a},o)=>{let s=o.draw===`strokes`&&`kept`in o.on?o.on:void 0,c=o.draw===`lines`?o.pieces:s?.pieces??16,l=o.draw===`sparks`,u=await q(e,G([...nc(i),[`the form ${i.id}`,o.shader],...ic,[`the engine`,`const PIECES = ${c}u;`],[`the engine: ${o.draw}`,tc[o.draw]]])),d=await e.createRenderPipelineAsync({layout:e.createPipelineLayout({bindGroupLayouts:[t,n,a,r]}),vertex:{module:u,entryPoint:`vs`},fragment:{module:u,entryPoint:`fs`,targets:[{format:sf,blend:{color:{srcFactor:`one`,dstFactor:l?`one-minus-src-alpha`:`one-minus-src`},alpha:{srcFactor:l?`one`:`zero`,dstFactor:`one`}}}]},primitive:{topology:`triangle-strip`},depthStencil:{format:K,depthWriteEnabled:!1,depthCompare:`greater`}}),f=s?s.kept:o.count;return{bytes:0,over:!0,draw:(e,t)=>{t===`over`&&(e.setPipeline(d),e.draw(l?4:2*c+2,f))}}},lf=(e,t)=>{let n=e.file??t?.[e.from??``];if(!n)throw Error(`The record does not say which file holds ${e.from}.`);return n},uf=({device:e},t,n,r)=>Promise.all(Object.entries(t.pictures??{}).map(async([i,a])=>{if(a.keys)throw Error(`The engine cannot blend the picture ${i} between dates yet.`);if(!a.size)throw Error(`The picture ${i} does not say how large it is.`);let o=ss(a),[s,c,l=1]=a.size,u=`step`in a,{TEXTURE_BINDING:d,COPY_DST:f,STORAGE_BINDING:p}=GPUTextureUsage,m=()=>e.createTexture({label:i,size:[s,c,l],format:a.format,dimension:o===`solid`?`3d`:`2d`,usage:d|(u?p:f)}),h=(t.steps?.find(e=>e.fills===i)?.rounds??1)>1?[m(),m()]:[m()];if(!u){let t=await n(lf(a,r)),i={bytesPerRow:t.byteLength/c/l,rowsPerImage:c};e.queue.writeTexture({texture:h[0]},t,i,[s,c,l])}return{name:i,all:h,view:{dimension:os[o].view}}})),df=8192,ep=65536,tp=14,np=49,rp=async({tray:{device:e,room:t,thing:n},form:r,own:i},a,o)=>{let{VERTEX:s,COMPUTE:c}=GPUShaderStage,{STORAGE:l,COPY_DST:u,INDIRECT:d}=GPUBufferUsage,f=(t,n,r=0)=>e.createBuffer({label:t,size:n,usage:l|u|r}),p=f(`clocks`,784),m=f(`tiles`,df*16),h=f(`chosen tiles`,df*16),g=f(`heads`,32),_=f(`goes`,48,d),v=f(`strokes`,ep*48),y=[0,1].map(e=>({binding:e,visibility:c|s,texture:{}})),b=(e,t,...n)=>n.map((n,r)=>({binding:e+r,visibility:t,buffer:{type:n===`read`?`read-only-storage`:`storage`}})),x={next:e.createBindGroupLayout({entries:b(0,c,`write`,`write`)}),grow:e.createBindGroupLayout({entries:b(0,c,`write`,`write`,`write`)}),pick:e.createBindGroupLayout({entries:[...y,...b(2,c,`read`,`write`,`write`,`read`)]}),draw:e.createBindGroupLayout({entries:[...y,...b(2,s,`read`)]})},S=(t,...n)=>e.createBindGroup({layout:t,entries:n.map((e,t)=>({binding:t,resource:e instanceof GPUBuffer?{buffer:e}:e}))}),C=r=>e.createPipelineLayout({bindGroupLayouts:[t,n,i,r]}),w=ac(r,a,o),T=async t=>e.createComputePipelineAsync({layout:C(x[t]),compute:{module:await q(e,w[t])}}),E=await q(e,w.draw),[D,O,k,A]=await Promise.all([T(`next`),T(`grow`),T(`pick`),e.createRenderPipelineAsync({layout:C(x.draw),vertex:{module:E,entryPoint:`vs`},fragment:{module:E,entryPoint:`fs`,targets:[{format:sf,blend:{color:{srcFactor:`one`,dstFactor:`one-minus-src`},alpha:{srcFactor:`zero`,dstFactor:`one`}}}]},primitive:{topology:`triangle-strip`},depthStencil:{format:K,depthWriteEnabled:!1,depthCompare:`greater`}})]),[j,ee]=[S(x.next,g,_),S(x.grow,g,m,h)],M,[N,P]=[Math.ceil(o[0]/16),Math.ceil(o[1]/4)],F=new Uint32Array(N*P*4);for(let e=0;e<N*P;e++)F.set([0,e%N,Math.floor(e/N),0],e*4);let I=new Uint32Array([0,N*P,0,0,0,0,0,0]);return{bytes:[p,m,h,g,_,v].reduce((e,t)=>e+t.size,0),over:!0,ready({encoder:t,now:n,timer:r,bind:i,seen:a}){if(!a)return;M?.seen!==a&&(M={seen:a,pick:S(x.pick,a.light,a.marks,h,g,v,p),draw:S(x.draw,a.light,a.marks,v)}),e.queue.writeBuffer(p,0,ip(n.when,n.pace)),e.queue.writeBuffer(m,0,F),e.queue.writeBuffer(g,0,I);let o=t.beginComputePass(r.pass(`choosing strokes`));i(o);let s=()=>{o.setPipeline(D),o.setBindGroup(3,j),o.dispatchWorkgroups(1)};for(let e=0;e<tp;e++)s(),o.setPipeline(O),o.setBindGroup(3,ee),o.dispatchWorkgroupsIndirect(_,0);s(),o.setPipeline(k),o.setBindGroup(3,M.pick),o.dispatchWorkgroupsIndirect(_,16),s(),o.end()},draw(e,t){t===`over`&&M&&(e.setPipeline(A),e.setBindGroup(3,M.draw),e.drawIndirect(_,32),e.setBindGroup(3,M.seen.set))}}},ip=(e,t)=>{let n=new Float32Array(196);for(let r=0;r<np;r++){let i=2**(r-24)*(R/86400),a=Math.floor(e.day/i)+0,o=(e.day-a*i+e.second/86400)/i,s=Math.log2(2**(r-24)/Math.max(Math.abs(t),1e-12)),c=t?Math.min(1,Math.max(0,.5-s)):0;n.set([o%1,((a+Math.floor(o))%65536+65536)%65536,c,0],r*4)}return n},ap=e=>{let[t,n]=[Math.max(2,e),Math.max(3,e*2)],r=[],i=[],a=[];for(let e=0;e<=t;e++)for(let o=0;o<=n;o++){let[s,c]=[o/n*2*Math.PI,e/t*Math.PI];if(r.push(Math.sin(c)*Math.cos(s),Math.sin(c)*Math.sin(s),Math.cos(c)),i.push(o/n,e/t),o===n||e===t)continue;let l=e*(n+1)+o;e>0&&a.push(l,l+n+1,l+1),e<t-1&&a.push(l+1,l+n+1,l+n+2)}let o=Float32Array.from(r);return{at:o,normal:o,uv:Float32Array.from(i),faces:Uint32Array.from(a)}},op=(e,t)=>{let n=[],r=[],i=[],a=[];for(let o=0;o<=t;o++)for(let s=0;s<=e;s++){if(n.push(s/e,o/t,0),r.push(0,0,1),i.push(s/e,o/t),s===e||o===t)continue;let c=o*(e+1)+s;a.push(c,c+1,c+e+2,c,c+e+2,c+e+1)}return{at:Float32Array.from(n),normal:Float32Array.from(r),uv:Float32Array.from(i),faces:Uint32Array.from(a)}},sp=({at:e,normal:t,uv:n,colour:r,faces:i})=>({at:e,index:e.length/3<=65535?Uint16Array.from(i):i,...t&&{normal:dp(t)},...n&&{uv:n},...r&&{colour:r}}),cp=async(e,t,n)=>{if(`ball`in e)return sp(ap(e.ball));if(`sheet`in e)return sp(op(...e.sheet));if(`make`in e)return sp(e.make(t));if(`corners`in e)return e;if(`mesh`in e&&`file`in e.mesh)return se(await n(e.mesh.file)).grades[0];throw Error(`The engine cannot draw this shape yet: ${Object.keys(e)[0]}.`)},lp=async(e,t,n,r)=>{let i=await cp(t,n,r);if(`corners`in i&&!(`at`in i))return{count:i.corners,bytes:0,layout:up({}),destroy:()=>void 0};let a=[],o=(t,n)=>{let r=e.createBuffer({size:Math.ceil(t.byteLength/4)*4,usage:n|GPUBufferUsage.COPY_DST,mappedAtCreation:!0});return new Uint8Array(r.getMappedRange()).set(new Uint8Array(t.buffer,t.byteOffset,t.byteLength)),r.unmap(),a.push(r),r},{at:s,normal:c,uv:l,colour:u,index:d}=i,{VERTEX:f,INDEX:p}=GPUBufferUsage;return{at:o(s,f),...c&&{normal:o(c,f)},...l&&{uv:o(l,f)},...u&&{colour:o(u,f)},index:o(d,p),count:d.length,wide:d instanceof Uint32Array,layout:up(i),bytes:a.reduce((e,t)=>e+t.size,0),destroy:()=>{for(let e of a)e.destroy()}}},up=({at:e,normal:t,uv:n,colour:r})=>{let i=t instanceof Int8Array;return[[`float32x3`,12,e],[i?`snorm8x4`:`snorm16x4`,i?4:8,t],[`float32x2`,8,n],[`unorm8x4`,4,r]].map(([e,t,n],r)=>({arrayStride:n?t:0,attributes:[{format:e,offset:0,shaderLocation:r}]}))},dp=e=>{let t=new Int16Array(e.length/3*4);for(let n=0;n<e.length/3;n++)for(let r=0;r<3;r++)t[n*4+r]=Math.round(e[n*3+r]*32767);return t},em=new WeakMap,tm=e=>{let t=em.get(e);return t||(t=e.createBuffer({size:16,usage:GPUBufferUsage.VERTEX}),em.set(e,t)),t},nm=async({tray:{device:e,finest:t},form:n,layout:r,files:i},a)=>{let[o,s]=await Promise.all([lp(e,a.shape,t,i),typeof a.shadow==`object`?lp(e,a.shadow,t,i):void 0]),c=s??o,l={topology:`triangle-list`,cullMode:a.cut?`none`:`back`},u={format:K,depthWriteEnabled:!0,depthCompare:`greater`},d={...u,format:el},f=a.cut??!1,p=await q(e,ds(n,a.shader,{cut:f,shade:0})),m=(t,n)=>e.createRenderPipelineAsync({layout:r,primitive:l,depthStencil:u,vertex:{module:p,entryPoint:`solid_corner`,buffers:o.layout},fragment:{module:p,entryPoint:t,targets:n.map(e=>({format:e}))}}),h=async t=>{if(a.shadow===!1)return;let i=await q(e,ds(n,a.shader,{cut:f,shade:t}));return e.createRenderPipelineAsync({layout:r,depthStencil:d,vertex:{module:i,entryPoint:`solid_shade`,buffers:c.layout},primitive:{topology:`triangle-list`,cullMode:`none`}})},[g,_,v,y]=await Promise.all([m(`solid_seen`,uc),m(`solid_kept`,dc),h(0),h(1)]),b={screen:g,plate:_,lamp:v,above:y};return{bytes:o.bytes+(c===o?0:c.bytes),draw(t,n){let r=b[n];if(!r)return;t.setPipeline(r);let i=n===`screen`||n===`plate`?o:c,a=tm(e),{at:s=a,normal:l=a,uv:u=a,colour:d=a}=i;for(let[e,n]of[s,l,u,d].entries())t.setVertexBuffer(e,n);i.index?(t.setIndexBuffer(i.index,i.wide?`uint32`:`uint16`),t.drawIndexed(i.count)):t.draw(i.count)}}},rm=class e{#e;#t;#n=``;constructor(e,t){this.#e=t,this.#t=(e.steps??[]).some(e=>/\bnow\./.test(e.shader))}static async make({tray:{device:t,room:n,thing:r},form:i,own:a},o,s){let c=await Promise.all((i.steps??[]).map(async e=>{let c=i.pictures?.[e.fills];if(!c)throw Error(`The engine can only fill pictures yet, and ${e.fills} is not one.`);if(e.when!==`state`)throw Error(`The engine cannot fill ${e.fills} ${e.when} yet.`);let l=ss(c)===`solid`,[u,d,f=1]=c.size,p=l?`3d`:`2d`,m=t.createBindGroupLayout({entries:[{binding:0,visibility:GPUShaderStage.COMPUTE,storageTexture:{format:c.format,viewDimension:p}}]}),h=await q(t,oc(i,e)),g=t.createPipelineLayout({bindGroupLayouts:[n,r,a,m]}),{all:_}=o.find(t=>t.name===e.fills),v=e.rounds??1,y=t.createTexture({size:[1,1,1],dimension:p,format:`rgba16float`,usage:GPUTextureUsage.TEXTURE_BINDING}),b=Array.from({length:v},async(n,r)=>{let i=_[(v-1-r)%_.length];return{pipe:await t.createComputePipelineAsync({layout:g,compute:{module:h,constants:{LAP:r}}}),own:s(e.fills,_.length>1?_[(v-r)%2]:y),into:t.createBindGroup({layout:m,entries:[{binding:0,resource:i.createView({dimension:p})}]}),size:[Math.ceil(u/8),Math.ceil(d/8),l?f:1]}});return{name:e.fills,rounds:await Promise.all(b)}}));return new e(i,c)}run({encoder:e,now:t,state:n,bind:r,timer:i}){let a=this.#t?[t.pace,t.shutter,t.beat,t.stands,t.across]:[],o=JSON.stringify([n,a]);if(o!==this.#n){this.#n=o;for(let{name:t,rounds:n}of this.#e){let a=e.beginComputePass(i.pass(t));r(a);for(let{pipe:e,own:t,into:r,size:i}of n)a.setPipeline(e),a.setBindGroup(2,t),a.setBindGroup(3,r),a.dispatchWorkgroups(...i);a.end()}}}},im=(e,t)=>{switch(t.draw){case`solid`:return nm(e,t);case`ground`:return nf(e,t);case`lines`:case`sparks`:return cf(e,t);case`strokes`:return`kept`in t.on?cf(e,t):rp(e,t,t.on.sheet);case`volume`:return nl(e,t,e.finer)}throw Error(`${e.form.id} has a part that the engine cannot draw yet: ${t.draw}.`)},am=class e{form;structs;size;bytes;#e;#t;#n;constructor(e,t,n,r,i){this.form=e,this.structs=lc(e),this.size=this.structs.get(`Its`).size,this.#e=t,this.#t=n,this.#n=r,this.bytes=t.reduce((e,t)=>e+t.bytes,i)}static async make(t,n,r=sm,i={},a=1){let{device:o}=t,s=Object.keys(n.lists??{}),{VERTEX:c,FRAGMENT:l,COMPUTE:u}=GPUShaderStage,d=c|l|u,f=o.createBindGroupLayout({entries:[...s.map((e,t)=>({binding:t,visibility:d,buffer:{type:`read-only-storage`}})),...Object.values(n.pictures??{}).map((e,t)=>({binding:s.length+t,visibility:d,texture:{viewDimension:os[ss(e)].view}}))]}),p=0,[m,h]=await Promise.all([Promise.all(s.map(e=>om(e,n.lists[e],r,i))),uf(t,n,r,i)]),g=m.map(e=>{let t=o.createBuffer({size:e.byteLength,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST});return o.queue.writeBuffer(t,0,e.buffer,e.byteOffset,e.byteLength),p+=e.byteLength,t}),_=(e,t)=>o.createBindGroup({layout:f,entries:[...g.map((e,t)=>({binding:t,resource:{buffer:e}})),...h.map(({name:n,all:r,view:i},a)=>({binding:s.length+a,resource:(n===e?t:r[0]).createView(i)}))]}),v={tray:t,form:n,files:r,own:f,finer:a,lists:g,layout:o.createPipelineLayout({bindGroupLayouts:[t.room,t.thing,f]})},[y,b]=await Promise.all([n.steps&&rm.make(v,h,_),Promise.all(n.parts.map(e=>im(v,e)))]);if(b.filter(e=>e.gas).length>1)throw Error(`${n.id} has more than one volume.`);return new e(n,b,y,_(),p)}state(e,t,n,r){return this.form.state?.(e,{numbers:r,radius:n,record:t})??r}kept(e,t,n,r){let i=this.form.holds?.(e,{numbers:r,radius:n,record:t});if(!i){let i=this.state(e,t,n,r);return{state:i,key:JSON.stringify(i)}}let a=D((i[0]+i[1])/2);return{state:this.state({...e,when:a},t,n,r),key:i.join(),holds:i}}get ruled(){return this.form.parts.some(e=>/\.rule\b/.test(e.shader))}get glows(){return this.over||this.form.parts.some(e=>/\.glow\b/.test(e.shader))}get over(){return this.#e.some(e=>e.over)}get gas(){return this.#e.some(e=>e.gas)}begin(){for(let e of this.#e)e.begin?.()}see(e){return this.#e.some(e=>e.see)?this.#e.map(t=>t.see?.(e)):void 0}send(){for(let e of this.#e)e.send?.()}work(e){this.#t?.run(e)}ready(e){let t=t=>{e.bind(t),t.setBindGroup(2,this.#n)};for(let n of this.#e)n.ready?.({...e,bind:t})}draw(e,t,n){for(let[r,i]of this.#e.entries())e.setBindGroup(2,this.#n),i.draw(e,t,n?.[r])}},om=async(e,t,n,r)=>{if(`make`in t)return t.make();if(`file`in t||`from`in t)return new Uint32Array(await n(lf(t,r)));throw Error(`The engine cannot fill the list ${e} yet.`)},sm=e=>Promise.reject(Error(`Nobody said where ${e} is.`)),cm=class e{#e;#t;#n;#r;#i;#a;#o;bytes=0;#s;#c;constructor(e,t,n){this.#e=e.device,this.#t=e,this.#n=t,this.#r=n;let r=this.#l([1,1,1],GPUTextureUsage.COPY_DST);for(let[e,t]of[new Uint16Array([0,0,0,15360]),new Uint16Array(4).fill(31571)].entries())this.#e.queue.writeTexture({texture:r[e]},t,{},[1,1]);this.#i=this.#u(r)}static async make(t){let{device:n,room:r,seen:i}=t,a={sampleType:`float`,viewDimension:`2d-array`},o=n.createBindGroupLayout({entries:[0,1].map(e=>({binding:e,visibility:GPUShaderStage.FRAGMENT,texture:a}))}),[s,c]=await Promise.all([q(n,G([[`the contract`,W],[`the engine`,`const MOST = 4u;`],[`the engine: room`,U],[`the engine: sight`,ao],[`the engine: mingle`,ca]])),q(n,G([[`the contract`,W],[`the engine: room`,U],[`the engine: tone`,lo],[`the engine`,rc],[`the engine: wash`,uo]]))]),l=n.createBindGroupLayout({entries:[]});return new e(t,...await Promise.all([n.createRenderPipelineAsync({layout:n.createPipelineLayout({bindGroupLayouts:[r,o]}),vertex:{module:s,entryPoint:`whole`},fragment:{module:s,entryPoint:`mingle`,targets:[{format:tl},{format:tl}]}}),n.createRenderPipelineAsync({layout:n.createPipelineLayout({bindGroupLayouts:[r,l,l,i]}),vertex:{module:c,entryPoint:`whole`},fragment:{module:c,entryPoint:`wash`,targets:[{format:sf,blend:{color:{srcFactor:`one`,dstFactor:`src-alpha`},alpha:{srcFactor:`zero`,dstFactor:`one`}}}]}})]))}#l(e,t=0){let n=GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_SRC,r=()=>this.#e.createTexture({size:[...e],format:tl,usage:n|t});return[r(),r()]}#u([e,t]){let[n,r]=[e,t].map(e=>e.createView({dimension:`2d`,arrayLayerCount:1}));return{light:n,marks:r,set:this.#e.createBindGroup({layout:this.#t.seen,entries:[{binding:0,resource:n},{binding:1,resource:r}]})}}get pictures(){return this.#o??this.#a}see({encoder:e,timer:t,room:n},[r,i],a,o){if(!o.length)return this.#i;let[s,c]=[Math.ceil(r/4),Math.ceil(i/4)],l=this.#a?.[0];if(l?.width!==s||l.height!==c||l.depthOrArrayLayers!==o.length){for(let e of[...this.#a??[],...this.#o??[]])e.destroy();let e=this.#l([s,c,o.length]),t=o.length>1?this.#l([s,c,1]):void 0;[this.#a,this.#o]=[e,t],this.bytes=s*c*(o.length+ +!!t)*16,t&&(this.#c=this.#e.createBindGroup({layout:this.#n.getBindGroupLayout(1),entries:e.map((e,t)=>({binding:t,resource:e.createView({dimension:`2d-array`})}))})),this.#s=this.#u(t??e)}let u=(n,r,i)=>e.beginRenderPass({...t.pass(n),colorAttachments:r.map(e=>({view:e.createView({dimension:`2d`,baseArrayLayer:i,arrayLayerCount:1}),loadOp:`clear`,storeOp:`store`}))}),d=this.#e.createBindGroup({layout:this.#t.solids,entries:[{binding:0,resource:a.createView()}]});for(let[e,t]of o.entries()){let r=u(`gas`,this.#a,e);n(r),r.setBindGroup(3,d),t(r),r.end()}if(this.#o){let e=u(`joining gas`,this.#o,0);e.setPipeline(this.#n),n(e),e.setBindGroup(1,this.#c),e.draw(3),e.end()}return this.#s}wash({encoder:e,timer:t,room:n},r,i){let a=e.beginRenderPass({...t.pass(`wash`),colorAttachments:[{view:r,loadOp:`load`,storeOp:`store`}]});a.setPipeline(this.#r),n(a),a.setBindGroup(1,this.#d()),a.setBindGroup(2,this.#d()),a.setBindGroup(3,i.set),a.draw(3),a.end()}#d(){return this.#e.createBindGroup({layout:this.#r.getBindGroupLayout(1),entries:[]})}},lm=class{maps;came=()=>void 0;#e;#t=new Map;#n=new Map;constructor(e,t){this.#e=e,this.maps=t}tiles(e){let t=this.#t.get(e);return t||(t=new ad(this.#e,e),t.came=()=>this.came(),this.#t.set(e,t)),t}tops(e){let t=e.join(` `),n=this.#n.get(t);return n||(n=(e=>[0,1,2,3,4,5].map(t=>new nu({face:t,level:0,x:0,y:0},e)))(e),this.#n.set(t,n)),n}begin(){for(let e of this.#t.values())e.begin()}fetch(){for(let e of this.#t.values())e.fetch()}get coming(){return[...this.#t.values()].some(e=>e.coming)}get bytes(){return[...this.#t.values()].reduce((e,t)=>e+t.bytes,0)}destroy(){for(let e of this.#t.values())e.destroy()}},um=2048,dm=e=>{if(`spots`in e)return e.spots;let{half:[t,n],low:r,high:i}=e;return[r,i].flatMap(e=>[-t,t].flatMap(t=>[-n,n].map(n=>[t,n,e])))},eh=(e,t,n)=>{let{on:r=[0,0,0]}=t,i=dm(t),a=ol(e),o=Math.hypot(a[0],a[1]),s=o<1e-6?[1,0,0]:[-a[1]/o,a[0]/o,0],c=[a[1]*s[2]-a[2]*s[1],a[2]*s[0]-a[0]*s[2],a[0]*s[1]-a[1]*s[0]],l=e=>{let t=i.map(t=>X(t,e));return[Math.min(...t),Math.max(...t)]},u=[s,c].map(e=>{let[t,i]=l(e),a=2**(Math.ceil(Math.log2((i-t)*1.05*n)*4)/4)/n,o=a/um,s=X(r,e),c=s+Math.round(((t+i)/2-s)/o)*o;return{row:[...e.map(e=>e*2/a),-c*2/a],step:o}}),[d,f]=l(a),p=(f-d)*1.1+4*Math.max(u[0].step,u[1].step),m=[a[0]/p,a[1]/p,a[2]/p,.5-(f+d)/2/p],h=[u[0].row,u[1].row,m,[0,0,0,1]],[g,_]=u.map(({row:e})=>e);return{matrix:[0,1,2,3].flatMap(e=>h.map(t=>t[e])),dot:Math.max(u[0].step,u[1].step),sight:{x:g,y:_,toward:[-a[0],-a[1],-a[2]],near:0,least:.3,shape:!0}}},th=[...Array(12).fill(0),2,2,0,1],nh=7,rh=(e,t,n,r=0)=>{let{right:i,up:a,toward:o,near:s}=e,c=[];for(let l=0;l<49;l++){let[u,d]=[l%nh,Math.floor(l/nh)].map(e=>2*e/6-1),f=J(Y(i,u/e.wide),Y(a,d/e.high)),p=ol(J(o,Y(f,s))),m=il(f,t),h=J(m,Y(p,-X(m,p))),g=n*n-X(h,h),_=g>0?J(h,Y(p,-Math.sqrt(g))):Y(h,n/al(h));c.push(J(t,_),J(t,Y(_,1+r/n)))}return c},ih=36*Math.PI/180,ah=e=>{let[t,n]=[e.turn*Math.PI/180,e.lift*Math.PI/180],[r,i]=[Math.sin(t),Math.cos(t)];return{right:[i,-r,0],up:[r*Math.sin(n),i*Math.sin(n),Math.cos(n)],toward:[r*Math.cos(n),i*Math.cos(n),-Math.sin(n)]}},oh=(e,t,n,r)=>{let i=t.kind===`globe`&&t.radii?t.radii:void 0,a=i?((e,t)=>cl(Math.log(le[0]),Math.log(le[1]),Math.log(e/t)))(e.across,i[0]):0,o=i?it(e.at[0],e.at[1]):ll,s=i?rt(o[2],i,e.at[2]):e.at,c=((e.turn-n.turn)%360+540)%360-180,l=n.turn+c*(1-a),u=ah({turn:i?l:90-l,lift:((e,t,n)=>e+(t-e)*n)(e.lift,n.lift,a)}),d=ih*(1-a)/2,f=2*Math.sin(d),p=2*Math.cos(d),[m,h]=r,[g,_]=m>h?[p*h/m,p]:[p,p*m/h];return{in:t.id,pose:{at:s,axes:o,by:e.across},flat:a,...u,near:f,wide:g,high:_,deep:ch(f,sh),...i&&{globe:{radii:i,at:e.at,plan:et(e.at[0],e.at[1]),wide:nt(e.at[1],i[0])}}}},sh=12,ch=(e,t)=>{let n=e>0?Math.max(-t,-.9995/e):-t,r=1+e*n,i=e>.001?1/0:t;if(i===1/0)return[r,0];let a=r/(n-i);return[-a*i,a]},lh=e=>{let t=[[...Y(e.right,e.wide),0],[...Y(e.up,e.high),0],[...Y(e.toward,e.deep[1]),e.deep[0]],[...Y(e.toward,e.near),1]];return[0,1,2,3].flatMap(e=>t.map(t=>t[e]))},uh=({level:e,i:t,j:n})=>`${e}/${t}/${n}`,dh=e=>Array.from({length:e},(t,n)=>{if(n===e-1)return[0,0];let[r,i]=[.5*Math.sqrt((n+1)/e),n*2.399963];return[r*Math.cos(i),r*Math.sin(i)]}),eg=[`rgba16float`,`rgba16float`,`rgba16float`,`r16float`],tg=(e,t)=>({DOTS:512,ROWS:e.rows,RIM:1,SPARE:5,NEAREST:ng,RULED:+!!t,SLANT:e.slant,LEAN:ce(e.angle)}),ng=3.4,rg=class e{bytes;#e;#t;#n;#r;#i;#a;#o;constructor(e,t,n){let{RENDER_ATTACHMENT:r,TEXTURE_BINDING:i,COPY_SRC:a}=GPUTextureUsage,o=r|i|a,s=[524,t.rows+12],c=t=>e.createTexture({size:s,format:t,usage:o});this.#a=n,this.#e=dc.map(c),this.#t=c(K),this.#n=c(`rgba8unorm`),this.#r=e.createTexture({size:s.map(e=>Math.ceil(e/4)),format:`r8unorm`,usage:o}),this.#i=[eg.map(c),eg.map(c)],this.bytes=s[0]*s[1]*84;let l=(t,n,r,...i)=>e.createBindGroup({layout:t.getBindGroupLayout(n),entries:i.map((e,t)=>({binding:r+t,resource:e.createView()}))});this.#o={raw:l(n.plate,1,0,...this.#e),pairs:l(n.crowd,2,0,this.#n),edges:l(n.add,2,0,this.#n,this.#r),sums:this.#i.map(e=>l(n.plate,2,2,...e))}}static async make(t,n,r,i){let{device:a}=t,o=(e,t=0)=>a.createBindGroupLayout({entries:e.map((e,n)=>({binding:n+t,visibility:GPUShaderStage.FRAGMENT,texture:{sampleType:e}}))}),s=o([`float`,`float`,`uint`,`unfilterable-float`,`float`,`uint`]),c=await q(a,(e=>cc(e,`plate`,da))(tg(n,i))),l={srcFactor:`constant`,dstFactor:`one`,operation:`add`},u=(e,n,r,i)=>a.createRenderPipelineAsync({layout:a.createPipelineLayout({bindGroupLayouts:[t.room,s,...n?[n]:[]]}),vertex:{module:c,entryPoint:`whole`},fragment:{module:c,entryPoint:e,targets:r.map(e=>({format:e,...i&&{blend:i}}))}}),[d,f,p,m]=await Promise.all([u(`pairs`,void 0,[`rgba8unorm`]),u(`crowd`,o([`float`]),[`r8unorm`]),u(`add`,o([`float`,`float`]),eg,{color:l,alpha:l}),u(`plate`,o([`float`,`float`,`float`,`float`],2),r)]);return new e(a,n,{pairs:d,crowd:f,add:p,plate:m})}laying(e){return{colorAttachments:this.#e.map(e=>({view:e.createView(),loadOp:`clear`,storeOp:`store`})),depthStencilAttachment:{view:this.#t.createView(),depthClearValue:0,depthLoadOp:`clear`,depthStoreOp:`discard`},...e}}run(e,{sum:t,first:n,share:r},i,a,o){let s=(t,n,i,s=`clear`)=>{let c=e.beginRenderPass({...o(),colorAttachments:n.map(e=>({view:e,loadOp:s,storeOp:`store`}))});c.setPipeline(t),c.setBlendConstant([r,r,r,r]),a(c),c.setBindGroup(1,this.#o.raw),i&&c.setBindGroup(2,i),c.draw(3),c.end()},{pairs:c,crowd:l,add:u,plate:d}=this.#a;s(c,[this.#n.createView()]),s(l,[this.#r.createView()],this.#o.pairs),s(u,this.#i[t].map(e=>e.createView()),this.#o.edges,n?`clear`:`load`),i&&s(d,i,this.#o.sums[t])}destroy(){for(let e of[...this.#e,this.#t,this.#n,this.#r,...this.#i.flat()])e.destroy()}},ig=[`rgba8unorm-srgb`,`rg32uint`,`rgba8unorm`],ag=`rgba16uint`,og={kept:16,rule:8},sg=class{room;bytes;formats;#e=new Map;#t;#n;#r;#i;#a=0;constructor(e,t,n,r){let{RENDER_ATTACHMENT:i,TEXTURE_BINDING:a,COPY_SRC:o}=GPUTextureUsage,s=i|a|o;this.room=n,this.#t=Array.from({length:n},(e,t)=>n-1-t),this.#i=r,this.formats=r?[...ig,ag]:ig,this.#n=ig.map(r=>e.createTexture({size:[...t,n],format:r,usage:s})),this.#r=e.createTexture({size:r?[...t,n]:[1,1,1],format:ag,usage:s}),this.bytes=t[0]*t[1]*n*(og.kept+(r?og.rule:0))}begin(){this.#a++}get(e){let t=this.#e.get(e);return t&&(t.used=this.#a),t}has(e){return this.#e.get(e.name)===e}put(e){let t=this.#t.pop()??this.#o();if(t===void 0)return;let n={name:e,layer:t,times:0,used:this.#a};return this.#e.set(e,n),n}#o(){let e;for(let t of this.#e.values())t.used<this.#a&&(!e||t.used<e.used)&&(e=t);return e&&this.#e.delete(e.name),e?.layer}into(e){let t={dimension:`2d`,baseArrayLayer:e,arrayLayerCount:1};return[...this.#n,...this.#i?[this.#r]:[]].map(e=>e.createView(t))}get views(){return[...this.#n,this.#r].map(e=>e.createView({dimension:`2d-array`}))}destroy(){for(let e of[...this.#n,this.#r])e.destroy()}},cg=1024,lg=.75,ug=5,dg={made:0,missing:0,soon:0,rough:0,differs:!1},e_=class e{page;press;stack;#e;#t;#n;#r;#i;#a;#o;#s;constructor(...[e,{page:t,times:n=8},r,i,a,o]){let{device:s}=e;this.#e=e,this.page=t,this.#o=dh(n),this.#t=r,this.stack=i,this.press=a,this.#n=o;let{size:c}=r.get(`Sheets`);this.#a=new DataView(new ArrayBuffer(c)),this.#i=s.createBuffer({size:c,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),this.#r=s.createBindGroup({layout:o.getBindGroupLayout(1),entries:[{buffer:this.#i},...i.views].map((e,t)=>({binding:t,resource:e}))})}static async make(t,n,r){let{device:i}=t,{page:a,plates:o,ruled:s=!1}=n,c=GPUShaderStage.FRAGMENT,l=new sg(i,[514,a.rows+2],o,s),u=i.createBindGroupLayout({entries:[{binding:0,visibility:c,buffer:{type:`uniform`}},...[`float`,`uint`,`float`,`uint`].map((e,t)=>({binding:t+1,visibility:c,texture:{sampleType:e,viewDimension:`2d-array`}}))]}),d=await q(i,(e=>cc(e,`page`,la))(tg(a,s))),[f,p]=await Promise.all([rg.make(t,a,l.formats,s),i.createRenderPipelineAsync({layout:i.createPipelineLayout({bindGroupLayouts:[t.room,u]}),vertex:{module:d,entryPoint:`whole`},fragment:{module:d,entryPoint:`lay`,targets:uc.map(e=>({format:e}))},depthStencil:{format:K,depthWriteEnabled:!0,depthCompare:`greater`}})]);return new e(t,n,r,l,f,p)}get bytes(){return this.stack.bytes+this.press.bytes}plan(e,t,n,{most:r,next:i}){let{page:a,stack:o}=this;o.begin();let s=a.seen(e,t),c=Math.max(1,Math.min(...t)/900*lg),{level:l,much:u}=a.level(s.pixel*c,this.#e.finest/ug,e.globe.at[1]),d=u<1&&l>1?[l,l-1]:[l],f=(e,t=1)=>{let n=[s.half[0]*t,s.half[1]*t],{i:r,j:i,across:o,along:c}=a.under({...s,half:n},e),l=2**e,u=e=>Math.hypot((e.i+.5)/l-s.right,((e.j+.5)/l-s.ahead)*a.slant);return Array.from({length:o*c},(t,n)=>({level:e,i:r+n%o,j:i+Math.floor(n/o)})).sort((e,t)=>u(e)-u(t))},p=[f(Math.max(1,l-3)),...d.map(e=>f(e))].flat(),m=new Set,h=(e,t=p)=>(e?t:[]).flatMap(t=>{let n=t_(e,t);return!n||m.has(n)?[]:(m.add(n),o.get(n)?[]:[{name:n,place:t,ground:e}])}),g=[...h(n.ground),...h(n.next?.ground)],_=h(n.soon),v=[],y=(e,t)=>{for(let{name:n,place:r,ground:i}of e){let e=o.put(n);if(!e)return;e.times=t;for(let[n,a]of dh(t).entries()){let o=n===t-1?e.layer:void 0;v.push({place:r,ground:i,aside:a,share:1/t,sum:0,first:n===0,layer:o})}}},b=[...g,..._].slice(0,r);b.length&&y(b,sl(Math.floor(r/b.length),1,this.#o.length));let x=[];if(!n.next&&!n.soon){for(let e of d.flatMap(e=>f(e))){let t=t_(n.ground,e),r=t&&o.get(t);r&&r.times<this.#o.length&&x.push({name:t,place:e,ground:n.ground})}for(;v.length<r&&this.#c(x,v););}return v.length||y(h(n.ground,[...f(l,2),...f(l+1,.5)]).slice(0,i),1),this.#u(e,t,d,u,n),{make:v,made:v.length,missing:Math.max(0,g.length-b.length),soon:Math.min(_.length,g.length+_.length-b.length),rough:x.length,differs:p.some(e=>n.soon&&n.soon.on(e).key!==(n.next?.ground??n.ground).on(e).key)}}#c(e,t){let n=this.#s;if(!n||!this.stack.has(n.plate)){let t=e[0];if(!t)return!1;this.#s={...t,plate:this.stack.get(t.name),time:0}}let{place:r,ground:i,plate:a,time:o,name:s}=this.#s,{length:c}=this.#o,l=o===c-1;if(t.push({place:r,ground:i,aside:this.#o[o],share:1/c,sum:1,first:o===0,layer:l?a.layer:void 0}),this.#s.time++,l){a.times=c,this.#s=void 0;let t=e.findIndex(e=>e.name===s);t>=0&&e.splice(t,1)}return!0}#l(e,{level:t,i:n,j:r}){for(let i=0;i<t&&i<12;i++){let a=2**i,o={level:t-i,i:Math.floor(n/a),j:Math.floor(r/a)},s=t_(e,o);if(!s)return n_;let c=this.stack.get(s);if(c?.times)return[c.layer,1/a,(n-o.i*a)/a*512,((o.j+1)*a-(r+1))/a*this.page.rows]}return n_}#u(e,t,n,r,{ground:i,next:a}){let{page:o}=this,s=o.seen(e,t),[c,l]=[this.#t.get(`Sheet`),this.#t.get(`Sheets`).fields.get(`plates`)],u=0;for(let[t,d]of[i,a?.ground].entries())for(let[i,a]of n.entries()){if(!d)continue;let{i:f,j:p,across:m,along:h}=o.under(s,a),g=2**a,_=p+h,v=[((s.right-s.half[0])*g-f)*512,(_-(s.ahead+s.half[1])*g)*o.rows],[y,b]=[f*512,_*o.rows/o.slant],x=y*r_[0]+b*r_[1];this.#t.write(this.#a,(t*2+i)*c.size,`Sheet`,{corner:v,step:s.pixel*g*512,much:n.length>1?r:1,across:m,down:h,first:u,metres:e.globe.wide/g/512,slanted:x-Math.floor(x/i_)*i_});for(let e=0;e<m*h&&u<cg;e++,u++){let t={level:a,i:f+e%m,j:_-1-Math.floor(e/m)};for(let[e,n]of this.#l(d,t).entries())this.#a.setFloat32(l.at+u*16+e*4,n,!0)}}this.#e.device.queue.writeBuffer(this.#i,0,this.#a.buffer,0,l.at+u*16)}lay(e){e.setPipeline(this.#n),e.setBindGroup(1,this.#r),e.draw(3)}destroy(){this.stack.destroy(),this.press.destroy(),this.#i.destroy()}},t_=(e,t)=>{let{key:n}=e.on(t);return n&&`${uh(t)} ${n}`},n_=[-1,1,0,0],r_=[.9056,.3522],i_=4096,[Z,Q]=[256,64],a_=(e,t,n)=>{let r=Math.imul(e,668265261)^Math.imul(t,374761393)^Math.imul(n,0x9e3779b1);return r=Math.imul(r^r>>>15,0x85ebca77),((r=Math.imul(r^r>>>13,0xc2b2ae3d))^r>>>16)>>>0},o_=()=>{let e=new Int8Array(Z*Z*4),t=(e,t,n)=>{let r=a_((e%Q+Q)%Q,(t%Q+Q)%Q,n)/2**32*2*Math.PI;return[Math.cos(r),Math.sin(r)]},n=e=>e*e*e*(e*(e*6-15)+10);for(let r=0;r<4;r++){let i=Array.from({length:Q*Q},(e,n)=>t(n%Q,Math.floor(n/Q),r)),a=(e,t)=>i[t%Q*Q+e%Q];for(let t=0;t<Z;t++)for(let i=0;i<Z;i++){let[o,s]=[(i+.5)*Q/Z,(t+.5)*Q/Z],[c,l]=[Math.floor(o),Math.floor(s)],[u,d]=[o-c,s-l],[f,p]=[n(u),n(d)],m=(e,t)=>{let[n,r]=a(c+e,l+t);return n*(u-e)+r*(d-t)},h=m(0,0)+(m(1,0)-m(0,0))*f,g=(h+(m(0,1)+(m(1,1)-m(0,1))*f-h)*p)*1.5;e[(t*Z+i)*4+r]=Math.round(Math.max(-1,Math.min(1,g))*127)}}return e},s_=e=>{let t=e.createTexture({size:[Z,Z],format:`rgba8snorm`,usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST});return e.queue.writeTexture({texture:t},o_(),{bytesPerRow:Z*4},[Z,Z]),t},c_=(e,t,n,r)=>{let i=Math.log2(n*r*2),a=Math.ceil(i),o=2**a*Q,s=(e,t)=>e/t-Math.floor(e/t),c=Math.max(0,Math.min(1,(a-i-.5)*2));return{paper:[s(e,o),s(-t,o),n/o],finer:c*c*(3-2*c),paper_finer:[s(e,o/2),s(-t,o/2)]}},l_=[4,8,16,32,64],u_=`rgba16float`,d_=class e{#e;#t;#n;#r;#i;bytes=0;#a=[];#o;#s=[];constructor(e,t,n){this.#e=e,this.#t=t,this.#n=n,this.#r=e.createSampler({magFilter:`linear`,minFilter:`linear`})}static async make(t,n,r){let i=GPUShaderStage.FRAGMENT,a=t.createBindGroupLayout({entries:[{binding:0,visibility:i,sampler:{type:`filtering`}},...[1,2,3,4].map(e=>({binding:e,visibility:i,texture:{sampleType:`float`}}))]}),o=await q(t,G([[`the contract`,W],[`the engine: room`,U],[`the engine: halo`,ra]])),s=(e,r)=>t.createRenderPipelineAsync({layout:t.createPipelineLayout({bindGroupLayouts:[n,a]}),vertex:{module:o,entryPoint:`whole`},fragment:{module:o,entryPoint:e,targets:[{format:r}]}}),c=[s(`bright`,u_),s(`smaller`,u_),s(`halo`,u_),s(`show`,r)];return new e(t,a,await Promise.all(c))}page(e,t){if(this.#i?.width===e&&this.#i.height===t)return this.#i.createView();for(let e of[this.#i,this.#o,...this.#a])e?.destroy();let n=GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING,r=(r,i)=>this.#e.createTexture({size:[Math.ceil(e/r),Math.ceil(t/r)],format:i,usage:n}),i=r(1,sf);this.#i=i,this.#a=l_.map(e=>r(e,u_));let a=r(l_[0],u_);this.#o=a,this.bytes=[...this.#a,a].reduce((e,t)=>e+t.width*t.height*8,e*t*4);let[o,s,c,l]=this.#n,u=(e,t=[i,i,i])=>this.#e.createBindGroup({layout:this.#t,entries:[{binding:0,resource:this.#r},...[e,...t].map((e,t)=>({binding:t+1,resource:e.createView()}))]});return this.#s=[...this.#a.map((e,t)=>({to:e.createView(),pipe:t?s:o,set:u(t?this.#a[t-1]:i)})),{to:a.createView(),pipe:c,set:u(this.#a[1],this.#a.slice(2))},{pipe:l,set:u(i,[a,a,a])}],i.createView()}show(e,t,n,r){for(let{to:i,pipe:a,set:o}of this.#s){let s=e.beginRenderPass({...r.pass(i?`glow`:`show`),colorAttachments:[{view:i??t,loadOp:`clear`,storeOp:`store`}]});s.setPipeline(a),n(s),s.setBindGroup(1,o),s.draw(3),s.end()}}},e1=class{#e;#t;#n;#r;#i=new DataView(new ArrayBuffer(16384));#a=0;#o=256;#s;constructor(e,t,n=[]){this.#e=e,this.#t=t,this.#n=n,this.#r=e.limits.minUniformBufferOffsetAlignment}clear(){this.#a=0}add(e){let t=this.#a;if(this.#a+=Math.ceil(e/this.#r)*this.#r,this.#o=Math.max(this.#o,e),this.#a>this.#i.byteLength){let e=new DataView(new ArrayBuffer(this.#a*2));new Uint8Array(e.buffer).set(new Uint8Array(this.#i.buffer)),this.#i=e}return new Uint8Array(this.#i.buffer,t,this.#a-t).fill(0),{at:t,bytes:this.#i}}send(){let e=Math.max(this.#i.byteLength,this.#a+this.#o);if(!this.#s||this.#s.buffer.size<e||this.#s.most<this.#o){this.#s?.buffer.destroy();let t=this.#e.createBuffer({size:e+this.#o,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),n=this.#e.createBindGroup({layout:this.#t,entries:[{binding:0,resource:{buffer:t,size:this.#o}},...this.#n]});this.#s={buffer:t,set:n,most:this.#o}}return this.#a&&this.#e.queue.writeBuffer(this.#s.buffer,0,this.#i.buffer,0,this.#a),this.#s.set}},t1=class{#e;#t;#n;#r=[];#i=[];last=new Map;whole=0;coming=Promise.resolve();constructor(e){this.#e=e,e.features.has(`timestamp-query`)&&(this.#t=e.createQuerySet({type:`timestamp`,count:n1*2}),this.#n=e.createBuffer({size:n1*16,usage:GPUBufferUsage.QUERY_RESOLVE|GPUBufferUsage.COPY_SRC}))}pass(e){if(!this.#t||this.#r.length>=n1)return{};let t=this.#r.push(e)-1;return{timestampWrites:{querySet:this.#t,beginningOfPassWriteIndex:t*2,endOfPassWriteIndex:t*2+1}}}end(e){let t=this.#r;if(this.#r=[],!this.#t||!this.#n||!t.length)return()=>void 0;e.resolveQuerySet(this.#t,0,t.length*2,this.#n,0);let n=this.#i.pop()??this.#e.createBuffer({size:n1*16,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});return e.copyBufferToBuffer(this.#n,0,n,0,t.length*16),()=>{this.coming=n.mapAsync(GPUMapMode.READ).then(()=>{let e=new BigUint64Array(n.getMappedRange()),r=new Map,[i,a]=[e[0],e[1]];for(let[n,o]of t.entries()){let[t,s]=[e[n*2],e[n*2+1]];r.set(o,(r.get(o)??0)+Number(s-t)/1e6),t<i&&(i=t),s>a&&(a=s)}this.last=r,this.whole=Number(a-i)/1e6,n.unmap(),this.#i.push(n)},()=>void 0)}}},n1=64,r1={most:4,next:1},i1={at:()=>void 0},a1=class e{tray;timer;#e;#t;#n;#r;#i;#a;#o=lc();#s;#c;#l;#u;#d=[0,0];#f=[];#p;#m;#h;#g=0;constructor(e,[t,n],r,i,a){let{device:o}=e;this.tray=e,this.#e=o,this.#t=t,this.#n=n,this.#r=r,this.#i=i,this.#a=a,this.timer=new t1(o);let s={magFilter:`linear`,minFilter:`linear`,mipmapFilter:`linear`};this.#s=new e1(o,e.room,[{binding:1,resource:o.createSampler(s)},{binding:2,resource:o.createSampler({...s,addressModeU:`repeat`,addressModeV:`repeat`})},{binding:3,resource:s_(o).createView()}]),this.#c=new e1(o,e.thing),this.#l=o.createTexture({size:[um,um,4],format:el,usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING}),this.#h=o.createSampler({magFilter:`linear`,minFilter:`linear`,compare:`greater-equal`})}static async make(t,n,{finest:r=0,maps:i=i1}={}){let{VERTEX:a,FRAGMENT:o,COMPUTE:s}=GPUShaderStage,c=a|o|s,l=t.createBindGroupLayout({entries:[{binding:0,visibility:c,buffer:{type:`uniform`,hasDynamicOffset:!0}},{binding:1,visibility:c,sampler:{type:`filtering`}},{binding:2,visibility:c,sampler:{type:`filtering`}},{binding:3,visibility:c,texture:{sampleType:`float`}}]}),u=t.createBindGroupLayout({entries:[{binding:0,visibility:c,buffer:{type:`uniform`,hasDynamicOffset:!0}}]}),d=t.createBindGroupLayout({entries:[0,1].map(e=>({binding:e,visibility:a|o,texture:{}}))}),f=t.createBindGroupLayout({entries:[{binding:0,visibility:o,texture:{sampleType:`depth`}}]}),p={device:t,finest:r,room:l,thing:u,atlas:new lm(t,i),seen:d,solids:f},m=t.createBindGroupLayout({entries:[{binding:0,visibility:o,texture:{sampleType:`float`}},{binding:1,visibility:o,texture:{sampleType:`float`}},{binding:2,visibility:o,texture:{sampleType:`float`}},{binding:3,visibility:o,texture:{sampleType:`uint`}},{binding:4,visibility:o,texture:{sampleType:`depth`}},{binding:5,visibility:o,texture:{sampleType:`depth`,viewDimension:`2d-array`}},{binding:6,visibility:o,sampler:{type:`comparison`}}]}),h=await q(t,G([[`the contract`,W],[`the engine: room`,U],[`the engine: layers`,aa],[`the engine: pen`,ua],[`the engine: ink`,ia]])),{RED:g,GREEN:_,BLUE:v,ALL:y}=GPUColorWrite,b=g|_|v,x=[n,sf].map(e=>t.createRenderPipelineAsync({layout:t.createPipelineLayout({bindGroupLayouts:[l,m]}),vertex:{module:h,entryPoint:`whole`},fragment:{module:h,entryPoint:`ink`,targets:[{format:e,writeMask:e===`rgb10a2unorm`?b:y}]}})),[S,C,w]=await Promise.all([Promise.all(x),d_.make(t,l,n),cm.make(p)]);return new e(p,S,C,w,m)}#_(e,t){if(this.#d[0]===e&&this.#d[1]===t)return;for(let e of[...this.#f,this.#p])e?.destroy();this.#d=[e,t];let n=GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_SRC,r=r=>this.#e.createTexture({size:[e,t],format:r,usage:n});this.#f=uc.map(r),this.#p=r(K),this.#g=e*t*4*(uc.length+1),this.#m=this.#e.createBindGroup({layout:this.#a,entries:[...[...this.#f,this.#p].map((e,t)=>({binding:t,resource:e.createView()})),{binding:5,resource:this.#l.createView({dimension:`2d-array`})},{binding:6,resource:this.#h}]})}get bytes(){return this.#g+this.#r.bytes+this.#i.bytes}get laid(){return this.#p?[...this.#f,this.#p]:[]}get gas(){return this.#i}async keep(e){let t=e&&await e_.make(this.tray,e,this.#o);this.#u?.destroy(),this.#u=t||void 0}get plates(){return this.#u}paint(e,t,n,r,i=r1){this.#_(t,n),this.#s.clear(),this.#c.clear();let{room:a,shown:o,light:s,shaded:c}=r,l=a.flat===1&&o?this.#u:void 0,u=l?.plan(a,[t,n],o,i),[d,f=[]]=[o?.ground.things??[],o?.next?.ground.things],p=(u?.make??[]).map(e=>({laying:e,on:e.ground.on(e.place).things})),m=new Set([r.things,d,f,...p.map(e=>e.on)].flat().map(e=>e.brush));this.tray.atlas.begin();for(let e of m)e.begin?.();let h=[t,n],g={...c&&{lamp:eh(s.sun,c,a.pose.by)},...c&&r.hollow>0&&{above:eh([0,0,1],c,a.pose.by)}},_=this.#v(r,a,h,g),v={screen:[ru(a),u1(a,n)],...g.lamp&&{lamp:[g.lamp.sight,g.lamp.dot]},...g.above&&{above:[g.above.sight,g.above.dot]}},y=(e,t,i=v)=>e.map((e,o)=>this.#b(r,a,n,e,t+o,i)),b=y(r.things,1),x=y(d,c1,l?{...v,screen:void 0}:v),S=o?.next?y(f,c1,{...v,screen:void 0}):[],C=p.map(({laying:e,on:t})=>{let{ground:n,place:i,aside:o}=e,s=t.reduce((e,t)=>e+(t.at[2]??0),0)/Math.max(t.length,1),c=l.page.room(a.in,i,s),u=[524,l.page.rows+12],d={plate:[ru(c),u1(c,u[1])]};return{laying:e,room:this.#v(r,c,u,g,o),things:t.map(e=>this.#b(r,c,u[1],e,(e=>c1+n.things.indexOf(e))(e),d,l1(e.name)))}}),[w,T]=[this.#s.send(),this.#c.send()];for(let e of m)e.send?.();this.tray.atlas.fetch();let E=this.#e.createCommandEncoder(),D=(e,t,n,r)=>{e.setBindGroup(0,w,[t]);for(let{thing:t,at:i,seen:a}of n)e.setBindGroup(1,T,[i]),t.brush.draw(e,r,a[r])},O=(e,t)=>({encoder:E,now:r.now,state:e.state,timer:this.timer,bind:e=>{e.setBindGroup(0,w,[_]),e.setBindGroup(1,T,[t])}});for(let{thing:e,at:t}of b)e.brush.work?.(O(e,t));for(let[e,t]of(o?.next?[x,S]:[x]).entries())for(let[n,r]of d1.entries()){if(!g[r])continue;let i={dimension:`2d`,baseArrayLayer:e*2+n,arrayLayerCount:1},a=E.beginRenderPass({...this.timer.pass(n?`the sky from above`:`shadows`),colorAttachments:[],depthStencilAttachment:{view:this.#l.createView(i),depthClearValue:0,depthLoadOp:`clear`,depthStoreOp:`store`}});D(a,_,[...b,...t],r),a.end()}for(let{laying:e,room:t,things:n}of C){let{press:r,stack:i}=l,a=E.beginRenderPass(r.laying(this.timer.pass(`laying plates`)));D(a,t,n,`plate`),a.end(),r.run(E,e,e.layer===void 0?void 0:i.into(e.layer),e=>e.setBindGroup(0,w,[t]),()=>this.timer.pass(`finishing plates`))}let k=E.beginRenderPass({...this.timer.pass(`laying down`),colorAttachments:this.#f.map(e=>({view:e.createView(),loadOp:`clear`,storeOp:`store`})),depthStencilAttachment:{view:this.#p.createView(),depthClearValue:0,depthLoadOp:`clear`,depthStoreOp:`store`}});k.setBindGroup(0,w,[_]),l?.lay(k),D(k,_,l?b:[...b,...x],`screen`),k.end();let A=b.filter(({thing:e})=>e.brush.over),j=b.filter(({thing:e})=>e.brush.gas).map(e=>[e,e.thing.pose(a)]).toSorted(([,e],[,t])=>t.by/o1(a,t.at)-e.by/o1(a,e.at)).slice(0,4).map(([e])=>e),ee=s.night>0&&[...b,...x].some(({thing:e})=>e.brush.glows),M=A.length||j.length||ee?this.#r.page(t,n):void 0,N=E.beginRenderPass({...this.timer.pass(`light and ink`),colorAttachments:[{view:M??e,loadOp:`clear`,storeOp:`store`}]});if(N.setPipeline(M?this.#n:this.#t),N.setBindGroup(0,w,[_]),N.setBindGroup(1,this.#m),N.draw(3),N.end(),M&&(A.length||j.length)){let e={encoder:E,timer:this.timer,room:e=>e.setBindGroup(0,w,[_])},t=j.map(({thing:e,at:t})=>n=>{n.setBindGroup(1,T,[t]),e.brush.draw(n,`gas`)}),n=this.#i.see(e,h,this.#p,t);j.length&&this.#i.wash(e,M,n);for(let{thing:e,at:t}of A)e.brush.ready?.({...O(e,t),seen:n});if(A.length){let e=E.beginRenderPass({...this.timer.pass(`strokes`),colorAttachments:[{view:M,loadOp:`load`,storeOp:`store`}],depthStencilAttachment:{view:this.#p.createView(),depthReadOnly:!0}});e.setBindGroup(3,n.set),D(e,_,A,`over`),e.end()}}M&&this.#r.show(E,e,e=>e.setBindGroup(0,w,[_]),this.timer);let P=this.timer.end(E);return this.#e.queue.submit([E.finish()]),P(),u??dg}#v({now:e,light:t,hollow:n,shown:r},i,[a,o],s,c=[0,0]){let{at:l,bytes:u}=this.#s.add(this.#o.get(`Room`).size),d=Math.max(1,o/900),f=lh(i);f[12]+=2*c[0]/a,f[13]-=2*c[1]/o,this.#o.write(u,l,`Room`,{aside:c,next:r?.next?.much??0,clip:f,right:i.right,up:i.up,toward:i.toward,near:i.near,wide:i.wide,high:i.high,deep:i.deep,size:[a,o],sun:t.sun,sunlight:t.sunlight,sky:t.sky,exposure:t.exposure,night:t.night,fine:d,beat:e.beat,metres:i.pose.by,base:i.globe?.at[2]??0,dot_:d1.map(e=>s[e]?.dot??0),reach:[0,n],...this.#y(i,[a,o],d)});let{at:p}=this.#o.get(`Room`).fields.get(`shade`),m=d1.flatMap(e=>s[e]?.matrix??th);for(let[e,t]of m.entries())u.setFloat32(l+p+e*4,t,!0);return l}#y(e,t,n){if(e.flat<1||!this.#u)return c_(0,0,1,150*n);let{right:r,ahead:i,half:a,pixel:o}=this.#u.page.seen(e,t);return c_(r-a[0],(i+a[1])*this.#u.page.slant,o,150*n)}#b(...[{now:e,light:t},n,r,i,a,o,s=0]){let{brush:c,state:l}=i,{at:u,bytes:d}=this.#c.add(c.size),f=i.pose(n),p=f.by*n.pose.by,m=e=>ul(f.axes,e),h=m(t.sun),g=m([-f.at[0],-f.at[1],-f.at[2]]).map(e=>e/f.by),_=m(n.toward),v=n.near>0?1/n.near/f.by:0;c.structs.write(d,u,`Its`,{thing:{scale:f.by,metres:p,number:a,turn:s,now:{pace:e.pace,shutter:e.shutter,beat:e.beat,stands:e.stands,across:e.across,here:1,size:f.by*r*n.high},eye:{at:g.map((e,t)=>e-_[t]*v),pixel:u1(n,r)*(n.near>0?n.near:1/f.by),toward:_,unit:p,up:m(n.up),parallel:n.near>0?0:1},lamp:s1(f,t,h)},state:l});let y=u+c.structs.get(`Thing`).fields.get(`out_`).at;for(let e=0;e<3;e++){for(let t=0;t<3;t++)d.setFloat32(y+(e*4+t)*4,f.axes[t][e]*f.by,!0);d.setFloat32(y+(e*4+3)*4,f.at[e],!0)}let b={};if(c.see)for(let[e,t]of Object.entries(o)){let r=t&&c.see({thing:i,room:n,pose:f,sight:t[0],pixel:t[1]});r&&(b[e]=r)}return{thing:i,at:u,seen:b}}},o1=(e,t)=>e.near>0?Math.max(al(il(t,e.toward.map(t=>-t/e.near))),1e-9):1,s1=({at:e,axes:t,by:n},{lamp:r,sunlight:i},a)=>{if(!r)return{toward:a,light:i,at:a.map(e=>e*1e6),wide:.00465};let o=ul(t,il(r.at,e)).map(e=>e/n),s=Math.max(al(o),1);return{at:o,radius:r.radius/n,toward:ol(o),light:r.light.map(e=>e/(s*n)**2),wide:r.radius/n/s}},c1=1024,l1=e=>{let t=0x811c9dc5;for(let n=0;n<e.length;n++)t=Math.imul(t^e.charCodeAt(n),16777619);return(((t=Math.imul(t^t>>>15,0x85ebca77))^t>>>13)>>>0)/2**32},u1=(e,t)=>2/(e.high*t),d1=[`lamp`,`above`];n(`1 au`);var e0=n(`1737.4 km`),t0={id:`moon`,kind:`space`},n0=D(`4600 Ma`),r0=async(e,t,n,r,i,a)=>{let o=await a1.make(e,a,{maps:ri(i)}),s=await am.make(o.tray,t,r,n.files),c=Object.fromEntries(Object.entries(t.asks??{}).map(([e,t])=>[e,t.usual??0])),l=(e,t,r)=>{let{age:i,turn:a,lift:o,across:l,at:u=[0,0,0],sun:d=[-68,10],pace:f=0}=e,p=g(n0,(4600-i)*1e6*R),m=l*e0,h=u.map(e=>e*e0),_=oh({in:`moon`,at:h,across:m,when:p,turn:a,lift:o},t0,{turn:0,lift:45},[t,r]),v=f*1e6,y={in:`moon`,at:h,across:m,when:p,pace:0,covers:[p,p],shutter:0,beat:0,stands:1,pace:v,shutter:Math.abs(v)/60},b=s.state(y,n,e0,c),x=u.map(e=>-e/l),[S,C]=d.map(e=>e*Math.PI/180);return{room:_,now:y,light:{sun:ol([Math.cos(C)*Math.cos(S),Math.cos(C)*Math.sin(S),Math.sin(C)]),sunlight:[.75,.75,.75],sky:[0,0,0],exposure:2.4,night:1},things:[{brush:s,pose:()=>({at:x,axes:ll,by:1/l}),state:b,globe:{id:`moon`,radii:[e0,e0],when:p}}],shaded:{spots:rh(_,x,1/l,.01/l),on:x},hollow:0}};return{painter:o,bytes:()=>s.bytes+o.bytes,draw(e,t,n,r){o.paint(e,t,n,l(r,t,n))}}},i0=e=>document.querySelector(e),$=i0(`canvas`),a0=i0(`output`),o0=i0(`input`),s0=i0(`button`),c0=new URLSearchParams(location.search),l0=(e,t)=>Number(c0.get(e)??t),u0=[[0,4500],[.12,4380],[.48,4180],[.76,3800],[1,3050]],d0=80,ev=(e,t,n)=>{let r=Math.max(1,u0.findIndex(n=>t?n[t]<=e:n[t]>=e)),[i,a]=[u0[r-1],u0[r]];return i[n]+(a[n]-i[n])*(e-i[t])/(a[t]-i[t])},tv=e=>ev(Math.min(1,Math.max(0,e)),0,1),nv=e=>ev(Math.min(4500,Math.max(3050,e)),1,0);(async()=>{let e=await navigator.gpu?.requestAdapter({powerPreference:`high-performance`});if(!e)throw Error(`This needs a browser with WebGPU, such as Chrome.`);let t=await e.requestDevice({requiredFeatures:e.features.has(`timestamp-query`)?[`timestamp-query`]:[]}),n=[];t.addEventListener(`uncapturederror`,e=>n.push(e.error.message));let r=$.getContext(`webgpu`),i=navigator.gpu.getPreferredCanvasFormat();r.configure({device:t,format:i});let a={"blows.bin":ai,"rims.bin":si,"places.bin":oi},o=async e=>{let t=await fetch(a[e]);if(!t.ok)throw Error(`${e} did not come: ${t.status}.`);return t.arrayBuffer()};a0.textContent=`Getting the Moon`;let s=await r0(t,ui,ii,o,await ei.open(new URL(`../moon-maps`,location.href).href),i),c={age:l0(`age`,4500),turn:l0(`turn`,180),lift:l0(`lift`,5),across:l0(`across`,2.3),pace:0,goes:!c0.has(`hold`)},l=0,u=e=>{let[t,n]=[Math.round(innerWidth*devicePixelRatio),Math.round(innerHeight*devicePixelRatio)];($.width!==t||$.height!==n)&&([$.width,$.height]=[t,n]);let i=nv(c.age),a=c.goes&&i<1?(tv(i)-tv(i+.001))/.001/d0:0;c.pace+=(a-c.pace)*(1-Math.exp(-e*3)),!a&&c.pace<.02&&(c.pace=0),c.age=Math.max(3050,c.age-c.pace*e),c.goes&&c.age<=3050&&(l+=e)>6&&([c.age,c.pace,l]=[4500,0,0]),s.draw(r.getCurrentTexture().createView(),t,n,c)},d=async(e,r)=>{let i={},a=[],o=[];for(let n=0;n<e;n++){r?.(n),u(0),await t.queue.onSubmittedWorkDone(),await new Promise(e=>setTimeout(e,0));let e=[...s.painter.timer.last];for(let[t,n]of e)i[t]=[...i[t]??[],n];a.push(e.reduce((e,[,t])=>e+t,0)),o.push(s.painter.timer.whole)}let c=e=>[.5,.95,1].map(t=>+((e,t)=>e.toSorted((e,t)=>e-t)[Math.floor((e.length-1)*t)])(e,t).toFixed(2));return{size:[$.width,$.height],all:c(a),whole:c(o),megabytes:s.bytes()/1e6,errors:n,...Object.fromEntries(Object.entries(i).map(([e,t])=>[e,c(t)]))}},f=!1;Object.assign(window,{bench:{view:c,draw:u,measure:d,run:s,errors:n,hold:()=>{f=!0}}}),$.onpointerdown=e=>$.setPointerCapture(e.pointerId),$.onpointermove=e=>{e.buttons&&(c.turn+=e.movementX*.25*Math.min(1,c.across/2),c.lift=Math.max(-89,Math.min(89,c.lift+e.movementY*.25*Math.min(1,c.across/2))))},$.addEventListener(`wheel`,e=>{e.preventDefault(),c.across=Math.max(1,Math.min(8,c.across*Math.exp(e.deltaY*.0015)))},{passive:!1});let p=()=>{s0.textContent=c.goes?`Hold`:`Go on`};p(),s0.onclick=()=>{c.goes=!c.goes,p()},o0.oninput=()=>{c.age=tv(Number(o0.value)),c.goes=!1,p()};let{basins:m,plains:h}=ii.body,g=()=>{let e=Math.round(c.age),t=[...m,...h.map(e=>({...e,lava:!0}))].filter(e=>e.age*1e3>=c.age&&e.age*1e3-c.age<Math.max(4,c.pace*1.6)).sort((e,t)=>e.age-t.age)[0],n=t&&(`lava`in t?`Lava fills ${t.name}`:`${t.name} forms`);a0.textContent=`${e.toLocaleString(`en`)} million years ago${n?`. ${n}`:``}`,(document.activeElement!==o0||c.goes)&&(o0.value=String(nv(c.age)))},_=performance.now(),v=e=>{f||u(Math.min(.05,(e-_)/1e3)),g(),_=e,requestAnimationFrame(v)};requestAnimationFrame(v)})().catch(e=>{a0.textContent=e.message});