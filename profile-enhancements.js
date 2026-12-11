/* Pallet profile add-ons: HeartGold ribbons, trainer totals, gender and shiny variants.
 * Kept separate from app.js to isolate the newer profile UI from the simulation engine.
 */
(() => {
 const ribbons=Array.isArray(window.PALLET_HEARTGOLD_RIBBONS)?window.PALLET_HEARTGOLD_RIBBONS:[];
 if(!ribbons.length){console.warn('HeartGold ribbon definitions are unavailable.');return;}

 function ribbonHas(record,ribbon){
  const value=Number(record?.[ribbon.storage]??record?.ribbonData?.[ribbon.storage]??0)>>>0;
  return (value&(1<<ribbon.bit))!==0;
 }
 function ribbonSet(record,ribbon,earned){
  const mask=(1<<ribbon.bit)>>>0,current=Number(record[ribbon.storage]??record.ribbonData?.[ribbon.storage]??0)>>>0;
  record[ribbon.storage]=earned?((current|mask)>>>0):((current&(~mask))>>>0);
 }
 function genderFor(species,record){
  const genderType=String(species?.pokedex?.genderType||'').toLowerCase();
  if(genderType==='genderless')return 'Genderless';
  if(genderType==='female')return 'Female';
  if(genderType==='male')return 'Male';
  const saved=record?.gender??record?.genderLabel;
  if(typeof saved==='string'&&/^(male|female|genderless)$/i.test(saved))return saved[0].toUpperCase()+saved.slice(1).toLowerCase();
  if(typeof saved==='number'&&(saved===0||saved===1))return saved===1?'Female':'Male';
  const personality=Number(record?.personality??record?.pid)||hash(species?.name||'pokemon');
  const femalePercent=Number(species?.pokedex?.femalePercent),ratio=Number.isFinite(femalePercent)?femalePercent:50;
  return (personality&255)<Math.max(0,Math.min(256,Math.floor(ratio*256/100)))?'Female':'Male';
 }
 function spriteForParty(name,record,className='npc-party-sprite'){
  const species=speciesFor(name);
  if(!species)return pokemonThumb(name,className);
  const gender=genderFor(species,record),female=gender==='Female',dex=Number(species.pokedex?.nationalDex||species.dex),localDex=String(dex).padStart(3,'0');
  const normal=female&&species.femaleSprite?species.femaleSprite:species.sprite;
  const fallbackNormal=female&&species.sprite&&species.sprite!==normal?[species.sprite]:[];
  const shiny=!!record?.shiny,hgss='https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-iv/heartgold-soulsilver';
  const shinyFemale=hgss+'/shiny/female/'+dex+'.png',shinyMale=hgss+'/shiny/'+dex+'.png',localShiny='assets/sprites/pokemon/shiny/'+localDex+'.png';
  const source=shiny?(female?shinyFemale:shinyMale):normal;
  const fallbacks=shiny?[...(female?[shinyMale]:[]),localShiny,normal,...fallbackNormal].filter(Boolean):fallbackNormal.filter(Boolean);
  return '<img class="'+esc(className)+'" src="'+esc(source||normal||'')+'" data-fallbacks="'+esc(JSON.stringify(fallbacks))+'" alt="'+esc((shiny?'Shiny ':'')+gender+' '+species.name)+'" title="'+esc((shiny?'Shiny · ':'')+gender)+'" loading="lazy" onerror="if(this.dataset.fallbacks){const list=JSON.parse(this.dataset.fallbacks);const next=list.shift();this.dataset.fallbacks=JSON.stringify(list);if(next){this.src=next;return}}this.onerror=null;this.removeAttribute(\'src\')"/>';
 }
 function entriesForNpc(npc){
  const party=(npc.team||[]).map((name,index)=>({
   name,level:Number(npc.teamLevels?.[index]||npc.teamPokemon?.[index]?.level||5),
   record:npc.teamPokemon?.[index]||makeSimulatedPokemonData(npc.id,name,index,npc.teamLevels?.[index]||5),
   storage:'party',index
  }));
  const pc=(npc.pcPokemon||[]).map((record,index)=>({
   name:record.species||record.name||'Unknown Pokémon',level:Number(record.level)||5,record,storage:'pc',index
  }));
  return [...party,...pc];
 }
 function earnedRibbonsForNpc(npc){
  return entriesForNpc(npc).reduce((total,entry)=>total+ribbons.filter(ribbon=>ribbonHas(entry.record,ribbon)).length,0);
 }
 function ownerCount(npc,ribbon){
  return entriesForNpc(npc).filter(entry=>ribbonHas(entry.record,ribbon)).length;
 }
 function openRibbonOwners(npcId,ribbonId){
  const npc=state.npcs.find(person=>String(person.id)===String(npcId)),ribbon=ribbons.find(item=>item.id===ribbonId);
  if(!npc||!ribbon)return;
  const holders=entriesForNpc(npc).filter(entry=>ribbonHas(entry.record,ribbon));
  const icon='<svg class="npc-ribbon-detail-icon" viewBox="0 0 40 40" role="img" aria-label="'+esc(ribbon.label)+'"><use href="assets/sprites/ribbons/heartgold-ribbons.svg#ribbon-'+ribbon.id+'"></use></svg>';
  const content=holders.length?'<div class="npc-ribbon-owner-list">'+holders.map(entry=>'<div class="npc-ribbon-owner-row"><span class="npc-ribbon-owner-art">'+spriteForParty(entry.name,entry.record,'npc-ribbon-owner-sprite')+'</span><span class="npc-ribbon-owner-info"><b>'+esc(entry.name)+'</b><small>Lv. '+entry.level+' · '+(entry.storage==='pc'?'Pokémon Storage':'Party')+'</small></span></div>').join('')+'</div>':
   '<div class="compact-empty">No Pokémon in '+esc(npc.name)+'’s party or PC have earned this ribbon yet. Use “Manage Ribbons” on a Pokémon card to record an award.</div>';
  openModal(esc(ribbon.label),'<div class="npc-ribbon-detail-head">'+icon+'<div><b>'+esc(ribbon.group)+'</b><small>'+holders.length+' Pokémon earned this ribbon</small></div></div>'+content,'<button class="btn btn-dark" data-close-modal>Done</button>');
 }
 function openRibbonManager(npcId,index){
  const npc=state.npcs.find(person=>String(person.id)===String(npcId));if(!npc)return;
  const name=npc.team?.[index];if(!name)return;
  npc.teamPokemon=npc.teamPokemon||[];
  const record=npc.teamPokemon[index]||makeSimulatedPokemonData(npc.id,name,index,npc.teamLevels?.[index]||5);
  npc.teamPokemon[index]=record;
  const groups=[...new Set(ribbons.map(item=>item.group))];
  const html=groups.map(group=>{
   const list=ribbons.filter(item=>item.group===group);
   return '<details class="npc-ribbon-edit-group"><summary><span>'+esc(group)+'</span><b>'+list.filter(item=>ribbonHas(record,item)).length+'/'+list.length+'</b></summary><div class="npc-ribbon-edit-grid">'+list.map(item=>{
    return '<label class="npc-ribbon-edit-item"><input type="checkbox" name="ribbon-'+item.id+'" '+(ribbonHas(record,item)?'checked':'')+'><svg viewBox="0 0 40 40" aria-hidden="true"><use href="assets/sprites/ribbons/heartgold-ribbons.svg#ribbon-'+item.id+'"></use></svg><span>'+esc(item.label)+'</span></label>';
   }).join('')+'</div></details>';
  }).join('');
  const body='<form id="edit-pokemon-ribbons-form" data-person-id="'+esc(npc.id)+'" data-pokemon-index="'+index+'"><p class="npc-ribbon-manager-note">Mark the ribbons this Pokémon has earned. Ribbon flags are saved on its Pokémon data record.</p>'+html+'</form>';
  openModal('Manage Ribbons · '+esc(name),body,'<button class="btn btn-light" data-close-modal>Cancel</button><button class="btn btn-dark" type="submit" form="edit-pokemon-ribbons-form">Save ribbons</button>');
 }
 function statValue(value){
  if(value===null||value===undefined||String(value).trim()==='')return '—';
  const number=Number(value);return Number.isFinite(number)?Math.max(0,number).toLocaleString('en-CA'):'—';
 }
 function rebuildTrainerRecord(npc){
  const modal=document.querySelector('.npc-profile-modal');if(!modal)return;
  const section=[...modal.querySelectorAll('.npc-profile-section')].find(node=>node.querySelector('.npc-profile-section-head h4')?.textContent.trim()==='Trainer record & awards');
  if(!section)return;
  modal.querySelectorAll('.npc-profile-fact').forEach(fact=>{if(fact.querySelector('small')?.textContent.trim()==='WALLET')fact.remove()});
  const trainer=npc.trainerRecord||{},earned=earnedRibbonsForNpc(npc),badgeHtml=
   '<div class="npc-profile-awards">'+
    '<div class="npc-profile-award-group"><div class="npc-profile-award-title">Kanto Gym Badges <span>8</span></div>'+badgeRowHTML(npc.badges||[])+'</div>'+
    '<div class="npc-profile-award-group"><div class="npc-profile-award-title">Hoenn Gym Badges <span>8</span></div>'+hoennBadgeRowHTML(npc.badges||[])+'</div>'+
    '<div class="npc-profile-award-group"><div class="npc-profile-award-title">Battle Frontier Symbols <span>7</span></div>'+frontierBadgeRowHTML(npc.badges||[])+'</div>'+
   '</div>';
  const ribbonHtml=ribbons.map(ribbon=>{
   const count=ownerCount(npc,ribbon);
   return '<button type="button" class="npc-ribbon-tile '+(count?'has-ribbon':'')+'" data-action="show-ribbon-owners" data-id="'+esc(npc.id)+'" data-ribbon-id="'+ribbon.id+'" title="'+esc(ribbon.label+' · '+count+' Pokémon')+'"><svg viewBox="0 0 40 40" aria-hidden="true"><use href="assets/sprites/ribbons/heartgold-ribbons.svg#ribbon-'+ribbon.id+'"></use></svg><small>'+esc(ribbon.label)+'</small><b>'+count+'</b></button>';
  }).join('');
  const metrics=[['seen','Pokédex seen'],['captured','Pokémon captured'],['wins','Wins'],['losses','Losses'],['ties','Ties'],['championships','Championships']];
  const metricsHtml=metrics.map(([key,label])=>'<div class="npc-trainer-metric"><small>'+esc(label)+'</small><b>'+statValue(trainer[key])+'</b></div>').join('');
  const wallet='₽ '+Math.max(0,Number(npc.money)||0).toLocaleString('en-CA');
  section.innerHTML='<div class="npc-profile-section-head"><h4>Trainer record & awards</h4><span>'+awardValues(npc.badges).length+' EARNED AWARDS · '+earned+' RIBBONS</span></div>'+
   '<div class="npc-trainer-record-grid">'+
    '<div class="npc-trainer-record-column npc-trainer-award-column"><div class="npc-trainer-record-column-head"><b>BADGES & SYMBOLS</b><small>23 AWARDS</small></div>'+badgeHtml+'</div>'+
    '<div class="npc-trainer-record-column npc-ribbon-column"><div class="npc-trainer-record-column-head"><b>RIBBONS</b><small>'+earned+' EARNED</small></div><div class="npc-ribbon-grid">'+ribbonHtml+'</div><p class="npc-ribbon-help">Select a ribbon to see which Pokémon earned it. Manage a Pokémon’s ribbon awards from its party card.</p></div>'+
    '<div class="npc-trainer-record-column npc-trainer-stats-column"><div class="npc-trainer-record-column-head"><b>TRAINER STATISTICS</b><small>RECORD</small></div><div class="npc-trainer-wallet"><small>WALLET</small><b>'+esc(wallet)+'</b></div><div class="npc-trainer-metric-grid">'+metricsHtml+'</div><p class="npc-ribbon-help">Unrecorded totals display as —. Enter known values in Edit profile.</p></div>'+
   '</div>';
 }
 const originalRenderNpcPokemon=renderNpcPokemon;
 renderNpcPokemon=function(npc){
  const sourceParty=Array.isArray(npc.source?.trainerParty)?npc.source.trainerParty:[];
  const useSourceParty=sourceParty.length>0&&!npc.teamUserEdited;
  const party=(useSourceParty?sourceParty.map((p,i)=>({name:p.species,level:p.level,heldItem:p.heldItem||'',moves:p.moves||npc.teamMoves?.[i]||[]})):(npc.team||[]).map((name,i)=>({name,level:npc.teamLevels?.[i]||5,heldItem:npc.teamPokemon?.[i]?.heldItem||'',moves:npc.teamMoves?.[i]||[]}))).slice(0,6);
  const cards=party.map((member,index)=>{
   const species=speciesFor(member.name),name=species?.name||String(member.name||'Unknown'),record=npc.teamPokemon?.[index]||makeSimulatedPokemonData(npc.id,name,index,member.level||5),level=Number(member.level)||Number(record.level)||5,stats=species?calculateGen3Stats(species,level,record):{},labels={hp:'HP',attack:'ATK',defense:'DEF',specialAttack:'SP.ATK',specialDefense:'SP.DEF',speed:'SPE'},moves=(member.moves||[]).map(move=>typeof move==='string'?move:move?.name||'').filter(Boolean).slice(0,4),heldItem=member.heldItem||record.heldItem||'';
   const nature=GEN3_NATURES.find(value=>value.toLowerCase()===String(record.nature||'Hardy').toLowerCase())||'Hardy',natureEffect=natureEffectLabel(nature),natureTooltip=natureEffect||'Neutral nature — no stat changes',ability=pokemonAbilityFor(species,record),gender=genderFor(species,record),types=(species?.types||[]).map(type=>dexTypeLabel(type,'micro')).join('')||'<span>Type data unavailable</span>';
   const statHtml=GEN3_STAT_KEYS.map(key=>'<span><i>'+labels[key]+'</i><b>'+(stats[key]??'—')+'</b></span>').join('');
   const maxHp=Number(stats.hp)||0,storedHp=record.currentHp??record.currentHP??record.hp,currentHp=storedHp==null?maxHp:Math.max(0,Math.min(maxHp,Number(storedHp)||0)),hpPercent=maxHp?Math.round(currentHp/maxHp*100):0,hpTone=hpPercent>50?'healthy':hpPercent>20?'mid':'low',exp=pokemonExperienceProgress(species,record,level);
   const progress='<div class="npc-party-progress"><div class="npc-party-progress-row"><small>HP</small><div class="npc-party-progress-track"><i class="hp '+hpTone+'" style="width:'+hpPercent+'%"></i></div><span>'+currentHp+'/'+(maxHp||'—')+'</span></div><div class="npc-party-progress-row"><small>EXP</small><div class="npc-party-progress-track"><i class="exp" style="width:'+exp.percent+'%"></i></div><span>'+exp.percent+'% · '+(level>=100?'MAX LEVEL':'Lv. '+exp.nextLevel)+'</span></div></div>';
   const moveSlots=Array.from({length:4},(_,slot)=>{
    const moveName=moves[slot];if(!moveName)return '<div class="npc-party-move npc-party-move-empty"><b>Empty slot</b><small>—</small></div>';
    const move=pokemonMoveRecord(species,moveName),type=String(move?.type||'unknown').toLowerCase().replace(/[^a-z0-9-]/g,''),maxPp=Number(move?.pp)||0,storedPp=record.movePp?.[moveName]??record.movePp?.[speciesKey(moveName)],currentPp=maxPp?Math.max(0,Math.min(maxPp,Number(storedPp??maxPp)||0)):0;
    return '<div class="npc-party-move npc-move-type-'+type+'" title="'+esc((move?.type||'Type data unavailable')+' type · '+(maxPp?currentPp+'/'+maxPp+' PP':'PP unavailable'))+'"><b>'+esc(moveName)+'</b><small>PP '+(maxPp?currentPp+'/'+maxPp:'—')+'</small></div>';
   }).join('');
   const movesHtml='<div class="npc-party-moves"><div class="npc-party-moves-head"><small>KNOWN MOVES</small><button type="button" data-action="learn-pokemon-move" data-id="'+esc(npc.id)+'" data-pokemon-index="'+index+'">＋ Learn move</button></div><div class="npc-party-move-grid">'+moveSlots+'</div></div>';
   const ribbonCount=ribbons.filter(ribbon=>ribbonHas(record,ribbon)).length;
   const battleStats='<details class="npc-gen3-block"><summary class="npc-gen3-heading"><b>GEN III BATTLE STATS</b><span class="npc-level-chip">LEVEL '+level+'</span></summary><div class="npc-gen3-details-body"><div class="npc-gen3-stats">'+statHtml+'</div><div class="npc-gen3-values"><div><small>INDIVIDUAL VALUES · IVs</small><span>'+esc(gen3ValueSummary(record.ivs))+'</span></div><div><small>EFFORT VALUES · EVs</small><span>'+esc(gen3ValueSummary(record.evs))+'</span></div></div><div class="npc-gen3-footnote">Stats calculated at level '+level+' using Generation III formulas. · '+ribbonCount+' ribbons recorded</div></div></details>';
   const shiny='<div class="npc-party-shiny-row"><label><input type="checkbox" data-action="toggle-party-shiny" data-id="'+esc(npc.id)+'" data-pokemon-index="'+index+'" '+(record.shiny?'checked':'')+'><span>Shiny</span></label><button type="button" data-action="manage-pokemon-ribbons" data-id="'+esc(npc.id)+'" data-pokemon-index="'+index+'">Manage Ribbons</button></div>';
   return '<article class="npc-pokemon-card"><div class="npc-pokemon-card-top"><div class="npc-party-art">'+spriteForParty(name,record,'npc-party-sprite')+'</div><div class="npc-party-heading"><strong>'+esc(name)+'</strong>'+progress+'<div class="npc-type-chips">'+types+'</div></div></div><div class="npc-party-info-grid">'+
    '<div class="npc-party-info-card"><small>ABILITY</small><div class="npc-party-info-value">'+esc(ability)+'</div></div>'+
    '<div class="npc-party-info-card"><small>NATURE</small><div class="npc-party-info-value"><span class="npc-nature-value" title="'+esc(natureTooltip)+'"><b>'+esc(nature)+'</b></span></div></div>'+
    '<div class="npc-party-info-card"><small>GENDER</small><div class="npc-party-info-value">'+esc(gender)+'</div></div>'+
    '<div class="npc-party-info-card npc-party-info-card-held"><small>HELD ITEM</small><div class="npc-party-info-value">'+heldItemHTML(heldItem)+'</div></div></div>'+battleStats+movesHtml+shiny+'</article>';
  }).join('');
  const empty=Array.from({length:6-party.length},(_,index)=>{const slot=party.length+index+1;return '<article class="npc-pokemon-card npc-pokemon-empty-slot" aria-label="Empty party slot '+slot+'"><div class="npc-empty-slot-mark">＋</div><strong>Empty party slot</strong><small>Slot '+slot+' of 6</small><span>Assign Pokémon from Edit profile</span></article>';}).join('');
  return '<div class="npc-pokemon-grid">'+cards+empty+'</div>'+(npc.teamSource||npc.teamNote?'<div class="npc-team-source"><b>'+esc(npc.teamSource||'Party source')+'</b>'+(npc.teamNote?' · '+esc(npc.teamNote):'')+'</div>':'');
 };
 const originalOpenPersonProfile=openPersonProfile;
 openPersonProfile=function(id){
  originalOpenPersonProfile(id);
  const npc=state.npcs.find(person=>String(person.id)===String(id));
  if(npc)rebuildTrainerRecord(npc);
 };
 const originalOpenEditPerson=openEditPerson;
 openEditPerson=function(id){
  originalOpenEditPerson(id);
  const npc=state.npcs.find(person=>String(person.id)===String(id)),form=document.querySelector('#edit-form');
  if(!npc||!form||form.querySelector('[data-trainer-record-editor]'))return;
  const row=[...form.querySelectorAll('.form-row')].find(node=>node.querySelector('[name="mood"]'));
  if(!row)return;
  const record=npc.trainerRecord||{},field=(name,label,key)=>'<div class="form-group"><label>'+label+'</label><input class="form-control" type="number" min="0" step="1" name="'+name+'" value="'+(record[key]??'')+'"></div>';
  const html='<div class="modal-section" data-trainer-record-editor><h3>Trainer record</h3><p class="form-hint">Enter known totals from the trainer card or Pokédex. Blank values stay unrecorded.</p><div class="form-row">'+field('trainerSeen','Pokédex seen','seen')+field('trainerCaptured','Pokémon captured','captured')+'</div><div class="form-row">'+field('trainerWins','Wins','wins')+field('trainerLosses','Losses','losses')+'</div><div class="form-row">'+field('trainerTies','Ties','ties')+field('trainerChampionships','Championships','championships')+'</div></div>';
  row.insertAdjacentHTML('beforebegin',html);
 };
 const modalRoot=document.querySelector('#modal-root');
 if(modalRoot){
  modalRoot.addEventListener('click',event=>{
   const button=event.target.closest('[data-action]');if(!button)return;
   const action=button.dataset.action;
   if(action==='manage-pokemon-ribbons'){
    event.preventDefault();event.stopImmediatePropagation();
    openRibbonManager(button.dataset.id,Number(button.dataset.pokemonIndex));return;
   }
   if(action==='show-ribbon-owners'){
    event.preventDefault();event.stopImmediatePropagation();
    openRibbonOwners(button.dataset.id,button.dataset.ribbonId);return;
   }
  },true);
  modalRoot.addEventListener('change',event=>{
   const input=event.target;
   if(!input.matches('input[data-action="toggle-party-shiny"]'))return;
   const npc=state.npcs.find(person=>String(person.id)===String(input.dataset.id)),index=Number(input.dataset.pokemonIndex);
   if(!npc||!npc.team?.[index])return;
   npc.teamPokemon=npc.teamPokemon||[];
   const name=npc.team[index],record=npc.teamPokemon[index]||makeSimulatedPokemonData(npc.id,name,index,npc.teamLevels?.[index]||5);
   record.shiny=!!input.checked;npc.teamPokemon[index]=record;
   const art=input.closest('.npc-pokemon-card')?.querySelector('.npc-party-art');
   if(art)art.innerHTML=spriteForParty(name,record,'npc-party-sprite');
   persist();toast(name+(record.shiny?' is now marked shiny.':' is no longer marked shiny.'));
   event.stopImmediatePropagation();
  },true);
  modalRoot.addEventListener('submit',event=>{
   const form=event.target;
   if(form?.id==='edit-pokemon-ribbons-form'){
    event.preventDefault();event.stopImmediatePropagation();
    const fd=new FormData(form),npc=state.npcs.find(person=>String(person.id)===String(form.dataset.personId)),index=Number(form.dataset.pokemonIndex);
    if(!npc||!npc.team?.[index])return;
    npc.teamPokemon=npc.teamPokemon||[];
    const name=npc.team[index],record=npc.teamPokemon[index]||makeSimulatedPokemonData(npc.id,name,index,npc.teamLevels?.[index]||5);
    for(const ribbon of ribbons)ribbonSet(record,ribbon,fd.get('ribbon-'+ribbon.id)==='on');
    npc.teamPokemon[index]=record;
    closeModal();persist();openPersonProfile(npc.id);toast('Ribbon record saved for '+name+'.');return;
   }
   if(form?.id==='edit-form'){
    const fd=new FormData(form),npc=state.npcs.find(person=>String(person.id)===String(form.dataset.personId));
    if(npc){
     const read=key=>{const raw=String(fd.get(key)||'').trim();if(!raw)return null;const value=Number(raw);return Number.isFinite(value)?Math.max(0,Math.floor(value)):null};
     npc.trainerRecord={...(npc.trainerRecord||{}),seen:read('trainerSeen'),captured:read('trainerCaptured'),wins:read('trainerWins'),losses:read('trainerLosses'),ties:read('trainerTies'),championships:read('trainerChampionships')};
    }
   }
  },true);
 }
})();
