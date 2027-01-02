// Downloads Sleeper's weekly player stats, 2010-2026 weeks 1-17, cut down to what backtest.mjs and ratings.mjs read (about 20 MB kept).
// node fetch.mjs <dataDir>   (behind a proxy: node --use-env-proxy)
import fs from 'node:fs';
const DIR=process.argv[2];fs.mkdirSync(DIR,{recursive:true});
const P=['QB','RB','WR','TE'].map(p=>`position[]=${p}`).join('&');
const jobs=[];
for(let y=2010;y<=2026;y++)for(let w=1;w<=17;w++)jobs.push([y,w]);
async function one([y,w]){const f=`${DIR}/${y}_${w}.json`;if(fs.existsSync(f))return;
 for(let i=0;i<4;i++){try{const r=await fetch(`https://api.sleeper.com/stats/nfl/${y}/${w}?season_type=regular&${P}`);if(!r.ok)throw r.status;
  const j=await r.json();fs.writeFileSync(f,JSON.stringify(j.filter(x=>x.stats&&x.stats.gp>0&&x.opponent).map(x=>({id:x.player_id,t:x.team,o:x.opponent,p:x.player.fantasy_positions?.[0]||x.player.position,pos:x.player.position,n:x.player.last_name,v:x.stats.pts_ppr||0,d:x.date,
   py:x.stats.pass_yd||0,pt:x.stats.pass_td||0,ry:x.stats.rush_yd||0,rt:x.stats.rush_td||0,cy:x.stats.rec_yd||0,ct:x.stats.rec_td||0}))));return}catch(e){await new Promise(r=>setTimeout(r,800*(i+1)))}}console.log('FAIL',y,w)}
await Promise.all([0,1,2,3,4].map(async()=>{while(jobs.length)await one(jobs.shift())}));
