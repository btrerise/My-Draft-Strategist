// Does a playoff schedule rank say anything about weeks 15-17? (S48; results in ../playoff-schedule.md)
// node backtest.mjs <dataDir from fetch.mjs>. 2026 stops at week 16. Ranges are 95%, resampling whole team-seasons, so they move a little per run.
import fs from 'node:fs';
const FIX={OAK:'LV',LA:'LAR',SD:'LAC',STL:'LAR',JAC:'JAX',WSH:'WAS'},T=t=>FIX[t]||t;
const POS=['QB','RB','WR','TE'],TOP={QB:24,RB:48,WR:60,TE:20};
const D={};for(let y=2010;y<=2026;y++){D[y]=[];for(let w=1;w<=17;w++){if(y==2026&&w==17)continue;for(const x of JSON.parse(fs.readFileSync(`${process.argv[2]}/${y}_${w}.json`))){const p=POS.includes(x.p)?x.p:x.pos;if(POS.includes(p))D[y].push({...x,p,w,t:T(x.t),o:T(x.o)})}}}
const PO=y=>y<2021?[14,15,16]:y==2026?[15,16]:[15,16,17];
const mean=a=>a.reduce((s,x)=>s+x,0)/a.length;
const corr=(a,b)=>{const m=mean(a),n=mean(b);let x=0,y=0,z=0;a.forEach((v,i)=>{x+=(v-m)*(b[i]-n);y+=(v-m)**2;z+=(b[i]-n)**2});return x/Math.sqrt(y*z)};
// games: one row per offense-defense-week-pos
function games(y,p,wf){const g={};for(const r of D[y])if(r.p==p&&wf(r.w)){const k=r.w+r.t;(g[k]??={o:r.t,d:r.o,w:r.w,v:0}).v+=r.v}return Object.values(g)}
function fit(y,p,wf,lam=4){const g=games(y,p,wf),mu=mean(g.map(x=>x.v)),O={},F={};for(let i=0;i<40;i++){for(const [S,k,R,j] of [[O,'o',F,'d'],[F,'d',O,'o']]){const a={};for(const x of g){const q=a[x[k]]??=[0,0];q[0]+=x.v-mu-(R[x[j]]||0);q[1]++}for(const t in a)S[t]=a[t][0]/(a[t][1]+lam)}}return F}
function raw(y,p,wf){const a={};for(const x of games(y,p,wf))(a[x.d]??=[]).push(x.v);const r={};for(const t in a)r[t]=mean(a[t]);return r}
const SRC={'Aug (last season)':(y,p)=>fit(y-1,p,()=>true),'After wk 6':(y,p)=>fit(y,p,w=>w<=6),'After wk 10':(y,p)=>fit(y,p,w=>w<=10),'After wk 13':(y,p)=>fit(y,p,w=>w<=13),'wk 10, plain average':(y,p)=>raw(y,p,w=>w<=10)};
const years=[];for(let y=2011;y<=2026;y++)years.push(y);
const sched={};for(const y of years){sched[y]={};for(const r of D[y])if(PO(y).includes(r.w))((sched[y][r.t]??={})[r.w]=r.o)}
const base={};for(const y of years){base[y]={};const a={};for(const r of D[y])if(r.w<=13)(a[r.id]??={p:r.p,v:[]}).v.push(r.v);for(const p of POS)Object.entries(a).filter(([,x])=>x.p==p&&x.v.length>=5).map(([i,x])=>[i,mean(x.v)]).sort((m,n)=>n[1]-m[1]).slice(0,TOP[p]).forEach(([i,v])=>base[y][i]=v)}
const ranks={};
const rnd=Math.random;
function run(name,src,ys=years){const rows=[],def=[];ranks[name]={};
 for(const y of ys)for(const p of POS){const F=src(y,p);const act=fit(y,p,w=>PO(y).includes(w),0);const f=[],b=[];
  for(const t in act)if(t in F){f.push(F[t]);b.push(act[t])}def.push({p,c:corr(f,b)});
  const s=Object.entries(sched[y]).map(([t,ws])=>[t,mean(Object.values(ws).map(o=>F[o]??0))]).sort((a,b)=>b[1]-a[1]);
  const rk={};s.forEach(([t],i)=>rk[t]=i+1);ranks[name][y+p]=rk;
  for(const r of D[y])if(r.p==p&&PO(y).includes(r.w)&&base[y][r.id]!=null)rows.push({y,p,t:r.t,d:r.v-base[y][r.id],b:base[y][r.id],k:rk[r.t],id:r.id,g:y+r.t})}
 const gap=rs=>{const e=rs.filter(r=>r.k<=8).map(r=>r.d),h=rs.filter(r=>r.k>24).map(r=>r.d);return mean(e)-mean(h)};
 const ci=rs=>{const G={};rs.forEach(r=>(G[r.g]??=[]).push(r));const K=Object.values(G),v=[];for(let i=0;i<400;i++){const s=[];for(let j=0;j<K.length;j++)for(const q of K[Math.floor(rnd()*K.length)])s.push(q);v.push(gap(s))}v.sort((a,b)=>a-b);return[v[10],v[389]]};
 const f=x=>x.toFixed(2);
 console.log(`\n${name}: defense carryover r ${POS.map(p=>p+' '+f(mean(def.filter(d=>d.p==p).map(d=>d.c)))).join(' ')}`);
 for(const p of ['all',...POS]){const rs=p=='all'?rows:rows.filter(r=>r.p==p);const[c,d]=ci(rs);const seg=(a,b)=>f(mean(rs.filter(r=>r.k>=a&&r.k<=b).map(r=>r.d)));console.log(p,'n',rs.length,'easy8/mid/hard8 vs own avg',seg(1,8),seg(9,24),seg(25,32),'gap',f(gap(rs)),`[${f(c)}, ${f(d)}]`)}
 // by-year gap
 console.log('by year',ys.map(y=>y+':'+f(gap(rows.filter(r=>r.y==y)))).join(' '));
 // player level: how often does a player with easy sched beat own average across playoffs
 const P={};rows.forEach(r=>(P[r.y+r.id]??={k:r.k,d:[]}).d.push(r.d));const ps=Object.values(P);const hit=(a,b)=>{const q=ps.filter(x=>x.k>=a&&x.k<=b);return (100*mean(q.map(x=>mean(x.d)>0?1:0))).toFixed(0)+'%'};console.log('beat own avg: easy',hit(1,8),'mid',hit(9,24),'hard',hit(25,32));}
for(const [n,s] of Object.entries(SRC))run(n,s);
// rank stability vs "after wk 13"
console.log();for(const n of Object.keys(SRC)){let keep=0,flip=0,tot=0;const a=[],b=[];for(const k in ranks[n]){const A=ranks[n][k],B=ranks['After wk 13'][k];for(const t in A){a.push(A[t]);b.push(B[t]);if(A[t]<=8){tot++;if(B[t]<=8)keep++;if(B[t]>16)flip++}}}console.log(n,'vs wk13 ranks: r',corr(a,b).toFixed(2),'easy8 still easy8',(100*keep/tot).toFixed(0)+'%','now in harder half',(100*flip/tot).toFixed(0)+'%')}
console.log('years missing teams',years.map(y=>y+':'+Object.keys(sched[y]).length));
// General version, more windows: what was known after week c, for the three weeks c+2..c+4 (baseline: own average to week c)
console.log('\nAny 3-week stretch, known 1 week before it starts');
{const rows=[];for(const y of years)for(const c of [6,8,10,12]){const wk=w=>w>=c+2&&w<=c+4&&!(y==2026&&w>16);const a={};for(const r of D[y])if(r.w<=c)(a[r.id]??={p:r.p,v:[]}).v.push(r.v);
 for(const p of POS){const F=fit(y,p,w=>w<=c);const b={};Object.entries(a).filter(([,x])=>x.p==p&&x.v.length>=4).map(([i,x])=>[i,mean(x.v)]).sort((m,n)=>n[1]-m[1]).slice(0,TOP[p]).forEach(([i,v])=>b[i]=v);
 const S={};for(const r of D[y])if(wk(r.w))(S[r.t]??={})[r.w]=r.o;const rk={};Object.entries(S).map(([t,ws])=>[t,mean(Object.values(ws).map(o=>F[o]??0))]).sort((m,n)=>n[1]-m[1]).forEach(([t],i)=>rk[t]=i+1);
 for(const r of D[y])if(r.p==p&&wk(r.w)&&b[r.id]!=null)rows.push({p,d:r.v-b[r.id],k:rk[r.t],g:y+r.t})}}
 const gap=rs=>mean(rs.filter(r=>r.k<=8).map(r=>r.d))-mean(rs.filter(r=>r.k>24).map(r=>r.d));
 for(const p of ['all',...POS]){const rs=p=='all'?rows:rows.filter(r=>r.p==p);const G={};rs.forEach(r=>(G[r.g]??=[]).push(r));const K=Object.values(G),v=[];for(let i=0;i<400;i++){const s=[];for(let j=0;j<K.length;j++)for(const q of K[Math.floor(Math.random()*K.length)])s.push(q);v.push(gap(s))}v.sort((a,b)=>a-b);console.log(p,rs.length,gap(rs).toFixed(2),v[10].toFixed(2),v[389].toFixed(2))}}
