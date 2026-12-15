/* Prodigies directory: rival trainers across the main Pokémon regions.
 * Uses Pallet's live NPC records when a matching trainer is present; unknown game
 * statistics stay unrecorded rather than being filled with invented values.
 */
(() => {
  const RIVALS = [
    {id:'kanto-red',name:'Red',region:'Kanto',role:'Playable male protagonist',games:'Red · Blue · Yellow · FireRed · LeafGreen',location:'Pallet Town · Kanto',portrait:'pokefirered/graphics/trainers/front_pics/red_front_pic.png',note:'The male playable protagonist of the Kanto adventures. This portrait uses the original FireRed game sprite; Leaf is the female playable counterpart.'},
    {id:'kanto-leaf',name:'Leaf',region:'Kanto',role:'Playable female protagonist',games:'FireRed · LeafGreen',location:'Pallet Town · Kanto',portrait:'pokefirered/graphics/trainers/front_pics/leaf_front_pic.png',note:'The female playable protagonist introduced in the Kanto remakes. This portrait uses the original Leaf sprite from the FireRed decompilation; Red is the male counterpart.'},

    {id:'kanto-blue',name:'Blue',region:'Kanto',role:'Main rival · later Viridian Gym Leader',games:'Red · Blue · Yellow · FireRed · LeafGreen',location:'Viridian City Gym (post-game)',portrait:'pokefirered/graphics/trainers/front_pics/champion_rival_front_pic.png',aliases:['Green'],note:'The recurring Kanto rival; later takes the Viridian Gym title.'},
    {id:'kanto-trace',name:'Trace',region:'Kanto',role:'Main rival',games:'Let’s Go, Pikachu! · Let’s Go, Eevee!',location:'Pallet Town',note:'The rival in the alternate Kanto adventure.'},
    {id:'johto-ethan',name:'Ethan',region:'Johto',role:'Playable male protagonist',games:'Gold · Silver · Crystal · HeartGold · SoulSilver',location:'New Bark Town · Johto',portrait:'hg-engine-HeartGold-Generations-Full-Version/data/graphics/trainer_gfx/000.png',prepareTransparent:true,note:'The male playable protagonist of the Johto adventures. The portrait uses Ethan’s original HeartGold/SoulSilver trainer-class battle sprite.'},
    {id:'johto-lyra',name:'Lyra',region:'Johto',role:'Playable female protagonist',games:'HeartGold · SoulSilver',location:'New Bark Town · Johto',portrait:'hg-engine-HeartGold-Generations-Full-Version/data/graphics/trainer_gfx/001.png',prepareTransparent:true,note:'The female playable protagonist introduced in HeartGold and SoulSilver. The portrait uses Lyra’s original trainer-class battle sprite.'},
    {id:'johto-silver',name:'Silver',region:'Johto',role:'Main rival',games:'Gold · Silver · Crystal · HeartGold · SoulSilver',location:'Travels throughout Johto',portrait:'assets/sprites/heartgold-trainers/silver.png',note:'A recurring challenger whose story follows his growth as a Trainer.'},
    {id:'johto-will',name:'Will',region:'Johto',role:'Elite Four · special rival entry',games:'Gold · Silver · Crystal · HeartGold · SoulSilver',location:'Indigo Plateau',portrait:'hg-engine-HeartGold-Generations-Full-Version/data/graphics/trainer_gfx/087_enc.png',prepareTransparent:true,note:'A Johto Elite Four specialist included in the Rivals directory.'},
    {id:'hoenn-brendan',name:'Brendan',region:'Hoenn',role:'Playable counterpart · rival route',games:'Ruby · Sapphire · Emerald · Omega Ruby · Alpha Sapphire',location:'Littleroot Town',portrait:'assets/sprites/emerald-trainers/brendan.png',note:'Playable male counterpart in the Hoenn games; the rival role depends on the selected protagonist.'},
    {id:'hoenn-may',name:'May',region:'Hoenn',role:'Playable counterpart · rival route',games:'Ruby · Sapphire · Emerald · Omega Ruby · Alpha Sapphire',location:'Littleroot Town',portrait:'assets/sprites/emerald-trainers/may.png',note:'Playable female counterpart in the Hoenn games; the rival role depends on the selected protagonist.'},
    {id:'hoenn-wally',name:'Wally',region:'Hoenn',role:'Story rival',games:'Ruby · Sapphire · Emerald · Omega Ruby · Alpha Sapphire',location:'Verdanturf Town',portrait:'assets/sprites/emerald-trainers/wally.png',note:'A key Hoenn rival whose progress is revisited throughout the story.'},
    {id:'sinnoh-lucas',name:'Lucas',region:'Sinnoh',role:'Playable male protagonist',games:'Diamond · Pearl · Platinum · Brilliant Diamond · Shining Pearl',location:'Twinleaf Town · Sinnoh',portrait:'pokeplatinum/res/trainers/classes/player_male/front.png',prepareTransparent:true,note:'The male playable protagonist of the Sinnoh adventures. This is the original one-frame Platinum battle sprite from the Pokémon Platinum decompilation.'},
    {id:'sinnoh-dawn',name:'Dawn',region:'Sinnoh',role:'Playable female protagonist',games:'Diamond · Pearl · Platinum · Brilliant Diamond · Shining Pearl',location:'Twinleaf Town · Sinnoh',portrait:'pokeplatinum/res/trainers/classes/player_female/front.png',prepareTransparent:true,note:'The female playable protagonist of the Sinnoh adventures. This is the original one-frame Platinum battle sprite from the Pokémon Platinum decompilation.'},
    {id:'sinnoh-barry',name:'Barry',region:'Sinnoh',role:'Main rival',games:'Diamond · Pearl · Platinum · Brilliant Diamond · Shining Pearl',location:'Twinleaf Town',portrait:'assets/sprites/platinum-trainers/barry.png',prepareTransparent:true,note:'The energetic rival who travels through Sinnoh alongside the player.'},
    {id:'unova-cheren',name:'Cheren',region:'Unova',role:'Rival · later Aspertia Gym Leader',games:'Black · White · Black 2 · White 2',location:'Aspertia City (later)',portrait:'pokebw2/res/trainers/sprites/front/leader_cheren/single.png',note:'A Unova rival who later becomes a Gym Leader in Black 2 and White 2.'},
    {id:'unova-bianca',name:'Bianca',region:'Unova',role:'Story rival',games:'Black · White · Black 2 · White 2',location:'Nuvema Town / Professor Juniper’s research',portrait:'pokebw2/res/trainers/sprites/front/pkmn_trainer_bianca/single.png',note:'One of the player’s childhood friends and a central Unova story character.'},
    {id:'unova-n',name:'N',region:'Unova',role:'Story rival · Team Plasma king',games:'Black · White · Black 2 · White 2',location:'Travels throughout Unova',portrait:'pokebw2/res/trainers/sprites/front/pkmn_trainer_n/single.png',note:'A major story opponent whose relationship with Pokémon is central to the Unova plot.'},
    {id:'unova-hugh',name:'Hugh',region:'Unova',role:'Main rival',games:'Black 2 · White 2',location:'Aspertia City',note:'The player’s determined partner in the pursuit of Team Plasma.'},
    {id:'kalos-calem',name:'Calem',region:'Kalos',role:'Playable counterpart · rival route',games:'X · Y',location:'Vaniville Town',note:'Playable male counterpart; the rival role depends on the selected protagonist.'},
    {id:'kalos-serena',name:'Serena',region:'Kalos',role:'Playable counterpart · rival route',games:'X · Y',location:'Vaniville Town',note:'Playable female counterpart; the rival role depends on the selected protagonist.'},
    {id:'kalos-shauna',name:'Shauna',region:'Kalos',role:'Story rival',games:'X · Y',location:'Vaniville Town area',note:'A close friend and one of the player’s group of Kalos rivals.'},
    {id:'kalos-tierno',name:'Tierno',region:'Kalos',role:'Story rival',games:'X · Y',location:'Vaniville Town area',note:'A friend from the Kalos group who battles the player during the journey.'},
    {id:'kalos-trevor',name:'Trevor',region:'Kalos',role:'Story rival',games:'X · Y',location:'Vaniville Town area',note:'A friend from the Kalos group who documents the journey and challenges the player.'},
    {id:'alola-hau',name:'Hau',region:'Alola',role:'Main rival',games:'Sun · Moon · Ultra Sun · Ultra Moon',location:'Iki Town',note:'The player’s upbeat rival throughout the Alola island challenge.'},
    {id:'alola-gladion',name:'Gladion',region:'Alola',role:'Story rival · Team Skull enforcer',games:'Sun · Moon · Ultra Sun · Ultra Moon',location:'Aether Paradise / travels Alola',note:'A significant story opponent connected to the Aether Foundation and Team Skull.'},
    {id:'galar-hop',name:'Hop',region:'Galar',role:'Main rival',games:'Sword · Shield',location:'Postwick',note:'The player’s childhood friend and main rival in Galar.'},
    {id:'galar-bede',name:'Bede',region:'Galar',role:'League rival',games:'Sword · Shield',location:'Ballonlea (later)',note:'A League rival who later takes on a Gym Leader role.'},
    {id:'galar-marnie',name:'Marnie',region:'Galar',role:'League rival',games:'Sword · Shield',location:'Spikemuth',note:'A popular challenger from Spikemuth and a recurring rival during the Gym Challenge.'},
    {id:'galar-klara',name:'Klara',region:'Galar',role:'DLC rival · dojo challenger',games:'Sword · Isle of Armor',location:'Master Dojo · Isle of Armor',note:'The Isle of Armor rival in Pokémon Sword.'},
    {id:'galar-avery',name:'Avery',region:'Galar',role:'DLC rival · dojo challenger',games:'Shield · Isle of Armor',location:'Master Dojo · Isle of Armor',note:'The Isle of Armor rival in Pokémon Shield.'},
    {id:'hisui-rei',name:'Rei',region:'Hisui',role:'Playable counterpart · Survey Corps',games:'Pokémon Legends: Arceus',location:'Jubilife Village',note:'The male Survey Corps counterpart; Akari appears when the player selects the male protagonist.'},
    {id:'hisui-akari',name:'Akari',region:'Hisui',role:'Playable counterpart · Survey Corps',games:'Pokémon Legends: Arceus',location:'Jubilife Village',note:'The female Survey Corps counterpart; Rei appears when the player selects the female protagonist.'},
    {id:'hisui-volo',name:'Volo',region:'Hisui',role:'Recurring story challenger · Ginkgo Guild',games:'Pokémon Legends: Arceus',location:'Travels throughout Hisui',note:'A recurring battle challenger and major story opponent, rather than a conventional rival.'},
    {id:'paldea-nemona',name:'Nemona',region:'Paldea',role:'Main rival · Champion-ranked Trainer',games:'Scarlet · Violet',location:'Cabo Poco / Naranja or Uva Academy',note:'The player’s enthusiastic rival and a Champion-ranked Trainer.'},
    {id:'paldea-arven',name:'Arven',region:'Paldea',role:'Story rival · Path of Legends',games:'Scarlet · Violet',location:'Poco Path Lighthouse',note:'A story companion and rival whose journey follows the Herba Mystica quest.'},
    {id:'paldea-penny',name:'Penny',region:'Paldea',role:'Story rival · Team Star',games:'Scarlet · Violet',location:'Mesagoza Academy',note:'A central character in the Team Star storyline.'},
    {id:'paldea-carmine',name:'Carmine',region:'Paldea',role:'DLC rival · Kitakami',games:'Scarlet · Teal Mask · Indigo Disk',location:'Mossui Town · Kitakami',note:'A prominent rival and guide during the Kitakami story.'},
    {id:'paldea-kieran',name:'Kieran',region:'Paldea',role:'DLC rival · Blueberry League',games:'Scarlet · Indigo Disk',location:'Blueberry Academy / Mossui Town',note:'A central rival in The Indigo Disk storyline.'},
    {id:'kalos-urbain',name:'Urbain',region:'Kalos',role:'Legends rival · counterpart route',games:'Pokémon Legends: Z-A',location:'Hotel Z · Lumiose City',note:'The male playable counterpart; the rival role depends on the selected protagonist.'},
    {id:'kalos-taunie',name:'Taunie',region:'Kalos',role:'Legends rival · counterpart route',games:'Pokémon Legends: Z-A',location:'Hotel Z · Lumiose City',note:'The female playable counterpart; the rival role depends on the selected protagonist.'}
  ];

  // Jessie and James are separate character profiles. Meowth is a single shared
  // Pokémon, so it is included in only the currently assigned trainer's party.
  const OTHER_TRAINERS = [
    {id:'other-jessie',key:'jessie',name:'Jessie',region:'Other',role:'Team Rocket · Rocket Grunt',games:'Pokémon animated series · selected game appearances',location:'Travels with Team Rocket',portrait:'assets/sprites/prodigies/jessie.png',pokemon:[{name:'Ekans',level:10}],note:'A Team Rocket member who travels with James and Meowth. Her Ekans is recorded here at Level 10.'},
    {id:'other-james',key:'james',name:'James',region:'Other',role:'Team Rocket · Rocket Grunt',games:'Pokémon animated series · selected game appearances',location:'Travels with Team Rocket',portrait:'assets/sprites/prodigies/james.png',pokemon:[{name:'Koffing',level:10}],note:'A Team Rocket member who travels with Jessie and Meowth. His Koffing is recorded here at Level 10.'}
  ];
  const MEOWTH_OWNER_STORAGE_KEY = 'pallet-prodigies-meowth-owner-v1';
  let meowthOwner = (() => {
    try { return localStorage.getItem(MEOWTH_OWNER_STORAGE_KEY) === 'james' ? 'james' : 'jessie'; }
    catch (_) { return 'jessie'; }
  })();

  let selectedCategory = 'Rivals';
  let selectedRegion = 'All';
  const REGIONS = ['All','Kanto','Johto','Hoenn','Sinnoh','Unova','Kalos','Alola','Galar','Hisui','Paldea'];

  function safe(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  }
  function norm(value) { return String(value || '').toLowerCase().replace(/[^a-z0-9]/g,''); }
  function allLivePeople() {
    return typeof state !== 'undefined' && state && Array.isArray(state.npcs) ? state.npcs : [];
  }
  function findLiveNpc(entry) {
    const wanted = [entry.name].concat(entry.aliases || []).map(norm);
    const candidates = allLivePeople().filter(person => {
      const firstName = String(person.name || '').split(' · ')[0];
      if (!wanted.includes(norm(firstName))) return false;
      const game = String(person.game || person.source?.game || '').toLowerCase();
      const region = String(person.currentRegion || (game.includes('emerald') ? 'hoenn' : 'kanto')).toLowerCase();
      if (entry.region === 'Hoenn') return region === 'hoenn';
      if (entry.region === 'Kanto') return region !== 'hoenn';
      return true;
    });
    return candidates.sort((a,b) => {
      const aScore = (a.currentLocation ? 2 : 0) + (a.trainerRecord ? 2 : 0) + (a.source?.trainerParty?.length ? 1 : 0);
      const bScore = (b.currentLocation ? 2 : 0) + (b.trainerRecord ? 2 : 0) + (b.source?.trainerParty?.length ? 1 : 0);
      return bScore - aScore;
    })[0] || null;
  }
  function showValue(value) {
    if (value === null || value === undefined || String(value).trim() === '') return '—';
    const number = Number(value);
    return Number.isFinite(number) ? Math.max(0,number).toLocaleString('en-CA') : safe(value);
  }
  function trainerStat(npc,key) {
    if (!npc) return '—';
    const record = npc.trainerRecord || {};
    const value = record[key] !== undefined ? record[key] : npc[key];
    return showValue(value);
  }
  function moneyValue(npc) {
    if (!npc || !Object.prototype.hasOwnProperty.call(npc,'money') || npc.money === null || npc.money === '') return '—';
    const value = Number(npc.money);
    return Number.isFinite(value) ? '₽ ' + Math.max(0,value).toLocaleString('en-CA') : '—';
  }
  function earnedBadges(npc) {
    if (!npc) return null;
    const hasData = Array.isArray(npc.badges) || Array.isArray(npc.earnedBadges) || Array.isArray(npc.awards);
    if (!hasData) return null;
    const labels = [].concat(npc.badges || [],npc.earnedBadges || [],npc.awards || []).map(item => {
      if (typeof item === 'string') return item;
      return item && (item.name || item.label || item.badge) || '';
    }).filter(Boolean);
    return [...new Set(labels.map(label => String(label).trim()).filter(Boolean))];
  }
  function earnedRibbons(npc) {
    if (!npc) return null;
    const hasRecords = Array.isArray(npc.teamPokemon) || Array.isArray(npc.pcPokemon);
    if (!hasRecords) return null;
    const ribbons = Array.isArray(window.PALLET_HEARTGOLD_RIBBONS) ? window.PALLET_HEARTGOLD_RIBBONS : [];
    const records = [].concat(npc.teamPokemon || [],npc.pcPokemon || []);
    let total = 0;
    records.forEach(record => ribbons.forEach(ribbon => {
      const value = Number(record?.[ribbon.storage] ?? record?.ribbonData?.[ribbon.storage] ?? 0) >>> 0;
      if ((value & (1 << ribbon.bit)) !== 0) total++;
    }));
    return total;
  }
  function trainerParty(npc) {
    if (!npc) return [];
    const sourceParty = Array.isArray(npc.source?.trainerParty) ? npc.source.trainerParty : [];
    const party = sourceParty.length && !npc.teamUserEdited ? sourceParty : (Array.isArray(npc.team) ? npc.team : []);
    return party.slice(0,6).map(member => typeof member === 'string' ? member : (member?.species || member?.name || member?.pokemon || '')).filter(Boolean);
  }
  function statTile(label,value) {
    return '<div class="prodigy-stat"><small>' + safe(label) + '</small><b>' + safe(value) + '</b></div>';
  }
  function portraitMarkup(entry) {
    const initials = entry.name.split(/\s+/).map(part => part[0]).join('').slice(0,2).toUpperCase();
    if (!entry.portrait) return '<div class="league-trainer-art missing prodigy-art-missing"><span>' + safe(initials) + '</span></div>';
    const prepare = entry.prepareTransparent && typeof leaguePrepareTransparentTrainerSprite === 'function' ? ' onload="leaguePrepareTransparentTrainerSprite(this)"' : '';
    return '<div class="league-trainer-art prodigy-trainer-art"><img' + prepare + ' referrerpolicy="no-referrer" src="' + safe(entry.portrait) + '" alt="' + safe(entry.name) + ' trainer sprite" loading="lazy" onerror="this.remove();this.parentElement.classList.add(\'missing\');this.parentElement.innerHTML=\'<span>' + safe(initials) + '</span>\'"></div>';
  }
  function partySummary(npc) {
    const party = trainerParty(npc);
    if (party.length) return party.join(' · ');
    return npc ? 'No party recorded in this Pallet save' : 'Varies by encounter and game version';
  }
  function profileModal(entry,npc) {
    const location = npc?.currentLocation || npc?.home || entry.location;
    const badges = earnedBadges(npc);
    const ribbonTotal = earnedRibbons(npc);
    const body = '<div class="prodigy-profile-hero">' + portraitMarkup(entry) +
      '<div><div class="league-card-kicker">' + safe(entry.region) + ' · RIVAL DIRECTORY</div><h3>' + safe(entry.name) + '</h3><p>' + safe(entry.role) + '</p></div></div>' +
      '<div class="prodigy-profile-facts">' +
      statTile(npc ? 'CURRENT LOCATION' : 'KNOWN LOCATION',location) +
      statTile('MONEY',moneyValue(npc)) +
      statTile('WINS',trainerStat(npc,'wins')) +
      statTile('LOSSES',trainerStat(npc,'losses')) +
      statTile('TIES',trainerStat(npc,'ties')) +
      statTile('BADGES',badges === null ? '—' : String(badges.length)) +
      statTile('RIBBONS',ribbonTotal === null ? '—' : String(ribbonTotal)) +
      '</div><section class="prodigy-profile-section"><h4>Games</h4><p>' + safe(entry.games) + '</p></section>' +
      '<section class="prodigy-profile-section"><h4>Pokémon party</h4><p>' + safe(partySummary(npc)) + '</p><small>' + (npc ? 'Party data comes from the current Pallet world save.' : 'Rival teams can change between story battles, rematches, player starter choices and game versions; no single fixed party is assumed here.') + '</small></section>' +
      '<section class="prodigy-profile-section"><h4>Badges & ribbons</h4><p>' + (badges === null ? 'Badge record not available.' : safe(badges.length ? badges.join(' · ') : 'No badges recorded.')) + '</p><p>' + (ribbonTotal === null ? 'Ribbon record not available.' : safe(ribbonTotal + ' earned ribbon awards recorded across this trainer’s Pokémon.')) + '</p></section>' +
      '<section class="prodigy-profile-section"><h4>Profile notes</h4><p>' + safe(entry.note) + '</p><small>Money and battle totals are only shown when Pallet has a saved trainer record. A dash means no reliable value is recorded.</small></section>';
    if (typeof openModal === 'function') {
      const footer = npc && typeof openPersonProfile === 'function'
        ? '<button class="btn btn-light" data-close-modal>Close</button><button class="btn btn-dark" data-prodigy-open-live="' + safe(npc.id) + '">Open full trainer profile ↗</button>'
        : '<button class="btn btn-dark" data-close-modal>Done</button>';
      openModal(entry.name,body,footer,'prodigy-profile-modal');
    }
  }
  function rivalCard(entry) {
    const npc = findLiveNpc(entry);
    const badges = earnedBadges(npc);
    const ribbons = earnedRibbons(npc);
    const location = npc?.currentLocation || npc?.home || entry.location;
    const wins = trainerStat(npc,'wins');
    const losses = trainerStat(npc,'losses');
    const ties = trainerStat(npc,'ties');
    const party = trainerParty(npc);
    const source = npc ? 'LIVE PALLET TRAINER' : 'GAME REFERENCE PROFILE';
    const buttonLabel = npc ? 'Full trainer profile ↗' : 'View rival profile ↗';
    return '<article class="league-card prodigy-card">' +
      '<div class="league-card-head">' + portraitMarkup(entry) +
      '<div class="league-card-title"><div class="league-card-kicker">' + safe(entry.region) + ' · ' + safe(entry.role) + '</div><h3>' + safe(entry.name) + '</h3><small>' + safe(entry.games) + '</small><span class="league-status">' + source + '</span></div></div>' +
      '<div class="league-card-location"><span>⌖</span><div><small>' + (npc && npc.currentLocation ? 'CURRENT LOCATION' : 'KNOWN LOCATION') + '</small><b>' + safe(location) + '</b></div></div>' +
      '<div class="prodigy-card-record"><div class="prodigy-record-head"><b>TRAINER RECORD</b><span>POKÉDOLLARS · W / L / T</span></div>' +
      '<div class="prodigy-stat-grid">' + statTile('MONEY',moneyValue(npc)) + statTile('WINS',wins) + statTile('LOSSES',losses) + statTile('TIES',ties) + '</div>' +
      '<div class="prodigy-award-line"><span>BADGES <b>' + (badges === null ? '—' : badges.length) + '</b></span><span>RIBBONS <b>' + (ribbons === null ? '—' : ribbons) + '</b></span><span>PARTY <b>' + (party.length ? party.length + '/6' : (npc ? '—' : 'VARIES')) + '</b></span></div></div>' +
      '<div class="prodigy-card-party"><small>POKÉMON PARTY</small><p>' + safe(party.length ? party.join(' · ') : (npc ? 'No party recorded in this Pallet save.' : 'Encounter-dependent teams; see profile notes.')) + '</p></div>' +
      '<div class="league-card-actions"><button class="btn btn-light btn-sm" data-prodigy-profile="' + safe(entry.id) + '">' + buttonLabel + '</button></div></article>';
  }
  function otherCard(entry) {
    const isMeowthOwner = meowthOwner === entry.key;
    const currentOwner = OTHER_TRAINERS.find(trainer => trainer.key === meowthOwner) || OTHER_TRAINERS[0];
    const party = entry.pokemon.map(member => member.name + ' · Lv. ' + member.level);
    if (isMeowthOwner) party.push('Meowth · shared Pokémon');
    const meowthControl = isMeowthOwner
      ? '<span class="league-status">MEOWTH ASSIGNED TO ' + safe(entry.name.toUpperCase()) + '</span>'
      : '<button type="button" class="btn btn-light btn-sm" data-prodigy-meowth-owner="' + safe(entry.key) + '">Assign Meowth to ' + safe(entry.name) + '</button>';
    return '<article class="league-card prodigy-card">' +
      '<div class="league-card-head">' + portraitMarkup(entry) +
      '<div class="league-card-title"><div class="league-card-kicker">OTHER · ' + safe(entry.role) + '</div><h3>' + safe(entry.name) + '</h3><small>' + safe(entry.games) + '</small><span class="league-status">CHARACTER PROFILE</span></div></div>' +
      '<div class="league-card-location"><span>⌖</span><div><small>KNOWN LOCATION</small><b>' + safe(entry.location) + '</b></div></div>' +
      '<div class="prodigy-card-party"><small>POKÉMON PARTY</small><p>' + safe(party.join(' · ')) + '</p>' +
      '<div class="prodigy-shared-meowth-control">' + meowthControl + '</div>' +
      '<p class="prodigy-shared-meowth-note">' + (isMeowthOwner
        ? 'Meowth is currently assigned to ' + safe(entry.name) + '.'
        : 'Meowth is shared and is currently assigned to ' + safe(currentOwner.name) + '.') +
      ' Only one trainer can use Meowth at a time.</p></div>' +
      '<div class="league-card-actions"><button class="btn btn-light btn-sm" data-prodigy-profile-other="' + safe(entry.id) + '">View character profile ↗</button></div></article>';
  }
  function otherProfileModal(entry) {
    const isMeowthOwner = meowthOwner === entry.key;
    const currentOwner = OTHER_TRAINERS.find(trainer => trainer.key === meowthOwner) || OTHER_TRAINERS[0];
    const party = entry.pokemon.map(member => member.name + ' · Level ' + member.level);
    if (isMeowthOwner) party.push('Meowth · shared Pokémon');
    const body = '<div class="prodigy-profile-hero">' + portraitMarkup(entry) +
      '<div><div class="league-card-kicker">OTHER · TEAM ROCKET</div><h3>' + safe(entry.name) + '</h3><p>' + safe(entry.role) + '</p></div></div>' +
      '<section class="prodigy-profile-section"><h4>Pokémon party</h4><p>' + safe(party.join(' · ')) + '</p></section>' +
      '<section class="prodigy-profile-section"><h4>Shared Meowth</h4><p>' +
      (isMeowthOwner ? 'Meowth is currently assigned to ' + safe(entry.name) + '.' : 'Meowth is currently assigned to ' + safe(currentOwner.name) + '.') +
      ' Meowth can only be used by one trainer at a time. Change the assignment from the Other character cards.</p></section>' +
      '<section class="prodigy-profile-section"><h4>Games & appearances</h4><p>' + safe(entry.games) + '</p></section>' +
      '<section class="prodigy-profile-section"><h4>Profile notes</h4><p>' + safe(entry.note) + '</p></section>';
    if (typeof openModal === 'function') openModal(entry.name,body,'<button class="btn btn-dark" data-close-modal>Done</button>','prodigy-profile-modal');
  }
  function futureCategory(title,description) {
    return '<div class="section-panel empty-state prodigy-coming-soon"><strong>' + safe(title) + '</strong><p>' + safe(description) + '</p><small>The category is reserved in the Prodigies directory and will be populated separately.</small></div>';
  }
  function renderProdigiesPage() {
    const regionNames = REGIONS.filter(region => region === 'All' || RIVALS.some(rival => rival.region === region));
    const visibleRivals = selectedRegion === 'All' ? RIVALS : RIVALS.filter(rival => rival.region === selectedRegion);
    const categoryCounts = {
      All: RIVALS.length + OTHER_TRAINERS.length,
      Rivals: RIVALS.length,
      Other: OTHER_TRAINERS.length
    };
    const categoryTabs = ['All','Rivals','Team Boss Leaders','Other'].map(category =>
      '<button type="button" class="' + (selectedCategory === category ? 'active' : '') + '" data-prodigy-category="' + safe(category) + '">' + safe(category) +
      (categoryCounts[category] !== undefined ? '<span>' + categoryCounts[category] + '</span>' : '') + '</button>'
    ).join('');
    const regionTabs = regionNames.map(region =>
      '<button type="button" class="' + (selectedRegion === region ? 'active' : '') + '" data-prodigy-region="' + safe(region) + '">' + safe(region) + '</button>'
    ).join('');
    const counts = regionNames.filter(region => region !== 'All').map(region =>
      '<div><b>' + RIVALS.filter(rival => rival.region === region).length + '</b><span>' + safe(region.toUpperCase()) + '</span></div>'
    ).join('');
    const summaryCount = selectedCategory === 'Other' ? OTHER_TRAINERS.length : selectedCategory === 'Rivals' ? RIVALS.length : RIVALS.length + OTHER_TRAINERS.length;
    const summaryLabel = selectedCategory === 'Other' ? 'OTHER PROFILES' : selectedCategory === 'Rivals' ? 'RIVAL PROFILES' : 'POPULATED PROFILES';
    const summary = '<div class="league-overview-strip"><div><b>' + summaryCount + '</b><span>' + summaryLabel + '</span></div>' +
      (selectedCategory === 'Other' ? '' : counts) + '</div>';
    let content = '';
    if (selectedCategory === 'All') {
      content = '<div class="league-grid prodigy-grid">' + visibleRivals.map(rivalCard).join('') + OTHER_TRAINERS.map(otherCard).join('') + '</div>';
      content += '<p class="prodigy-source-note">All populated rival and Other profiles are shown here. Team Boss Leaders will be added separately.</p>';
    } else if (selectedCategory === 'Rivals') {
      content = '<div class="league-grid prodigy-grid">' + visibleRivals.map(rivalCard).join('') + '</div>';
    } else if (selectedCategory === 'Team Boss Leaders') {
      content = futureCategory('Team Boss Leaders are next','This tab is reserved for the leaders of Team Rocket, Magma, Aqua, Galactic, Plasma, Flare, Skull, Aether, Yell, Star and other villainous groups.');
    } else {
      content = '<div class="league-grid prodigy-grid">' + OTHER_TRAINERS.map(otherCard).join('') + '</div>';
    }
    return header('PEOPLE','Prodigies','Rival trainers, story challengers and other notable Pokémon characters from across the series.') +
      summary +
      '<div class="prodigy-category-tabs" role="group" aria-label="Prodigy category">' + categoryTabs + '</div>' +
      (selectedCategory === 'All' || selectedCategory === 'Rivals' ? '<div class="league-region-tabs prodigy-region-tabs" role="group" aria-label="Filter rivals by region">' + regionTabs + '</div>' : '') +
      content +
      '<p class="league-source-note">Money and battle totals use Pallet save data only; unrecorded values are not inferred. Shared Pokémon are assigned to one trainer at a time.</p>';
  }
  window.renderProdigiesPage = renderProdigiesPage;
  const view = document.getElementById('view');
  if (view) view.addEventListener('click',event => {
    const meowthAssignment = event.target.closest('[data-prodigy-meowth-owner]');
    if (meowthAssignment) {
      const nextOwner = meowthAssignment.dataset.prodigyMeowthOwner;
      if (OTHER_TRAINERS.some(trainer => trainer.key === nextOwner)) {
        meowthOwner = nextOwner;
        try { localStorage.setItem(MEOWTH_OWNER_STORAGE_KEY,meowthOwner); } catch (_) {}
        if (typeof render === 'function') render();
      }
      return;
    }
    const category = event.target.closest('[data-prodigy-category]');
    if (category) {
      selectedCategory = category.dataset.prodigyCategory;
      selectedRegion = 'All';
      if (typeof render === 'function') render();
      return;
    }
    const region = event.target.closest('[data-prodigy-region]');
    if (region) {
      selectedRegion = region.dataset.prodigyRegion;
      if (typeof render === 'function') render();
      return;
    }
    const profile = event.target.closest('[data-prodigy-profile]');
    if (profile) {
      const entry = RIVALS.find(rival => rival.id === profile.dataset.prodigyProfile);
      if (entry) {
        const npc = findLiveNpc(entry);
        if (npc && typeof openPersonProfile === 'function') openPersonProfile(npc.id);
        else profileModal(entry,null);
      }
    }
    const otherProfile = event.target.closest('[data-prodigy-profile-other]');
    if (otherProfile) {
      const entry = OTHER_TRAINERS.find(trainer => trainer.id === otherProfile.dataset.prodigyProfileOther);
      if (entry) otherProfileModal(entry);
    }
  });
  const modalRoot = document.getElementById('modal-root');
  if (modalRoot) modalRoot.addEventListener('click',event => {
    const live = event.target.closest('[data-prodigy-open-live]');
    if (!live) return;
    const id = live.dataset.prodigyOpenLive;
    if (typeof closeModal === 'function') closeModal();
    if (typeof openPersonProfile === 'function') openPersonProfile(id);
  });
})();