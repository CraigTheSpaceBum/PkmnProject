/* Regional league UI and title-challenge logic. Loaded after app.js so it can reuse the simulator's profile, map and Pokémon helpers. */
let leagueRegionFilter='All';

function leagueDirectory(){
 const directory=window.PALLET_LEAGUE_DIRECTORY||{};
 return {
  gymLeaders:Array.isArray(directory.gymLeaders)?directory.gymLeaders:[],
  eliteFour:Array.isArray(directory.eliteFour)?directory.eliteFour:[],
  champions:Array.isArray(directory.champions)?directory.champions:[],
  battleFrontier:Array.isArray(directory.battleFrontier)?directory.battleFrontier:[]
 };
}
function leagueNormName(value){return String(value||'').toLowerCase().replace(/[^a-z0-9]/g,'')}
function leagueNpcRegion(npc){
 return String(npc?.currentRegion||(String(npc?.game||npc?.source?.game||'').toLowerCase().includes('emerald')?'hoenn':'kanto')).toLowerCase();
}
function leagueFindNpc(entry){
 if(!entry||!Array.isArray(state?.npcs))return null;
 const liveNames=Array.isArray(entry.liveNames)?entry.liveNames:[entry.name];
 const names=liveNames.filter(Boolean).map(leagueNormName);
 const region=String(entry.region||entry.regions?.[0]||'').toLowerCase();
 const candidates=state.npcs.filter(npc=>{
  if(!npc||typeof npc!=='object')return false;
  if(!names.includes(leagueNormName(String(npc.name||'').split(' · ')[0])))return false;
  const npcRegion=leagueNpcRegion(npc);
  return region==='hoenn'?npcRegion==='hoenn':region==='kanto'||region==='johto'?npcRegion!=='hoenn':true;
 });
 const contextOf=npc=>{
  const source=npc.source||{};
  return [npc.id,npc.currentLocation,npc.home,npc.currentMap,source.map,source.mapId,source.region].join(' ').toLowerCase();
 };
 const score=npc=>{
  const occupation=String(npc.occupation||'').toLowerCase(),context=contextOf(npc);
  let value=0;
  if(entry.badge){
   if(occupation.includes('gym leader'))value+=80;
   if(leagueNormName(npc.currentLocation)===leagueNormName(entry.city))value+=25;
   if(context.includes(leagueNormName(entry.city)))value+=18;
   if(context.includes('gym'))value+=12;
  }else if(entry.role==='Elite Four'){
   if(occupation.includes('elite four'))value+=80;
   if(leagueNormName(npc.currentLocation).includes('pokemonleague'))value+=35;
   if(context.includes('pokemon_league')||context.includes('pokemonleague'))value+=18;
  }else if(String(entry.id||'').startsWith('champion-')){
   if(occupation.includes('champion'))value+=85;
   if(context.includes('champions_room'))value+=100;
   if(leagueNormName(npc.currentLocation)==='pokemonleague')value+=35;
   if(context.includes('indigo_plateau'))value+=15;
  }
  return value;
 };
 return candidates.sort((a,b)=>score(b)-score(a))[0]||null;
}function leagueOwner(entry){
 const override=state.gymTitleOverrides?.[entry.id];
 if(override){
  const npc=state.npcs.find(person=>String(person.id)===String(override));
  if(npc)return {npc,changed:true};
 }
 return {npc:leagueFindNpc(entry),changed:false};
}
function leaguePartyFor(entry,npc){
 const normalize=member=>{
  if(!member)return null;
  const species=typeof member==='string'?member:(member.species||member.name||member.pokemon||'');
  if(!species)return null;
  const rawMoves=member.moves;
  const moves=Array.isArray(rawMoves)?rawMoves:(typeof rawMoves==='string'?[rawMoves]:[]);
  return {
   species:String(species),
   level:Number(member.level)||5,
   moves,
   item:String(member.heldItem||member.item||'')
  };
 };
 if(npc){
  const source=Array.isArray(npc.source?.trainerParty)?npc.source.trainerParty:[];
  if(source.length&&!npc.teamUserEdited)return source.map(normalize).filter(Boolean);
  if(Array.isArray(npc.team)&&npc.team.length)return npc.team.slice(0,6).map((member,i)=>{
   const value=typeof member==='string'?{species:member}:member;
   return normalize({...value,level:value?.level||npc.teamLevels?.[i],moves:value?.moves||npc.teamMoves?.[i],heldItem:value?.heldItem||npc.teamPokemon?.[i]?.heldItem});
  }).filter(Boolean);
 }
 return Array.isArray(entry?.party)?entry.party.map(normalize).filter(Boolean):[];
}
function leagueBadgeMarkup(entry){
  const region=String(entry.region||entry.regions?.[0]||'').toLowerCase(),badge=String(entry.badge||'');
  const index=region==='kanto'?badges.findIndex(x=>normalizeAwardName(x)===normalizeAwardName(badge)):region==='hoenn'?hoennBadges.findIndex(x=>normalizeAwardName(x)===normalizeAwardName(badge)):-1;
  const sinnohIndex=region==='sinnoh'?sinnohBadges.findIndex(x=>normalizeAwardName(x)===normalizeAwardName(badge)):-1;
  const unovaModel=region==='unova'?window.PALLET_UNOVA_BADGE_MODELS?.[leagueNormName(badge)]:'';
  if(region==='kanto'&&index>=0)return '<span class="league-badge-art kanto" style="background-position:'+((index/7)*100)+'% 0" title="'+esc(badge)+' Badge"></span>';
  if(region==='hoenn'&&index>=0)return '<span class="league-badge-art hoenn" style="background-position:'+((index/7)*100)+'% 0" title="'+esc(badge)+' Badge"></span>';
  if(region==='sinnoh'&&sinnohIndex>=0)return '<span class="league-badge-art sinnoh" style="--badge-index:'+sinnohIndex+'" title="'+esc(badge)+' Badge"></span>';
  if(unovaModel)return '<span class="league-badge-art unova" title="'+esc(badge)+' Badge"><model-viewer src="'+esc(unovaModel)+'" alt="'+esc(badge)+' Badge" loading="lazy" reveal="auto" disable-zoom interaction-prompt="none" environment-image="neutral" shadow-intensity="0.25">'+esc(badge)+' Badge</model-viewer></span>';
  const johtoSprite=region==='johto'?window.PALLET_JOHTO_BADGE_SPRITES?.[leagueNormName(badge)]:'';
  if(johtoSprite)return '<span class="league-badge-art johto" title="'+esc(badge)+' Badge"><img src="'+esc(johtoSprite)+'" alt="" loading="lazy"></span>';
  return '<span class="league-badge-art custom" title="'+esc(badge)+' Badge">'+esc(badge.slice(0,2).toUpperCase())+'</span>';
}
function leaguePartySummary(party){
 const activeParty=(Array.isArray(party)?party:[]).slice(0,6);
 const slots=Array.from({length:6},(_,index)=>{
  const member=activeParty[index];
  if(!member)return '<span class="league-party-slot is-empty" role="listitem" aria-label="Empty party slot '+(index+1)+' of 6"><span aria-hidden="true">·</span></span>';
  const level=Number(member.level)||5;
  return '<span class="league-party-slot is-filled" role="listitem" title="'+esc(member.species+' · Lv. '+level)+'" aria-label="'+esc(member.species+' · Level '+level)+'">'+pokemonThumb(member.species,'league-party-pokemon-sprite')+'</span>';
 }).join('');
 const emptyNote=activeParty.length?'':'<div class="league-party-empty">No active party record is available.</div>';
 return '<div class="league-party-mini" role="list" aria-label="Pokémon party, '+activeParty.length+' of 6 filled">'+slots+'</div>'+emptyNote;
}

function leagueStats(party){
 if(!party.length)return 'Party data pending';
 const levels=party.map(p=>Number(p.level)||5),avg=Math.round(levels.reduce((a,b)=>a+b,0)/levels.length);
 return party.length+' Pokémon · avg Lv. '+avg+' · highest Lv. '+Math.max(...levels);
}
function leaguePrepareTransparentTrainerSprite(img){
 if(!img||img.dataset.leagueSpritePrepared==='true'||img.dataset.leagueSpriteProcessing==='true')return;
 const width=Number(img.naturalWidth)||0,height=Number(img.naturalHeight)||0;
 if(width<2||height<1)return;
 img.dataset.leagueSpriteProcessing='true';
 try{
  // Black 2 trainer atlases are 256×128. Their assembled full-body character
  // sits in the rightmost 80×128 region; loose sprite-sheet pieces are separate
  // islands lower down. Keep only the largest connected character component
  // and trim the result to its real pixel bounds to avoid tiny, padded portraits.
  const isBlack2Atlas=width>=240&&height>=120;
  const frameWidth=isBlack2Atlas?Math.min(80,width):(width>height?Math.max(1,Math.floor(width/2)):width);
  const frameHeight=isBlack2Atlas?Math.min(128,height):height;
  const sourceX=isBlack2Atlas?width-frameWidth:0;
  const sourceCanvas=document.createElement('canvas');
  sourceCanvas.width=frameWidth;
  sourceCanvas.height=frameHeight;
  const sourceContext=sourceCanvas.getContext('2d',{willReadFrequently:true});
  if(!sourceContext)throw new Error('Canvas 2D context is unavailable');
  sourceContext.drawImage(img,sourceX,0,frameWidth,frameHeight,0,0,frameWidth,frameHeight);
  const frame=sourceContext.getImageData(0,0,frameWidth,frameHeight);
  const pixels=frame.data;

  // Old regional portraits can have a solid colour matte. Black 2 atlas
  // background is already transparent, so retain its alpha channel as-is.
  const sampleCanvas=document.createElement('canvas');
  sampleCanvas.width=1;
  sampleCanvas.height=1;
  const sampleContext=sampleCanvas.getContext('2d',{willReadFrequently:true});
  if(!sampleContext)throw new Error('Canvas sampling context is unavailable');
  sampleContext.drawImage(img,0,0,1,1,0,0,1,1);
  const background=sampleContext.getImageData(0,0,1,1).data;
  if(background[3]!==0){
   const keyR=background[0],keyG=background[1],keyB=background[2];
   const toleranceSquared=18*18;
   for(let i=0;i<pixels.length;i+=4){
    if(pixels[i+3]===0)continue;
    const red=pixels[i]-keyR,green=pixels[i+1]-keyG,blue=pixels[i+2]-keyB;
    if(red*red+green*green+blue*blue<=toleranceSquared)pixels[i+3]=0;
   }
  }

  // Find connected non-transparent pixel groups (8-way adjacency). The main
  // assembled trainer is the largest component; atlas scraps are much smaller.
  const total=frameWidth*frameHeight;
  const visited=new Uint8Array(total);
  let bestIndices=null,bestCount=0,minX=frameWidth,minY=frameHeight,maxX=-1,maxY=-1;
  for(let seed=0;seed<total;seed++){
   if(visited[seed]||pixels[seed*4+3]===0)continue;
   const stack=[seed],component=[];
   visited[seed]=1;
   let left=frameWidth,top=frameHeight,right=-1,bottom=-1;
   while(stack.length){
    const index=stack.pop();
    const x=index%frameWidth,y=Math.floor(index/frameWidth);
    component.push(index);
    if(x<left)left=x;if(x>right)right=x;if(y<top)top=y;if(y>bottom)bottom=y;
    for(let dy=-1;dy<=1;dy++){
     for(let dx=-1;dx<=1;dx++){
      if(dx===0&&dy===0)continue;
      const nx=x+dx,ny=y+dy;
      if(nx<0||nx>=frameWidth||ny<0||ny>=frameHeight)continue;
      const next=ny*frameWidth+nx;
      if(visited[next]||pixels[next*4+3]===0)continue;
      visited[next]=1;
      stack.push(next);
     }
    }
   }
   if(component.length>bestCount){
    bestIndices=component;
    bestCount=component.length;
    minX=left;minY=top;maxX=right;maxY=bottom;
   }
  }
  if(!bestIndices||bestCount<2)throw new Error('No complete trainer character found in sprite frame.');

  // A one-pixel clear margin preserves the outline without leaving atlas padding.
  const padding=isBlack2Atlas?1:0;
  const outputWidth=maxX-minX+1+padding*2;
  const outputHeight=maxY-minY+1+padding*2;
  const outputCanvas=document.createElement('canvas');
  outputCanvas.width=outputWidth;
  outputCanvas.height=outputHeight;
  const outputContext=outputCanvas.getContext('2d');
  if(!outputContext)throw new Error('Output canvas context is unavailable');
  const output=outputContext.createImageData(outputWidth,outputHeight);
  for(const index of bestIndices){
   const x=index%frameWidth,y=Math.floor(index/frameWidth);
   const sourceOffset=index*4;
   const targetOffset=((y-minY+padding)*outputWidth+(x-minX+padding))*4;
   output.data[targetOffset]=pixels[sourceOffset];
   output.data[targetOffset+1]=pixels[sourceOffset+1];
   output.data[targetOffset+2]=pixels[sourceOffset+2];
   output.data[targetOffset+3]=pixels[sourceOffset+3];
  }
  outputContext.putImageData(output,0,0);
  img.dataset.leagueSpritePrepared='true';
  delete img.dataset.leagueSpriteProcessing;
  img.src=outputCanvas.toDataURL('image/png');
 }catch(error){
  delete img.dataset.leagueSpriteProcessing;
  img.dataset.leagueSpritePrepared='failed';
  console.warn('Could not prepare a regional trainer sprite.',error);
 }
}
function leaguePortrait(entry,npc){
 const region=String(entry.region||entry.regions?.[0]||'').toLowerCase();
 const preferGameArt=['johto','sinnoh','unova'].includes(region);
 if(entry.portrait&&(preferGameArt||!npc)){
  // Keep the same framed art tile used by Kanto and Hoenn for every region.
  const prepare=preferGameArt?' onload="leaguePrepareTransparentTrainerSprite(this)"':'';
  return '<div class="league-trainer-art"><img'+prepare+' src="'+esc(entry.portrait)+'" alt="'+esc(entry.name)+' battle trainer sprite" loading="lazy" onerror="this.hidden=true"></div>';
 }
 if(npc)return '<div class="league-trainer-art">'+trainerBattlePortrait(npc)+'</div>';
 return '<div class="league-trainer-art missing"><span>✦</span></div>';
}

let leagueBadgeMemo=new WeakMap();
function leagueEarnedBadge(npc,badge){
 if(!npc||typeof npc!=='object')return false;
 let earned=leagueBadgeMemo.get(npc);
 if(!earned){
  let values=[];
  try{
   values=[...awardValues(npc.badges||[]),...awardValues(npc.awards||[]),...initialActorBadges(npc)];
  }catch(error){
   console.warn('Using saved badge data for a malformed league NPC record.',npc.id,error);
   try{values=[...awardValues(npc.badges||[]),...awardValues(npc.awards||[])];}catch{values=[];}
  }
  earned=awardSet(values);
  leagueBadgeMemo.set(npc,earned);
 }
 return earned.has(normalizeAwardName(badge));
}
function leagueEligibleChallengers(entry,ownerNpc){
 const people=Array.isArray(state?.npcs)?state.npcs:[];
 return people.filter(npc=>{
  try{
   return String(npc?.id)!==String(ownerNpc?.id||'')&&leagueEarnedBadge(npc,entry.badge)&&leaguePartyFor(entry,npc).length>0;
  }catch(error){
   console.warn('Skipping an invalid NPC while building the league challenger list.',npc?.id,error);
   return false;
  }
 }).sort((a,b)=>String(a.name||'').localeCompare(String(b.name||'')));
}
function renderLeagueChallenge(entry,ownerNpc){
 const eligible=leagueEligibleChallengers(entry,ownerNpc);
 if(!eligible.length)return '<div class="league-challenge locked"><span>🔒 No eligible challenger yet</span><small>An NPC must earn the '+esc(entry.badge)+' Badge before requesting this title.</small></div>';
 return '<div class="league-challenge"><label>Badge holders eligible to challenge</label><div class="league-challenge-controls"><select class="select-control" data-league-challenger="'+esc(entry.id)+'"><option value="">Choose challenger…</option>'+eligible.map(npc=>'<option value="'+esc(npc.id)+'">'+esc(npc.name)+' · '+leaguePartyFor(entry,npc).length+' Pokémon</option>').join('')+'</select><button class="btn btn-dark btn-sm" data-action="league-challenge" data-entry-id="'+esc(entry.id)+'">Challenge title</button></div><small class="league-challenge-hint">The title bout is simulated using party levels, team size and trainer skill; it is not a turn-by-turn battle.</small></div>';
}
function leagueRecordRegions(entry){
 return Array.isArray(entry?.regions)?entry.regions:(entry?.region?[entry.region]:[]);
}
function leagueIsIndigoPlateau(entry){
 const regions=leagueRecordRegions(entry);
 return regions.includes('Kanto')&&regions.includes('Johto')&&(entry?.city==='Indigo Plateau'||entry?.location==='Indigo Plateau');
}
function leagueDisplayRegion(entry){
 return leagueIsIndigoPlateau(entry)?'Indigo Plateau':(entry?.region||leagueRecordRegions(entry).join(' / ')||'Regional league');
}
function renderLeagueCard(entry){
 const owner=leagueOwner(entry),npc=owner.npc,party=leaguePartyFor(entry,npc),ownerName=npc?.name||entry.name;
 const source=npc?(npc.source?.game||npc.game||'Living World NPC'):entry.source||'Game source';
 const location=entry.city||entry.location||'Unknown location';
 const badge=entry.badge?leagueBadgeMarkup(entry):'<span class="league-badge-art custom">E4</span>';
 const challenge=entry.badge?renderLeagueChallenge(entry,npc):'';
 const status=owner.changed?'<span class="league-status changed">TITLE CHANGED</span>':'<span class="league-status">CURRENT HOLDER</span>';
 return '<article class="league-card"><div class="league-card-head">'+leaguePortrait(entry,npc)+'<div class="league-card-title"><div class="league-card-kicker">'+esc(leagueDisplayRegion(entry))+' · '+esc(entry.type||'League')+'</div><h3>'+esc(ownerName)+'</h3><small>'+(entry.role||'Gym Leader')+' · '+esc(source)+'</small>'+status+'</div></div>'+
  '<div class="league-card-award">'+badge+'<span><small>'+(entry.badge?'GYM BADGE':'LEAGUE ROLE')+'</small><b>'+esc(entry.badge||entry.role||'Elite Four')+'</b></span></div>'+
  '<div class="league-card-party"><div class="league-card-section-title">POKÉMON PARTY <span>'+party.length+'/6</span></div>'+leaguePartySummary(party)+'<small class="league-party-stats">'+esc(leagueStats(party))+'</small></div>'+
  '<div class="league-card-location"><span>⌖</span><div><small>LOCATION</small><b>'+esc(location)+'</b></div><button class="btn btn-light btn-sm" data-action="league-locate" data-entry-id="'+esc(entry.id)+'">Go to location ↗</button></div>'+
  '<div class="league-card-actions"><button class="btn btn-light btn-sm" data-action="league-profile" data-entry-id="'+esc(entry.id)+'" data-person-id="'+esc(npc?.id||'')+'">'+(npc?'Full trainer profile ↗':'Team dossier ↗')+'</button></div>'+challenge+'</article>';
}
function leagueFilterTabs(gymPage=false){
 const regions=gymPage?['All','Kanto','Johto','Hoenn','Sinnoh','Unova','Battle Frontier']:['All','Indigo Plateau','Hoenn','Sinnoh','Unova'];
 return '<div class="league-region-tabs" role="group" aria-label="Filter league by region">'+regions.map(region=>'<button type="button" class="'+(leagueRegionFilter===region?'active':'')+'" data-action="league-region" data-region="'+region+'">'+region+'</button>').join('')+'</div>';
}
function leagueSafeRecord(entry,renderer){
 try{return renderer(entry)}
 catch(error){
  console.error('Could not render one regional league record.',entry?.id||entry?.name,error);
  const name=esc(entry?.name||entry?.facility||'League record');
  const region=esc(entry?.region||(Array.isArray(entry?.regions)?entry.regions.join(' / '):'')||'Regional league');
  return '<article class="league-card league-render-warning" role="status"><div class="league-card-title"><div class="league-card-kicker">'+region+'</div><h3>'+name+'</h3><small>This record could not be displayed. The rest of the league remains available.</small></div></article>';
 }
}
function renderLeaguePage(kind){
 leagueBadgeMemo=new WeakMap();
 try{return renderLeaguePageContent(kind)}
 catch(error){
  console.error('Regional league page failed to render.',kind,error);
  const title=kind==='gyms'?'The Gym Leaders':'Elite 4';
  return header('REGIONAL LEAGUES',title,'The league view encountered a problem. Your world data has not been changed.')+
   '<div class="section-panel empty-state" role="alert"><strong>Unable to display this league page.</strong><p>Return to another section and try again. The issue has been isolated to the league view.</p></div>';
 }
}
function renderLeaguePageContent(kind){
 const data=leagueDirectory(),gymPage=kind==='gyms';
 const validFilters=gymPage?['All','Kanto','Johto','Hoenn','Sinnoh','Unova','Battle Frontier']:['All','Indigo Plateau','Hoenn','Sinnoh','Unova'];
 if(!validFilters.includes(leagueRegionFilter))leagueRegionFilter='All';
 const frontierPage=gymPage&&leagueRegionFilter==='Battle Frontier';
 const all=gymPage?data.gymLeaders:data.eliteFour;
 const filtered=frontierPage?[]:all.filter(entry=>{
  if(leagueRegionFilter==='All')return gymPage||entry.regions?.length||entry.region;
  if(!gymPage&&leagueRegionFilter==='Indigo Plateau')return leagueIsIndigoPlateau(entry);
  return entry.region===leagueRegionFilter||(entry.regions||[]).includes(leagueRegionFilter);
 });
 const regionNames=gymPage?['Kanto','Johto','Hoenn','Sinnoh','Unova']:['Indigo Plateau','Hoenn','Sinnoh','Unova'];
 const counts=regionNames.map(region=>({
  region,
  count:region==='Indigo Plateau'?all.filter(leagueIsIndigoPlateau).length:all.filter(e=>e.region===region||(e.regions||[]).includes(region)).length
 }));
 if(gymPage)counts.push({region:'Battle Frontier',count:data.battleFrontier.length});
 const total=frontierPage?data.battleFrontier.length:all.length;
 const heading=frontierPage?'The Battle Frontier':gymPage?'The Gym Leaders':'Elite 4';
 const description=frontierPage?'Seven Hoenn Frontier Brains, each defending a different facility and Symbol.':gymPage?'Browse the active title holders, their badges and teams across all five regions. A gym title can only change after an NPC has earned that badge and wins a title challenge.':'The Elite 4 page groups Lorelei, Bruno, Agatha and Karen, with Lance as Champion. Hoenn, Sinnoh and Unova retain their own Elite Four lineups.';
 const summary='<div class="league-overview-strip"><div><b>'+total+'</b><span>'+(frontierPage?'FRONTIER BRAINS':gymPage?'GYM LEADERS':'ELITE FOUR MEMBERS')+'</span></div>'+counts.map(c=>'<div><b>'+c.count+'</b><span>'+c.region.toUpperCase()+'</span></div>').join('')+'</div>';
 const cards=frontierPage?'<div class="league-frontier-grid">'+data.battleFrontier.map(entry=>leagueSafeRecord(entry,renderFrontierCard)).join('')+'</div>':filtered.length?'<div class="league-grid">'+filtered.map(entry=>leagueSafeRecord(entry,renderLeagueCard)).join('')+'</div>':'<div class="section-panel empty-state">No entries are listed for this region yet.</div>';
 let extras='';
 if(!gymPage){
  const champions=data.champions.filter(c=>leagueRegionFilter==='All'||(leagueRegionFilter==='Indigo Plateau'?leagueIsIndigoPlateau(c):c.regions.includes(leagueRegionFilter)));
  extras='<section class="league-extras"><div class="league-section-heading"><div><div class="eyebrow">REGIONAL TITLE HOLDERS</div><h2>Champions</h2><p>Lance is the Champion of the Kanto–Johto Indigo Plateau.</p></div><span class="league-section-count">'+champions.length+' CHAMPIONS</span></div><div class="league-grid">'+champions.map(entry=>leagueSafeRecord(entry,renderLeagueChampionCard)).join('')+'</div></section>';
 }
 return header('REGIONAL LEAGUES',heading,description)+summary+leagueFilterTabs(gymPage)+cards+extras+'<p class="league-source-note">Reference parties use the bundled FireRed, Emerald, HeartGold, Platinum and Black 2 decomp data where available. Kanto and Hoenn title holders link to their living NPC profiles; title changes are saved with this world.</p>';
}
function renderLeagueChampionCard(entry){
 const owner=leagueOwner(entry),npc=owner.npc,party=leaguePartyFor(entry,npc);
 return '<article class="league-card league-champion-card"><div class="league-card-head">'+leaguePortrait(entry,npc)+'<div class="league-card-title"><div class="league-card-kicker">'+esc(entry.regions.join(' / '))+' · CHAMPION</div><h3>'+esc(npc?.name||entry.name)+'</h3><small>'+esc(npc?(npc.source?.game||npc.game||'Living World NPC'):entry.source||'Game source')+'</small></div></div><div class="league-card-party"><div class="league-card-section-title">CHAMPION PARTY <span>'+party.length+'/6</span></div>'+leaguePartySummary(party)+'<small class="league-party-stats">'+esc(leagueStats(party))+'</small></div><div class="league-card-location"><span>⌖</span><div><small>LOCATION</small><b>'+esc(entry.city||'Pokémon League')+'</b></div><button class="btn btn-light btn-sm" data-action="league-locate" data-entry-id="'+esc(entry.id)+'">Go to location ↗</button></div><div class="league-card-actions"><button class="btn btn-light btn-sm" data-action="league-profile" data-entry-id="'+esc(entry.id)+'" data-person-id="'+esc(npc?.id||'')+'">'+(npc?'Full trainer profile ↗':'Team dossier ↗')+'</button></div></article>';
}
function renderFrontierCard(entry){
 const portrait=entry.portrait?'<img src="'+esc(entry.portrait)+'" alt="'+esc(entry.name)+' Battle Frontier battle sprite" loading="lazy">':'';
 return '<article class="league-frontier-card"><div class="league-frontier-art">'+portrait+'</div><div class="league-frontier-body"><div class="league-card-kicker">HOENN · FRONTIER BRAIN</div><h3>'+esc(entry.name)+'</h3><b>'+esc(entry.facility)+'</b><div class="league-symbol-chip">✦ '+esc(entry.symbol)+'</div><p>'+esc(entry.note)+'</p><small>'+esc(entry.type||'Battle facility')+'</small><div class="league-card-actions"><button class="btn btn-light btn-sm" data-action="league-frontier-profile" data-entry-id="'+esc(entry.id)+'">Brain details</button><button class="btn btn-light btn-sm" data-action="league-frontier-locate" data-entry-id="'+esc(entry.id)+'">Go to Frontier ↗</button></div></div></article>';
}
function leagueFindEntry(id){
 const data=leagueDirectory(),all=[...(data.gymLeaders||[]),...(data.eliteFour||[]),...(data.champions||[]),...(data.battleFrontier||[])];
 return all.find(entry=>entry.id===id)||null;
}
function leaguePokemonDetail(entry,member,index){
 const name=String(member.species||member.name||'Unknown Pokémon'),level=Number(member.level)||5,species=speciesFor(name);
 const record=makeSimulatedPokemonData('league-'+entry.id,name,index,level),stats=species?calculateGen3Stats(species,level,record):{};
 const labels={hp:'HP',attack:'ATK',defense:'DEF',specialAttack:'SP.ATK',specialDefense:'SP.DEF',speed:'SPE'};
 const types=(species?.types||[]).map(type=>dexTypeLabel(type,'micro')).join('')||'<span>Type data pending</span>';
 const statHtml=GEN3_STAT_KEYS.map(key=>'<span><i>'+labels[key]+'</i><b>'+(stats[key]??'—')+'</b></span>').join('');
 const moves=(member.moves||[]).map(move=>{
  const label=String(typeof move==='string'?move:move?.name||'').replace(/_/g,' ');
  const info=pokemonMoveRecord(species,label),type=String(info?.type||'unknown').toLowerCase().replace(/[^a-z0-9-]/g,'');
  return label?'<span class="league-move-chip npc-move-type-'+(type||'unknown')+'">'+esc(label)+'</span>':'';
 }).join('');
 const ability=pokemonAbilityFor(species,record);
 return '<article class="league-pokemon-detail"><div class="league-pokemon-top"><div class="league-pokemon-art">'+pokemonThumb(name,'league-pokemon-sprite')+'</div><div><h4>'+esc(name)+'</h4><span class="league-level">LEVEL '+level+'</span><div class="npc-type-chips">'+types+'</div><small>Ability · '+esc(ability||'Not recorded')+'</small></div></div><div class="league-pokemon-stats">'+statHtml+'</div><div class="league-pokemon-moves"><small>KNOWN MOVES</small><div>'+(moves||'<span class="league-move-chip">Move data not listed</span>')+'</div></div><div class="league-pokemon-item"><small>HELD ITEM</small><b>'+esc(member.item||member.heldItem||'None recorded')+'</b></div></article>';
}
function openLeagueDossier(entry){
 const owner=leagueOwner(entry),npc=owner.npc,party=leaguePartyFor(entry,npc),name=npc?.name||entry.name;
 const art=leaguePortrait(entry,npc),facts=[['Region',entry.region||entry.regions?.join(' / ')||'Hoenn'],['Role',entry.facility||entry.role||'Gym Leader'],['Specialty',entry.type||'—'],['Badge / Symbol',entry.badge||entry.symbol||'—'],['Location',entry.city||entry.location||'—'],['Party source',npc?(npc.source?.game||npc.game||'Live NPC'):entry.source||'Game reference']];
 const factHtml=facts.map(row=>'<div class="league-dossier-fact"><small>'+esc(row[0])+'</small><b>'+esc(row[1])+'</b></div>').join('');
 const note=entry.note?'<div class="league-dossier-note">'+esc(entry.note)+'</div>':'';
 const body='<div class="league-dossier"><div class="league-dossier-hero">'+art+'<div><div class="eyebrow">REGIONAL TRAINER RECORD</div><h2>'+esc(name)+'</h2><p>'+esc(entry.facility||entry.role||'Gym Leader')+'</p></div></div>'+
  '<div class="league-dossier-facts">'+factHtml+'</div>'+note+
  '<section class="league-dossier-team"><div class="league-section-heading"><div><div class="eyebrow">FULL PARTY</div><h3>Pokémon roster</h3></div><span>'+party.length+' / 6</span></div>'+
  (party.length?'<div class="league-pokemon-detail-grid">'+party.map((p,i)=>leaguePokemonDetail(entry,p,i)).join('')+'</div>':'<div class="compact-empty">This facility uses rotating teams. The lineup changes with the challenge tier, streak or tournament bracket.</div>')+'</section>'+
  '<div class="league-dossier-source">Source: '+esc(entry.source||'Current simulator NPC')+'. Stat values in this reference dossier are estimates at the listed level; original decomp records do not provide full IV/EV data for every trainer Pokémon.</div></div>';
 openModal(esc(name),body,'<button class="btn btn-dark" data-close-modal>Done</button>','league-dossier-modal');
}
function openLeagueLocation(entry){
 const region=String(entry.region||entry.regions?.[0]||'').toLowerCase(),map=entry.map||TOWN_MAPS[entry.city]?.mapId||'';
 closeModal();
 if(region==='kanto'){
  if(map&&catalog.worldMaps?.[map]){openMapScene(map);return}
  if(entry.city==='Indigo Plateau'&&catalog.worldMaps?.IndigoPlateau_Exterior){openMapScene('IndigoPlateau_Exterior');return}
 }
 if(region==='hoenn'){
  ensureHoennPlace(map||entry.city).then(place=>{if(place)openHoennScene(place.id);else toast('The '+entry.city+' map is not in the Emerald map catalogue yet.')}).catch(()=>toast('The Emerald location could not be opened.'));
  return;
 }
 openModal(esc(entry.city||entry.location||'League location'),'<div class="league-location-record"><div class="eyebrow">'+esc(region.toUpperCase())+' · GAME LOCATION</div><h2>'+esc(entry.city||entry.location||'Unknown location')+'</h2><p>'+esc(entry.name)+' is recorded at this location in '+esc(entry.source||'the regional game data')+'.</p><div class="league-location-unavailable">The live overworld atlas currently supports Kanto and Hoenn. Johto, Sinnoh and Unova location records are included, but their tile-map layers are not connected yet.</div></div>','<button class="btn btn-dark" data-close-modal>Close</button>','league-dossier-modal');
}
function leaguePowerScore(party,npc){
 if(!party.length)return 0;
 const levels=party.map(p=>Number(p.level)||5),avg=levels.reduce((a,b)=>a+b,0)/levels.length,skill=Number(npc?.stats?.skill)||50;
 return avg*1.15+Math.max(...levels)*0.3+party.length*4+skill*0.12;
}
function runLeagueTitleChallenge(entry,challengerId){
 leagueBadgeMemo=new WeakMap();
 const owner=leagueOwner(entry),challenger=state.npcs.find(person=>String(person.id)===String(challengerId));
 if(!challenger||!leagueEarnedBadge(challenger,entry.badge)){toast('A challenger must earn the '+entry.badge+' Badge before requesting this title.');return}
 const challengerParty=leaguePartyFor(entry,challenger),defenderParty=leaguePartyFor(entry,owner.npc);
 if(!challengerParty.length){toast('The challenger needs a Pokémon party before a title bout.');return}
 if(!defenderParty.length){toast('The current Gym Leader has no recorded team, so the title bout cannot run.');return}
 const challengerPower=leaguePowerScore(challengerParty,challenger),defenderPower=leaguePowerScore(defenderParty,owner.npc);
 const chance=Math.max(0.12,Math.min(0.88,0.5+(challengerPower-defenderPower)/115)),challengerWins=Math.random()<chance;
 const oldName=owner.npc?.name||entry.name;
 state.gymTitleMatchHistory=Array.isArray(state.gymTitleMatchHistory)?state.gymTitleMatchHistory:[];
 state.gymTitleMatchHistory.unshift({entryId:entry.id,badge:entry.badge,challenger:challenger.name,defender:oldName,winner:challengerWins?challenger.name:oldName,day:Number(state.day)||1,challengerPower:Math.round(challengerPower),defenderPower:Math.round(defenderPower)});
 state.gymTitleMatchHistory=state.gymTitleMatchHistory.slice(0,30);
 if(challengerWins){
  state.gymTitleOverrides=state.gymTitleOverrides||{};
  state.gymTitleOverrides[entry.id]=String(challenger.id);
  challenger.occupation='Gym Leader · '+entry.region;
  challenger.memories=[...(challenger.memories||[]),'Won the '+entry.badge+' Badge Gym title challenge and became '+entry.name+'’s successor.'].slice(-24);
  if(owner.npc&&owner.npc.id!==challenger.id)owner.npc.memories=[...(owner.npc.memories||[]),'Lost the '+entry.badge+' Badge Gym title to '+challenger.name+'.'].slice(-24);
  addFeed('♜','<strong>'+esc(challenger.name)+'</strong> defeated '+esc(oldName)+' and claimed the '+esc(entry.badge)+' Badge Gym title.');
  toast(challenger.name+' is the new '+entry.region+' Gym Leader!');
 }else{
  challenger.memories=[...(challenger.memories||[]),'Challenged '+oldName+' for the '+entry.badge+' Badge Gym title and was defeated.'].slice(-24);
  addFeed('⚔','<strong>'+esc(oldName)+'</strong> defended the '+esc(entry.badge)+' Badge Gym title against '+esc(challenger.name)+'.');
  toast(oldName+' successfully defended the '+entry.badge+' Badge Gym title.');
 }
 persist();render();
}
function handleLeagueClick(action,btn){
 if(action==='league-region'){
  leagueRegionFilter=['All','Kanto','Johto','Indigo Plateau','Hoenn','Sinnoh','Unova','Battle Frontier'].includes(btn.dataset.region)?btn.dataset.region:'All';render();return;
 }
 const entry=leagueFindEntry(btn.dataset.entryId||'');if(!entry)return;
 if(action==='league-profile'){
  const npc=state.npcs.find(person=>String(person.id)===String(btn.dataset.personId||''));
  if(npc)openPersonProfile(npc.id);else openLeagueDossier(entry);
  return;
 }
 if(action==='league-locate'){openLeagueLocation(entry);return}
 if(action==='league-challenge'){
  const select=btn.closest('.league-challenge')?.querySelector('[data-league-challenger]');
  if(!select?.value){toast('Choose an eligible badge holder first.');return}
  runLeagueTitleChallenge(entry,select.value);return;
 }
 if(action==='league-frontier-profile'){openLeagueDossier(entry);return}
 if(action==='league-frontier-locate'){openLeagueLocation(entry);return}
}
