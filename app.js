const catalogPromise = (async () => {
  let data;
  if (window.PALLET_DATA) data = window.PALLET_DATA;
  else {
    const [catalog, fireRedActors] = await Promise.all([
      fetch('./data/catalog.json').then(r => { if (!r.ok) throw new Error('The FireRed catalogue could not be loaded.'); return r.json(); }),
      fetch('./data/fire-red-actors.json').then(r => { if (!r.ok) throw new Error('The FireRed NPC data could not be loaded.'); return r.json(); })
    ]);
    data = { ...catalog, fireRedActors };
  }
  const emeraldActors = window.PALLET_EMERALD_ACTORS || { actors: [] };
  const emeraldPlaceBundle = window.PALLET_EMERALD_PLACES || { places: [] };
  const baseEmeraldPlaces = Array.isArray(emeraldPlaceBundle) ? emeraldPlaceBundle : (emeraldPlaceBundle.places || []);
  const supplementalEmeraldPlaces = [
    {id:'BattleFrontier_OutsideWest',name:'Battle Frontier',district:'Battle Frontier',region:'Hoenn',game:'emerald',mapSection:'MAPSEC_BATTLE_FRONTIER',connections:[{direction:'east',targetMap:'BattleFrontier_OutsideEast'}]},
    {id:'BattleFrontier_OutsideEast',name:'Battle Frontier · East',district:'Battle Frontier',region:'Hoenn',game:'emerald',mapSection:'MAPSEC_BATTLE_FRONTIER',connections:[{direction:'west',targetMap:'BattleFrontier_OutsideWest'}]},
    {id:'FarawayIsland_Entrance',name:'Faraway Island',district:'Faraway Island',region:'Hoenn',game:'emerald',mapSection:'MAPSEC_FARAWAY_ISLAND',connections:[{direction:'inside',targetMap:'FarawayIsland_Interior'}]},
    {id:'FarawayIsland_Interior',name:'Faraway Island · Forest',district:'Faraway Island',region:'Hoenn',game:'emerald',mapSection:'MAPSEC_FARAWAY_ISLAND',connections:[{direction:'outside',targetMap:'FarawayIsland_Entrance'}]},
    {id:'BirthIsland_Exterior',name:'Birth Island',district:'Birth Island',region:'Hoenn',game:'emerald',mapSection:'MAPSEC_BIRTH_ISLAND',connections:[{direction:'harbor',targetMap:'BirthIsland_Harbor'}]},
    {id:'BirthIsland_Harbor',name:'Birth Island · Harbor',district:'Birth Island',region:'Hoenn',game:'emerald',mapSection:'MAPSEC_BIRTH_ISLAND',connections:[{direction:'island',targetMap:'BirthIsland_Exterior'}]},
    {id:'NavelRock_Exterior',name:'Navel Rock',district:'Navel Rock',region:'Hoenn',game:'emerald',mapSection:'MAPSEC_NAVEL_ROCK',connections:[{direction:'harbor',targetMap:'NavelRock_Harbor'},{direction:'entrance',targetMap:'NavelRock_Entrance'}]},
    {id:'NavelRock_Harbor',name:'Navel Rock · Harbor',district:'Navel Rock',region:'Hoenn',game:'emerald',mapSection:'MAPSEC_NAVEL_ROCK',connections:[{direction:'island',targetMap:'NavelRock_Exterior'}]},
    {id:'NavelRock_Entrance',name:'Navel Rock · Entrance',district:'Navel Rock',region:'Hoenn',game:'emerald',mapSection:'MAPSEC_NAVEL_ROCK',connections:[{direction:'outside',targetMap:'NavelRock_Exterior'},{direction:'summit',targetMap:'NavelRock_Top'}]},
    {id:'NavelRock_Top',name:'Navel Rock · Summit',district:'Navel Rock',region:'Hoenn',game:'emerald',mapSection:'MAPSEC_NAVEL_ROCK',connections:[{direction:'entrance',targetMap:'NavelRock_Entrance'}]}
  ];
  const emeraldPlaces=[...baseEmeraldPlaces,...supplementalEmeraldPlaces.filter(extra=>!baseEmeraldPlaces.some(place=>place.id===extra.id))];
  const townOverworld = data.townOverworld || window.PALLET_TOWN_OVERWORLD || (location.protocol === 'file:' ? {} : await fetch('./data/town-overworld.json').then(r => {
    if (!r.ok) throw new Error('The original FireRed town maps could not be loaded.');
    return r.json();
  }));
  Object.values(townOverworld).forEach(map => map.walkableSet = new Set((map.walkable || []).map(cell => cell[0] + ',' + cell[1])));
  const worldBundle = window.PALLET_WORLD_MAPS || { maps: {}, layouts: {}, routeMapKeys: {} };
  Object.values(worldBundle.layouts || {}).forEach(layout => {
    const walkableSet = new Set(), walkableCells = [];
    const expandRuns = runs => {
      const set = new Set();
      for (const [y, x0, x1] of runs || []) for (let x = x0; x <= x1; x++) set.add(x + ',' + y);
      return set;
    };
    for (const [y, x0, x1] of layout.walkableRuns || []) for (let x = x0; x <= x1; x++) {
      walkableSet.add(x + ',' + y); walkableCells.push([x, y]);
    }
    layout.walkableSet = walkableSet; layout.walkableCells = walkableCells;
    layout.waterSet = expandRuns(layout.waterRuns); layout.waterfallSet = expandRuns(layout.waterfallRuns);
  });
  return { ...data, emeraldActors, emeraldPlaces, places: [...(data.places || []), ...emeraldPlaces], townOverworld, worldMaps: worldBundle.maps || {}, worldLayouts: worldBundle.layouts || {}, routeMapKeys: worldBundle.routeMapKeys || {} };
})();

const lazyDataScriptPromises = new Map();
function loadLazyDataScript(src, globalName){
 if(window[globalName])return Promise.resolve(window[globalName]);
 if(lazyDataScriptPromises.has(src))return lazyDataScriptPromises.get(src);
 const promise=new Promise((resolve,reject)=>{
  const script=document.createElement('script');script.src=src;script.async=true;
  script.onload=()=>window[globalName]?resolve(window[globalName]):reject(new Error('The data bundle did not expose '+globalName+'.'));
  script.onerror=()=>reject(new Error('Could not load '+src+'.'));
  document.head.appendChild(script);
 });
 lazyDataScriptPromises.set(src,promise);
 promise.catch(()=>lazyDataScriptPromises.delete(src));
 return promise;
}
let pokedexDetailsPromise=null,nationalDexPromise=null,pokedexDetailsReady=false,nationalDexReady=false;
function ensurePokedexDetails(){
 if(pokedexDetailsReady)return Promise.resolve(catalog?.species||[]);
 if(!pokedexDetailsPromise){
  pokedexDetailsPromise=loadLazyDataScript('./data/pokedex-data.js?v=20261212-lazy-dex-v1','PALLET_POKEDEX').then(()=>{
   const dex=window.PALLET_POKEDEX||{};
   catalog.species=(catalog.species||[]).map(species=>({...species,pokedex:{...(species.pokedex||{}),...(dex[String(species.dex)]||{})}}));
   pokedexDetailsReady=true;return catalog.species;
  }).catch(error=>{pokedexDetailsPromise=null;throw error});
 }
 return pokedexDetailsPromise;
}
function ensureNationalDex(){
 if(nationalDexReady)return Promise.resolve(catalog?.species||[]);
 if(!nationalDexPromise){
  nationalDexPromise=(async()=>{
   await ensurePokedexDetails();
   await loadLazyDataScript('./data/heartgold-pokedex.js?v=20261212-lazy-dex-v1','PALLET_HEARTGOLD_DEX');
   const heartGoldSpecies=window.PALLET_HEARTGOLD_DEX?.species;
   if(!Array.isArray(heartGoldSpecies)||!heartGoldSpecies.length)throw new Error('The National Pokédex data is empty.');
   const existingByNationalDex=new Map((catalog.species||[]).map(species=>[Number(species.pokedex?.nationalDex||species.dex),species]));
   catalog.species=heartGoldSpecies.map(species=>{
    const original=existingByNationalDex.get(Number(species.dex));
    return {...species,baseStats:original?.baseStats||species.baseStats,types:original?.types?.length?original.types:species.types,abilities:original?.abilities?.length?original.abilities:species.abilities,catchRate:original?.catchRate??species.catchRate,expYield:original?.expYield??species.expYield,friendship:original?.friendship??species.friendship,growthRate:original?.growthRate??species.growthRate,pokedex:{...(species.pokedex||{}),...(original?.pokedex||{})}};
   });
   // Regional front sprites already present in the HeartGold Generations decomp.
     // Add them to their base species instead of creating duplicate National Dex entries.
     const regionalSpriteForms = [["Rattata","Alolan","rattata_alolan",["Dark","Normal"],"Alola"],["Raticate","Alolan","raticate_alolan",["Dark","Normal"],"Alola"],["Raichu","Alolan","raichu_alolan",["Electric","Psychic"],"Alola"],["Diglett","Alolan","diglett_alolan",["Ground","Steel"],"Alola"],["Dugtrio","Alolan","dugtrio_alolan",["Ground","Steel"],"Alola"],["Meowth","Alolan","meowth_alolan",["Dark"],"Alola"],["Persian","Alolan","persian_alolan",["Dark"],"Alola"],["Geodude","Alolan","geodude_alolan",["Rock","Electric"],"Alola"],["Graveler","Alolan","graveler_alolan",["Rock","Electric"],"Alola"],["Golem","Alolan","golem_alolan",["Rock","Electric"],"Alola"],["Grimer","Alolan","grimer_alolan",["Poison","Dark"],"Alola"],["Muk","Alolan","muk_alolan",["Poison","Dark"],"Alola"],["Exeggutor","Alolan","exeggutor_alolan",["Grass","Dragon"],"Alola"],["Marowak","Alolan","marowak_alolan",["Fire","Ghost"],"Alola"],["Vulpix","Alolan","vulpix_alolan",["Ice"],"Alola"],["Sandshrew","Alolan","sandshrew_alolan",["Ice","Steel"],"Alola"],["Sandslash","Alolan","sandslash_alolan",["Ice","Steel"],"Alola"],["Vulpix","Alolan","vulpix_alolan",["Ice"],"Alola"],["Ninetales","Alolan","ninetales_alolan",["Ice","Fairy"],"Alola"],["Articuno","Galarian","articuno_galarian",["Psychic","Flying"],"Galar"],["Corsola","Galarian","corsola_galarian",["Ghost"],"Galar"],["Darmanitan","Galarian","darmanitan_galarian",["Ice"],"Galar"],["Darmanitan","Galarian Zen Mode","darmanitan_zen_mode_galarian",["Ice","Fire"],"Galar"],["Darumaka","Galarian","darumaka_galarian",["Ice"],"Galar"],["Farfetch'd","Galarian","farfetchd_galarian",["Fighting"],"Galar"],["Linoone","Galarian","linoone_galarian",["Dark","Normal"],"Galar"],["Meowth","Galarian","meowth_galarian",["Steel"],"Galar"],["Moltres","Galarian","moltres_galarian",["Dark","Flying"],"Galar"],["Mr. Mime","Galarian","mr_mime_galarian",["Ice","Psychic"],"Galar"],["Ponyta","Galarian","ponyta_galarian",["Psychic"],"Galar"],["Rapidash","Galarian","rapidash_galarian",["Psychic","Fairy"],"Galar"],["Arcanine","Hisuian","arcanine_hisuian",["Fire","Rock"],"Hisui"],["Avalugg","Hisuian","avalugg_hisuian",["Ice","Rock"],"Hisui"],["Braviary","Hisuian","braviary_hisuian",["Psychic","Flying"],"Hisui"],["Decidueye","Hisuian","decidueye_hisuian",["Grass","Fighting"],"Hisui"],["Electrode","Hisuian","electrode_hisuian",["Electric","Grass"],"Hisui"],["Goodra","Hisuian","goodra_hisuian",["Steel","Dragon"],"Hisui"],["Growlithe","Hisuian","growlithe_hisuian",["Fire","Rock"],"Hisui"],["Lilligant","Hisuian","lilligant_hisuian",["Grass","Fighting"],"Hisui"],["Qwilfish","Hisuian","qwilfish_hisuian",["Dark","Poison"],"Hisui"]];
     const normalizeSpeciesName = value => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
     for (const [baseName, formLabel, spriteFolder, types, region] of regionalSpriteForms) {
       const baseSpecies = (catalog.species || []).find(item => normalizeSpeciesName(item.name) === normalizeSpeciesName(baseName));
       if (!baseSpecies) continue;
       const identifier = spriteFolder;
       const forms = Array.isArray(baseSpecies.forms) ? baseSpecies.forms : [];
       if (forms.some(form => form.identifier === identifier)) continue;
       baseSpecies.forms = [...forms, {
         identifier,
         name: formLabel + ' ' + baseSpecies.name,
         sprite: ({sandshrew_alolan:'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/10101.png',sandslash_alolan:'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/10102.png',vulpix_alolan:'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/10103.png'})[spriteFolder] || 'hg-engine-HeartGold-Generations-Full-Version/data/graphics/sprites/' + spriteFolder + '/male/front.png',
         types,
         isRegional: true,
         region
       }];
     }
   nationalDexReady=true;return catalog.species;
  })().catch(error=>{nationalDexPromise=null;throw error});
 }
 return nationalDexPromise;
}

const towns = ['Pallet Town','Viridian City','Pewter City','Cerulean City','Vermilion City','Lavender Town','Celadon City','Saffron City','Fuchsia City','Cinnabar Island','Indigo Plateau','One Island','Two Island','Three Island','Four Island','Five Island','Six Island','Seven Island'];
const TOWN_MAPS = {"Pallet Town":{"mapId":"PalletTown","width":24,"height":20,"landmarks":[{"x":6.0,"y":7.0,"kind":"house","label":"HOUSE"},{"x":15.0,"y":7.0,"kind":"house","label":"HOUSE"},{"x":16.0,"y":13.0,"kind":"lab","label":"LAB"}]},"Viridian City":{"mapId":"ViridianCity","width":48,"height":40,"landmarks":[{"x":26.0,"y":26.0,"kind":"center","label":"POKÉMON CENTER"},{"x":25.0,"y":11.0,"kind":"house","label":"HOUSE"},{"x":36.0,"y":10.0,"kind":"gym","label":"GYM"},{"x":25.0,"y":18.0,"kind":"house","label":"HOUSE"},{"x":36.0,"y":19.0,"kind":"mart","label":"MART"}]},"Pewter City":{"mapId":"PewterCity","width":48,"height":40,"landmarks":[{"x":21.0,"y":5.0,"kind":"museum","label":"MUSEUM"},{"x":15.0,"y":16.0,"kind":"gym","label":"GYM"},{"x":28.0,"y":18.0,"kind":"mart","label":"MART"},{"x":33.0,"y":11.0,"kind":"house","label":"HOUSE"},{"x":17.0,"y":25.0,"kind":"center","label":"POKÉMON CENTER"},{"x":9.0,"y":30.0,"kind":"house","label":"HOUSE"}]},"Cerulean City":{"mapId":"CeruleanCity","width":48,"height":40,"landmarks":[{"x":10.0,"y":9.5,"kind":"house","label":"HOUSE"},{"x":30.7,"y":9.3,"kind":"house","label":"HOUSE"},{"x":15.0,"y":17.0,"kind":"house","label":"HOUSE"},{"x":22.0,"y":19.0,"kind":"center","label":"POKÉMON CENTER"},{"x":31.0,"y":21.0,"kind":"gym","label":"GYM"},{"x":13.5,"y":28.0,"kind":"house","label":"HOUSE"},{"x":29.0,"y":28.0,"kind":"mart","label":"MART"},{"x":23.0,"y":28.0,"kind":"house","label":"HOUSE"},{"x":17.0,"y":11.0,"kind":"house","label":"HOUSE"}]},"Vermilion City":{"mapId":"VermilionCity","width":48,"height":40,"landmarks":[{"x":9.0,"y":6.0,"kind":"house","label":"HOUSE"},{"x":15.0,"y":6.0,"kind":"center","label":"POKÉMON CENTER"},{"x":12.0,"y":17.0,"kind":"house","label":"HOUSE"},{"x":19.0,"y":17.0,"kind":"house","label":"HOUSE"},{"x":29.0,"y":17.0,"kind":"mart","label":"MART"},{"x":28.0,"y":24.0,"kind":"house","label":"HOUSE"},{"x":14.0,"y":25.0,"kind":"gym","label":"GYM"}]},"Lavender Town":{"mapId":"LavenderTown","width":24,"height":20,"landmarks":[{"x":6.0,"y":5.0,"kind":"center","label":"POKÉMON CENTER"},{"x":10.0,"y":11.0,"kind":"house","label":"HOUSE"},{"x":5.0,"y":16.0,"kind":"house","label":"HOUSE"},{"x":10.0,"y":16.0,"kind":"house","label":"HOUSE"},{"x":20.0,"y":15.0,"kind":"mart","label":"MART"}]},"Celadon City":{"mapId":"CeladonCity","width":60,"height":40,"landmarks":[{"x":34.0,"y":21.0,"kind":"arcade","label":"GAME CORNER"},{"x":13.0,"y":14.0,"kind":"store","label":"DEPT. STORE"},{"x":30.0,"y":6.2,"kind":"house","label":"HOUSE"},{"x":48.0,"y":11.0,"kind":"center","label":"POKÉMON CENTER"},{"x":39.0,"y":20.0,"kind":"arcade","label":"GAME CORNER"},{"x":11.0,"y":30.0,"kind":"gym","label":"GYM"},{"x":37.0,"y":29.0,"kind":"house","label":"HOUSE"},{"x":41.0,"y":29.0,"kind":"house","label":"HOUSE"},{"x":49.0,"y":29.0,"kind":"house","label":"HOUSE"}]},"Saffron City":{"mapId":"SaffronCity","width":66,"height":55,"landmarks":[{"x":33.0,"y":30.0,"kind":"house","label":"HOUSE"},{"x":22.0,"y":14.0,"kind":"house","label":"HOUSE"},{"x":40.0,"y":12.0,"kind":"gym","label":"GYM"},{"x":46.0,"y":12.0,"kind":"gym","label":"GYM"},{"x":27.0,"y":21.0,"kind":"house","label":"HOUSE"},{"x":40.0,"y":21.0,"kind":"mart","label":"MART"},{"x":24.0,"y":38.0,"kind":"center","label":"POKÉMON CENTER"},{"x":43.0,"y":38.0,"kind":"house","label":"HOUSE"},{"x":47.0,"y":21.0,"kind":"house","label":"HOUSE"}]},"Fuchsia City":{"mapId":"FuchsiaCity","width":48,"height":40,"landmarks":[{"x":24.0,"y":5.0,"kind":"house","label":"HOUSE"},{"x":33.0,"y":31.0,"kind":"house","label":"HOUSE"},{"x":11.0,"y":15.0,"kind":"mart","label":"MART"},{"x":28.0,"y":16.0,"kind":"house","label":"HOUSE"},{"x":9.0,"y":32.0,"kind":"gym","label":"GYM"},{"x":14.0,"y":31.0,"kind":"house","label":"HOUSE"},{"x":25.0,"y":31.0,"kind":"center","label":"POKÉMON CENTER"},{"x":38.7,"y":29.3,"kind":"house","label":"HOUSE"},{"x":19.0,"y":31.0,"kind":"house","label":"HOUSE"}]},"Cinnabar Island":{"mapId":"CinnabarIsland","width":24,"height":20,"landmarks":[{"x":20.0,"y":4.0,"kind":"gym","label":"GYM"},{"x":8.0,"y":9.0,"kind":"lab","label":"LAB"},{"x":14.0,"y":11.0,"kind":"center","label":"POKÉMON CENTER"},{"x":19.0,"y":11.0,"kind":"mart","label":"MART"}]},"Indigo Plateau":{"mapId":"IndigoPlateau_Exterior","width":24,"height":20,"landmarks":[{"x":11.0,"y":6.0,"kind":"center","label":"POKÉMON CENTER"}]},"One Island":{"mapId":"OneIsland","width":24,"height":20,"landmarks":[{"x":14.0,"y":5.0,"kind":"center","label":"POKÉMON CENTER"},{"x":19.0,"y":9.0,"kind":"house","label":"HOUSE"},{"x":8.0,"y":11.0,"kind":"house","label":"HOUSE"},{"x":12.0,"y":18.0,"kind":"harbor","label":"HARBOR"}]},"Two Island":{"mapId":"TwoIsland","width":48,"height":20,"landmarks":[{"x":39.0,"y":9.0,"kind":"arcade","label":"GAME CORNER"},{"x":33.0,"y":9.0,"kind":"house","label":"HOUSE"},{"x":21.0,"y":7.0,"kind":"center","label":"POKÉMON CENTER"},{"x":10.0,"y":8.0,"kind":"harbor","label":"HARBOR"}]},"Three Island":{"mapId":"ThreeIsland","width":24,"height":40,"landmarks":[{"x":3.0,"y":31.0,"kind":"house","label":"HOUSE"},{"x":14.0,"y":27.0,"kind":"center","label":"POKÉMON CENTER"},{"x":18.0,"y":12.0,"kind":"mart","label":"MART"},{"x":4.0,"y":6.0,"kind":"house","label":"HOUSE"},{"x":12.0,"y":6.0,"kind":"house","label":"HOUSE"},{"x":12.0,"y":12.0,"kind":"house","label":"HOUSE"},{"x":13.0,"y":19.0,"kind":"house","label":"HOUSE"}]},"Four Island":{"mapId":"FourIsland","width":48,"height":40,"landmarks":[{"x":18.0,"y":20.0,"kind":"center","label":"POKÉMON CENTER"},{"x":12.0,"y":13.0,"kind":"house","label":"HOUSE"},{"x":25.0,"y":14.0,"kind":"house","label":"HOUSE"},{"x":38.0,"y":12.0,"kind":"house","label":"HOUSE"},{"x":33.0,"y":23.0,"kind":"house","label":"HOUSE"},{"x":25.0,"y":26.0,"kind":"house","label":"HOUSE"},{"x":10.0,"y":28.0,"kind":"harbor","label":"HARBOR"},{"x":22.0,"y":26.0,"kind":"mart","label":"MART"}]},"Five Island":{"mapId":"FiveIsland","width":24,"height":20,"landmarks":[{"x":12.0,"y":14.0,"kind":"harbor","label":"HARBOR"},{"x":18.0,"y":6.0,"kind":"center","label":"POKÉMON CENTER"},{"x":12.0,"y":6.0,"kind":"house","label":"HOUSE"},{"x":22.0,"y":9.0,"kind":"house","label":"HOUSE"}]},"Six Island":{"mapId":"SixIsland","width":24,"height":30,"landmarks":[{"x":11.0,"y":23.0,"kind":"harbor","label":"HARBOR"},{"x":11.0,"y":11.0,"kind":"center","label":"POKÉMON CENTER"},{"x":16.0,"y":17.0,"kind":"house","label":"HOUSE"},{"x":20.0,"y":11.0,"kind":"mart","label":"MART"}]},"Seven Island":{"mapId":"SevenIsland","width":24,"height":20,"landmarks":[{"x":11.0,"y":9.0,"kind":"house","label":"HOUSE"},{"x":5.0,"y":9.0,"kind":"mart","label":"MART"},{"x":12.0,"y":3.0,"kind":"center","label":"POKÉMON CENTER"},{"x":16.0,"y":13.0,"kind":"harbor","label":"HARBOR"}]}};
const badges = ['Boulder','Cascade','Thunder','Rainbow','Soul','Marsh','Volcano','Earth'];
const traitsPool = ['Patient','Curious','Competitive','Gentle','Restless','Loyal','Practical','Optimistic','Stubborn','Observant','Bold','Reserved','Generous','Proud','Playful','Methodical','Daydreamer','Protective','Witty','Independent'];
const jobs = ['Poké Mart clerk','Pokémon Center nurse','Fisher','Bug catcher','Research assistant','Gym apprentice','Pokémon breeder','Route guide','Berry grower','Sailor','Librarian','Ranger','Shopkeeper','Pokémon groomer','Trainer','Courier','Cook','Museum guide','Bike mechanic','Pokéfan'];
const firstNames = ['Ari','Mika','Rin','Theo','Jun','Nia','Kai','Emi','Ren','Tess','Noah','Sora','Luca','Ivy','Milo','Yuki','Ash','Mara','Leo','Nell','Jules','Cleo','Finn','Rory','Eli','Skye','Toby','Uma','Wren','Zoe','Bea','Cal','Drew','Eden','Gray','Hope','Iris','Jade','Kira','Lane','Mina','Owen','Pia','Quinn','Rue','Sage','Tali','Vera','Wes','Yara'];
const surnames = ['Reed','Mori','Pike','Kato','Vale','Woods','Bell','Sato','Stone','Park','Wells','Green','Shaw','Blair','Lake','Frost','Hayes','Holt','Kim','North','Mills','Cruz','West','Young','Fox','Meadow','Brooks','Wynn','Day','Fields'];
const namedCast = [
  ['Professor Oak','Researcher','Pallet Town',['Thoughtful','Curious'],['Bulbasaur']],['Blue','Rival trainer','Pallet Town',['Competitive','Proud'],['Pidgeot','Alakazam','Rhydon']],['Daisy Oak','Town gardener','Pallet Town',['Gentle','Observant'],['Clefairy']],['Mom','Homekeeper','Pallet Town',['Protective','Patient'],['Jigglypuff']],
  ['Brock','Gym Leader','Pewter City',['Practical','Protective'],['Onix','Geodude']],['Misty','Gym Leader','Cerulean City',['Bold','Competitive'],['Starmie','Staryu']],['Lt. Surge','Gym Leader','Vermilion City',['Energetic','Proud'],['Raichu','Voltorb']],['Erika','Gym Leader','Celadon City',['Gentle','Methodical'],['Vileplume','Tangela']],['Koga','Gym Leader','Fuchsia City',['Observant','Patient'],['Weezing','Muk']],['Sabrina','Gym Leader','Saffron City',['Reserved','Focused'],['Alakazam','Mr. Mime']],['Blaine','Gym Leader','Cinnabar Island',['Witty','Curious'],['Arcanine','Rapidash']],['Giovanni','Gym Leader','Viridian City',['Ambitious','Reserved'],['Persian','Rhyhorn']],
  ['Lorelei','Elite Four','Indigo Plateau',['Composed','Observant'],['Dewgong','Lapras']],['Bruno','Elite Four','Indigo Plateau',['Disciplined','Gentle'],['Machamp','Onix']],['Agatha','Elite Four','Indigo Plateau',['Witty','Mysterious'],['Gengar','Arbok']],['Lance','Elite Four','Indigo Plateau',['Proud','Protective'],['Dragonite','Gyarados']],['Bill','Pokémon researcher','Cerulean City',['Curious','Absent-minded'],['Jigglypuff']],['Mr. Fuji','Caretaker','Lavender Town',['Gentle','Patient'],['Cubone']],['Celio','Engineer','One Island',['Optimistic','Inventive'],['Porygon']],['Copycat','Collector','Saffron City',['Playful','Daydreamer'],['Clefairy']],['Fame Checker','Journalist','Pallet Town',['Curious','Witty'],['Pidgey']],['Day-Care Man','Breeder','Route 5',['Patient','Observant'],['Ditto']],['Nurse Joy','Pokémon Center nurse','Cerulean City',['Caring','Methodical'],['Chansey']],['S.S. Anne Captain','Sailor','Vermilion City',['Practical','Patient'],['Machop']],["Oak's Aide",'Research assistant','Viridian City',['Focused','Helpful'],['Pidgey']],['Silph Co. President','Executive','Saffron City',['Generous','Reserved'],['Growlithe']],['Mr. Psychic','Retired trainer','Saffron City',['Witty','Mysterious'],['Slowpoke']],['Ferry Master','Sailor','One Island',['Friendly','Reliable'],['Tentacool']],['Safari Warden','Park warden','Fuchsia City',['Protective','Practical'],['Kangaskhan']]
];

const viewLabels = {overview:'LIVING WORLD',people:'PEOPLE & TRAINERS','gym-leaders':'GYM LEADERS','elite-four':'INDIGO PLATEAU',prodigies:'PRODIGIES',family:'FAMILY TREES',pokemon:'POKÉDEX',legendary:'LEGENDARY POKÉMON',places:'PLACES',items:'ITEMS'};
const navViews = ['overview','people','gym-leaders','elite-four','prodigies','family','pokemon','legendary','places','items'];
const LEGENDARY_POKEMON_INDEX = [
 {classification:'Legendary',dex:[144,145,146,150,243,244,245,249,250,377,378,379,380,381,382,383,384,480,481,482,483,484,485,486,487,488,638,639,640,641,642,643,644,645,646,716,717,718,772,773,785,786,787,788,789,790,791,792,800,888,889,890,891,892,894,895,896,897,898,905,1001,1002,1003,1004,1007,1008,1014,1015,1016,1017,1020,1021,1022,1023,1024]},
 {classification:'Mythical',dex:[151,251,385,386,489,490,491,492,493,494,647,648,649,719,720,721,801,802,807,808,809,893,1025]}
];
const LEGENDARY_REGION_FOR_DEX = dex => dex<=151?'Kanto':dex<=251?'Johto':dex<=386?'Hoenn':dex<=493?'Sinnoh':dex<=649?'Unova':dex<=721?'Kalos':dex<=809?'Alola':dex<=898?'Galar':dex<=905?'Hisui':dex<=1025?'Paldea':'Unknown';
const LEGENDARY_DEFAULT_LOCATIONS = {
 144:'Seafoam Islands B4F · Kanto / FireRed',
 145:'Power Plant · Kanto / FireRed',
 146:'Mt. Ember Summit · Sevii Islands / FireRed',
 150:'Cerulean Cave B1F · Kanto / FireRed',
 151:'Viridian Forest · Kanto / FireRed',
 249:'Navel Rock Base · Sevii Islands / FireRed',
 250:'Navel Rock Summit · Sevii Islands / FireRed',
 377:'Desert Ruins · Hoenn / Emerald',
 378:'Island Cave · Hoenn / Emerald',
 379:'Ancient Tomb · Hoenn / Emerald',
 380:'Southern Island · Hoenn / Emerald · paired encounter',
 381:'Southern Island · Hoenn / Emerald · paired encounter',
 382:'Marine Cave · Hoenn / Emerald',
 383:'Terra Cave · Hoenn / Emerald',
 384:'Sky Pillar Summit · Hoenn / Emerald',
 386:'Birth Island · Sevii Islands / FireRed'
};
const HEARTGOLD_OVERWORLD_ROOT = 'hg-engine-HeartGold-Generations-Full-Version/data/graphics/overworlds/';
const LEGENDARY_FIRERED_OVERWORLD_SPAWNS = [
 {dex:144,map:'SeafoamIslands_B4F',x:9,y:2,gfx:442,level:50},
 {dex:145,map:'PowerPlant',x:5,y:11,gfx:443,level:50},
 {dex:146,map:'MtEmber_Summit',x:9,y:6,gfx:444,level:50},
 {dex:150,map:'CeruleanCave_B1F',x:7,y:12,gfx:448,level:70},
 {dex:151,map:'ViridianForest',x:21,y:19,gfx:449,level:30},
 {dex:249,map:'NavelRock_Base',x:10,y:17,gfx:579,level:70},
 {dex:250,map:'NavelRock_Summit',x:9,y:14,gfx:580,level:70},
 {dex:386,map:'BirthIsland_Exterior',x:15,y:15,gfx:716,level:30}
];
const LEGENDARY_HOENN_OVERWORLD_SPAWNS = [
 {dex:382,map:'MarineCave_End',x:9,y:22,gfx:712,level:70,game:'emerald'},
 {dex:383,map:'TerraCave_End',x:17,y:22,gfx:713,level:70,game:'emerald'},
 {dex:384,map:'SkyPillar_Top',x:14,y:7,gfx:714,level:70,game:'emerald'},
 {dex:377,map:'DesertRuins',x:8,y:7,gfx:707,level:40,game:'emerald'},
 {dex:378,map:'IslandCave',x:8,y:7,gfx:708,level:40,game:'emerald'},
 {dex:379,map:'AncientTomb',x:8,y:7,gfx:709,level:40,game:'emerald'},
 {dex:380,map:'SouthernIsland_Interior',x:12,y:2,gfx:710,level:50,game:'emerald'},
 {dex:381,map:'SouthernIsland_Interior',x:14,y:2,gfx:711,level:50,game:'emerald'}
];
function legendaryEncounterSpawnForDex(dex){
 const number=Number(dex);
 return [...LEGENDARY_FIRERED_OVERWORLD_SPAWNS,...LEGENDARY_HOENN_OVERWORLD_SPAWNS].find(item=>item.dex===number)||null;
}
let legendaryFilter = 'All';
const typePalette = ['#d7e5da','#e6ddc7','#ddd9eb','#eee2ce','#d6e4e2','#e7d9d0','#dce8ca'];
const formatClock = total => { const t=((total%1440)+1440)%1440,h=Math.floor(t/60),m=t%60; return `${h%12||12}:${String(m).padStart(2,'0')} ${h<12?'AM':'PM'}`; };
const initials = name => name.replace(/[^A-Za-z ]/g,'').split(/\s+/).slice(0,2).map(x=>x[0]||'').join('').toUpperCase();
// Sprite sheets hold many animation frames: [frameW, frameH, sheetW, sheetH] per sheet (from pret object-event graphics info).
const SPRITE_FRAMES = {"agatha":[16,32,48,32],"balding_man":[16,32,160,32],"beauty":[16,32,160,32],"biker":[32,32,320,32],"bill":[16,32,144,32],"black_belt":[16,32,160,32],"blaine":[16,32,48,32],"blue":[16,32,144,32],"boy":[16,32,160,32],"brock":[16,32,48,32],"bruno":[16,32,48,32],"bug_catcher":[16,32,160,32],"cable_club_receptionist":[16,32,48,32],"cameraman":[16,32,144,32],"camper":[16,32,160,32],"captain":[16,32,144,32],"celio":[16,32,144,32],"channeler":[16,32,160,32],"chef":[16,32,144,32],"clerk":[16,32,144,32],"cooltrainer_f":[16,32,160,32],"cooltrainer_m":[16,32,160,32],"crush_girl":[16,32,160,32],"daisy":[16,32,144,32],"erika":[16,32,48,32],"fat_man":[16,32,144,32],"fisher":[16,32,160,32],"gba_kid":[16,32,48,32],"gentleman":[16,32,160,32],"giovanni":[16,32,144,32],"green_bike":[32,32,288,32],"green_fish":[32,32,384,32],"green_item":[16,32,144,32],"green_normal":[16,32,144,32],"green_surf":[32,32,288,32],"green_surf_run":[16,32,224,32],"green_vs_seeker_bike":[32,32,192,32],"gym_guy":[16,32,144,32],"hiker":[16,32,160,32],"koga":[16,32,48,32],"lance":[16,32,48,32],"lass":[16,32,160,32],"little_boy":[16,16,144,16],"little_girl":[16,16,160,16],"lorelei":[16,32,144,32],"lt_surge":[16,32,48,32],"man":[16,32,160,32],"mg_deliveryman":[16,32,48,32],"misty":[16,32,48,32],"mom":[16,32,48,32],"mr_fuji":[16,32,144,32],"nurse":[16,32,64,32],"old_man_1":[16,32,160,32],"old_man_2":[16,32,144,32],"old_man_lying_down":[32,32,32,32],"old_woman":[16,32,144,32],"picnicker":[16,32,160,32],"poke_maniac":[16,32,160,32],"policeman":[16,32,144,32],"prof_oak":[16,32,144,32],"red_bike":[32,32,288,32],"red_fish":[32,32,384,32],"red_item":[16,32,144,32],"red_normal":[16,32,144,32],"red_surf":[32,32,288,32],"red_surf_run":[16,32,224,32],"red_vs_seeker_bike":[32,32,192,32],"rich_boy":[16,32,144,32],"rocker":[16,32,160,32],"rocket_f":[16,32,144,32],"rocket_m":[16,32,144,32],"rs_brendan":[16,32,144,32],"rs_may":[16,32,144,32],"sabrina":[16,32,48,32],"sailor":[16,32,160,32],"scientist":[16,32,160,32],"sitting_boy":[16,32,48,32],"swimmer_f_land":[16,32,160,32],"swimmer_f_water":[16,32,160,32],"swimmer_m_land":[16,32,160,32],"swimmer_m_water":[16,32,160,32],"teachy_tv_host":[16,32,144,32],"trainer_tower_dude":[16,32,48,32],"tuber_f":[16,16,160,16],"tuber_m_land":[16,16,160,16],"tuber_m_water":[16,16,160,16],"union_room_receptionist":[16,32,48,32],"unused_male_receptionist":[16,32,48,32],"unused_man":[16,32,48,32],"unused_woman":[16,32,144,32],"woman_1":[16,32,160,32],"woman_2":[16,32,160,32],"woman_3":[16,32,144,32],"worker_f":[16,32,160,32],"worker_m":[16,32,160,32],"youngster":[16,32,160,32]};
const EMERALD_LOCAL_SPRITE_FRAME_OVERRIDES = Object.freeze({
 "brawly":3,"drake":3,"flannery":3,"glacia":3,"liza":3,"phoebe":3,
 "roxanne":3,"sidney":3,"tate":3,"wattson":3,"winona":3
});
const spriteFrame = (avatar, sourceRef=null) => {
 const graphicsId=typeof sourceRef==='string'?sourceRef:(sourceRef?.source?.graphicsId||sourceRef?.graphicsId||'');
 const graphicsKey=String(graphicsId).replace(/^OBJ_EVENT_GFX_/i,'').toUpperCase();
 const source=String(avatar||'').replace(/\\\\/g,'/');
 const sourceGame=String(sourceRef?.game||sourceRef?.source?.game||'').toLowerCase();
 const isEmeraldSource=sourceGame.includes('emerald')||source.toLowerCase().includes('pokeemerald/');
 // FireRed and Emerald reuse IDs such as LITTLE_GIRL and WOMAN_1, but the
 // games' PNG sheets can have different widths. Never cross-apply frame data.
 if(isEmeraldSource&&graphicsKey==='VAR_0')return [16,32,144,32]; // RS Brendan walking.png has 9 frames.
 if(isEmeraldSource&&graphicsKey==='VAR_3')return [32,32,288,32];
 // Local named Emerald exports are curated strips: eleven are 3-frame images,
 // while source decomp metadata describes their original graphics as 9 frames.
 // Override only assets/sprites/emerald-people; raw decomp sheets keep source metadata.
 const localEmeraldPrefix='assets/sprites/emerald-people/';
 const localEmeraldName=source.startsWith(localEmeraldPrefix)&&source.endsWith('.png')
  ?source.slice(localEmeraldPrefix.length,-4).toLowerCase():'';
 const localEmeraldFrameCount=localEmeraldName?EMERALD_LOCAL_SPRITE_FRAME_OVERRIDES[localEmeraldName]:0;
 if(localEmeraldFrameCount)return [16,32,16*localEmeraldFrameCount,32];
 const emeraldMeta=isEmeraldSource?window.PALLET_EMERALD_SPRITE_FRAMES?.[graphicsKey]:null;
 if(emeraldMeta){const width=Number(emeraldMeta[0])||16,height=Number(emeraldMeta[1])||32,frames=Math.max(1,Number(emeraldMeta[2])||1);return [width,height,width*frames,height];}
 const key=source.split('/').pop().replace(/\.png$/i,'').toLowerCase();
 if(source.toLowerCase().split('/').includes('pokeemerald'))return SPRITE_FRAMES[key]||[16,32,144,32];
 return SPRITE_FRAMES[key]||[16,32,160,32];
};const EMERALD_OBJECT_GRAPHIC_PATHS={
 AQUA_MEMBER_F:'team_aqua/aqua_member_f.png',AQUA_MEMBER_M:'team_aqua/aqua_member_m.png',ARCHIE:'team_aqua/archie.png',
 BRAWLY:'gym_leaders/brawly.png',DRAKE:'elite_four/drake.png',FLANNERY:'gym_leaders/flannery.png',GLACIA:'elite_four/glacia.png',
 JUAN:'gym_leaders/juan.png',LIZA:'gym_leaders/liza.png',MAGMA_MEMBER_F:'team_magma/magma_member_f.png',MAGMA_MEMBER_M:'team_magma/magma_member_m.png',
 MAXIE:'team_magma/maxie.png',NORMAN:'gym_leaders/norman.png',PHOEBE:'elite_four/phoebe.png',ROXANNE:'gym_leaders/roxanne.png',
 SIDNEY:'elite_four/sidney.png',STEVEN:'steven.png',TATE:'gym_leaders/tate.png',WALLACE:'wallace.png',WALLY:'wally.png',
 WATTSON:'gym_leaders/wattson.png',WINONA:'gym_leaders/winona.png',
 ANABEL:'frontier_brains/anabel.png',TUCKER:'frontier_brains/tucker.png',SPENSER:'frontier_brains/spenser.png',
 GRETA:'frontier_brains/greta.png',NOLAND:'frontier_brains/noland.png',LUCY:'frontier_brains/lucy.png',BRANDON:'frontier_brains/brandon.png',
 RIVAL_BRENDAN_NORMAL:'ruby_sapphire_brendan/walking.png',RIVAL_MAY_NORMAL:'ruby_sapphire_may/walking.png',
 BRENDAN_MACH_BIKE:'brendan/mach_bike.png',MAY_MACH_BIKE:'may/mach_bike.png',RIVAL_BRENDAN_MACH_BIKE:'brendan/mach_bike.png',
 RIVAL_MAY_MACH_BIKE:'may/mach_bike.png',RIVAL_BRENDAN_ACRO_BIKE:'brendan/acro_bike.png',RIVAL_MAY_ACRO_BIKE:'may/acro_bike.png'
};
function emeraldObjectSpritePath(graphicsId){
 const key=String(graphicsId||'').replace(/^OBJ_EVENT_GFX_/i,'').toUpperCase();if(!key)return '';
 const pokemonFiles={AZUMARILL:'azumarill.png',AZURILL:'azurill.png',POOCHYENA:'poochyena.png',DEOXYS:'deoxys.png',DUSCLOPS:'dusclops.png',GROUDON:'groudon.png',HO_OH:'ho_oh.png',KECLEON:'kecleon.png',KIRLIA:'kirlia.png',KYOGRE:'kyogre.png',LATIAS:'latias_latios.png',LATIOS:'latias_latios.png',LATIAS_LATIOS:'latias_latios.png',LUGIA:'lugia.png',MEW:'mew.png',PIKACHU:'pikachu.png',RAYQUAZA:'rayquaza.png',RAYQUAZA_STILL:'rayquaza_still.png',REGI:'regi.png',SKITTY:'skitty.png',SUDOWOODO:'sudowoodo.png',VIGOROTH:'vigoroth.png',VIGOROTH_CARRYING_BOX:'vigoroth.png',VIGOROTH_FACING_AWAY:'vigoroth.png',WINGULL:'wingull.png',ZIGZAGOON:'zigzagoon.png',ZIGZAGOON_1:'zigzagoon.png',ZIGZAGOON_2:'zigzagoon.png',ENEMY_ZIGZAGOON:'enemy_zigzagoon.png'};
 if(pokemonFiles[key])return 'pokeemerald/graphics/object_events/pics/pokemon/'+pokemonFiles[key];
 const miscFiles={BIRCHS_BAG:'birchs_bag.png',DEOXYS_TRIANGLE:'birth_island_stone.png',ITEM_BALL:'item_ball.png',BREAKABLE_ROCK:'breakable_rock.png',CUTTABLE_TREE:'cuttable_tree.png',MR_BRINEYS_BOAT:'mr_brineys_boat.png',SS_TIDAL:'ss_tidal.png',PUSHABLE_BOULDER:'pushable_boulder.png',SUBMARINE_SHADOW:'submarine_shadow.png',TRUCK:'truck.png',STATUE:'statue.png',FOSSIL:'fossil.png',MOVING_BOX:'moving_box.png',CABLE_CAR:'cable_car.png'};
 if(miscFiles[key])return 'pokeemerald/graphics/object_events/pics/misc/'+miscFiles[key];
 const aliases={SCIENTIST_1:'scientist_1.png',MART_EMPLOYEE:'mart_employee.png',RIVAL_BRENDAN_NORMAL:'ruby_sapphire_brendan/walking.png',RIVAL_MAY_NORMAL:'ruby_sapphire_may/walking.png',RIVAL_BRENDAN_MACH_BIKE:'brendan/mach_bike.png',RIVAL_MAY_MACH_BIKE:'may/mach_bike.png',RIVAL_BRENDAN_ACRO_BIKE:'brendan/acro_bike.png',RIVAL_MAY_ACRO_BIKE:'may/acro_bike.png',VAR_0:'ruby_sapphire_brendan/walking.png',VAR_3:'brendan/mach_bike.png',TUBER_M_SWIMMING:'tuber_m_swimming.png'};return 'pokeemerald/graphics/object_events/pics/people/'+(EMERALD_OBJECT_GRAPHIC_PATHS[key]||aliases[key]||key.toLowerCase()+'.png');
}const FIRERED_NAMED_OVERWORLD_SPRITES = Object.freeze({
 AGATHA:'agatha.png',LORELEI:'lorelei.png',BRUNO:'bruno.png',LANCE:'lance.png',BLUE:'blue.png',
 OLD_MAN_1:'old_man_1.png',OLD_MAN_2:'old_man_2.png',OLD_WOMAN:'old_woman.png',
 PROF_OAK:'prof_oak.png',DAISY:'daisy.png'
});
function npcSprite(npc){
 const avatar=String(npc?.avatar||'');
 const game=String(npc?.game||npc?.source?.game||'').toLowerCase();
 if(!game.includes('emerald')){
  const graphicKey=String(npc?.source?.graphicsId||'').replace(/^OBJ_EVENT_GFX_/i,'').toUpperCase();
  const personKey=String(npc?.name||'').split(' · ')[0].trim().toUpperCase().replace(/[^A-Z0-9]+/g,'_');
  // Prefer the exact FireRed object-event graphic ID for named and older characters.
  const spriteFile=FIRERED_NAMED_OVERWORLD_SPRITES[graphicKey]||FIRERED_NAMED_OVERWORLD_SPRITES[personKey];
  if(spriteFile)return 'assets/sprites/people/'+spriteFile;
 }
 if(avatar.startsWith('assets/sprites/emerald-people/')&&avatar.endsWith('.png'))return avatar;
 if(String(npc?.game||npc?.source?.game||'').toLowerCase().includes('emerald')){
  const graphicKey=String(npc?.source?.graphicsId||'').replace(/^OBJ_EVENT_GFX_/i,'').toUpperCase();
  if(graphicKey==='VAR_0'||graphicKey==='VAR_3'){
   const identity=(String(npc?.name||'')+' '+String(npc?.occupation||'')).toLowerCase();
   const isMay=/may|female|girl/.test(identity);
   const rivalFile=graphicKey==='VAR_3'?(isMay?'may':'brendan'):(isMay?'ruby_sapphire_may':'ruby_sapphire_brendan');
   return 'pokeemerald/graphics/object_events/pics/people/'+rivalFile+'/'+(graphicKey==='VAR_3'?'mach_bike.png':'walking.png');
  }
  const original=emeraldObjectSpritePath(graphicKey);if(original)return original;
 }
 let avatarKey=avatar.split('/').pop().replace(/\.png$/i,'').toLowerCase();
 if(!SPRITE_FRAMES[avatarKey]){
  const graphicsKey=String(npc?.source?.graphicsId||'').replace(/^OBJ_EVENT_GFX_/i,'').toLowerCase();
  if(SPRITE_FRAMES[graphicsKey])avatarKey=graphicsKey;
 }
 if(!SPRITE_FRAMES[avatarKey])avatarKey='man';
 return 'assets/sprites/people/'+avatarKey+'.png';
}
function isFireRedSwimmer(npc){
 const game=String(npc?.game||npc?.source?.game||'').toLowerCase();
 if(game.includes('emerald'))return false;
 const graphicsId=String(npc?.source?.graphicsId||'').replace(/^OBJ_EVENT_GFX_/i,'').toUpperCase();
 const trainerId=String(npc?.source?.trainerId||'').toUpperCase();
 const role=String(npc?.occupation||'').toLowerCase();
 return /^SWIMMER_[FM]_(?:WATER|LAND)$/.test(graphicsId)||/TRAINER_SWIMMER_(?:MALE|FEMALE)/.test(trainerId)||/^swimmer(?:\s|$)/.test(role);
}
function fireRedSwimmerGender(npc){
 const graphicsId=String(npc?.source?.graphicsId||'').toUpperCase();
 const trainerId=String(npc?.source?.trainerId||'').toUpperCase();
 const avatar=String(npc?.avatar||'').toLowerCase();
 const identity=[graphicsId,trainerId,avatar,npc?.occupation,npc?.name].join(' ');
 return /SWIMMER_F(?:_|\b)|SWIMMER_FEMALE|SWIMMER F|swimmer_f_/.test(identity.toUpperCase())?'f':'m';
}
function fireRedSwimmerIsInWater(npc){
 const mapName=String(npc?.currentMap||npc?.source?.map||'');
 const map=catalog?.worldMaps?.[mapName],layout=map?catalog?.worldLayouts?.[map.layout]:null;
 if(layout?.waterSet){
  const position=npc?.mapPosition?.map===mapName?npc.mapPosition:npc?.source?.map===mapName?npc.source:null;
  const x=Number(position?.x),y=Number(position?.y);
  if(Number.isInteger(x)&&Number.isInteger(y))return layout.waterSet.has(x+','+y);
 }
 const graphicsId=String(npc?.source?.graphicsId||'').toUpperCase();
 return /_WATER$/.test(graphicsId)||/_water\.png$/i.test(String(npc?.avatar||''));
}
function npcOverworldSprite(npc){
 const game=String(npc?.game||npc?.source?.game||'').toLowerCase();
 if(isFireRedSwimmer(npc)){
  const gender=fireRedSwimmerGender(npc),variant=fireRedSwimmerIsInWater(npc)?'water':'land';
  return 'assets/sprites/people/swimmer_'+gender+'_'+variant+'.png';
 }
 if(game.includes('emerald')){
  const key=String(npc?.source?.graphicsId||'').replace(/^OBJ_EVENT_GFX_/i,'').toUpperCase();
  if(key==='VAR_0'||key==='VAR_3'){
   const identity=(String(npc?.name||'')+' '+String(npc?.occupation||'')).toLowerCase();
   const isMay=/may|female|girl/.test(identity);
   const rivalFile=key==='VAR_3'?(isMay?'may':'brendan'):(isMay?'ruby_sapphire_may':'ruby_sapphire_brendan');
   return 'pokeemerald/graphics/object_events/pics/people/'+rivalFile+'/'+(key==='VAR_3'?'mach_bike.png':'walking.png');
  }
  const original=emeraldObjectSpritePath(key);if(original)return original;
 }
 return npcSprite(npc);
}
function customTrainerPortraitPath(npc){
 const graphicsKey=String(npc?.source?.graphicsId||'').replace(/^OBJ_EVENT_GFX_/i,'').toUpperCase();
 const occupation=String(npc?.occupation||'').toLowerCase();
 const name=String(npc?.name||'').split(' · ')[0].trim().toLowerCase();
 return graphicsKey==='NURSE'||/pokemon center nurse/.test(occupation)||name==='nurse'||name==='nurse joy'
  ?'assets/sprites/prodigies/nurse_joy.png':'';
}
const face = (npc, className='portrait') => {
 const customPortrait=customTrainerPortraitPath(npc);
 if(customPortrait&&['mini-portrait','npc-profile-portrait','people-mini-overworld-portrait'].includes(className)){
  const label=String(npc?.name||'Nurse Joy');
  return `<span class="${className} custom-trainer-portrait"><img src="${esc(customPortrait)}" alt="${esc(label)} trainer portrait" loading="lazy" /></span>`;
 }
 const avatar=npcOverworldSprite(npc),f=spriteFrame(avatar,npc)||[16,32,160,32],pose=npcSpritePose(npc,avatar);
 const emeraldSheet=String(npc?.game||npc?.source?.game||'').toLowerCase().includes('emerald')||avatar.startsWith('assets/sprites/emerald-people/')||avatar.startsWith('pokeemerald/');
 // The People inspector has a fixed portrait stage. Fit each source frame into it
 // using its real frame ratio (notably 32x32 FireRed bikers and small 16x16 NPCs).
 const miniFrame=className==='people-mini-overworld-portrait'
  ?`--portrait-frame-width:${Math.round(Math.min(112,208*f[0]/f[1]))}px;--portrait-frame-height:${Math.round(Math.min(208,112*f[1]/f[0]))}px;`
  :'';
 return `<span class="${className} sprite-portrait${emeraldSheet?' emerald-portrait':''}"><i class="sprite-frame" style="--sprite:url('${esc(avatar)}');--sheet-w:${f[2]/f[0]*100}%;${miniFrame}aspect-ratio:${f[0]}/${f[1]};--idle-frame:${pose.idlePosition};--sprite-flip:${pose.flip}"></i></span>`;
};
const speciesFor = name => catalog?.species.find(s => speciesKey(s.name) === speciesKey(name));
const pokemonSpriteMarkup = (sprite, name, className='pokemon-thumb') => sprite
 ? `<span class="${className} pokemon-sprite-frame" role="img" aria-label="${esc(name||'Pokémon')}"><img src="${esc(sprite)}" alt="" loading="lazy" onload="this.classList.toggle('is-spritesheet',this.naturalWidth>this.naturalHeight*1.35)" onerror="this.remove();this.parentNode.classList.add('is-missing')"></span>`
 : `<span class="team-orb">${esc(String(name||'?').slice(0,1))}</span>`;
const POKEAPI_SPRITE_ROOT = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon';

const HEARTGOLD_FOLLOWER_ROOT = 'hg-engine-HeartGold-Generations-Full-Version/data/graphics/overworlds/';
const HEARTGOLD_SHINY_FOLLOWER_CACHE = new Map();
function heartGoldFollowerKey(value){
 return String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/♀/g,'f').replace(/♂/g,'m').replace(/[^a-z0-9]/g,'');
}
function activeNpcFollowerIndex(npc){
 const raw=npc?.followingPokemonIndex,index=Number(raw);
 return raw===null||raw===undefined||raw===''||!Number.isInteger(index)?-1:index;
}
function npcPokemonNameAt(npc,index){
 const member=npc?.team?.[index];
 return typeof member==='string'?member:(member?.species||member?.name||npc?.source?.trainerParty?.[index]?.species||'');
}
function heartGoldFollowerFormKey(value){
 let key=String(value||'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
 key=key.replace(/^(alolan|alola)-?/,'alola').replace(/^(galarian|galar)-?/,'galar').replace(/^(hisuian|hisui)-?/,'hisui').replace(/^(paldean|paldea)-?/,'paldea');
 return key;
}
function heartGoldFollowerGender(npc,index,species,record,sourceRecord){
 if(record?.isFemale===true||record?.female===true||sourceRecord?.isFemale===true||sourceRecord?.female===true)return 'female';
 if(record?.isMale===true||record?.male===true||sourceRecord?.isMale===true||sourceRecord?.male===true)return 'male';
 const explicit=[record?.gender,record?.genderLabel,sourceRecord?.gender,sourceRecord?.genderLabel].find(value=>value!==undefined&&value!==null&&String(value).trim()!=='');
 const value=String(explicit||'').trim().toLowerCase();
 if(/^(female|f|♀)$/.test(value))return 'female';
 if(/^(male|m|♂)$/.test(value))return 'male';
 if(/genderless|no gender/.test(value))return 'genderless';
 const genderType=String(species?.genderType||'').toLowerCase();
 if(genderType==='female')return 'female';
 if(genderType==='male')return 'male';
 if(genderType==='genderless')return 'genderless';
 const malePercent=species?.malePercent;
 if(malePercent!==undefined&&malePercent!==null&&Number.isFinite(Number(malePercent))){
  const roll=(hash(String(npc?.id||npc?.name||'npc')+'|'+heartGoldFollowerKey(species?.name||npcPokemonNameAt(npc,index))+'|'+index+'|gender')%10000)/100;
  return roll<Number(malePercent)?'male':'female';
 }
 return 'male';
}
function heartGoldFollowerInfo(npc,index,memberName,recordOverride){
 const member=npc?.team?.[index],sourceRecord=npc?.source?.trainerParty?.[index]||{};
 const objectRecord=member&&typeof member==='object'?member:{};
 const record={...sourceRecord,...objectRecord,...(npc?.teamPokemon?.[index]||{}),...(recordOverride||{})};
 const rawName=String(memberName||npcPokemonNameAt(npc,index)||record.species||'');
 const prefix=rawName.match(/^(Alolan|Galarian|Hisuian|Paldean)\s+(.+)$/i);
 const baseName=prefix?prefix[2]:rawName;
 const key=heartGoldFollowerKey(baseName);
 const species=speciesFor(baseName)||speciesFor(rawName)||(catalog?.species||[]).find(item=>heartGoldFollowerKey(item.name)===key)||null;
 const gender=heartGoldFollowerGender(npc,index,species,record,sourceRecord);
 const shinyValue=record.shiny??sourceRecord.shiny??objectRecord.shiny;
 const shiny=shinyValue===true||shinyValue===1||String(shinyValue||'').toLowerCase()==='true';
 const mapping=window.PALLET_HEARTGOLD_FOLLOWER_SPRITES?.[key];
 const formValue=record.formIdentifier||record.formName||record.form||sourceRecord.formIdentifier||sourceRecord.form||prefix?.[1]||'';
 const formKey=heartGoldFollowerFormKey(formValue);
 const formGfx=Number(mapping?.forms?.[formKey]||0);
 let gfx=formGfx||Number(mapping?.gfx||0);
 if(gender==='female'&&!formGfx&&mapping?.femaleGfx)gfx=Number(mapping.femaleGfx);
 const isHeartGold=!!mapping&&gfx>0&&!(gfx===297&&key!=='bulbasaur');
 const dex=Number(species?.pokedex?.nationalDex||species?.nationalDex||species?.dex||0);
 const fallbackNormal=String(species?.sprite||'')||(dex>0?POKEAPI_SPRITE_ROOT+'/'+dex+'.png':'');
 const fallbackShiny=dex>0?POKEAPI_SPRITE_ROOT+'/shiny/'+dex+'.png':fallbackNormal;
 const src=isHeartGold?HEARTGOLD_FOLLOWER_ROOT+String(gfx).padStart(4,'0')+'.png':(shiny?fallbackShiny:fallbackNormal);
 const genderLabel=gender==='female'?'♀ Female':gender==='male'?'♂ Male':'Genderless';
 return {name:rawName,species,gender,genderLabel,shiny,gfx,isHeartGold,src,large:!!mapping?.large,noShadow:!!mapping?.noShadow};
}
function parseHeartGoldPalette(source){
 const lines=String(source||'').trim().split(/\r?\n/),count=Number(lines[2])||0;
 return lines[0]==='JASC-PAL'?lines.slice(3,3+count).map(line=>line.trim().split(/\s+/).map(Number).slice(0,3)): [];
}
function heartGoldShinyFollowerSprite(gfx){
 const key=String(gfx);
 if(HEARTGOLD_SHINY_FOLLOWER_CACHE.has(key))return HEARTGOLD_SHINY_FOLLOWER_CACHE.get(key);
 const task=(async()=>{
  try{
   const id=String(gfx).padStart(4,'0'),base=HEARTGOLD_FOLLOWER_ROOT+id;
   const imagePromise=new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=reject;image.src=base+'.png';});
   const palettePromise=Promise.all([
    fetch(base+'-tsure_poke0.pal').then(response=>{if(!response.ok)throw new Error('Normal palette unavailable');return response.text()}),
    fetch(base+'-tsure_poke1.pal').then(response=>{if(!response.ok)throw new Error('Shiny palette unavailable');return response.text()})
   ]);
   const [sourceImage,paletteText]=await Promise.all([imagePromise,palettePromise]);
   const normalPalette=parseHeartGoldPalette(paletteText[0]),shinyPalette=parseHeartGoldPalette(paletteText[1]);
   if(!normalPalette.length||!shinyPalette.length||shinyPalette.every(color=>color.every(channel=>channel===0)))return null;
   const canvas=document.createElement('canvas');
   canvas.width=sourceImage.naturalWidth;canvas.height=sourceImage.naturalHeight;
   const context=canvas.getContext('2d',{willReadFrequently:true});
   if(!context)return null;
   context.drawImage(sourceImage,0,0);
   const pixels=context.getImageData(0,0,canvas.width,canvas.height),data=pixels.data;
   const paletteLength=Math.min(normalPalette.length,shinyPalette.length);
   for(let offset=0;offset<data.length;offset+=4){
    if(data[offset+3]===0)continue;
    let bestIndex=-1,bestDistance=Infinity;
    for(let paletteIndex=0;paletteIndex<paletteLength;paletteIndex++){
     const color=normalPalette[paletteIndex];
     if(!color||color[0]>250&&color[1]<20&&color[2]>250)continue;
     const dr=data[offset]-color[0],dg=data[offset+1]-color[1],db=data[offset+2]-color[2];
     const distance=dr*dr+dg*dg+db*db;
     if(distance<bestDistance){bestDistance=distance;bestIndex=paletteIndex;}
    }
    if(bestIndex>=0&&bestDistance<2500){
     const color=shinyPalette[bestIndex];
     data[offset]=color[0];data[offset+1]=color[1];data[offset+2]=color[2];
    }
   }
   context.putImageData(pixels,0,0);
   return canvas.toDataURL('image/png');
  }catch(error){return null;}
 })();
 HEARTGOLD_SHINY_FOLLOWER_CACHE.set(key,task);
 return task;
}
function npcFollowerBehindTile(pos,direction,mapName){
 const offset={south:[0,-1],north:[0,1],west:[1,0],east:[-1,0]}[direction]||[0,-1];
 return {map:mapName,x:Math.max(0,Number(pos.x)+offset[0]),y:Math.max(0,Number(pos.y)+offset[1])};
}
function npcFollowerTile(npc,pos,mapName){
 const current={map:String(mapName),x:Number(pos.x),y:Number(pos.y)};
 let history=Array.isArray(npc.followerHistory)?npc.followerHistory:[];
 if(!history.length||history[0]?.map!==current.map){
  npc.followerHistory=[current,{...current}];
  npc.followerPosition=npcFollowerBehindTile(pos,npc.facingDirection||'south',current.map);
  return npc.followerPosition;
 }
 if(Number(history[0].x)!==current.x||Number(history[0].y)!==current.y){
  history=[current,...history].slice(0,3);
  npc.followerHistory=history;
  const previous=history[1]||current;
  npc.followerPosition={map:current.map,x:Number(previous.x),y:Number(previous.y)};
 }else if(npc.followerPosition?.map!==current.map){
  npc.followerPosition=npcFollowerBehindTile(pos,npc.facingDirection||'south',current.map);
 }
 return npc.followerPosition||npcFollowerBehindTile(pos,npc.facingDirection||'south',current.map);
}
function heartGoldFollowerFrame(npc){
 const facing=String(npc?.facingDirection||'south').toLowerCase();
 const base={north:0,south:2,west:4,east:6}[facing]??0;
 return Math.min(7,base+(npc?.isWalking?1:0));
}
function updateNpcFollowerSprite(npc,pos,mapName,container){
 const index=activeNpcFollowerIndex(npc);
 if(index<0)return;
 const followerPos=npcFollowerTile(npc,pos,mapName);
 const elements=container?[...container.querySelectorAll('.world-overworld-follower')]:[];
 const element=elements.find(item=>item.dataset.npcId===String(npc.id)&&item.dataset.map===String(mapName));
 if(!element)return;
 element.style.left=((followerPos.x+.5)*32)+'px';
 element.style.top=((followerPos.y+1)*32)+'px';
 element.style.zIndex=String(10+followerPos.y);
 element.style.setProperty('--follower-frame',String(heartGoldFollowerFrame(npc)));
}

function dexSpriteMarkup(sprite, name, dex, className='pokemon-catalog-sprite') {
 const number = Number(dex);
 const primaryFallback = Number.isFinite(number) && number > 0 ? POKEAPI_SPRITE_ROOT + '/' + number + '.png' : '';
 // Iron Moth's supplied decomp artwork is incorrect, so use its verified National Dex sprite.
 const source = number === 994 || !sprite ? primaryFallback : sprite;
 const fallbackSprites = Number.isFinite(number) && number > 0
  ? [primaryFallback, POKEAPI_SPRITE_ROOT + '/other/home/' + number + '.png'].filter(url => url && url !== source)
  : [];
 const onLoad = "this.classList.toggle('is-spritesheet',this.naturalWidth>this.naturalHeight*1.35)";
 const onError = "var list=[];try{list=JSON.parse(this.dataset.fallbacks||'[]')}catch(e){}var next=list.shift();this.dataset.fallbacks=JSON.stringify(list);if(next){this.src=next}else{this.remove();this.parentNode.classList.add('is-missing')}";
 if (!source) return '<span class="dex-sprite-frame is-missing" role="img" aria-label="' + esc(name || 'Pokémon') + ' sprite unavailable"></span>';
 return '<span class="dex-sprite-frame"><img class="' + esc(className) + '" src="' + esc(source) + '" data-fallbacks="' + esc(JSON.stringify(fallbackSprites)) + '" alt="' + esc(name || 'Pokémon') + '" loading="lazy" onload="' + onLoad + '" onerror="' + onError + '" /></span>';
}
const pokemonThumb = (name, className='pokemon-thumb') => {
 const species=speciesFor(name);
 return pokemonSpriteMarkup(species?.sprite,species?.name||name,className);
};
const esc = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const hash = value => [...String(value)].reduce((n,c)=>(n*31+c.charCodeAt(0))>>>0,7);
const choose = (list,seed) => list[Math.abs(seed)%list.length];
const seededNumber = (id,mod) => hash(id)%mod;
const apiPath = pathname => location.protocol==='file:' ? `http://127.0.0.1:4173${pathname}` : pathname;
const GEN3_NATURES = ['Hardy','Lonely','Brave','Adamant','Naughty','Bold','Docile','Relaxed','Impish','Lax','Timid','Hasty','Serious','Jolly','Naive','Modest','Mild','Quiet','Bashful','Rash','Calm','Gentle','Sassy','Careful','Quirky'];
const GEN3_NATURE_EFFECTS = {
  Lonely:['attack','defense'], Brave:['attack','speed'], Adamant:['attack','specialAttack'], Naughty:['attack','specialDefense'],
  Bold:['defense','attack'], Relaxed:['defense','speed'], Impish:['defense','specialAttack'], Lax:['defense','specialDefense'],
  Timid:['speed','attack'], Hasty:['speed','defense'], Jolly:['speed','specialAttack'], Naive:['speed','specialDefense'],
  Modest:['specialAttack','attack'], Mild:['specialAttack','defense'], Quiet:['specialAttack','speed'], Rash:['specialAttack','specialDefense'],
  Calm:['specialDefense','attack'], Gentle:['specialDefense','defense'], Sassy:['specialDefense','speed'], Careful:['specialDefense','specialAttack']
};
const GEN3_STAT_KEYS = ['hp','attack','defense','specialAttack','specialDefense','speed'];
const emptyGen3Values = () => ({hp:0,attack:0,defense:0,specialAttack:0,specialDefense:0,speed:0});
function speciesKey(value){return String(value||'').toLowerCase().replace(/♀/g,'f').replace(/♂/g,'m').replace(/[^a-z0-9]/g,'')}
function makeSimulatedPokemonData(ownerId,speciesName,index,level=5){
  const seed=`${ownerId}|${speciesName}|${index}|gen3`;
  const ivs={};
  for(const key of GEN3_STAT_KEYS)ivs[key]=hash(`${seed}|iv|${key}`)%32;
  const nature=GEN3_NATURES[hash(`${seed}|nature`)%GEN3_NATURES.length];
  return {species:speciesName,level:Number(level)||5,nature,personality:hash(`${seed}|personality`),ivs,evs:emptyGen3Values(),statSource:'Stable simulated Gen III companion data'};
}
function clonePokemonData(record){return record?{...record,ivs:{...emptyGen3Values(),...(record.ivs||{})},evs:{...emptyGen3Values(),...(record.evs||{})}}:null}
function teamPokemonDataFor(actor,team,levels,savedDetails=[],preserveSaved=false){
  const officialRows=window.PALLET_TRAINER_POKEMON?.[String(actor?.id)]||[];
  return (team||[]).map((name,index)=>{
    const level=Number(levels?.[index])||Number(officialRows[index]?.level)||5;
    const saved=savedDetails?.[index];
    if(preserveSaved&&saved&&speciesKey(saved.species)===speciesKey(name)){
      const generated=makeSimulatedPokemonData(actor?.id||actor?.name||'custom',name,index,level);
      const retained=clonePokemonData(saved);
      return {...generated,...retained,species:name,level:Number(saved.level)||level,nature:saved.nature||generated.nature,heldItem:saved.heldItem||(officialRows[index]&&speciesKey(officialRows[index].species)===speciesKey(name)?officialRows[index].heldItem||'':''),ivs:{...generated.ivs,...(saved.ivs||{})},evs:{...emptyGen3Values(),...(saved.evs||{})}};
    }
    const official=officialRows[index];
    if(official&&speciesKey(official.species)===speciesKey(name))return {...clonePokemonData(official),species:name,level:Number(official.level)||level};
    return makeSimulatedPokemonData(actor?.id||actor?.name||'custom',name,index,level);
  });
}
function natureEffectLabel(nature){
 const canonical=GEN3_NATURES.find(value=>value.toLowerCase()===String(nature||'').toLowerCase());
 const effect=GEN3_NATURE_EFFECTS[canonical];
 if(!effect)return '';
 const name=key=>({attack:'Atk',defense:'Def',speed:'Spe',specialAttack:'Sp. Atk',specialDefense:'Sp. Def'}[key]||key);
 return '(+'+name(effect[0])+', −'+name(effect[1])+')';
}
function pokemonAbilityFor(species,record){
 const saved=record?.ability??record?.abilityName;
 if(typeof saved==='string'&&saved.trim())return saved.trim();
 if(saved&&typeof saved==='object'){
  const label=saved.name||saved.label||saved.ability;
  if(label)return String(label);
 }
 const abilities=(species?.abilities||[]).filter(Boolean);
 const slot=Number(record?.abilitySlot??record?.abilityIndex??0);
 return Number.isInteger(slot)&&slot>=0&&slot<abilities.length?abilities[slot]||'Not listed':abilities[0]||'Not listed';
}
function calculateGen3Stats(species,level,record){
  const base=species?.baseStats||{},ivs={...emptyGen3Values(),...(record?.ivs||{})},evs={...emptyGen3Values(),...(record?.evs||{})};
  const nature=GEN3_NATURE_EFFECTS[record?.nature]||null;
  const stats={};
  for(const key of GEN3_STAT_KEYS){
    const b=Number(base[key]||0),iv=Math.max(0,Math.min(31,Number(ivs[key])||0)),ev=Math.max(0,Math.min(255,Number(evs[key])||0));
    const raw=Math.floor(((2*b+iv+Math.floor(ev/4))*level)/100);
    if(key==='hp')stats[key]=species?.name==='Shedinja'||species?.dex===292?1:raw+level+10;
    else {let multiplier=1;if(nature?.[0]===key)multiplier=1.1;else if(nature?.[1]===key)multiplier=0.9;stats[key]=Math.floor((raw+5)*multiplier)}
  }
  return stats;
}
function gen3ValueSummary(values){const labels={hp:'HP',attack:'Atk',defense:'Def',specialAttack:'SpA',specialDefense:'SpD',speed:'Spe'};return GEN3_STAT_KEYS.map(key=>`${labels[key]} ${Number(values?.[key])||0}`).join(' · ')}


const hoennBadges = ['Stone','Knuckle','Dynamo','Heat','Balance','Feather','Mind','Rain'];
const sinnohBadges = ['Coal','Forest','Cobble','Fen','Relic','Mine','Icicle','Beacon'];
const JOHTO_BADGE_SPRITES=Object.freeze({
 zephyr:'https://archives.bulbagarden.net/media/upload/3/3a/HGSS_Zephyr_Badge.png',
 hive:'https://archives.bulbagarden.net/media/upload/2/27/HGSS_Hive_Badge.png',
 plain:'https://archives.bulbagarden.net/media/upload/4/4c/HGSS_Plain_Badge.png',
 fog:'https://archives.bulbagarden.net/media/upload/8/8b/HGSS_Fog_Badge.png',
 storm:'https://archives.bulbagarden.net/media/upload/d/d6/HGSS_Storm_Badge.png',
 mineral:'https://archives.bulbagarden.net/media/upload/6/6b/HGSS_Mineral_Badge.png',
 glacier:'https://archives.bulbagarden.net/media/upload/2/20/HGSS_Glacier_Badge.png',
 rising:'https://archives.bulbagarden.net/media/upload/6/69/HGSS_Rising_Badge.png'
});
window.PALLET_JOHTO_BADGE_SPRITES=JOHTO_BADGE_SPRITES;
const FRONTIER_SYMBOLS=[
 {name:'Tower Symbol',key:'tower',icon:'♜',facility:'Battle Tower'},
 {name:'Dome Symbol',key:'dome',icon:'⬡',facility:'Battle Dome'},
 {name:'Factory Symbol',key:'factory',icon:'⚙',facility:'Battle Factory'},
 {name:'Arena Symbol',key:'arena',icon:'✦',facility:'Battle Arena'},
 {name:'Palace Symbol',key:'palace',icon:'♛',facility:'Battle Palace'},
 {name:'Pike Symbol',key:'pike',icon:'☷',facility:'Battle Pike'},
 {name:'Pyramid Symbol',key:'pyramid',icon:'▲',facility:'Battle Pyramid'}
];
const OTHER_REGION_GYM_BADGES=(window.PALLET_LEAGUE_DIRECTORY?.gymLeaders||[]).filter(entry=>!['Kanto','Hoenn'].includes(entry.region));
const ALL_AWARD_NAMES=[...new Set([...badges,...hoennBadges,...FRONTIER_SYMBOLS.map(item=>item.name),...OTHER_REGION_GYM_BADGES.map(entry=>entry.badge)].filter(Boolean))];
function normalizeAwardName(value){
 const candidate=value&&typeof value==='object'?(value.name??value.id??value.key??value.label??''):value;
 return String(candidate||'').toLowerCase()
  .replace(/\b(?:kanto|hoenn|battle|frontier|gym|badge|symbol)\b/gi,'')
  .replace(/[^a-z0-9]/g,'');
}

function awardValues(values){
 if(Array.isArray(values))return values.flatMap(awardValues);
 if(values instanceof Set)return [...values].flatMap(awardValues);
 if(typeof values==='string')return values.split(/[,;\n|]+/).map(value=>value.trim()).filter(Boolean);
 if(values&&typeof values==='object'){
  const named=values.name??values.id??values.key??values.label;
  if(named!==undefined&&named!==null&&named!=='')return [named];
  return Object.entries(values).filter(([,earned])=>earned===true||(typeof earned==='number'&&earned>0)).map(([name])=>name);
 }
 return values==null?[]:[values];
}

function resolveBadgeSelection(value){
 const raw=String(value||'').trim();if(!raw)return '';
 const key=normalizeAwardName(raw);
 const exact=ALL_AWARD_NAMES.find(name=>normalizeAwardName(name)===key);
 if(exact)return exact;
 const frontier=FRONTIER_SYMBOLS.find(symbol=>[symbol.name,'Battle '+symbol.name,'Battle Frontier '+symbol.name,symbol.key].some(alias=>normalizeAwardName(alias)===key));
 return frontier?.name||raw;
}
const HOENN_TOWNS = ['Littleroot Town','Oldale Town','Petalburg City','Rustboro City','Dewford Town','Slateport City','Mauville City','Verdanturf Town','Fallarbor Town','Lavaridge Town','Fortree City','Lilycove City','Mossdeep City','Sootopolis City','Pacifidlog Town','Ever Grande City','Battle Frontier'];
const HOENN_MAP_PINS = [
 {name:'Littleroot Town',mapName:'LittlerootTown',x:4,y:11},{name:'Oldale Town',mapName:'OldaleTown',x:4,y:9},
 {name:'Petalburg City',mapName:'PetalburgCity',x:1,y:9},{name:'Rustboro City',mapName:'RustboroCity',x:0,y:5,w:1,h:2},
 {name:'Dewford Town',mapName:'DewfordTown',x:2,y:14},{name:'Slateport City',mapName:'SlateportCity',x:8,y:10,w:1,h:2},
 {name:'Mauville City',mapName:'MauvilleCity',x:8,y:6,w:2,h:1},{name:'Verdanturf Town',mapName:'VerdanturfTown',x:4,y:6},
 {name:'Fallarbor Town',mapName:'FallarborTown',x:3,y:0},{name:'Lavaridge Town',mapName:'LavaridgeTown',x:5,y:3},
 {name:'Fortree City',mapName:'FortreeCity',x:12,y:0},{name:'Lilycove City',mapName:'LilycoveCity',x:18,y:3,w:2,h:1},
 {name:'Mossdeep City',mapName:'MossdeepCity',x:24,y:5,w:2,h:1},{name:'Sootopolis City',mapName:'SootopolisCity',x:21,y:7},
 {name:'Pacifidlog Town',mapName:'PacifidlogTown',x:17,y:10},{name:'Ever Grande City',mapName:'EverGrandeCity',x:27,y:8,w:1,h:2},
 {name:'Battle Frontier',mapName:'BattleFrontier_OutsideWest',x:22,y:12},
];

const EVENT_ISLAND_REGIONS={faraway:{name:'Faraway Island',district:'Faraway Island',mapName:'FarawayIsland_Entrance',caption:'FARAWAY ISLAND · EVENT REGION'},southern:{name:'Southern Island',district:'Southern Island',mapName:'SouthernIsland_Exterior',caption:'SOUTHERN ISLAND · EON TICKET EVENT'},birth:{name:'Birth Island',district:'Birth Island',mapName:'BirthIsland_Exterior',caption:'BIRTH ISLAND · EVENT REGION'},navel:{name:'Navel Rock',district:'Navel Rock',mapName:'NavelRock_Exterior',caption:'NAVEL ROCK · EVENT REGION'}};
function eventIslandRegionForPlace(place){
 const id=normalizeHoennMapKey(place?.id||''),district=String(place?.district||place?.name||'');
 return Object.keys(EVENT_ISLAND_REGIONS).find(key=>normalizeHoennMapKey(EVENT_ISLAND_REGIONS[key].mapName)===id||id.startsWith(normalizeHoennMapKey(EVENT_ISLAND_REGIONS[key].district))||EVENT_ISLAND_REGIONS[key].district===district)||'';
}
function renderEventIslandRegionalMap(region){
 const item=EVENT_ISLAND_REGIONS[region];if(!item)return '';
 const mapId=item.mapName;
 return `<div class="event-island-regional-map"><div class="event-region-map-viewport"><div class="hoenn-stage event-region-stage biome-route" data-hoenn-map="${esc(mapId)}">
  <canvas class="hoenn-map-canvas" data-hoenn-map="${esc(mapId)}" aria-label="${esc(item.name)} original Emerald overworld tiles"></canvas><div class="hoenn-map-object-layer" aria-hidden="true"></div>
 </div></div><div class="event-region-map-info"><div><small>ORIGINAL POKÉMON EMERALD OVERWORLD</small><strong>${esc(item.name)}</strong><span class="hoenn-map-dimensions">Loading original map tiles…</span></div>
 <button class="btn btn-dark btn-sm" data-action="select-hoenn-map" data-hoenn-map="${esc(mapId)}">Explore overworld ↗</button></div></div>`;
}
const canonicalActorById = catalog => new Map((catalog.fireRedActors?.actors || []).map(actor => [String(actor.id), actor]));
function profileTrainerId(id){return `FRNPC-${hash(String(id||'custom')).toString(36).toUpperCase().padStart(7,'0')}`;}
function initialNpcMoney(actor){
 const name=String(actor?.name||'').split(' · ')[0].toLowerCase(),role=String(actor?.occupation||'').toLowerCase(),seed=hash(`${actor?.id||name}|wallet`);
 let min=350,max=7800;
 if(/champion|elite four/.test(role)||['lance','lorelei','bruno','agatha','blue'].includes(name)){min=75000;max=180000;}
 else if(/gym leader/.test(role)||['brock','misty','lt. surge','erika','koga','sabrina','blaine','giovanni'].includes(name)){min=28000;max=64000;}
 else if(/trainer|rocket|rival|leader|black belt|cooltrainer|cool trainer|psychic|bird keeper|bug catcher|biker|hiker|fisher|sailor/.test(role)){min=1200;max=18500;}
 else if(/nurse|clerk|shop|merchant|worker|scientist|research|officer|ranger|engineer/.test(role)){min=1800;max=14500;}
 return min+(seed%(max-min+1));
}
function officialTrainerRows(actor){return window.PALLET_TRAINER_POKEMON?.[String(actor?.id)]||[];}
function isBattleTrainerProfile(actor,source=actor?.source,rows=officialTrainerRows(actor)){
 const name=String(actor?.name||'').split(' · ')[0].trim().toLowerCase(),role=String(actor?.occupation||''),game=String(actor?.game||source?.game||'').toLowerCase();
 if(game.includes('emerald')&&/prof(?:essor)?\.?\s*birch/.test(name)&&!actor?.teamUserEdited)return false;
 if(rows?.length||actor?.team?.length||source?.trainerType==='TRAINER_TYPE_NORMAL')return true;
 if(name==='celio'||/trainer tower guide/i.test(role))return false;
 return !!(actor?.isTrainer||/gym leader|elite four|champion|rival|black belt|bug catcher|bird keeper|psychic|cooltrainer|cool trainer|team rocket|rocket grunt|team aqua|team magma|channeler|camper|picnicker|biker|sailor|hiker|fisherman|tuber|juggler|gamer|gentleman|beauty|scientist|pok[eé] ?maniac|ruin maniac|dragon tamer|pokemon ranger|pkmn ranger|aroma lady|crush girl|crush kin|swimmer|burglar|kindler|cue ball|\btrainer\b/i.test(role)||['brock','misty','lt. surge','erika','koga','sabrina','blaine','giovanni','lorelei','bruno','agatha','lance','blue','roxanne','brawly','wattson','flannery','norman','winona','tate','liza','juan','sidney','phoebe','glacia','drake','wallace','steven','archie','maxie','wally'].includes(name)||/TRAINER_(?:LEADER|ELITE_FOUR|CHAMPION)/.test(source?.trainerId||''));
}
function isExplicitNonBattleNpc(actor){
 const name=String(actor?.name||'').split(' · ')[0].trim().toLowerCase(),role=String(actor?.occupation||'');
 return name==='celio'||/trainer tower guide/i.test(role);
}
function canonicalActorProfile(actor){
 const source={...(actor.source||{})},rows=officialTrainerRows(actor);
 const actorName=String(actor?.name||'').split(' · ')[0].trim().toLowerCase();
 const elitePartySeed=/elite four/i.test(actor?.occupation||'')?(namedCast.find(row=>String(row[0]).toLowerCase()===actorName)?.[4]||[]):[];
 const seededEliteParty=!rows.length&&!(actor.team||[]).length&&elitePartySeed.length>0;
 const team=rows.length?rows.map(row=>row.species):[...((actor.team||[]).length?actor.team:elitePartySeed)];
 const teamLevels=rows.length?rows.map(row=>Number(row.level)||5):team.map((_,index)=>Number(actor.teamLevels?.[index])||5);
 const teamMoves=team.map((name,index)=>rows[index]?.moves?.length?[...rows[index].moves]:(actor.teamMoves?.[index]?.length?[...actor.teamMoves[index]]:defaultMovesForSpecies(name,teamLevels[index]||5)));
 if(rows.length){source.trainerParty=rows.map((row,index)=>({...row,moves:teamMoves[index]||[],heldItem:row.heldItem||''}));if(rows[0].trainerId)source.trainerId=rows[0].trainerId;if(rows[0].trainerName)source.trainerName=rows[0].trainerName;}
 const person={...actor,source,isTrainer:isBattleTrainerProfile(actor,source,rows),trainerId:profileTrainerId(actor.id),money:initialNpcMoney(actor),pcPokemon:[],currentMap:source.map||'',mapPosition:null,team,teamLevels,teamMoves,teamSource:rows.length?'Original FireRed trainer party':seededEliteParty?'Kanto Elite Four roster':'',teamNote:rows.length?'Original FireRed trainer party, levels, held items, nature and individual values.':seededEliteParty?'Starter roster assigned to this Elite Four profile; edit the party to customize it.':'',badges:awardValues(actor.badges||[]),badgesEdited:false,facingDirection:fireRedInitialFacing({source},'south'),isWalking:false,items:[...(actor.items||[])],traits:[...(actor.traits||[])],memories:[...(actor.memories||[])],stats:{...(actor.stats||{})}};
 person.badges=initialActorBadges(person);
 const isProfessorOak=String(person.name||'').split(' · ')[0].trim().toLowerCase()==='professor oak';
 person.trainerFrontPic=(person.isTrainer||isProfessorOak)?trainerBattlePic(person):'';
 person.teamPokemon=teamPokemonDataFor(person,team,teamLevels,[],false);
 return person;
}
function actorHasMove(actor, moveName) {
  const target = String(moveName || '').trim().toLowerCase();
  const teamMoves = (actor.teamMoves || []).flat(Infinity);
  const sourceMoves = (actor.source?.trainerParty || []).flatMap(mon => mon.moves || []);
  return [...teamMoves, ...sourceMoves].some(move => String(move).trim().toLowerCase() === target);
}
const FIRE_RED_DIRECTION = {UP:'north',DOWN:'south',LEFT:'west',RIGHT:'east'};
function fireRedInitialFacing(npc, fallback='south') {
  const movement = String(npc?.source?.movementType || '').toUpperCase().replace(/^MOVEMENT_TYPE_/, '');
  const firstDirection = movement.match(/(?:^|_)(UP|DOWN|LEFT|RIGHT)(?:_|$)/)?.[1];
  return FIRE_RED_DIRECTION[firstDirection] || fallback || 'south';
}
function fireRedMovementPolicy(npc) {
  const movement = String(npc?.source?.movementType || 'MOVEMENT_TYPE_WANDER_AROUND').toUpperCase().replace(/^MOVEMENT_TYPE_/, '');
  if (isFireRedSwimmer(npc) && (movement === 'LOOK_AROUND' || movement.startsWith('FACE_') || movement.startsWith('ROTATE_') || movement === 'NONE')) return {type:'WANDER_AROUND',directions:['north','east','south','west']};
  const directions = (text) => (String(text || '').match(/UP|DOWN|LEFT|RIGHT/g) || []).map(dir => FIRE_RED_DIRECTION[dir]).filter(Boolean);
  if (movement === 'LOOK_AROUND') return {type:movement, directions:[], lookAround:true};
  if (movement.startsWith('ROTATE_')) return {type:movement,directions:[],lookAround:true,rotate:true};
  if (movement.startsWith('FACE_')) return {type:movement,directions:[],lookAround:directions(movement.slice(5)).length>1,faceDirections:directions(movement.slice(5))};
  if (movement === 'NONE' || movement === 'PLAYER' || movement.startsWith('COPY_PLAYER') || movement === 'BURIED' || movement === 'INVISIBLE' || movement === 'TREE_DISGUISE' || movement === 'MOUNTAIN_DISGUISE' || movement === 'BERRY_TREE_GROWTH' || movement.startsWith('RAISE_HAND_')) return {type:movement,directions:[],stationary:true};
  if (movement.startsWith('WALK_IN_PLACE_') || movement.startsWith('JOG_IN_PLACE_')) return {type:movement,directions:[],inPlace:true};
  if (movement.startsWith('WALK_SEQUENCE_')) return {type:movement,directions:directions(movement.slice('WALK_SEQUENCE_'.length)),sequence:true};
  if (movement === 'WANDER_UP_AND_DOWN' || movement === 'WANDER_DOWN_AND_UP' || movement === 'WALK_UP_AND_DOWN' || movement === 'WALK_DOWN_AND_UP') return {type:movement,directions:movement.includes('DOWN_AND_UP') ? ['south','north'] : ['north','south'],sequence:movement.startsWith('WALK_')};
  if (movement === 'WANDER_LEFT_AND_RIGHT' || movement === 'WANDER_RIGHT_AND_LEFT' || movement === 'WALK_LEFT_AND_RIGHT' || movement === 'WALK_RIGHT_AND_LEFT') return {type:movement,directions:movement.includes('RIGHT_AND_LEFT') ? ['east','west'] : ['west','east'],sequence:movement.startsWith('WALK_')};
  if (movement.startsWith('WANDER_') || movement === 'WANDER_AROUND' || movement === 'WANDER_AROUND_SLOWER') return {type:movement,directions:['north','east','south','west'],slower:movement.includes('SLOWER')};
  return {type:movement,directions:['north','east','south','west']};
}
function initialActorBadges(actor) {
  const earned = awardSet(actor.badges || []);
  const personName=String(actor.name||'').split(' · ')[0].trim().toLowerCase();
  const source=actor.source||{};
  const gymBadgeByName={
    'brock':'Boulder','misty':'Cascade','lt. surge':'Thunder','erika':'Rainbow',
    'koga':'Soul','sabrina':'Marsh','blaine':'Volcano','giovanni':'Earth'
  };
  const gymBadge=gymBadgeByName[personName];
  if(gymBadge)earned.add(normalizeAwardName(gymBadge));
  const isEliteOrChampion=/elite four|champion/i.test(actor.occupation||'') ||
    ['lorelei','bruno','agatha','lance'].includes(personName) ||
    personName==='blue' || /TRAINER_CHAMPION/.test(source.trainerId||'');
  // In this post-game living-world setup the Elite Four and Champion are treated
  // as fully credentialed Kanto master trainers. Lance receives all eight too.
  if(isEliteOrChampion)badges.forEach(b=>earned.add(normalizeAwardName(b)));
  // Preserve the FireRed Surf gate for the original Elite Four swimmer.
  if(/elite four/i.test(actor.occupation||'') && actorHasMove(actor,'Surf'))earned.add(normalizeAwardName('Soul'));
  const earnedFrontier=FRONTIER_SYMBOLS.filter(symbol=>{
    const base=symbol.name.replace(/ Symbol$/,'');
    const aliases=[symbol.name,base,'Battle '+symbol.name,'Battle '+base,'Battle Frontier '+symbol.name,'Battle Frontier '+base,symbol.key,symbol.facility,symbol.facility+' Symbol'];
    return aliases.some(alias=>earned.has(normalizeAwardName(alias)));
  }).map(symbol=>symbol.name);
  return [...badges.filter(b=>earned.has(normalizeAwardName(b))),...hoennBadges.filter(b=>earned.has(normalizeAwardName(b))),...OTHER_REGION_GYM_BADGES.filter(entry=>earned.has(normalizeAwardName(entry.badge))).map(entry=>entry.badge),...earnedFrontier];
}
function enforceNpcPartyLimit(npc){
 const team=Array.isArray(npc.team)?npc.team:[];
 if(team.length<=6)return npc;
 const pc=Array.isArray(npc.pcPokemon)?[...npc.pcPokemon]:[];
 const known=new Set(pc.map(record=>speciesKey(record.species||record.name)));
 team.slice(6).forEach((species,extraIndex)=>{
  const key=speciesKey(species);if(known.has(key))return;
  const originalIndex=extraIndex+6,record=npc.teamPokemon?.[originalIndex],level=Number(npc.teamLevels?.[originalIndex])||Number(record?.level)||5;
  pc.push(record?{...clonePokemonData(record),species,level}:{...makeSimulatedPokemonData((npc.id||'npc')+'-pc',species,pc.length,level),species,level,heldItem:'',moves:defaultMovesForSpecies(species,level)});
  known.add(key);
 });
 npc.pcPokemon=pc;npc.team=team.slice(0,6);npc.teamLevels=(npc.teamLevels||[]).slice(0,6);npc.teamMoves=(npc.teamMoves||[]).slice(0,6);npc.teamPokemon=(npc.teamPokemon||[]).slice(0,6);
 if(Array.isArray(npc.source?.trainerParty)&&npc.source.trainerParty.length>6)npc.source.trainerParty=npc.source.trainerParty.slice(0,6);
 return npc;
}
function hydrateSavedNpc(n, canonicalById) {
 const rawCanonical=canonicalById.get(String(n.id));
 if(!rawCanonical){
  const team=[...(n.team||[])],teamLevels=team.map((_,i)=>Number(n.teamLevels?.[i])||5),teamMoves=team.map((name,i)=>n.teamMoves?.[i]?.length?[...n.teamMoves[i]]:defaultMovesForSpecies(name,teamLevels[i])),source={...(n.source||{})};
  const hydrated={...n,trainerId:n.trainerId||profileTrainerId(n.id),money:Number.isFinite(Number(n.money))?Math.max(0,Math.floor(Number(n.money))):initialNpcMoney(n),pcPokemon:Array.isArray(n.pcPokemon)?n.pcPokemon:[],team,teamLevels,teamMoves,source,isTrainer:isBattleTrainerProfile(n,source,[])||!!n.isTrainer,facingDirection:fireRedInitialFacing({source},n.facingDirection||'south'),isWalking:false};
  hydrated.teamPokemon=teamPokemonDataFor(hydrated,team,teamLevels,n.teamPokemon,true);
  return enforceNpcPartyLimit(hydrated);
 }
 const canonical=canonicalActorProfile(rawCanonical),savedTeam=Array.isArray(n.team)?n.team:[];
 const sameAsCanonical=savedTeam.length===canonical.team.length&&savedTeam.every((name,i)=>speciesKey(name)===speciesKey(canonical.team[i]));
 const keepSaved=n.teamUserEdited===true||(savedTeam.length>0&&!sameAsCanonical);
 const team=keepSaved?savedTeam:canonical.team;
 const source={...canonical.source,...(n.source||{})};
 if(!source.trainerId&&canonical.source.trainerId)source.trainerId=canonical.source.trainerId;
 if(!source.trainerName&&canonical.source.trainerName)source.trainerName=canonical.source.trainerName;
 const canonicalParty=canonical.source.trainerParty||[],savedParty=Array.isArray(source.trainerParty)?source.trainerParty:[];
 if(canonicalParty.length){
  // Keep saved row edits where present, but backfill canonical FireRed metadata
  // (especially held items) omitted by older saves.
  source.trainerParty=canonicalParty.map((row,index)=>{const saved=savedParty[index]||{};return {...row,...saved,trainerId:saved.trainerId||row.trainerId,heldItem:saved.heldItem||row.heldItem||'',moves:Array.isArray(saved.moves)&&saved.moves.length?saved.moves:[...(row.moves||[])]};});
 }
 const teamLevels=team.map((_,i)=>Number((keepSaved?n.teamLevels?.[i]:canonical.teamLevels?.[i])||canonical.teamLevels?.[i])||5);
 const rawMoves=keepSaved?(n.teamMoves||[]):canonical.teamMoves;
 const teamMoves=team.map((name,i)=>rawMoves[i]?.length?[...rawMoves[i]]:defaultMovesForSpecies(name,teamLevels[i]));
 const canonicalBadges=canonical.badges||initialActorBadges(canonical),savedBadges=Array.isArray(n.badges)?n.badges:canonicalBadges;
 const mergedBadges=n.badgesEdited?[...savedBadges]:[...new Set([...canonicalBadges,...savedBadges])];
 const nonBattle=isExplicitNonBattleNpc(canonical);
 const hydratedTrainer=canonical.isTrainer||(!nonBattle&&(isBattleTrainerProfile({...canonical,...n,source},source,officialTrainerRows(rawCanonical))||!!n.isTrainer));
 const result={...canonical,...n,source,trainerId:n.trainerId||canonical.trainerId||profileTrainerId(n.id),money:Number.isFinite(Number(n.money))?Math.max(0,Math.floor(Number(n.money))):canonical.money,pcPokemon:Array.isArray(n.pcPokemon)?n.pcPokemon:[],isTrainer:hydratedTrainer,trainerFrontPic:canonical.trainerFrontPic||(hydratedTrainer?trainerBattlePic({...canonical,...n,source,isTrainer:hydratedTrainer}):''),team:[...team],teamLevels,teamMoves,badges:mergedBadges,isWalking:false,teamSource:n.teamSource||canonical.teamSource||'',teamNote:n.teamNote||canonical.teamNote||'',currentMap:n.currentMap||source.map||'',mapPosition:n.mapPosition||null,facingDirection:fireRedInitialFacing({source},n.facingDirection||'south')};
 result.teamPokemon=teamPokemonDataFor(result,result.team,result.teamLevels,n.teamPokemon,keepSaved);
 // Preserve trainer-party metadata added after the canonical game data was loaded.
 // Canonical party species, levels, moves, IVs and EVs remain authoritative unless the
 // player edited the party; shiny state and HeartGold ribbon flags survive world reloads.
 if(!keepSaved&&Array.isArray(n.teamPokemon)){
  const metadataFields=['shiny','gender','genderLabel'];
  const ribbonFields=['sinnohRibbons','ribbonFlags','sinnohRibbons2'];
  result.teamPokemon=result.teamPokemon.map((current,index)=>{
   const saved=n.teamPokemon[index];
   if(!saved||speciesKey(saved.species)!==speciesKey(result.team[index]||''))return current;
   const retained={...current};
   for(const key of [...metadataFields,'heldItem'])if(saved[key]!==undefined)retained[key]=saved[key];
   for(const key of ribbonFields)if(saved[key]!==undefined){
    const original=Number(retained[key]||0)>>>0,added=Number(saved[key]||0)>>>0;
    retained[key]=(original|added)>>>0;
   }
   return retained;
  });
 }
 return enforceNpcPartyLimit(result);
}
function resolveEmeraldTrainerFront(actor){
 const name=String(actor?.name||'').split(' · ')[0].trim().toLowerCase();
 const named={roxanne:'leader_roxanne.png',brawly:'leader_brawly.png',wattson:'leader_wattson.png',flannery:'leader_flannery.png',norman:'leader_norman.png',winona:'leader_winona.png',tate:'leader_tate_and_liza.png',liza:'leader_tate_and_liza.png',juan:'leader_juan.png',sidney:'elite_four_sidney.png',phoebe:'elite_four_phoebe.png',glacia:'elite_four_glacia.png',drake:'elite_four_drake.png',wallace:'champion_wallace.png',steven:'steven.png',archie:'aqua_leader_archie.png',maxie:'magma_leader_maxie.png',lucy:'pike_queen_lucy.png',spenser:'palace_maven_spenser.png',brandon:'pyramid_king_brandon.png',wally:'wally.png',may:'may.png'};
 if(/prof(?:essor)?\.?\s*birch/.test(name))return 'assets/sprites/emerald-trainers/birch_speech.svg';
 if(name==='brendan')return 'pokeemerald/graphics/trainers/front_pics/brendan_rs.png';
 return named[name]?'assets/sprites/emerald-trainers/'+named[name]:'';
}
function canonicalEmeraldActorProfile(actor){
 const source={...(actor.source||{})},team=[...(actor.team||[])];
 const teamLevels=team.map((_,i)=>Number(actor.teamLevels?.[i])||5);
 const teamMoves=team.map((name,i)=>actor.teamMoves?.[i]?.length?[...actor.teamMoves[i]]:defaultMovesForSpecies(name,teamLevels[i]));
 const shortName=String(actor.name||'').split(' · ')[0].trim().toLowerCase(),role=String(actor.occupation||'');
 const nonBattle=/prof(?:essor)?\.?\s*birch|mom|mr\.?\s*briney|nurse|clerk|aide|scott|devon employee/i.test(shortName+' '+role);
 const isTrainer=!nonBattle&&(source.trainerType==='TRAINER_TYPE_NORMAL'||/gym leader|elite four|champion|rival|cooltrainer|cool trainer|pokémon trainer|pokemon trainer|team aqua|team magma/i.test(role)||Boolean(actor.isTrainer));
 const npc={...actor,game:'emerald',region:'Hoenn',source,homeRegion:'hoenn',workRegion:'hoenn',currentRegion:'hoenn',
  trainerId:actor.trainerId||('EMNPC-'+hash(String(actor.id)).toString(36).toUpperCase().padStart(7,'0')),
  money:Number.isFinite(Number(actor.money))?Math.max(0,Math.floor(Number(actor.money))):initialNpcMoney(actor),
  isTrainer,team,teamLevels,teamMoves,pcPokemon:Array.isArray(actor.pcPokemon)?actor.pcPokemon:[],
  teamSource:team.length?'Original Pokémon Emerald party':'',teamNote:team.length?'Hoenn party data linked from pret/pokeemerald.':'',
  badges:[...(actor.badges||[])],badgesEdited:false,items:[...(actor.items||[])],traits:[...(actor.traits||[])],
  memories:[...(actor.memories||[])],stats:{energy:70,mood:70,social:65,skill:55,...(actor.stats||{})},
  currentMap:actor.currentMap||source.map||'',mapPosition:null,isWalking:false,facingDirection:fireRedInitialFacing({source},'south')};
 npc.teamPokemon=teamPokemonDataFor(npc,team,teamLevels,actor.teamPokemon||[],false);
 const hoennGymBadgeByName={roxanne:'Stone',brawly:'Knuckle',wattson:'Dynamo',flannery:'Heat',norman:'Balance',winona:'Feather',tate:'Mind',liza:'Mind',juan:'Rain'};
 const earnedGymBadge=hoennGymBadgeByName[shortName];
 if(earnedGymBadge&&!npc.badges.some(value=>normalizeAwardName(value)===normalizeAwardName(earnedGymBadge)))npc.badges.push(earnedGymBadge);
 if(/elite four|champion/i.test(role)||['sidney','phoebe','glacia','drake','wallace','steven'].includes(shortName))npc.badges=[...new Set([...npc.badges,...hoennBadges])];
 npc.trainerFrontPic=(isTrainer||/prof(?:essor)?\.?\s*birch/.test(shortName))?(resolveEmeraldTrainerFront(npc)||('pokeemerald/graphics/trainers/front_pics/'+emeraldTrainerBattlePic(npc))):'';
 if(shortName==='steven stone')applyStevenChampionRecord(npc);
 return npc;
}

function applyStevenChampionRecord(npc){
 npc.badges=[...new Set([...(npc.badges||[]),...hoennBadges])];npc.isTrainer=true;
 npc.trainerRecord={...(npc.trainerRecord||{}),championships:1};
 const i=(npc.team||[]).findIndex(name=>speciesKey(name)==='metagross');
 if(i>=0){npc.teamPokemon=npc.teamPokemon||[];const p=npc.teamPokemon[i]||makeSimulatedPokemonData(npc.id,'Metagross',i,npc.teamLevels?.[i]||78);npc.teamPokemon[i]={...p,species:'Metagross',shiny:true,heldItem:'Metagrossite',ribbonFlags:((Number(p.ribbonFlags||0)>>>0)|(1<<20))>>>0};}
 return npc;
}
function hoennActorIdentity(actor){return String(actor?.name||'').split(' · ')[0].trim().toLowerCase().replace(/[’']/g,'').replace(/\s+/g,' ');}
function isMergeableHoennIdentity(name){return new Set(['prof. birch','mom','rival mom','rival sibling','wally','wallys mom','wallys dad','norman','mr stone','briney','capt stern','scott','archie','maxie','wattson','steven stone','wallace','gabby battle6','ty battle6','tate & liza']).has(name);}
function mergeHoennRepeatedActors(actors){
 const input=actors||[],groups=new Map();
 for(const actor of input){const identity=hoennActorIdentity(actor),avatar=String(actor.avatar||'');if(!identity||!avatar||!isMergeableHoennIdentity(identity))continue;const key=identity+'|'+avatar;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(actor);}
 const mergedIds=new Set(),merged=[];
 for(const group of groups.values()){
  if(group.length<2)continue;
  const identity=hoennActorIdentity(group[0]),score=a=>(a.teamLevels||[]).reduce((n,v)=>n+(Number(v)||0),0);
  const primary=group.find(a=>identity==='prof. birch'&&a.source?.map==='LittlerootTown')||[...group].sort((a,b)=>score(b)-score(a))[0];
  const teamActor=[...group].sort((a,b)=>score(b)-score(a))[0];
  const events=group.map(a=>({actorId:a.id,name:a.name,occupation:a.occupation,map:a.source?.map||'',mapId:a.source?.mapId||'',localId:a.source?.localId||'',graphicsId:a.source?.graphicsId||'',x:a.source?.x,y:a.source?.y,elevation:a.source?.elevation,movementType:a.source?.movementType||'',movementRangeX:a.source?.movementRangeX,movementRangeY:a.source?.movementRangeY,trainerType:a.source?.trainerType||'',trainerId:a.source?.trainerId||'',trainerParty:a.source?.trainerParty||[],script:a.source?.script||'',flag:a.source?.flag||'',team:a.team||[],teamLevels:a.teamLevels||[],memories:a.memories||[]}));
  const mergedActor={...primary,id:primary.id,name:identity==='prof. birch'?'Professor Birch':primary.name.replace(/ · .*$/,''),team:[...(teamActor.team||[])],teamLevels:[...(teamActor.teamLevels||[])],teamMoves:(teamActor.teamMoves||[]).map(m=>[...(m||[])]),memories:[...new Set(group.flatMap(a=>a.memories||[]))],source:{...(primary.source||{}),events,eventCount:events.length,eventIds:events.map(e=>e.actorId)}};
  if(identity==='prof. birch')mergedActor.trainerFrontPic='assets/sprites/emerald-trainers/birch_speech.svg';
  if(identity==='steven stone')applyStevenChampionRecord(mergedActor);
  group.forEach(a=>mergedIds.add(String(a.id)));merged.push(mergedActor);
 }
 if(!merged.length)return input;
 const first=input.findIndex(a=>mergedIds.has(String(a.id))),rest=input.filter(a=>!mergedIds.has(String(a.id)));
 rest.splice(Math.max(0,Math.min(first,rest.length)),0,...merged);return rest;
}
function isHoennRivalEventActor(actor){
 const source=actor?.source||{},graphics=String(source.graphicsId||'').toUpperCase();
 const identity=[actor?.id,actor?.name,actor?.occupation,source.localId,source.script,source.flag].filter(Boolean).join(' ');
 return /^OBJ_EVENT_GFX_(?:VAR_[03]|RIVAL_(?:BRENDAN|MAY)_)/.test(graphics)&&/RIVAL/i.test(identity);
}
function mergeHoennRivalActors(actors){
 const rivals=(actors||[]).filter(isHoennRivalEventActor);
 if(!rivals.length)return actors||[];
 const primary=rivals.find(actor=>actor.source?.map==='LittlerootTown'&&String(actor.source?.graphicsId||'').endsWith('VAR_0'))||rivals[0];
 const teamActor=rivals.find(actor=>Array.isArray(actor.team)&&actor.team.length)||primary;
 const events=rivals.map(actor=>({
  actorId:actor.id,name:actor.name,occupation:actor.occupation,map:actor.source?.map||'',mapId:actor.source?.mapId||'',
  localId:actor.source?.localId||'',graphicsId:actor.source?.graphicsId||'',x:actor.source?.x,y:actor.source?.y,
  elevation:actor.source?.elevation,movementType:actor.source?.movementType||'',movementRangeX:actor.source?.movementRangeX,
  movementRangeY:actor.source?.movementRangeY,trainerType:actor.source?.trainerType||'',trainerId:actor.source?.trainerId||'',
  trainerParty:actor.source?.trainerParty||[],script:actor.source?.script||'',flag:actor.source?.flag||'',
  team:actor.team||[],teamLevels:actor.teamLevels||[],memories:actor.memories||[]
 }));
 const merged={...primary,id:primary.id,name:'Brendan',occupation:'Rival',game:'emerald',region:'Hoenn',
  avatar:'assets/sprites/people/rs_brendan.png',team:[...(teamActor.team||[])],
  teamLevels:[...(teamActor.teamLevels||[])],teamMoves:[...(teamActor.teamMoves||[])],
  memories:[...new Set(rivals.flatMap(actor=>actor.memories||[]))],
  source:{...(primary.source||{}),graphicsId:'OBJ_EVENT_GFX_VAR_0',events,eventCount:events.length,eventIds:events.map(event=>event.actorId)}
 };
 return [...(actors||[]).filter(actor=>!isHoennRivalEventActor(actor)),merged];
}
function isHoennRivalProfile(npc){
 const source=npc?.source||{},graphics=String(source.graphicsId||'').toUpperCase();
 const game=String(npc?.game||source.game||'').toLowerCase();
 const identity=[npc?.id,npc?.name,npc?.occupation,source.localId,source.script,source.flag].filter(Boolean).join(' ');
 return game.includes('emerald')&&((Array.isArray(source.events)&&source.events.length>0)||
  (/^OBJ_EVENT_GFX_(?:VAR_[03]|RIVAL_(?:BRENDAN|MAY)_)/.test(graphics)&&/RIVAL/i.test(identity)));
}
function mergeSavedHoennRivalProfiles(npcs,baseNpcs){
 const rivals=(npcs||[]).filter(isHoennRivalProfile);
 if(!rivals.length)return npcs||[];
 const canonical=(baseNpcs||[]).find(isHoennRivalProfile);
 if(!canonical)return npcs||[];
 const primary=rivals.find(npc=>String(npc.id)===String(canonical.id))||canonical,eventMap=new Map();
 for(const event of [...(canonical.source?.events||[]),...rivals.flatMap(npc=>npc.source?.events||[])]){
  const key=event.actorId||event.id||[event.map,event.localId,event.script,event.flag].join('|');eventMap.set(key,event);
 }
 const merged={...canonical,...primary,id:canonical.id,name:'Brendan',occupation:'Rival',game:'emerald',avatar:canonical.avatar,isTrainer:true,trainerFrontPic:'pokeemerald/graphics/trainers/front_pics/brendan_rs.png',
  source:{...(primary.source||{}),...(canonical.source||{}),events:[...eventMap.values()],eventCount:eventMap.size,
   eventIds:[...eventMap.values()].map(event=>event.actorId||event.id).filter(Boolean)},
  memories:[...new Set([...(canonical.memories||[]),...rivals.flatMap(npc=>npc.memories||[])])]};
 const editedTeam=rivals.find(npc=>npc.teamUserEdited===true);
 const teamSource=editedTeam||rivals.find(npc=>Array.isArray(npc.team)&&npc.team.length>0)||canonical;
 if(teamSource!==canonical){
  merged.team=[...(teamSource.team||[])];merged.teamLevels=[...(teamSource.teamLevels||[])];
  merged.teamMoves=(teamSource.teamMoves||[]).map(moves=>[...(moves||[])]);
  merged.teamPokemon=teamSource.teamPokemon||canonical.teamPokemon;merged.teamUserEdited=teamSource.teamUserEdited===true;
 }
 const firstIndex=(npcs||[]).findIndex(isHoennRivalProfile),result=(npcs||[]).filter(npc=>!isHoennRivalProfile(npc));
 result.splice(Math.max(0,Math.min(firstIndex,result.length)),0,merged);return result;
}
function mergeSavedHoennNamedProfiles(npcs,baseNpcs){
 let result=[...(npcs||[])];
 for(const canonical of (baseNpcs||[]).filter(n=>n.game==='emerald'&&Array.isArray(n.source?.events)&&n.source.events.length>1)){
  const ids=new Set(canonical.source.events.map(e=>String(e.actorId||''))),matches=result.filter(n=>ids.has(String(n.id)));
  if(!matches.length)continue;
  const primary=matches.find(n=>String(n.id)===String(canonical.id))||matches[0],edited=matches.find(n=>n.teamUserEdited===true)||matches.find(n=>(n.team||[]).length)||primary;
  const merged={...canonical,...primary,source:{...(primary.source||{}),...(canonical.source||{}),events:canonical.source.events,eventCount:canonical.source.eventCount,eventIds:canonical.source.eventIds},memories:[...new Set(matches.flatMap(n=>n.memories||[]))],team:[...(edited.team||canonical.team||[])],teamLevels:[...(edited.teamLevels||canonical.teamLevels||[])],teamMoves:(edited.teamMoves||canonical.teamMoves||[]).map(m=>[...(m||[])]),teamPokemon:edited.teamPokemon||canonical.teamPokemon,teamUserEdited:edited.teamUserEdited===true,trainerRecord:{...(canonical.trainerRecord||{}),...(primary.trainerRecord||{})}};
  result=result.filter(n=>!matches.includes(n));result.push(merged);
 }
 return result.map(n=>n.game==='emerald'&&/steven stone/i.test(n.name||'')?applyStevenChampionRecord(n):n);
}
function makeWorld(catalog) {
 const fireRedCast=(catalog.fireRedActors?.actors||[]).map(actor=>canonicalActorProfile(actor));
 const emeraldCast=mergeHoennRepeatedActors(mergeHoennRivalActors(catalog.emeraldActors?.actors||[])).map(actor=>canonicalEmeraldActorProfile(actor));
 const cast=[...fireRedCast,...emeraldCast],oak=fireRedCast.find(n=>n.name==='Professor Oak')||fireRedCast[0],rand=hash('firered-emerald-world-seed-001');
 return {version:5,worldName:'Kanto & Hoenn, after the credits',day:1,minute:10*60+18,speed:1,running:true,selectedTown:'Pallet Town',selectedMap:'',selectedHoennMap:'LittlerootTown',overviewRegion:'kanto',selectedId:oak?.id||'',aiModel:'',aiEnabled:false,seed:rand,removedNpcIds:[],npcs:cast,feed:[{time:10*60+15,icon:'✦',text:'The simulation begins with <strong>'+cast.length.toLocaleString()+' residents</strong> from FireRed and Emerald.'},{time:10*60+12,icon:'⌖',text:'Kanto, the Sevii Islands and Hoenn are available in the regional atlas.'},{time:10*60+5,icon:'♧',text:'Original map placements, trainers, Pokémon parties and sprites are linked to both games.'}]};
}
function canonicalTown(name){const exact=towns.find(x=>x.toLowerCase()===String(name).toLowerCase());if(exact)return exact; if(/^Route \d+/i.test(name))return 'Viridian City'; return name;}
function townForMap(mapId){const id=String(mapId||'').toLowerCase();return Object.entries(TOWN_MAPS).find(([,map])=>id===map.mapId.toLowerCase()||id.startsWith(`${map.mapId.toLowerCase()}_`))?.[0]||'';}
function loadState(catalog){
 try {
  const raw=localStorage.getItem('pallet-world-v2');
  if(raw){
   const value=JSON.parse(raw);
   if(Array.isArray(value.npcs)){
    const base=makeWorld(catalog),byId=canonicalActorById(catalog);
    const saved=value.npcs.map(n=>{
     const hydrated=hydrateSavedNpc(n,byId),game=String(hydrated.game||hydrated.source?.game||'firered').toLowerCase();
     return {...hydrated,currentRegion:hydrated.currentRegion||(game.includes('emerald')?'hoenn':'kanto'),homeRegion:hydrated.homeRegion||(game.includes('emerald')?'hoenn':'kanto'),workRegion:hydrated.workRegion||(game.includes('emerald')?'hoenn':'kanto'),currentMap:hydrated.currentMap||TOWN_MAPS[hydrated.home]?.mapId||hydrated.source?.map||'',mapPosition:hydrated.mapPosition||null};
    });
    const savedIds=new Set(saved.map(n=>String(n.id))),removed=new Set(value.removedNpcIds||[]);
    // Backfill the requested Saffron City cast only. Do not repopulate unrelated
    // towns in established saves as a side effect of opening this map.
    const missing=base.npcs.filter(n=>n.source?.region==='Saffron City'&&!savedIds.has(String(n.id))&&!removed.has(String(n.id)));
    const mergedRivals=mergeSavedHoennRivalProfiles([...saved,...missing],base.npcs);
     const loaded={...base,...value,npcs:mergeSavedHoennNamedProfiles(mergedRivals,base.npcs),removedNpcIds:[...removed]};
    if(['birth','navel'].includes(loaded.overviewRegion))loaded.overviewRegion='hoenn';
    if(!['kanto','sevii123','sevii45','sevii67','hoenn','faraway','southern'].includes(loaded.overviewRegion))loaded.overviewRegion='kanto';
    return loaded;
   }
  }
 }catch(error){console.warn('Could not restore Pallet save.',error)}
 return makeWorld(catalog);
}

let catalog, state, currentView='overview', peopleFilter='All', peopleRegion='All', peopleSort='name', peopleSortDirection='asc', hoveredPersonId=null, hoveredWorldMapId=null, searchTerm='', placeRegion='All', speciesRegion='All', emulator={connected:false,title:'',code:'',frame:0,lastAt:0}, eventTimer, saveTimer, renderTimer, ollamaModels=[];
const root=document.querySelector('#view');

catalogPromise.then(data=>{catalog=data;state=loadState(catalog);ensureLegendaryRecords();document.querySelector('#nav-people-count').textContent=String(state.npcs.length);document.querySelector('#nav-place-count').textContent=String(catalog.places.length);wire();render();startClock();connectEmulator();checkOllama(false);}).catch(error=>{root.innerHTML=`<div class="empty-state">${esc(error.message)}</div>`});

function wire(){
  document.querySelectorAll('[data-view]').forEach(btn=>btn.addEventListener('click',()=>navigate(btn.dataset.view)));
  document.querySelector('#export-btn').addEventListener('click',exportWorld);
  document.querySelector('#import-file').addEventListener('change',importWorld);
  document.querySelector('#ollama-open').addEventListener('click',openOllamaSettings);
  document.querySelector('#settings-open').addEventListener('click',openWorldSettings);
  document.addEventListener('click',handlePersonProfileClickCapture,true);
  root.addEventListener('click',handleClick);
  root.addEventListener('pointerover',handlePeoplePointerOver);
  root.addEventListener('pointerover',handleWorldMapPointerOver);
  root.addEventListener('pointerout',handleWorldMapPointerOut);
  root.addEventListener('focusin',handlePeoplePointerOver);
  root.addEventListener('keydown',handleActionKeydown);
  root.addEventListener('animationend',e=>{
    if(e.animationName!=='firered-npc-walk')return;
    const npcEl=e.target.closest('.world-overworld-npc');if(!npcEl)return;
    const npc=state.npcs.find(n=>String(n.id)===String(npcEl.dataset.id));if(!npc)return;
    npc.isWalking=false;applyNpcSpritePose(npcEl,npc,npcOverworldSprite(npc));
  });
  document.addEventListener('keydown',handleMapCameraKeydown);
  root.addEventListener('input',handleInput);
  root.addEventListener('change',handleChange);
  document.querySelector('#modal-root').addEventListener('input',handleLegendaryModalInput);
  document.querySelector('#modal-root').addEventListener('toggle',handleLazyPcStorageToggle,true);
  document.querySelector('#modal-root').addEventListener('change',handleLegendaryModalChange);
  document.querySelector('#modal-root').addEventListener('click',handleModalClick);
  document.querySelector('#modal-root').addEventListener('submit',handleModalSubmit);
}
function setActiveNavigation(){const active=(currentView==='town'||currentView==='hoenn')?'overview':currentView;document.querySelectorAll('[data-view]').forEach(x=>x.classList.toggle('active',x.dataset.view===active));}
let navigationRequestId=0;
async function navigate(view){
 if(!navViews.includes(view))return;
 const request=++navigationRequestId;
 if(view!=='people')hoveredPersonId=null;
 currentView=view;searchTerm='';setActiveNavigation();
 document.querySelector('#crumb-current').textContent=viewLabels[view];
 const loadsNationalDexSprites=['pokemon','legendary','gym-leaders','elite-four'].includes(view);
 if(loadsNationalDexSprites){
  const isLeaguePage=view==='gym-leaders'||view==='elite-four';
  root.innerHTML='<div class="section-panel empty-state">'+(isLeaguePage?'Loading HeartGold Pokémon sprite data…':'Loading National Pokédex data…')+'</div>';
  try{await ensureNationalDex()}catch(error){
   if(request!==navigationRequestId||currentView!==view)return;
   if(!isLeaguePage){
    root.innerHTML='<div class="section-panel empty-state">The Pokédex data could not be loaded. Check your connection and reopen this section.</div>';
    toast(error.message||'Pokédex data could not be loaded.');
    return;
   }
   console.warn('HeartGold Pokémon sprites could not be loaded for the league page; keeping the league data visible.',error);
  }
  if(request!==navigationRequestId||currentView!==view)return;
 }
 render();
}
function mapForTown(town){return TOWN_MAPS[town]?.mapId||''}
function openTownOverworld(town){const mapName=mapForTown(town);if(!mapName)return;state.selectedTown=town;openMapScene(mapName)}
function openMapScene(mapName,spawnTile=null,preserveReturn=false){
 if(!catalog?.worldMaps?.[mapName])return;
 if(!preserveReturn)state.mapReturn=null;
 // A Saffron selection now opens a different (full-size) atlas root than older
 // saves recorded, so discard only that map's stale pre-fix camera position.
 if(mapName==='SaffronCity')state.mapCameraScroll=null;
 if(SAFARI_ZONE_OUTDOOR_MAPS.includes(mapName))state.safariZoneCameraReset=true;
 state.selectedMap=mapName;
 const town=Object.entries(TOWN_MAPS).find(([,meta])=>meta.mapId===mapName)?.[0];
 if(town)state.selectedTown=town;
 state.mapCameraTarget=spawnTile?{map:mapName,x:Number(spawnTile.x)||0,y:Number(spawnTile.y)||0}:null;
 currentView='town';searchTerm='';setActiveNavigation();
 const meta=catalog.worldMaps[mapName];
 document.querySelector('#crumb-current').textContent=`${meta.displayName.toUpperCase()} · OVERWORLD`;
 render();persist();
}
function renderLeagueUnavailable(kind){
 const title=kind==='gyms'?'The Gym Leaders':'The Elite Four';
 return header('REGIONAL LEAGUES',title,'The league interface module is not available yet.')+
  '<div class="section-panel empty-state" role="status"><strong>League data could not be loaded.</strong><p>The rest of Pallet is still available. Reload the page to retry the league module.</p></div>';
}
function render(){
 if(!catalog||!state)return;
 // Keep the native region menu alive during simulation updates. Replacing the overview DOM
 // while its select is focused closes the browser's open option list.
 if(currentView==='overview'&&root.contains(document.activeElement)&&document.activeElement.matches?.('[data-overview-region]')){
  refreshOverviewFeed();renderClock();return;
 }
 // In this world model, every resident is also a Pokémon trainer.
 state.npcs.forEach(person=>{person.isTrainer=true});
 const pageScroll={x:window.scrollX||0,y:window.scrollY||0,viewTop:root.scrollTop||0,viewLeft:root.scrollLeft||0};
 document.body.classList.toggle('map-experience-active',currentView==='town'||currentView==='hoenn');
 hoveredWorldMapId=null;
 if((currentView==='town'||currentView==='hoenn')&&state.mapCompositeCameraVersion!=='connected-region-v1'){
  state.mapCameraScroll=null;state.hoennMapScroll=null;state.mapZoom=1;state.mapCompositeCameraVersion='connected-region-v1';
 }
 const hoennViewport=root.querySelector('.hoenn-stage-scroll');
 if(hoennViewport?.dataset.hoennMap)state.hoennMapScroll={map:hoennViewport.dataset.hoennMap,left:hoennViewport.scrollLeft,top:hoennViewport.scrollTop};
 const camera=root.querySelector('.world-map-camera[data-camera-kind="firered"]');
 if(state.safariZoneCameraReset){state.mapCameraScroll=null;state.safariZoneCameraReset=false;}
 else if(camera&&camera.dataset.mapName)state.mapCameraScroll={map:camera.dataset.mapName,left:camera.scrollLeft,top:camera.scrollTop};
 document.querySelector('#nav-people-count').textContent=state.npcs.length;
 document.querySelector('#nav-place-count').textContent=catalog.places.length;
 const legendaryCount=document.querySelector('#nav-legendary-count');if(legendaryCount)legendaryCount.textContent=String((state.legendaryRecords||[]).length||LEGENDARY_POKEMON_INDEX.reduce((total,group)=>total+group.dex.length,0));
 document.querySelector('#footer-clock').textContent='DAY '+String(state.day).padStart(2,'0')+' · '+formatClock(state.minute);
 root.innerHTML=currentView==='overview'?renderOverview():currentView==='town'?renderWorldScene():currentView==='hoenn'?renderHoennScene():currentView==='people'?renderPeople():currentView==='gym-leaders'?(typeof renderLeaguePage==='function'?renderLeaguePage('gyms'):renderLeagueUnavailable('gyms')):currentView==='elite-four'?(typeof renderLeaguePage==='function'?renderLeaguePage('elite'):renderLeagueUnavailable('elite')):currentView==='prodigies'?renderProdigies():currentView==='pokemon'?renderPokemon():currentView==='legendary'?renderLegendaryPokemon():currentView==='places'?renderPlaces():currentView==='items'?renderItems():renderFamily();
 // Rebuilding the overview during simulation ticks must not jump the browser or view pane to (0, 0).
 requestAnimationFrame(()=>{window.scrollTo(pageScroll.x,pageScroll.y);root.scrollTop=pageScroll.viewTop;root.scrollLeft=pageScroll.viewLeft;});
 decoratePokemonArt();
 auditNpcOverworldSprites();
 if(currentView==='town')requestAnimationFrame(setupMapCamera);
 if(currentView==='hoenn'||(currentView==='overview'&&EVENT_ISLAND_REGIONS[state.overviewRegion]))requestAnimationFrame(setupHoennTileMap);
}
function renderWorldMapInspector(config){
 const speedButtons=[1,5,15].map(speed=>'<button data-action="speed" data-speed="'+speed+'" class="'+(state.speed===speed?'active':'')+'">'+speed+'×</button>').join('');
 const returnControl=config.returnControl||'',connections=config.connections||'';
 const travelling=state.npcs.filter(n=>n.travelPath?.length).length;
 return '<aside class="world-map-inspector" aria-label="Map information">'+
  '<div class="world-map-inspector-head">'+
   '<div class="world-map-inspector-topline"><span class="world-map-inspector-eyebrow">'+esc(config.regionLabel)+'</span><small id="world-map-clock">DAY '+String(state.day).padStart(2,'0')+' · '+formatClock(state.minute)+'</small></div>'+
   '<h1 data-world-map-title>'+esc(config.title)+' overworld</h1>'+
   '<p data-world-map-description>'+config.description+'</p>'+
   '<div class="world-map-inspector-meta"><span data-world-map-meta>'+config.mapInfo+'</span><span data-world-map-traveler-count>'+travelling+' WALKING</span><span class="world-map-live-label"><i></i>'+(state.running?'WORLD SIMULATION LIVE':'WORLD PAUSED')+'</span></div>'+
   '<div class="world-map-inspector-actions"><button class="world-map-overview-btn" data-action="back-overview">← Regional overview</button>'+returnControl+'</div>'+
   '<div class="world-map-simulation-controls"><div class="clock-controls">'+speedButtons+'</div><button class="btn '+(state.running?'btn-light':'btn-lime')+' btn-sm" data-action="toggle-run">'+(state.running?'Ⅱ Pause':'▶ Resume')+'</button></div>'+
   '<div class="world-map-zoom-controls"><span>MAP ZOOM</span><button type="button" data-action="map-zoom-out" aria-label="Zoom out">−</button><strong data-map-zoom-value>'+Math.round(mapZoomValue()*100)+'%</strong><button type="button" data-action="map-zoom-in" aria-label="Zoom in">+</button><button type="button" data-action="map-zoom-reset" title="Reset zoom">Reset</button></div>'+
  '</div>'+
  '<div class="world-map-inspector-scroll">'+
   '<section class="world-map-inspector-section"><div class="world-map-inspector-section-head"><strong>On this map</strong><small data-world-map-resident-count>'+config.residents.length+' '+(config.residentUnit||'RESIDENTS')+'</small></div><div class="town-resident-list" data-world-map-residents>'+config.residentList+'</div></section>'+
   '<section class="world-map-inspector-section world-map-inspector-connections" data-world-map-connections-section '+(connections?'':'hidden')+'><div class="world-map-inspector-section-head"><strong>Connected areas</strong></div><div class="world-connection-list" data-world-map-connections>'+connections+'</div></section>'+
   '<section class="world-map-inspector-journal">'+renderFeed()+'</section>'+
  '</div>'+
 '</aside>'+
 '<div class="world-map-pan-hint"><span>✥</span> Drag to pan <i>·</i> Scroll to zoom</div>';
}
function worldMapTileFromTarget(target){
 return target?.closest?.('.world-map-submap[data-world-map-id],.hoenn-map-tile[data-world-map-id]')||null;
}
function handleWorldMapPointerOver(event){
 if(currentView!=='town'&&currentView!=='hoenn')return;
 const tile=worldMapTileFromTarget(event.target);
 if(!tile||tile.contains(event.relatedTarget))return;
 const mapId=tile.dataset.worldMapId;if(!mapId||mapId===hoveredWorldMapId)return;
 hoveredWorldMapId=mapId;
 root.querySelectorAll('.is-map-hovered').forEach(node=>node.classList.remove('is-map-hovered'));
 tile.classList.add('is-map-hovered');
 updateWorldMapInspectorPreview(mapId);
}
function handleWorldMapPointerOut(event){
 if(currentView!=='town'&&currentView!=='hoenn')return;
 const tile=worldMapTileFromTarget(event.target);
 if(!tile||tile.contains(event.relatedTarget))return;
 const nextTile=worldMapTileFromTarget(event.relatedTarget);
 if(nextTile&&root.contains(nextTile)){
  const nextId=nextTile.dataset.worldMapId;
  if(nextId&&nextId!==hoveredWorldMapId){
   hoveredWorldMapId=nextId;
   root.querySelectorAll('.is-map-hovered').forEach(node=>node.classList.remove('is-map-hovered'));
   nextTile.classList.add('is-map-hovered');
   updateWorldMapInspectorPreview(nextId);
  }
  return;
 }
 hoveredWorldMapId=null;
 root.querySelectorAll('.is-map-hovered').forEach(node=>node.classList.remove('is-map-hovered'));
 updateWorldMapInspectorPreview(currentView==='hoenn'?state.selectedHoennMap:sceneMapName());
}
function mapInspectorResidentRow(npc,selectedId){
 return '<button class="town-resident-row '+(String(selectedId)===String(npc.id)?'selected':'')+'" data-action="inspect-person" data-id="'+esc(npc.id)+'">'+face(npc,'mini-portrait')+'<span><strong>'+esc(npc.name)+'</strong><small>'+esc(npc.occupation)+' · '+esc(npc.source?.graphicsId||(npc.game==='emerald'?'Emerald resident':'FireRed resident'))+'</small></span><i>↗</i></button>';
}
function getConnectedMapRecord(mapId){
 if(currentView==='hoenn'){
  const composite=hoennCompositeLayoutCache.get(state.selectedHoennMap);
  return composite?.maps.find(record=>record.id===mapId)||null;
 }
 const composite=buildFireRedConnectedLayout(sceneMapName());
 return composite?.maps.find(record=>record.id===mapId)||null;
}
function updateWorldMapInspectorPreview(mapId){
 const inspector=root.querySelector('.world-map-inspector');if(!inspector)return;
 const record=getConnectedMapRecord(mapId);if(!record)return;
 const emerald=currentView==='hoenn',map=record.map,layout=record.layout;
 const type=String(emerald?map.map_type:map.mapType||'');
 const typeLabel=type.includes('OCEAN_ROUTE')?'OCEAN ROUTE':type.includes('ROUTE')?'ROUTE':type.includes('CITY')?'CITY':type.includes('TOWN')?'TOWN':type.replace(/^MAP_TYPE_/,'').replace(/_/g,' ');
 const title=emerald?hoennMapDisplayName(mapId):(map.displayName||map.name||mapId);
 const residents=emerald?state.npcs.filter(n=>n.source?.map===mapId):state.npcs.filter(n=>(n.currentMap||n.source?.map)===mapId);
 const selected=residents.find(n=>String(n.id)===String(state.selectedId))||residents[0];
 const list=residents.length?residents.map(n=>mapInspectorResidentRow(n,selected?.id)).join(''):'<div class="empty-state">No original characters are placed on this map.</div>';
 const mapConnections=(map.connections||[]).map(connection=>{
  const target=emerald?String(connection.map||'').replace(/^MAP_/i,''):String(connection.targetMap||'');
  if(!target)return '';
  if(!emerald&&!catalog.worldMaps?.[target])return '';
  const label=emerald?(resolveHoennPlace(target)?.name||prettyHoennMapName(target)):(catalog.worldMaps[target].displayName||target);
  const direction=String(connection.direction||'connected').toUpperCase();
  return emerald
   ?'<button class="world-map-link" data-action="select-hoenn-map" data-hoenn-map="'+esc(target)+'">'+esc(label)+' <small>'+esc(direction)+'</small></button>'
   :'<button class="world-map-link" data-action="select-world-map" data-map="'+esc(target)+'">'+esc(label)+' <small>'+esc(direction)+'</small></button>';
 }).join('');
 const titleNode=inspector.querySelector('[data-world-map-title]'),descriptionNode=inspector.querySelector('[data-world-map-description]'),metaNode=inspector.querySelector('[data-world-map-meta]');
 const countNode=inspector.querySelector('[data-world-map-resident-count]'),listNode=inspector.querySelector('[data-world-map-residents]');
 const connectionSection=inspector.querySelector('[data-world-map-connections-section]'),connectionNode=inspector.querySelector('[data-world-map-connections]');
 if(titleNode)titleNode.textContent=title+' overworld';
 if(descriptionNode)descriptionNode.textContent=(emerald?'Original Pokémon Emerald map data':'Original Pokémon FireRed map data')+' · '+typeLabel+'.';
 if(metaNode)metaNode.textContent='MAP '+mapId+' · '+layout.width+' × '+layout.height+' tiles · '+(mapConnections?mapConnections.match(/data-action=/g)?.length||0:0)+' connected areas';
 if(countNode)countNode.textContent=residents.length+' '+(emerald?'NPCS':'RESIDENTS');
 if(listNode)listNode.innerHTML=list;
 if(connectionNode)connectionNode.innerHTML=mapConnections;
 if(connectionSection)connectionSection.hidden=!mapConnections;
 inspector.dataset.previewMapId=mapId;
}

function mapZoomValue(){return Math.max(.35,Math.min(3.5,Number(state?.mapZoom)||1))}
function syncWorldMapCamera(camera){
 if(!camera)return null;
 const surface=camera.querySelector('.world-map-scaled-surface'),space=camera.querySelector('.world-map-scroll-space'),stage=surface?.firstElementChild;
 if(!surface||!space||!stage)return null;
 const width=stage.offsetWidth||parseFloat(stage.style.width)||32,height=stage.offsetHeight||parseFloat(stage.style.height)||32,scale=mapZoomValue();
 const scaledWidth=width*scale,scaledHeight=height*scale,offsetX=Math.max(0,(camera.clientWidth-scaledWidth)/2),offsetY=Math.max(0,(camera.clientHeight-scaledHeight)/2);
 surface.style.width=width+'px';surface.style.height=height+'px';surface.style.left=offsetX+'px';surface.style.top=offsetY+'px';surface.style.transform='scale('+scale+')';
 space.style.width=Math.max(camera.clientWidth,scaledWidth)+'px';space.style.height=Math.max(camera.clientHeight,scaledHeight)+'px';
 camera.dataset.zoom=String(scale);
 root.querySelectorAll('[data-map-zoom-value]').forEach(el=>el.textContent=Math.round(scale*100)+'%');
 return {width,height,scale,offsetX,offsetY,scaledWidth,scaledHeight};
}
function saveWorldMapCameraScroll(camera){
 if(!camera)return;
 const position={map:camera.dataset.mapName,left:camera.scrollLeft,top:camera.scrollTop};
 if(camera.dataset.cameraKind==='hoenn')state.hoennMapScroll=position;else state.mapCameraScroll=position;
 queuePersist();
}
function zoomWorldMap(camera,nextScale,anchorX,anchorY){
 if(!camera)return;
 const before=syncWorldMapCamera(camera);if(!before)return;
 const x=Number.isFinite(anchorX)?anchorX:camera.clientWidth/2,y=Number.isFinite(anchorY)?anchorY:camera.clientHeight/2;
 const worldX=(camera.scrollLeft+x-before.offsetX)/before.scale,worldY=(camera.scrollTop+y-before.offsetY)/before.scale;
 state.mapZoom=Math.max(.35,Math.min(3.5,Number(nextScale)||1));
 const after=syncWorldMapCamera(camera);
 camera.scrollLeft=worldX*after.scale+after.offsetX-x;
 camera.scrollTop=worldY*after.scale+after.offsetY-y;
 saveWorldMapCameraScroll(camera);
}
function bindWorldMapCamera(camera){
 if(camera.dataset.cameraBound==='true')return;
 camera.dataset.cameraBound='true';
 camera.addEventListener('scroll',()=>saveWorldMapCameraScroll(camera),{passive:true});
 camera.addEventListener('wheel',event=>{
  event.preventDefault();
  const rect=camera.getBoundingClientRect(),factor=event.deltaY<0?1.12:(1/1.12);
  zoomWorldMap(camera,mapZoomValue()*factor,event.clientX-rect.left,event.clientY-rect.top);
 },{passive:false});
 let drag=null;
 camera.addEventListener('pointerdown',event=>{
  if(event.button!==0||event.target.closest('button,a,input,select,textarea,[data-action],.world-overworld-npc,.hoenn-scene-npc'))return;
  drag={x:event.clientX,y:event.clientY,left:camera.scrollLeft,top:camera.scrollTop,pointerId:event.pointerId};
  camera.classList.add('is-dragging');
  camera.setPointerCapture?.(event.pointerId);
 });
 camera.addEventListener('pointermove',event=>{
  if(!drag||drag.pointerId!==event.pointerId)return;
  camera.scrollLeft=drag.left-(event.clientX-drag.x);camera.scrollTop=drag.top-(event.clientY-drag.y);
 });
 const endDrag=event=>{
  if(!drag||event.pointerId!==drag.pointerId)return;
  drag=null;camera.classList.remove('is-dragging');saveWorldMapCameraScroll(camera);
 };
 camera.addEventListener('pointerup',endDrag);camera.addEventListener('pointercancel',endDrag);camera.addEventListener('lostpointercapture',()=>{drag=null;camera.classList.remove('is-dragging')});
 window.addEventListener('resize',()=>{const before={left:camera.scrollLeft,top:camera.scrollTop};syncWorldMapCamera(camera);camera.scrollLeft=before.left;camera.scrollTop=before.top},{passive:true});
}
function setupWorldMapCamera(camera,kind,mapName,target){
 if(!camera)return;
 camera.dataset.cameraKind=kind;camera.dataset.mapName=mapName;
 const dimensions=syncWorldMapCamera(camera);if(!dimensions)return;
 const saved=kind==='hoenn'?state.hoennMapScroll:state.mapCameraScroll;
 let left=0,top=0;
 if(target){
  left=(Number(target.x)+.5)*32*dimensions.scale-camera.clientWidth/2;
  top=(Number(target.y)+.5)*32*dimensions.scale-camera.clientHeight/2;
 }else if(saved?.map===mapName){left=Number(saved.left)||0;top=Number(saved.top)||0;}
 else{left=(dimensions.scaledWidth-camera.clientWidth)/2;top=(dimensions.scaledHeight-camera.clientHeight)/2;}
 camera.scrollLeft=Math.max(0,Math.min(camera.scrollWidth-camera.clientWidth,left));
 camera.scrollTop=Math.max(0,Math.min(camera.scrollHeight-camera.clientHeight,top));
 bindWorldMapCamera(camera);
}

function decoratePokemonArt(){root.querySelectorAll('.team-entry').forEach(entry=>{const orb=entry.querySelector('.team-orb');if(!orb)return;const text=entry.textContent.toLowerCase();const species=catalog.species.find(item=>text.includes(item.name.toLowerCase()));if(species?.sprite)orb.outerHTML=pokemonThumb(species.name,'pokemon-thumb')})}
const emeraldTransparentSpriteCache=new Map();
function makeEmeraldSpriteTransparent(src){
 if(!emeraldTransparentSpriteCache.has(src))emeraldTransparentSpriteCache.set(src,new Promise(resolve=>{
  const image=new Image();
  image.onload=()=>{
   try{
    const canvas=document.createElement('canvas');canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0);
    const frame=ctx.getImageData(0,0,canvas.width,canvas.height),data=frame.data,edgeColors=new Map();
    const countEdge=(x,y)=>{const i=(y*canvas.width+x)*4;if(data[i+3]===0)return;const key=data[i]+','+data[i+1]+','+data[i+2];edgeColors.set(key,(edgeColors.get(key)||0)+1)};
    for(let x=0;x<canvas.width;x++){countEdge(x,0);if(canvas.height>1)countEdge(x,canvas.height-1)}
    for(let y=1;y<canvas.height-1;y++){countEdge(0,y);if(canvas.width>1)countEdge(canvas.width-1,y)}
    const key=(edgeColors.size?[...edgeColors.entries()].sort((a,b)=>b[1]-a[1])[0][0]:'0,0,0').split(',').map(Number),width=canvas.width,height=canvas.height;
    // Remove only connected palette-background pixels. The same RGB value may legitimately occur inside a character's clothes.
    const visited=new Uint8Array(width*height),stack=new Int32Array(width*height);let stackSize=0;
    const pushBackground=(pixel)=>{if(pixel<0||pixel>=width*height||visited[pixel])return;const i=pixel*4;if(data[i]!==key[0]||data[i+1]!==key[1]||data[i+2]!==key[2]||data[i+3]===0)return;visited[pixel]=1;stack[stackSize++]=pixel};
    for(let x=0;x<width;x++){pushBackground(x);pushBackground((height-1)*width+x)}
    for(let y=1;y<height-1;y++){pushBackground(y*width);pushBackground(y*width+width-1)}
    while(stackSize){const pixel=stack[--stackSize],i=pixel*4;data[i+3]=0;const x=pixel%width,y=Math.floor(pixel/width);if(x>0)pushBackground(pixel-1);if(x+1<width)pushBackground(pixel+1);if(y>0)pushBackground(pixel-width);if(y+1<height)pushBackground(pixel+width)}
    ctx.putImageData(frame,0,0);resolve(canvas.toDataURL('image/png'));
   }catch(error){resolve(src)}
  };
  image.onerror=()=>resolve(src);image.src=src;
 }));
 return emeraldTransparentSpriteCache.get(src);
}
const npcSpriteProbeCache=new Map();
function probeNpcSprite(src){
 let cached=npcSpriteProbeCache.get(src);
 if(cached)return cached;
 const entry={status:'pending',promise:null};
 entry.promise=new Promise(resolve=>{
  const image=new Image();
  image.onload=()=>{entry.status='ok';resolve(true)};
  image.onerror=()=>{entry.status='error';resolve(false)};
  image.src=src;
 });
 npcSpriteProbeCache.set(src,entry);
 return entry;
}
function applyNpcSpriteFallback(el,npc){
 el.dataset.spriteStatus='fallback';
 // This runs only after the source URL failed. Never select that same failed
 // avatar again; use the known-good local base NPC sprite as the true fallback.
 const fallback='assets/sprites/people/man.png';
 el.style.setProperty('--sprite',`url("${fallback}")`);
 const fallbackFrame=spriteFrame(fallback,null)||[16,32,160,32];
 el.style.setProperty('--sheet-w',`${fallbackFrame[2]/Math.max(1,fallbackFrame[0])*100}%`);
}
function auditNpcOverworldSprites(){
 const selectors='.world-overworld-npc .world-overworld-character,.hoenn-map-object .world-overworld-character,.hoenn-scene-portrait .sprite-frame,.mini-portrait .sprite-frame,.people-mini-overworld-portrait .sprite-frame,.town-resident-row .sprite-frame';
 const npcById=new Map((state.npcs||[]).map(npc=>[String(npc.id),npc]));
 root.querySelectorAll(selectors).forEach(el=>{
  if(el.dataset.spriteProbe)return;
  el.dataset.spriteProbe='1';
  const raw=el.style.getPropertyValue('--sprite')||getComputedStyle(el).backgroundImage||'';
  const match=raw.match(/url\(["']?(.*?)["']?\)/);if(!match?.[1])return;
  const src=match[1];
  if(src.includes('pokeemerald/graphics/object_events/'))makeEmeraldSpriteTransparent(src).then(url=>{if(el.isConnected)el.style.setProperty('--sprite',`url("${url}")`)});
  const npcId=el.closest('[data-id]')?.dataset.id||'';
  const npc=npcById.get(String(npcId));
  const probe=probeNpcSprite(src);
  if(probe.status==='ok'){el.dataset.spriteStatus='ok';return}
  if(probe.status==='error'){applyNpcSpriteFallback(el,npc);return}
  probe.promise.then(ok=>{
   if(!el.isConnected)return;
   if(ok)el.dataset.spriteStatus='ok';
   else applyNpcSpriteFallback(el,npc);
  });
 });
 // SVG mini-resident sprites use <image>, not CSS backgrounds; remove the
 // same Emerald palette background from these directional frame crops too.
 root.querySelectorAll('.map-npc image').forEach(imageEl=>{
  if(imageEl.dataset.spriteProbe)return;
  const src=imageEl.getAttribute('href')||'';
  if(!src.includes('pokeemerald/graphics/object_events/'))return;
  imageEl.dataset.spriteProbe='1';
  makeEmeraldSpriteTransparent(src).then(url=>{if(imageEl.isConnected)imageEl.setAttribute('href',url)});
 });
}
function header(eyebrow,title,description,actions=''){return `<div class="page-heading"><div><div class="eyebrow">${esc(eyebrow)}</div><h1>${title}</h1><p>${description}</p></div><div class="heading-actions">${actions}</div></div>`}
function selectedNPC(){return state.npcs.find(n=>n.id===state.selectedId)||state.npcs[0]}
function activeResidents(){return state.npcs.filter(n=>n.currentLocation===state.selectedTown)}
function renderOverview(){
 const residents=activeResidents(),trainerCount=state.npcs.filter(n=>n.isTrainer).length,active=state.npcs.filter(n=>n.stats.energy>15).length,npc=residents.includes(selectedNPC())?selectedNPC():(residents[0]||selectedNPC());
 const controls=`<div class="clock-controls"><button data-action="speed" data-speed="1" class="${state.speed===1?'active':''}">1×</button><button data-action="speed" data-speed="5" class="${state.speed===5?'active':''}">5×</button><button data-action="speed" data-speed="15" class="${state.speed===15?'active':''}">15×</button></div><button class="btn ${state.running?'btn-light':'btn-lime'} btn-sm" data-action="toggle-run">${state.running?'Ⅱ Pause':'▶ Resume'}</button>`;
 return `${header(`DAY ${String(state.day).padStart(2,'0')} · ${formatClock(state.minute)}`,'A life between battles.',`Kanto and Hoenn are alive side by side. See what residents do when the trainer walks away.`,controls)}
  <div class="stat-grid"><div class="stat-card"><div><div class="stat-label">Residents in sim</div><div class="stat-value">${state.npcs.length}</div><div class="stat-note">across ${towns.length} districts</div></div><div class="stat-icon">♧</div></div><div class="stat-card"><div><div class="stat-label">Out and about</div><div class="stat-value">${active}</div><div class="stat-note">living their daily routines</div></div><div class="stat-icon">◉</div></div><div class="stat-card"><div><div class="stat-label">Trainers</div><div class="stat-value">${trainerCount}</div><div class="stat-note">teams, items & badges</div></div><div class="stat-icon">✳</div></div><div class="stat-card"><div><div class="stat-label">World catalogue</div><div class="stat-value">1,025</div><div class="stat-note">Pokémon · ${catalog.items.length} items</div></div><div class="stat-icon">◒</div></div></div>
  <div class="overview-grid"><div class="panel world-panel"><div class="panel-header"><div class="world-map-heading"><div class="panel-title">The living map</div><select class="map-region-select" data-overview-region aria-label="Choose which regional map to display"><option value="kanto" ${state.overviewRegion==='kanto'?'selected':''}>Kanto</option><option value="sevii123" ${state.overviewRegion==='sevii123'?'selected':''}>Sevii Islands · 1–3</option><option value="sevii45" ${state.overviewRegion==='sevii45'?'selected':''}>Sevii Islands · 4–5</option><option value="sevii67" ${state.overviewRegion==='sevii67'?'selected':''}>Sevii Islands · 6–7</option><option value="hoenn" ${state.overviewRegion==='hoenn'?'selected':''}>Hoenn</option><option value="faraway" ${state.overviewRegion==='faraway'?'selected':''}>Faraway Island</option><option value="southern" ${state.overviewRegion==='southern'?'selected':''}>Southern Island · Eon Ticket</option></select></div><button class="btn btn-light btn-sm" data-view="places">Explore places ↗</button></div>${renderMap()}<div class="map-footer"><div class="map-legend"><span><i class="legend-dot"></i>Residents</span><span><i class="legend-dot busy"></i>Busy</span><span><i class="legend-dot you"></i>Selected</span></div><div class="map-caption">${({kanto:'KANTO',sevii123:'SEVII ISLANDS · 1–3',sevii45:'SEVII ISLANDS · 4–5',sevii67:'SEVII ISLANDS · 6–7',hoenn:'HOENN',faraway:'FARAWAY ISLAND',southern:'SOUTHERN ISLAND · EON TICKET'})[state.overviewRegion]||'KANTO'}</div></div></div><div class="right-stack">${renderNowCard(npc)}${renderFeed()}</div></div>`;
}
function renderMap(){

 if(state.overviewRegion==='hoenn'){
  const layout={x:122.5,y:58,w:675,h:450};
  const image='<rect class="overview-sea" width="920" height="520" rx="16"/><image class="region-map-art" href="assets/maps/hoenn.svg" x="'+layout.x+'" y="'+layout.y+'" width="'+layout.w+'" height="'+layout.h+'" preserveAspectRatio="none"/>';
  const markers=HOENN_MAP_PINS.map(pin=>{
   const px=(pin.x+((pin.w||1)-1)*.5)*8+12,py=(pin.y+((pin.h||1)-1)*.5)*8+20;
   const x=layout.x+(px/240)*layout.w,y=layout.y+(py/160)*layout.h;
   const count=state.npcs.filter(n=>(n.currentRegion||(n.game==='emerald'?'hoenn':'kanto'))==='hoenn'&&n.currentLocation===pin.name).length;
   return '<g class="map-city '+(state.selectedTown===pin.name?'selected':'')+'" data-action="select-hoenn-map" data-hoenn-map="'+esc(pin.mapName)+'" tabindex="0" role="button" aria-label="Open '+esc(pin.name)+'"><circle class="city-hit" cx="'+x+'" cy="'+y+'" r="13"/><circle class="city-halo" cx="'+x+'" cy="'+y+'" r="6.5"/><circle class="city-core" cx="'+x+'" cy="'+y+'" r="4.2"/><text class="map-place-label small" x="'+(x+9)+'" y="'+(y+3)+'">'+esc(pin.name.replace(/ (City|Town)$/,''))+'</text><text class="map-node-count" x="'+(x+9)+'" y="'+(y+11)+'">'+count+' RES.</text></g>';
  }).join('');
  const dots=state.npcs.filter(n=>(n.currentRegion||(n.game==='emerald'?'hoenn':'kanto'))==='hoenn'&&n.currentLocation===state.selectedTown).slice(0,10).map((n,i)=>{
   const pin=HOENN_MAP_PINS.find(p=>p.name===state.selectedTown)||HOENN_MAP_PINS[0],px=(pin.x+12)*8+12,py=(pin.y+20)*8+20;
   const x=layout.x+(px/240)*layout.w+((hash(n.id)%17)-8),y=layout.y+(py/160)*layout.h+((i*7)%15)-7;
   return '<circle class="map-dot '+(i%3===0?'busy':'')+'" cx="'+x+'" cy="'+y+'" r="2.6"><title>'+esc(n.name)+'</title></circle>';
  }).join('');
  return '<svg class="map-svg" viewBox="0 0 920 520" role="img" aria-label="Interactive Hoenn map">'+image+dots+markers+'</svg>';
 }

 if(EVENT_ISLAND_REGIONS[state.overviewRegion])return renderEventIslandRegionalMap(state.overviewRegion);
 const sectionFor=name=>name.toUpperCase().replace(/[^A-Z0-9]+/g,'_');
 const regionOptions={
  kanto:{href:'assets/maps/kanto.svg',label:'KANTO'},
  sevii123:{href:'assets/maps/sevii_123.svg',label:'SEVII ISLANDS · 1–3'},
  sevii45:{href:'assets/maps/sevii_45.svg',label:'SEVII ISLANDS · 4–5'},
  sevii67:{href:'assets/maps/sevii_67.svg',label:'SEVII ISLANDS · 6–7'}
 };
 const activeRegion=regionOptions[state.overviewRegion]?state.overviewRegion:'kanto';
 const mapAsset=regionOptions[activeRegion];
 // Each FireRed region uses the same 240 × 160 coordinate space. Render one
 // selected region at a time and scale its markers against that image.
 // Zoom Kanto to the full map window; route and town pins share this layout.
 const layout=activeRegion==='kanto'?{x:0,y:-70.6667,w:920,h:613.3333}:{x:122.5,y:58,w:675,h:450};
 const mapPins={'Pallet Town':{x:67.55,y:123.55},'Viridian City':{x:67.55,y:99.55},'Pewter City':{x:67.55,y:67.55},'Cerulean City':{x:147.55,y:59.55},'Vermilion City':{x:147.55,y:107.55},'Lavender Town':{x:179.55,y:83.55},'Celadon City':{x:123.55,y:83.55},'Saffron City':{x:147.55,y:83.55},'Fuchsia City':{x:131.55,y:131.55},'Cinnabar Island':{x:67.55,y:147.55},'Indigo Plateau':{x:51.55,y:59.55},'One Island':{x:43.55,y:99.55},'Two Island':{x:107.55,y:107.55},'Three Island':{x:179.55,y:131.55},'Four Island':{x:59.55,y:67.55},'Five Island':{x:163.55,y:123.55},'Six Island':{x:171.55,y:75.55},'Seven Island':{x:75.55,y:99.55}};
 const places=towns.map((name,index)=>{
  const section=catalog.mapSections?.[sectionFor(name)];
  if(!section||section.region!==activeRegion)return null;
  const pin=mapPins[name]||{x:Number(section.x)/22*240,y:Number(section.y)/15*160};
  return {name,index,section,x:layout.x+(pin.x/240)*layout.w,y:layout.y+(pin.y/160)*layout.h};
 }).filter(Boolean);
 const routeMarkers=activeRegion==='kanto'?Object.entries(catalog.mapSections||{}).map(([key,section])=>{
  const match=key.match(/^ROUTE_(\d+)$/);if(!match||section.region!==activeRegion)return '';
  const number=match[1];if(!catalog.routeMapKeys?.[number])return '';
  const pin={x:Number(section.x)*8+31.55,y:Number(section.y)*8+31.55};
  const x=layout.x+(pin.x/240)*layout.w,y=layout.y+(pin.y/160)*layout.h;
  return '<g class="map-route" data-action="select-route" data-route-number="'+number+'" tabindex="0" role="button" aria-label="Open Route '+number+' overworld"><title>Open Route '+number+' · '+esc(catalog.worldMaps[catalog.routeMapKeys[number]]?.displayName||('Route '+number))+'</title><circle class="route-hit" cx="'+x+'" cy="'+y+'" r="17"/><circle class="route-halo" cx="'+x+'" cy="'+y+'" r="7.2"/><circle class="route-core" cx="'+x+'" cy="'+y+'" r="4.1"/><text class="route-label" x="'+(x+9)+'" y="'+(y+3)+'">R'+number+'</text></g>';
 }).join(''):activeRegion.startsWith('sevii')?Object.entries(catalog.worldMaps||{}).map(([mapName,map])=>{
  if(map.mapType!=='MAP_TYPE_ROUTE')return '';
  const sectionKey=String(map.regionMapSection||'').replace(/^MAPSEC_/,'');
  const section=catalog.mapSections?.[sectionKey];
  if(!section||section.region!==activeRegion)return '';
  const pin={x:Number(section.x)*8+31.55,y:Number(section.y)*8+31.55};
  const x=layout.x+(pin.x/240)*layout.w,y=layout.y+(pin.y/160)*layout.h;
  const rawLabel=String(map.displayName||map.name||sectionKey).replace(/^(One|Two|Three|Four|Five|Six|Seven) Island\s+/,'');
  const markerLabel=rawLabel.length>13?rawLabel.slice(0,12)+'…':rawLabel;
  return '<g class="map-route sevii-map-route" data-action="select-world-map" data-map="'+esc(mapName)+'" tabindex="0" role="button" aria-label="Open '+esc(map.displayName||map.name)+' overworld"><title>Open '+esc(map.displayName||map.name)+' overworld</title><circle class="route-hit" cx="'+x+'" cy="'+y+'" r="17"/><circle class="route-halo" cx="'+x+'" cy="'+y+'" r="7.2"/><circle class="route-core" cx="'+x+'" cy="'+y+'" r="4.1"/><text class="route-label" x="'+(x+9)+'" y="'+(y+3)+'">'+esc(markerLabel)+'</text></g>';
 }).join(''):'';
 const images=`<rect class="overview-sea" width="920" height="520" rx="16"/><image class="region-map-art" href="${mapAsset.href}" x="${layout.x}" y="${layout.y}" width="${layout.w}" height="${layout.h}" preserveAspectRatio="none"/>`;
 const countAt=town=>state.npcs.filter(n=>n.currentLocation===town||n.home===town).length;
 const markers=places.map(({name,x,y})=>{
  const local=activeRegion==='kanto',label=esc(name.replace(/ (City|Town|Island)$/,'')),radius=local?5.3:4.2;
  const labelX=x+radius+5,labelY=y+3;
  return `<g class="map-city ${state.selectedTown===name?'selected':''}" data-action="select-map" data-town="${esc(name)}" tabindex="0" role="button" aria-label="Open ${esc(name)} overworld"><circle class="city-hit" cx="${x}" cy="${y}" r="13"/><circle class="city-halo" cx="${x}" cy="${y}" r="${radius+2.3}"/><circle class="city-core" cx="${x}" cy="${y}" r="${radius}"/><text class="map-place-label ${local?'':'small'}" x="${labelX}" y="${labelY}">${label}</text><text class="map-node-count" x="${labelX}" y="${labelY+9}">${countAt(name)} RES.</text></g>`;
 }).join('');
 const selected=places.find(p=>p.name===state.selectedTown);
 const residents=selected?state.npcs.filter(n=>n.currentLocation===state.selectedTown).slice(0,10).map((n,i)=>{
  const dx=((hash(n.id)%19)-9),dy=((i*7)%17)-8,cx=selected.x+dx,cy=selected.y+dy+10,busy=i%3===0?'busy':'',avatar=npcOverworldSprite(n),f=spriteFrame(avatar,n),pose=npcSpritePose(n,avatar);
  if(!f)return `<circle class="map-dot ${busy}" cx="${cx}" cy="${cy}" r="2.6"><title>${esc(n.name)}</title></circle>`;
  const w=f[0]*.75,h=f[1]*.75,frameX=pose.idleIndex*f[0];
  return `<g class="map-npc ${busy}"><title>${esc(n.name)} · facing ${pose.facing}</title><svg x="${cx-w/2}" y="${cy-h+3}" width="${w}" height="${h}" viewBox="${frameX} 0 ${f[0]} ${f[1]}" preserveAspectRatio="none"><image href="${esc(avatar)}" x="0" y="0" width="${f[2]}" height="${f[3]}"/></svg><circle class="map-npc-pip" cx="${cx}" cy="${cy+3}" r="1.7"/></g>`;
 }).join(''):'';
 return `<svg class="map-svg ${activeRegion==='kanto'?'kanto-overview-map':''}" viewBox="0 0 920 520" role="img" aria-label="Interactive ${mapAsset.label} map. Select any town or route to open its FireRed overworld">${images}${residents}${routeMarkers}${markers}</svg>`;
}
function sceneMapName(){return state.selectedMap||mapForTown(state.selectedTown)||'PalletTown'}
function sceneMapMeta(){return catalog?.worldMaps?.[sceneMapName()]}
function sceneLayout(){const meta=sceneMapMeta();return meta?catalog.worldLayouts?.[meta.layout]:null}
function npcHasSoulBadge(npc){return (npc.badges||[]).some(b=>/soul(?:\s+badge)?/i.test(String(b)))}
function npcHasSurfMove(npc){
 const moveName=move=>String(typeof move==='string'?move:move?.name||'').trim().toLowerCase();
 const currentParty=(npc.team||[]).map((species,index)=>({species,moves:npc.teamMoves?.[index]||[]}));
 const sourceParty=npc.teamUserEdited?[]:(npc.source?.trainerParty||[]);
 return [...currentParty,...sourceParty].some(mon=>Boolean(mon.species)&&((mon.moves||[]).some(move=>moveName(move)==='surf')));
}
function npcCanSurf(npc){return npcHasSoulBadge(npc)&&npcHasSurfMove(npc)}
function isWalkable(layout,x,y){return Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&y>=0&&x<layout.width&&y<layout.height&&layout.walkableSet?.has(`${x},${y}`)}
function isWalkableForNpc(layout,x,y,npc){
 if(!isWalkable(layout,x,y))return false;
 const key=`${x},${y}`;
 if(layout.waterfallSet?.has(key))return false;
 if(layout.waterSet?.has(key)&&!npcCanSurf(npc)&&!isFireRedSwimmer(npc))return false;
 return true;
}
function findWalkableTile(layout,x,y,occupied=new Set(),npc=null){
 const cells=layout.walkableCells||[];let best=null,bestScore=Infinity;
 for(const cell of cells){const key=`${cell[0]},${cell[1]}`;if(occupied.has(key)||!isWalkableForNpc(layout,cell[0],cell[1],npc))continue;const score=Math.abs(cell[0]-x)+Math.abs(cell[1]-y);if(score<bestScore){best=cell;bestScore=score;if(score===0)break}}
 return best;
}

function npcHasTeleport(npc){
 const isTeleport=move=>String(typeof move==='string'?move:move?.name||'').replace(/[^a-z]/gi,'').toLowerCase()==='teleport';
 const partyMoves=(npc?.teamMoves||[]).flatMap(moves=>Array.isArray(moves)?moves:[]);
 const pokemonMoves=(npc?.teamPokemon||[]).flatMap(pokemon=>Array.isArray(pokemon?.moves)?pokemon.moves:[]);
 const sourceParty=npc?.teamUserEdited?[]:(npc?.source?.trainerParty||[]);
 return [...partyMoves,...pokemonMoves,...sourceParty.flatMap(pokemon=>Array.isArray(pokemon?.moves)?pokemon.moves:[])].some(isTeleport);
}
function travelMapIsOutdoor(map){return ['MAP_TYPE_TOWN','MAP_TYPE_ROUTE','MAP_TYPE_OCEAN_ROUTE'].includes(String(map?.mapType||''))}
function gridTilePath(layout,start,goal,npc=null,unrestricted=false){
 if(!layout||!start||!goal)return null;
 const width=Number(layout.width),height=Number(layout.height);
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1)return null;
 const allowed=(x,y)=>x>=0&&y>=0&&x<width&&y<height&&(unrestricted||!layout.walkableSet||isWalkableForNpc(layout,x,y,npc));
 let sx=Number(start.x),sy=Number(start.y),gx=Number(goal.x),gy=Number(goal.y);
 if(![sx,sy,gx,gy].every(Number.isInteger))return null;
 if(!allowed(gx,gy)){const p=unrestricted?null:findWalkableTile(layout,gx,gy,new Set(),npc);if(!p)return null;gx=p[0];gy=p[1]}
 if(!allowed(sx,sy)){const p=unrestricted?null:findWalkableTile(layout,sx,sy,new Set(),npc);if(!p)return null;sx=p[0];sy=p[1]}
 const startKey=sx+','+sy,goalKey=gx+','+gy;if(startKey===goalKey)return [{x:sx,y:sy}];
 const queue=[[sx,sy]],previous=new Map([[startKey,null]]),directions=[[0,-1,'north'],[1,0,'east'],[0,1,'south'],[-1,0,'west']];let found=false;
 for(let head=0;head<queue.length&&!found;head++){const [x,y]=queue[head];for(const [dx,dy,dir] of directions){const nx=x+dx,ny=y+dy,key=nx+','+ny;if(previous.has(key)||!allowed(nx,ny))continue;previous.set(key,{from:x+','+y,dir});queue.push([nx,ny]);if(key===goalKey){found=true;break}}}
 if(!found)return null;
 const path=[];let key=goalKey;while(key){const [x,y]=key.split(',').map(Number),r=previous.get(key);path.push({x,y,dir:r?.dir||''});key=r?.from||null}return path.reverse();
}
const FIRE_RED_ROUTE_EDGE_CACHE=new Map();
function fireRedConnectionPair(fromMap,toMap,connection,npc){
 const cacheKey=[fromMap?.name||fromMap?.displayName,toMap?.name||toMap?.displayName,connection.direction,connection.offset,npcCanSurf(npc)?'surf':'walk',isFireRedSwimmer(npc)?'swimmer':''].join(':');
 if(FIRE_RED_ROUTE_EDGE_CACHE.has(cacheKey))return FIRE_RED_ROUTE_EDGE_CACHE.get(cacheKey);
 const a=catalog.worldLayouts?.[fromMap?.layout],b=catalog.worldLayouts?.[toMap?.layout];
 if(!a||!b)return null;
 const dir=String(connection.direction||'').toLowerCase(),offset=Number(connection.offset)||0,opposite={up:'down',down:'up',left:'right',right:'left'}[dir];if(!opposite)return null;
 const depth=(p,side,l)=>side==='up'?p[1]:side==='down'?l.height-1-p[1]:side==='left'?p[0]:l.width-1-p[0];
 const sources=(a.walkableCells||[]).filter(p=>depth(p,dir,a)<=8&&isWalkableForNpc(a,p[0],p[1],npc));
 const targets=(b.walkableCells||[]).filter(p=>depth(p,opposite,b)<=8&&isWalkableForNpc(b,p[0],p[1],npc));
 let best=null,bestScore=Infinity;
 for(const p of sources)for(const q of targets){
  const align=dir==='up'||dir==='down'?Math.abs(p[0]-(q[0]+offset)):Math.abs(p[1]-(q[1]+offset));
  const score=depth(p,dir,a)*4+depth(q,opposite,b)*4+align*2;
  if(score<bestScore){bestScore=score;best={from:{x:p[0],y:p[1]},to:{x:q[0],y:q[1]},direction:dir}}
  if(score===0){FIRE_RED_ROUTE_EDGE_CACHE.set(cacheKey,best);return best}
 }
 FIRE_RED_ROUTE_EDGE_CACHE.set(cacheKey,best);return best;
}
function findFireRedMapRoute(startName,destinationName,npc){
 if(startName===destinationName)return [];
 if(!catalog.worldMaps?.[destinationName])return null;
 const queue=[startName],previous=new Map([[startName,null]]);let found=false;
 for(let head=0;head<queue.length&&!found;head++){
  const name=queue[head],map=catalog.worldMaps?.[name];if(!map||!travelMapIsOutdoor(map))continue;
  for(const connection of map.connections||[]){
   const targetName=String(connection.targetMap||''),target=catalog.worldMaps?.[targetName];
   if(!target||previous.has(targetName)||!travelMapIsOutdoor(target))continue;
   const pair=fireRedConnectionPair(map,target,connection,npc);if(!pair)continue;
   previous.set(targetName,{fromMap:name,pair});queue.push(targetName);
   if(targetName===destinationName){found=true;break}
  }
 }
 if(!found)return null;
 const edges=[];let cursor=destinationName;
 while(cursor!==startName){const step=previous.get(cursor);if(!step)return null;edges.push({fromMap:step.fromMap,toMap:cursor,fromTile:step.pair.from,toTile:step.pair.to,direction:step.pair.direction});cursor=step.fromMap}
 return edges.reverse();
}
function buildFireRedTravelPath(npc,destinationName){
 const targetMap=catalog.worldMaps?.[destinationName],targetLayout=targetMap&&catalog.worldLayouts?.[targetMap.layout];
 if(!targetMap||!targetLayout)return null;
 let mapName=npc.currentMap||npc.source?.map||TOWN_MAPS[npc.currentLocation]?.mapId||TOWN_MAPS[npc.home]?.mapId||'';
 let map=catalog.worldMaps?.[mapName],layout=map&&catalog.worldLayouts?.[map.layout];if(!map||!layout)return null;
 let position=mapPosition(npc,mapName,layout,new Set());const path=[];
 const append=(id,points)=>{if(points?.length>1)points.slice(1).forEach(p=>path.push({map:id,x:p.x,y:p.y,dir:p.dir||''}))};
 const centerGoal=mapLayout=>findWalkableTile(mapLayout,Math.floor(mapLayout.width/2),Math.floor(mapLayout.height/2),new Set(),npc);
 if(mapName===destinationName){
  const goal=centerGoal(targetLayout);if(!goal)return null;
  const final=gridTilePath(targetLayout,position,{x:goal[0],y:goal[1]},npc);if(!final)return null;
  append(destinationName,final);return path;
 }
 if(!travelMapIsOutdoor(map)){
  let best=null;
  for(const warp of map.warps||[]){
   const exitMapName=String(warp.targetMap||''),exitMap=catalog.worldMaps?.[exitMapName],exitLayout=exitMap&&catalog.worldLayouts?.[exitMap.layout];
   if(!exitMap||!exitLayout||!travelMapIsOutdoor(exitMap))continue;
   const reverse=exitMap.warps?.[Number(warp.targetWarp)||0];
   const exit=findWalkableTile(layout,Number(warp.x),Number(warp.y),new Set(),npc);
   const arrival=reverse?findWalkableTile(exitLayout,Number(reverse.x),Number(reverse.y),new Set(),npc):findWalkableTile(exitLayout,Math.floor(exitLayout.width/2),Math.floor(exitLayout.height/2),new Set(),npc);
   if(!exit||!arrival)continue;
   const segment=gridTilePath(layout,position,{x:exit[0],y:exit[1]},npc);
   if(segment&&(!best||segment.length<best.segment.length))best={exitMapName,exitMap,exitLayout,arrival,segment};
  }
  if(!best)return null;
  append(mapName,best.segment);path.push({map:best.exitMapName,x:best.arrival[0],y:best.arrival[1],dir:'south'});
  mapName=best.exitMapName;map=best.exitMap;layout=best.exitLayout;position={x:best.arrival[0],y:best.arrival[1]};
 }
 if(travelMapIsOutdoor(targetMap)){
  const route=findFireRedMapRoute(mapName,destinationName,npc);if(route===null)return null;
  for(const edge of route){
   const segment=gridTilePath(layout,position,edge.fromTile,npc);if(!segment)return null;append(mapName,segment);
   path.push({map:edge.toMap,x:edge.toTile.x,y:edge.toTile.y,dir:edge.direction});
   mapName=edge.toMap;map=catalog.worldMaps[mapName];layout=catalog.worldLayouts[map.layout];position=edge.toTile;
  }
  const goal=centerGoal(targetLayout);if(!goal)return null;
  const final=gridTilePath(targetLayout,position,{x:goal[0],y:goal[1]},npc);if(!final)return null;append(destinationName,final);
  return path;
 }
 if(String(targetMap.mapType||'')!=='MAP_TYPE_INDOOR')return null;
 let bestPath=null;
 for(const [parentName,parentMap] of Object.entries(catalog.worldMaps||{})){
  if(!travelMapIsOutdoor(parentMap))continue;
  const parentLayout=catalog.worldLayouts?.[parentMap.layout];if(!parentLayout)continue;
  for(const warp of parentMap.warps||[]){
   if(String(warp.targetMap||'')!==destinationName)continue;
   const door=findWalkableTile(parentLayout,Number(warp.x),Number(warp.y),new Set(),npc);if(!door)continue;
   const route=findFireRedMapRoute(mapName,parentName,npc);if(route===null)continue;
   let candidate=path.slice(),candidateMap=mapName,candidateLayout=layout,candidatePos={x:position.x,y:position.y},valid=true;
   for(const edge of route){
    const segment=gridTilePath(candidateLayout,candidatePos,edge.fromTile,npc);if(!segment){valid=false;break}
    if(segment.length>1)segment.slice(1).forEach(p=>candidate.push({map:candidateMap,x:p.x,y:p.y,dir:p.dir||''}));
    candidate.push({map:edge.toMap,x:edge.toTile.x,y:edge.toTile.y,dir:edge.direction});
    candidateMap=edge.toMap;const nextMap=catalog.worldMaps[candidateMap];candidateLayout=catalog.worldLayouts[nextMap.layout];candidatePos={x:edge.toTile.x,y:edge.toTile.y};
   }
   if(!valid)continue;
   const approach=gridTilePath(candidateLayout,candidatePos,{x:door[0],y:door[1]},npc);if(!approach)continue;
   if(approach.length>1)approach.slice(1).forEach(p=>candidate.push({map:parentName,x:p.x,y:p.y,dir:p.dir||''}));
   const reverse=targetMap.warps?.[Number(warp.targetWarp)||0];
   const arrival=reverse?findWalkableTile(targetLayout,Number(reverse.x),Number(reverse.y),new Set(),npc):centerGoal(targetLayout);
   const goal=centerGoal(targetLayout);if(!arrival||!goal)continue;
   candidate.push({map:destinationName,x:arrival[0],y:arrival[1],dir:'south'});
   const inside=gridTilePath(targetLayout,{x:arrival[0],y:arrival[1]},{x:goal[0],y:goal[1]},npc);if(!inside)continue;
   if(inside.length>1)inside.slice(1).forEach(p=>candidate.push({map:destinationName,x:p.x,y:p.y,dir:p.dir||''}));
   if(!bestPath||candidate.length<bestPath.length)bestPath=candidate;
  }
 }
 return bestPath;
}
function travelLocationForMap(npc,mapName){return String(npc?.currentRegion||'').toLowerCase()==='hoenn'?hoennMapDisplayName(mapName):(catalog.worldMaps?.[mapName]?.displayName||mapName)}
function startNpcTravel(npc,destination,region,options={}){
 const destinationRegion=region==='hoenn'?'hoenn':'kanto';
 const spec=destination&&typeof destination==='object'?destination:null;
 const destinationLabel=String(spec?.label||spec?.name||destination||'').trim();
 const mapRef=String(spec?.mapId||spec?.id||destinationLabel).trim();
 const destinationMap=destinationRegion==='hoenn'
  ?(catalog.emeraldPlaces||[]).find(p=>p.game==='emerald'&&(p.id===mapRef||p.name===destinationLabel||normalizeHoennMapKey(p.id)===normalizeHoennMapKey(mapRef)))?.id||(destinationLabel==='Battle Frontier'?'BattleFrontier_OutsideWest':'')
  :(TOWN_MAPS[mapRef]?.mapId||(catalog.worldMaps?.[mapRef]?mapRef:Object.entries(catalog.worldMaps||{}).find(([,m])=>m.displayName===destinationLabel||m.name===destinationLabel)?.[0]||''));
 if(!destinationMap)return false;
 if(npcHasTeleport(npc)&&!options.forceWalk){
  npc.travelPath=[];npc.travelGoal=null;npc.travelPlanning=false;npc.currentRegion=destinationRegion;npc.currentLocation=destinationLabel;npc.currentMap=destinationMap;npc.mapPosition=null;npc.patrolOrigin=null;npc.isWalking=false;
  npc.memories=[...(npc.memories||[]),'Used Pokémon Teleport to travel to '+destinationLabel+'.'].slice(-24);
  addFeed('✦','<strong>'+esc(npc.name)+'</strong> used Teleport to reach '+esc(destinationLabel)+'.');return true;
 }
 if(destinationRegion!==(npc.currentRegion||(String(npc.game||'').toLowerCase()==='emerald'?'hoenn':'kanto')))return false;
 if(destinationRegion==='hoenn'){
  if(npc.travelPlanning)return false;
  npc.travelPlanning=true;
  buildHoennTravelPath(npc,destinationMap).then(path=>{
   const current=state?.npcs?.find(person=>String(person.id)===String(npc.id));if(!current)return;
   current.travelPlanning=false;
   if(!Array.isArray(path)){current.travelRetryAt=state.minute+60;queuePersist();return}
   current.travelGoal={region:'hoenn',location:destinationLabel,mapId:destinationMap};current.travelPath=path;current.travelRetryAt=0;queuePersist();
   if(!path.length){current.currentRegion='hoenn';current.currentLocation=destinationLabel;current.currentMap=destinationMap;current.travelGoal=null;current.isWalking=false}
  }).catch(error=>{
   console.warn('Could not plan Emerald NPC travel',npc.name,error);
   const current=state?.npcs?.find(person=>String(person.id)===String(npc.id));if(current){current.travelPlanning=false;current.travelRetryAt=state.minute+60;queuePersist()}
  });
  return true;
 }
 if(npc.travelPlanning)return false;
 const path=buildFireRedTravelPath(npc,destinationMap);if(!Array.isArray(path))return false;
 npc.travelGoal={region:'kanto',location:destinationLabel,mapId:destinationMap};npc.travelPath=path;npc.travelRetryAt=0;
 if(!path.length){npc.currentLocation=destinationLabel;npc.currentMap=destinationMap;npc.travelGoal=null;npc.isWalking=false}
 return true;
}
function advanceNpcTravel(npc){
 if(!Array.isArray(npc.travelPath)||!npc.travelPath.length)return {moved:false,mapChanged:false};
 const previousMap=npc.currentMap||'',limit=state.speed>=15?4:state.speed>=5?2:1;
 let lastMap=previousMap,lastX=Number(npc.mapPosition?.x),lastY=Number(npc.mapPosition?.y),moved=false;
 for(let i=0;i<limit&&npc.travelPath.length;i++){
  const next=npc.travelPath.shift();if(!next)break;
  if(lastMap===next.map&&Number.isFinite(lastX)&&Number.isFinite(lastY)){
   const dx=next.x-lastX,dy=next.y-lastY;if(Math.abs(dx)+Math.abs(dy)===1)npc.facingDirection=dx>0?'east':dx<0?'west':dy>0?'south':'north';
  }else if(next.dir)npc.facingDirection=next.dir;
  npc.currentMap=next.map;npc.currentRegion=npc.travelGoal?.region||npc.currentRegion;
  npc.mapPosition={map:next.map,x:Number(next.x),y:Number(next.y)};npc.patrolOrigin={map:next.map,x:Number(next.x),y:Number(next.y)};
  npc.currentLocation=travelLocationForMap(npc,next.map);npc.isWalking=true;moved=true;lastX=Number(next.x);lastY=Number(next.y);lastMap=next.map;
 }
 if(!npc.travelPath.length&&npc.travelGoal){
  const goal=npc.travelGoal; npc.currentRegion=goal.region;npc.currentLocation=goal.location;npc.currentMap=goal.mapId;
  npc.travelGoal=null;npc.travelPlanning=false;npc.patrolOrigin=npc.mapPosition?{...npc.mapPosition}:null;
  npc.memories=[...(npc.memories||[]),'Arrived in '+goal.location+'.'].slice(-24);addFeed('⌖','<strong>'+esc(npc.name)+'</strong> arrived in '+esc(goal.location)+'.');
 }
 if(!npc.travelPath.length)npc.isWalking=false;
 return {moved,mapChanged:previousMap!==lastMap};
}

function mapPosition(npc,mapName,layout,occupied=new Set()){
 let pos=npc.mapPosition;
 if(pos?.map===mapName&&isWalkableForNpc(layout,Number(pos.x),Number(pos.y),npc)&&!occupied.has(`${pos.x},${pos.y}`)){
  pos.x=Number(pos.x);pos.y=Number(pos.y);
  if(npc.patrolOrigin?.map!==mapName)npc.patrolOrigin={map:mapName,x:pos.x,y:pos.y};
  occupied.add(`${pos.x},${pos.y}`);return pos;
 }
 const src=npc.source||{};let x=src.map===mapName?Number(src.x):NaN,y=src.map===mapName?Number(src.y):NaN;
 if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||y<0||x>=layout.width||y>=layout.height){const cells=layout.walkableCells||[],cell=cells[hash(`${npc.id}:${mapName}:spawn`)%Math.max(1,cells.length)]||[1,1];x=cell[0];y=cell[1]}
 if(!isWalkableForNpc(layout,x,y,npc)||occupied.has(`${x},${y}`)){
  const nearest=findWalkableTile(layout,x,y,occupied,npc);if(nearest){x=nearest[0];y=nearest[1]}
 }
 npc.mapPosition={map:mapName,x,y};npc.patrolOrigin={map:mapName,x,y};npc.isWalking=false;npc.facingDirection=fireRedInitialFacing(npc,npc.facingDirection||'south');occupied.add(`${x},${y}`);return npc.mapPosition;
}
function npcSpritePose(npc,avatar){
 const frame=spriteFrame(avatar,npc)||[16,32,160,32],count=Math.max(1,Math.round(frame[2]/Math.max(1,frame[0])));
 const facing=['north','east','south','west'].includes(npc?.facingDirection)?npc.facingDirection:'south';
 const idleIndex={south:0,north:1,west:2,east:2}[facing];
 const walkingFrames={south:[3,4],north:[5,6],west:[7,8],east:[7,8]}[facing];
 const clamp=index=>Math.min(count-1,Math.max(0,index));
 const idleFrameIndex=clamp(idleIndex);
 const pct=index=>`${(clamp(index)/Math.max(1,count-1))*100}%`;
 return {frame,count,facing,idleIndex:idleFrameIndex,idlePosition:pct(idleFrameIndex),walkFrameA:pct(walkingFrames[0]),walkFrameB:pct(walkingFrames[1]),flip:facing==='east'?-1:1};
}
function npcSpritePoseVars(npc,avatar){
 const pose=npcSpritePose(npc,avatar);
 return `--idle-frame:${pose.idlePosition};--walk-frame-a:${pose.walkFrameA};--walk-frame-b:${pose.walkFrameB};--sprite-flip:${pose.flip}`;
}
function applyNpcSpritePose(el,npc,avatar=npcOverworldSprite(npc)){
 const pose=npcSpritePose(npc,avatar),character=el.querySelector('.world-overworld-character');
 el.style.setProperty('--sprite',`url('${avatar}')`);
 el.style.setProperty('--sheet-w',(pose.frame[2]/pose.frame[0]*100)+'%');
 if(character){
  character.style.setProperty('--idle-frame',pose.idlePosition);
  character.style.setProperty('--walk-frame-a',pose.walkFrameA);
  character.style.setProperty('--walk-frame-b',pose.walkFrameB);
  character.style.setProperty('--sprite-flip',pose.flip);
 }
 el.dataset.facing=pose.facing;
 el.classList.toggle('is-walking',!!npc.isWalking&&pose.count>=9);
}
function renderSceneFollower(npc,pos,mapName){
 const index=activeNpcFollowerIndex(npc);
 if(index<0||!npcPokemonNameAt(npc,index))return '';
 const info=heartGoldFollowerInfo(npc,index,npcPokemonNameAt(npc,index));
 if(!info.src)return '';
 const followerPos=npcFollowerTile(npc,pos,mapName),size=info.large?64:40;
 const frame=heartGoldFollowerFrame(npc),classes='world-overworld-follower'+(info.isHeartGold?' is-heartgold':' is-fallback')+(info.shiny?' is-shiny':'')+(info.noShadow?' no-shadow':'');
 const markup='<span class="'+classes+'" data-npc-id="'+esc(npc.id)+'" data-map="'+esc(mapName)+'" data-gfx="'+(info.gfx||0)+'" data-shiny="'+(info.shiny?'1':'0')+'" title="'+esc((info.shiny?'Shiny ':'')+info.name+' · '+info.genderLabel)+'" aria-label="'+esc((info.shiny?'Shiny ':'')+info.name+' following '+npc.name)+'" style="left:'+((followerPos.x+.5)*32)+'px;top:'+((followerPos.y+1)*32)+'px;width:'+size+'px;height:'+size+'px;z-index:'+(10+followerPos.y)+';--follower-frame:'+frame+';background-image:url(&quot;'+esc(info.src)+'&quot;)"></span>';
 if(info.isHeartGold&&info.shiny){
  heartGoldShinyFollowerSprite(info.gfx).then(source=>{
   const followers=[...document.querySelectorAll('.world-overworld-follower[data-gfx="'+info.gfx+'"][data-shiny="1"]')];
   if(!source){followers.forEach(element=>element.classList.add('is-shiny-fallback'));return}
   followers.forEach(element=>{element.style.backgroundImage='url("'+source+'")';element.classList.remove('is-shiny-fallback')});
  }).catch(()=>{});
 }
 return markup;
}
function renderSceneNpc(npc,pos,layout){
 const avatar=npcOverworldSprite(npc),frame=spriteFrame(avatar,npc)||[16,32,160,32],tile=32;
 npc.facingDirection=npc.facingDirection||fireRedInitialFacing(npc,'south');npc.isWalking=false;
 const width=frame[0]*2,height=frame[1]*2,sheetW=frame[2]/frame[0]*100;
 return '<button class="world-overworld-npc" type="button" data-action="inspect-person" data-id="'+esc(npc.id)+'" aria-label="Open '+esc(npc.name)+' profile" title="'+esc(npc.name)+' · '+esc(npc.occupation)+'" data-facing="'+esc(npc.facingDirection)+'" style="left:'+((pos.x+.5)*tile)+'px;top:'+((pos.y+1)*tile)+'px;width:'+width+'px;height:'+height+'px;z-index:'+(10+pos.y)+';--sprite:url(\''+esc(avatar)+'\');--sheet-w:'+sheetW+'%;'+npcSpritePoseVars(npc,avatar)+'"><i class="world-overworld-character" aria-hidden="true"></i></button>';
}

function renderLegendaryOverworldPokemon(mapName,game='firered'){
 const spawns=game==='emerald'?LEGENDARY_HOENN_OVERWORLD_SPAWNS:LEGENDARY_FIRERED_OVERWORLD_SPAWNS;
 return spawns.filter(spawn=>spawn.map===mapName).map(spawn=>{
  const species=legendarySpeciesForDex(spawn.dex),name=species?.name||'Legendary Pokémon';
  const src=HEARTGOLD_OVERWORLD_ROOT+String(spawn.gfx).padStart(4,'0')+'.png',left=(spawn.x+.5)*32,top=(spawn.y+1)*32;
  const locationGame=spawn.game==='emerald'?'Hoenn · Pokémon Emerald':'Kanto / Sevii · FireRed';
  return '<button class="world-overworld-npc world-overworld-legendary" type="button" data-action="legendary-detail" data-dex="'+spawn.dex+'" data-game="'+(spawn.game||'firered')+'" aria-label="Inspect '+esc(name)+'" title="'+esc(name+' · '+locationGame+' · animated HeartGold overworld encounter')+'" style="left:'+left+'px;top:'+top+'px;width:64px;height:64px;z-index:'+(10+spawn.y)+';--heartgold-pokemon-sprite:url(&quot;'+esc(src)+'&quot;);--heartgold-pokemon-frame:2"><i class="world-overworld-legendary-character" aria-hidden="true"></i></button>';
 }).join('');
}
function renderWarpButtons(map,layout,sourceMapName=sceneMapName()){
 const seen=new Set();return (map.warps||[]).map(warp=>{
  const x=Number(warp.x),y=Number(warp.y),target=String(warp.targetMap||''),targetWarp=Number(warp.targetWarp)||0;
  if(!target||!catalog.worldMaps[target]||!Number.isInteger(x)||!Number.isInteger(y)||x<0||y<0||x>=layout.width||y>=layout.height)return '';
  const signature=`${x},${y},${target},${targetWarp}`;if(seen.has(signature))return '';seen.add(signature);
  return `<button class="world-map-door" type="button" data-action="enter-warp" data-target-map="${esc(target)}" data-source-map="${esc(sourceMapName)}" data-target-warp="${targetWarp}" data-source-x="${x}" data-source-y="${y}" style="left:${x*32}px;top:${y*32}px" aria-label="Enter ${esc(catalog.worldMaps[target].displayName)}" title="Enter ${esc(catalog.worldMaps[target].displayName)}"><span>↗</span></button>`;
 }).join('');
}
function renderFireRedConnectionButtons(map,layout){
 return (map.connections||[]).map(connection=>{
  const targetName=String(connection.targetMap||''),target=catalog.worldMaps?.[targetName];
  if(!target)return '';
  const direction=String(connection.direction||'').toLowerCase(),offset=Number(connection.offset)||0;
  const saffronFrame=map?.name==='SaffronCity';
  // The 48×40 connection grid is embedded in the full 66×55 city at (10,7).
  const frame=saffronFrame?{x:10,y:7,width:48,height:40}:{x:0,y:0,width:layout.width,height:layout.height};
  const clamp=(value,max)=>Math.max(0,Math.min(max-1,value));
  let x,y,arrow;
  if(direction==='up'||direction==='down'){
   x=clamp(frame.x+Math.floor(frame.width/2)+(saffronFrame?0:offset),layout.width);y=frame.y+(direction==='up'?0:frame.height-1);arrow=direction==='up'?'↑':'↓';
  }else if(direction==='left'||direction==='right'){
   x=frame.x+(direction==='left'?0:frame.width-1);y=clamp(frame.y+Math.floor(frame.height/2)+(saffronFrame?0:offset),layout.height);arrow=direction==='left'?'←':'→';
  }else return '';
  const label=String(target.displayName||target.name||targetName);
  return `<button class="world-map-connection" type="button" data-action="select-world-map" data-map="${esc(targetName)}" style="left:${x*32}px;top:${y*32}px" aria-label="Travel to ${esc(label)} (${esc(direction)})" title="${esc(label)} · ${esc(direction)} connection"><span>${arrow}</span></button>`;
 }).join('');
}
const SAFARI_ZONE_OUTDOOR_MAPS=Object.freeze(['SafariZone_North','SafariZone_West','SafariZone_Center','SafariZone_East']);
const SAFARI_ZONE_ATLAS_ORIGINS=Object.freeze({
 SafariZone_North:{x:0,y:-40},
 SafariZone_West:{x:-48,y:-9},
 SafariZone_Center:{x:0,y:0},
 SafariZone_East:{x:51,y:0}
});
function buildFireRedConnectedLayout(rootMapName){
 const rootMap=catalog.worldMaps?.[rootMapName],rootLayout=rootMap?catalog.worldLayouts?.[rootMap.layout]:null;
 if(!rootMap||!rootLayout)return null;
 // Safari Zone areas are separate FireRed maps joined by warp pairs, not route connections.
 // Lay the four outdoor areas out as one atlas while retaining their original map IDs,
 // local tile coordinates, NPCs and door warps.
 if(SAFARI_ZONE_OUTDOOR_MAPS.includes(rootMapName)){
  const entries=SAFARI_ZONE_OUTDOOR_MAPS.map(id=>[id,SAFARI_ZONE_ATLAS_ORIGINS[id]]).filter(([id])=>catalog.worldMaps?.[id]&&catalog.worldLayouts?.[catalog.worldMaps[id].layout]);
  if(entries.length!==SAFARI_ZONE_OUTDOOR_MAPS.length)return null;
  let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
  for(const [id,origin] of entries){
   const layout=catalog.worldLayouts[catalog.worldMaps[id].layout];
   minX=Math.min(minX,origin.x);minY=Math.min(minY,origin.y);
   maxX=Math.max(maxX,origin.x+layout.width);maxY=Math.max(maxY,origin.y+layout.height);
  }
  const maps=entries.map(([id,origin])=>{
   const map=catalog.worldMaps[id],layout=catalog.worldLayouts[map.layout];
   return {id,map,layout,x:origin.x-minX,y:origin.y-minY};
  }).sort((a,b)=>a.y-b.y||a.x-b.x||a.id.localeCompare(b.id));
  return {maps,width:maxX-minX,height:maxY-minY,rootMapName};
 }
 const isOutdoor=map=>['MAP_TYPE_TOWN','MAP_TYPE_ROUTE'].includes(String(map?.mapType||''));
 const positions=new Map([[rootMapName,{x:0,y:0}]]),queue=[rootMapName];
 while(queue.length){
  const mapName=queue.shift(),map=catalog.worldMaps?.[mapName],layout=map?catalog.worldLayouts?.[map.layout]:null;
  if(!map||!layout||!isOutdoor(map))continue;
  for(const connection of map.connections||[]){
   const targetName=String(connection.targetMap||''),target=catalog.worldMaps?.[targetName],targetLayout=target?catalog.worldLayouts?.[target.layout]:null;
   // The full Saffron City map already connects all four surrounding routes. Its
   // legacy 48×40 connector is a cropped duplicate at the same atlas origin;
   // drawing it over the town hides the real entrances and NPC placements.
   if(targetName==='SaffronCity_Connection'&&positions.has('SaffronCity'))continue;
   if(!target||!targetLayout||!isOutdoor(target)||positions.has(targetName))continue;
   const offset=Number(connection.offset)||0,origin=positions.get(mapName);
   // Saffron's route junction is the legacy 48×40 grid embedded at (10,7)
   // inside the full 66×55 city artwork. Calculate its four routes from that
   // frame rather than from the outer city bounds.
   const sourceFrame=mapName==='SaffronCity'
    ?{x:origin.x+10,y:origin.y+7,width:48,height:40}
    :{x:origin.x,y:origin.y,width:layout.width,height:layout.height};
   let next;
   if(connection.direction==='up')next={x:sourceFrame.x+offset,y:sourceFrame.y-targetLayout.height};
   else if(connection.direction==='down')next={x:sourceFrame.x+offset,y:sourceFrame.y+sourceFrame.height};
   else if(connection.direction==='left')next={x:sourceFrame.x-targetLayout.width,y:sourceFrame.y+offset};
   else if(connection.direction==='right')next={x:sourceFrame.x+sourceFrame.width,y:sourceFrame.y+offset};
   else continue;
   // Routes in FireRed still point at SaffronCity_Connection. Resolve that
   // junction to the full Saffron map, backing out the embedded (10,7) offset,
   // so approaching from any side shows one complete city rather than a crop.
   if(targetName==='SaffronCity_Connection'&&!positions.has('SaffronCity')&&catalog.worldMaps?.SaffronCity&&catalog.worldLayouts?.[catalog.worldMaps.SaffronCity.layout]){
    positions.set('SaffronCity',{x:next.x-10,y:next.y-7});queue.push('SaffronCity');
   }else{
    positions.set(targetName,next);queue.push(targetName);
   }
  }
 }
 const canonicalAnchor=['PalletTown','OneIsland','TwoIsland','ThreeIsland','FourIsland','FiveIsland','SixIsland','SevenIsland'].find(id=>positions.has(id));
 // When Saffron City itself is selected, keep it as the atlas root so its
 // full-size map, original NPC placements and building warps are actually shown.
 // Other Kanto views retain the shared Pallet Town-anchored regional atlas.
 if(canonicalAnchor&&canonicalAnchor!==rootMapName&&rootMapName!=='SaffronCity')return buildFireRedConnectedLayout(canonicalAnchor);
 let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
 for(const [id,origin] of positions){
  const map=catalog.worldMaps[id],layout=catalog.worldLayouts[map.layout];
  minX=Math.min(minX,origin.x);minY=Math.min(minY,origin.y);
  maxX=Math.max(maxX,origin.x+layout.width);maxY=Math.max(maxY,origin.y+layout.height);
 }
 const maps=[...positions.entries()].map(([id,origin])=>{
  const map=catalog.worldMaps[id],layout=catalog.worldLayouts[map.layout];
  return {id,map,layout,x:origin.x-minX,y:origin.y-minY};
 }).sort((a,b)=>a.y-b.y||a.x-b.x||a.id.localeCompare(b.id));
 return {maps,width:maxX-minX,height:maxY-minY,rootMapName};
}

function fireRedRegionLabel(mapName,map){
 const sectionKey=String(map?.regionMapSection||'').replace(/^MAPSEC_/,'');
 const region=catalog.mapSections?.[sectionKey]?.region||'';
 const labels={sevii123:'SEVII ISLANDS · 1–3',sevii45:'SEVII ISLANDS · 4–5',sevii67:'SEVII ISLANDS · 6–7'};
 if(labels[region])return labels[region]+' · FIRE RED';
 if(/^(One|Two|Three|Four|Five|Six|Seven)Island/.test(String(mapName||'')))return 'SEVII ISLANDS · FIRE RED';
 return 'KANTO · FIRE RED';
}

function renderWorldScene(){
 const mapName=sceneMapName(),map=catalog.worldMaps?.[mapName],layout=map?catalog.worldLayouts?.[map.layout]:null;
 if(!map||!layout)return '<div class="world-map-experience"><div class="world-map-unavailable">The original FireRed map data could not be found.</div><button class="btn btn-light btn-sm" data-action="back-overview">← Regional overview</button></div>';
 const composite=buildFireRedConnectedLayout(mapName);if(!composite)return '<div class="world-map-experience"><div class="world-map-unavailable">The connected FireRed maps could not be assembled.</div></div>';
 const safariZoneAtlas=SAFARI_ZONE_OUTDOOR_MAPS.includes(mapName);
 const residentMaps=safariZoneAtlas?SAFARI_ZONE_OUTDOOR_MAPS:[mapName];
 const residents=state.npcs.filter(n=>residentMaps.includes(n.currentMap||n.source?.map)).sort((a,b)=>String(a.id).localeCompare(String(b.id))),selected=residents.find(n=>n.id===state.selectedId)||residents[0];
 const residentList=residents.length?residents.map(n=>'<button class="town-resident-row '+(selected?.id===n.id?'selected':'')+'" data-action="inspect-person" data-id="'+esc(n.id)+'">'+face(n,'mini-portrait')+'<span><strong>'+esc(n.name)+'</strong><small>'+esc(n.occupation)+' · '+esc(n.source?.graphicsId||'FireRed resident')+'</small></span><i>↗</i></button>').join(''):'<div class="empty-state">No FireRed event characters are placed on this map.</div>';
 const connections=safariZoneAtlas
  ?SAFARI_ZONE_OUTDOOR_MAPS.filter(targetName=>targetName!==mapName).map(targetName=>'<button class="world-map-link" data-action="select-world-map" data-map="'+esc(targetName)+'">'+esc(catalog.worldMaps[targetName].displayName)+' <small>view area</small></button>').join('')
  :(map.connections||[]).map(c=>({...c,targetMap:c.targetMap==='SaffronCity_Connection'?'SaffronCity':c.targetMap})).filter(c=>catalog.worldMaps[c.targetMap]).map(c=>'<button class="world-map-link" data-action="select-world-map" data-map="'+esc(c.targetMap)+'">'+esc(catalog.worldMaps[c.targetMap].displayName)+' <small>'+esc(c.direction||'connected')+'</small></button>').join('');
 const submaps=composite.maps.map(record=>{
  const mapResidents=state.npcs.filter(n=>(n.currentMap||n.source?.map)===record.id).sort((a,b)=>String(a.id).localeCompare(String(b.id))),occupied=new Set();
  const positions=new Map(mapResidents.map(n=>[n.id,mapPosition(n,record.id,record.layout,occupied)]));
  const npcMarks=[...mapResidents].sort((a,b)=>positions.get(a.id).y-positions.get(b.id).y).map(n=>{const pos=positions.get(n.id);return renderSceneFollower(n,pos,record.id)+renderSceneNpc(n,pos,record.layout)}).join('')+renderLegendaryOverworldPokemon(record.id);
  const left=record.x*32,top=record.y*32,width=record.layout.width*32,height=record.layout.height*32;
  const areaLabel=SAFARI_ZONE_OUTDOOR_MAPS.includes(record.id)?'<div class="safari-zone-area-label">'+esc(record.map.displayName||record.map.name)+'</div>':'';
  return '<div class="world-map-submap" data-world-map-id="'+esc(record.id)+'" data-world-map-type="'+esc(record.map.mapType||'')+'" data-world-x="'+record.x+'" data-world-y="'+record.y+'" title="'+esc(record.map.displayName||record.map.name)+'" style="left:'+left+'px;top:'+top+'px;width:'+width+'px;height:'+height+'px">'+
   '<div class="world-overworld-stage" style="width:'+width+'px;height:'+height+'px">'+
    '<img class="world-overworld-base" src="'+esc(record.layout.base)+'" alt="" draggable="false">'+
    '<div class="world-overworld-npc-layer">'+npcMarks+'</div>'+
    '<img class="world-overworld-front" src="'+esc(record.layout.front)+'" alt="" draggable="false">'+
    '<div class="world-overworld-door-layer">'+areaLabel+renderWarpButtons(record.map,record.layout,record.id)+(record.id==='SaffronCity'?renderFireRedConnectionButtons(record.map,record.layout):'')+'</div>'+
   '</div></div>';
 }).join('');
 const atlas='<div class="world-map-atlas" style="width:'+(composite.width*32)+'px;height:'+(composite.height*32)+'px">'+submaps+'</div>';
 const canReturn=state.mapReturn&&!(map.warps||[]).some(w=>catalog.worldMaps?.[w.targetMap]?.warps?.[Number(w.targetWarp)]);
 const returnControl=canReturn?'<button class="world-map-return-btn" data-action="return-previous-map">← Return to '+esc(catalog.worldMaps[state.mapReturn.map]?.displayName||'previous area')+'</button>':'';
 const stage='<div class="world-map-camera" data-map-camera data-camera-kind="firered" data-map-name="'+esc(mapName)+'" tabindex="0" role="region" aria-label="'+esc(map.displayName||map.name)+' connected FireRed overworld. Drag to pan and scroll to zoom.">'+
  '<div class="world-map-scroll-space"><div class="world-map-scaled-surface">'+atlas+'</div></div></div>';
 const inspector=renderWorldMapInspector({
  regionLabel:safariZoneAtlas?'SAFARI ZONE · FIRE RED':fireRedRegionLabel(mapName,map),
  title:safariZoneAtlas?'Safari Zone':map.displayName||map.name,
  description:safariZoneAtlas?'All four original FireRed Safari Zone outdoor areas are shown together. Use the area links or the original warp doors to move between zones; rest houses remain separate interiors.':'Original FireRed routes and towns stitched together using the game’s map connections.',
  mapInfo:safariZoneAtlas?'4 outdoor areas · '+composite.width+' × '+composite.height+' tiles':'MAP '+esc(mapName)+' · '+layout.width+' × '+layout.height+' tiles · '+composite.maps.length+' connected areas',
  residents:residents,
  residentList:residentList,
  connections:connections,
  returnControl:returnControl,
  residentUnit:'RESIDENTS'
 });
 return '<div class="world-map-experience firered-map-experience">'+stage+inspector+'</div>';
}

function setupMapCamera(){
 const camera=root.querySelector('.world-map-camera[data-camera-kind="firered"]');if(!camera)return;
 const mapName=camera.dataset.mapName,map=catalog.worldMaps?.[mapName],layout=map?catalog.worldLayouts?.[map.layout]:null;
 const submap=[...root.querySelectorAll('.world-map-submap')].find(el=>el.dataset.worldMapId===mapName);
 const originX=Number(submap?.dataset.worldX)||0,originY=Number(submap?.dataset.worldY)||0;
 const spawn=state.mapCameraTarget?.map===mapName?state.mapCameraTarget:null;
 const hasSaved=state.mapCameraScroll?.map===mapName;
 const target=spawn?{x:originX+Number(spawn.x||0),y:originY+Number(spawn.y||0)}:(!hasSaved&&layout?{x:originX+layout.width/2,y:originY+layout.height/2}:null);
 setupWorldMapCamera(camera,'firered',mapName,target);
 if(spawn)state.mapCameraTarget=null;
}

function handleMapCameraKeydown(e){
 if(currentView!=='town'||/^INPUT$|^TEXTAREA$|^SELECT$/.test(e.target?.tagName||'')||e.target?.isContentEditable)return;
 const moves={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]},move=moves[e.key];if(!move)return;
 const camera=root.querySelector('.world-map-camera');if(!camera)return;
 e.preventDefault();camera.scrollBy({left:move[0]*160,top:move[1]*160,behavior:'auto'});
}
function updateWorldMapSpritePositions(){
 if(currentView!=='town'||!root)return;
 root.querySelectorAll('.world-map-submap[data-world-map-id]').forEach(submap=>{
  const mapName=submap.dataset.worldMapId,map=catalog.worldMaps?.[mapName],layout=map?catalog.worldLayouts?.[map.layout]:null;if(!map||!layout)return;
  const residents=state.npcs.filter(n=>(n.currentMap||n.source?.map)===mapName),occupied=new Set();
  residents.forEach(n=>mapPosition(n,mapName,layout,occupied));
  const byId=new Map(residents.map(n=>[String(n.id),n]));
  submap.querySelectorAll('.world-overworld-npc').forEach(el=>{
   const npc=byId.get(String(el.dataset.id));if(!npc)return;
   const pos=mapPosition(npc,mapName,layout,new Set()),avatar=npcOverworldSprite(npc);
   el.style.left=((pos.x+.5)*32)+'px';el.style.top=((pos.y+1)*32)+'px';el.style.zIndex=String(10+pos.y);
   applyNpcSpritePose(el,npc,avatar);
   updateNpcFollowerSprite(npc,pos,mapName,submap);
  });
 });
}

function refreshFireRedOverworldScene(){
 if(currentView!=='town'||!root)return;
 root.querySelectorAll('.world-map-submap[data-world-map-id]').forEach(submap=>{
  const mapName=submap.dataset.worldMapId,map=catalog.worldMaps?.[mapName],layout=map?catalog.worldLayouts?.[map.layout]:null;
  const layer=submap.querySelector('.world-overworld-npc-layer');
  if(!map||!layout||!layer)return;
  const residents=state.npcs.filter(n=>(n.currentMap||n.source?.map)===mapName).sort((a,b)=>String(a.id).localeCompare(String(b.id))),occupied=new Set();
  const positions=new Map(residents.map(n=>[n.id,mapPosition(n,mapName,layout,occupied)]));
  const npcMarks=residents.slice().sort((a,b)=>positions.get(a.id).y-positions.get(b.id).y).map(n=>{
   const pos=positions.get(n.id);return renderSceneFollower(n,pos,mapName)+renderSceneNpc(n,pos,layout);
  }).join('')+renderLegendaryOverworldPokemon(mapName);
  layer.innerHTML=npcMarks;
 });
}

function wanderWorldMapResidents(){
 if(currentView!=='town'||!state.running)return;
 const mapNames=[...root.querySelectorAll('.world-map-submap[data-world-map-id]')].map(el=>el.dataset.worldMapId);
 mapNames.forEach(wanderWorldMapResidentsOnMap);
}
function wanderWorldMapResidentsOnMap(mapName){
 const map=catalog.worldMaps?.[mapName],layout=map?catalog.worldLayouts?.[map.layout]:null;if(!map||!layout?.walkableCells?.length)return;
 const residents=state.npcs.filter(n=>(n.currentMap||n.source?.map)===mapName).sort((a,b)=>String(a.id).localeCompare(String(b.id))),occupied=new Set();
 residents.forEach(n=>{const pos=mapPosition(n,mapName,layout,occupied);occupied.add(pos.x+','+pos.y)});
 const vectors={north:{x:0,y:-1,dir:'north'},east:{x:1,y:0,dir:'east'},south:{x:0,y:1,dir:'south'},west:{x:-1,y:0,dir:'west'}},lookOrder=['north','east','south','west'];
 residents.forEach(n=>{
  const pos=n.mapPosition;if(!pos)return;
  if(n.travelPath?.length){n.isWalking=true;return}
  const seed=hash(n.id+':'+state.day+':'+state.minute+':walk'),policy=fireRedMovementPolicy(n);
  if(policy.lookAround){
   if(seed%5===0){
    const options=policy.faceDirections?.length?policy.faceDirections:lookOrder;
    if(policy.rotate){const at=Math.max(0,lookOrder.indexOf(n.facingDirection||'south')),step=policy.type==='ROTATE_COUNTERCLOCKWISE'?-1:1;n.facingDirection=lookOrder[(at+step+lookOrder.length)%lookOrder.length]}
    else n.facingDirection=options[(Math.floor(state.minute/15)+seed%options.length)%options.length];
   }
   n.isWalking=false;return;
  }
  if(policy.stationary){n.isWalking=false;return}
  if(policy.inPlace){n.isWalking=seed%3===0;return}
  if(!policy.directions.length||seed%(policy.slower?7:4)===0){n.isWalking=false;return}
  if(!policy.sequence&&seed%4===0){n.isWalking=false;return}
  const origin=n.patrolOrigin?.map===mapName?n.patrolOrigin:pos,rangeX=Number.isFinite(Number(n.source?.movementRangeX))?Math.max(0,Number(n.source.movementRangeX)):2,rangeY=Number.isFinite(Number(n.source?.movementRangeY))?Math.max(0,Number(n.source.movementRangeY)):2;
  let choices=policy.directions.map((dir,index)=>({...vectors[dir],rank:(index+seed)%policy.directions.length}));
  if(policy.sequence){const index=Number(n.movementIndex||0)%policy.directions.length,expected=policy.directions[index];n.facingDirection=expected;n.movementIndex=index+1;choices.sort((a,b)=>(a.dir===expected?-1:0)-(b.dir===expected?-1:0))}
  else choices.sort((a,b)=>a.rank-b.rank);
  const next=choices.find(d=>Math.abs(pos.x+d.x-origin.x)<=rangeX&&Math.abs(pos.y+d.y-origin.y)<=rangeY&&isWalkableForNpc(layout,pos.x+d.x,pos.y+d.y,n)&&!occupied.has((pos.x+d.x)+','+(pos.y+d.y)));
  if(next){occupied.delete(pos.x+','+pos.y);pos.x+=next.x;pos.y+=next.y;occupied.add(pos.x+','+pos.y);n.facingDirection=next.dir;n.isWalking=true}
  else{n.isWalking=false;if(!policy.sequence&&seed%3===0&&policy.directions.length)n.facingDirection=policy.directions[(seed>>>5)%policy.directions.length]}
 });
}

function hoennMapPosition(npc,mapId,width,height,occupied=new Set()){
 let pos=npc.mapPosition;
 if(pos?.map===mapId&&Number.isInteger(Number(pos.x))&&Number.isInteger(Number(pos.y))&&pos.x>=0&&pos.y>=0&&pos.x<width&&pos.y<height&&!occupied.has(pos.x+','+pos.y)){
  pos.x=Number(pos.x);pos.y=Number(pos.y);npc.currentMap=mapId;
  if(npc.patrolOrigin?.map!==mapId)npc.patrolOrigin={map:mapId,x:pos.x,y:pos.y};
  occupied.add(pos.x+','+pos.y);return pos;
 }
 let x=npc.source?.map===mapId?Number(npc.source.x):NaN,y=npc.source?.map===mapId?Number(npc.source.y):NaN;
 if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||y<0||x>=width||y>=height){x=1+(hash(npc.id+':'+mapId)%Math.max(1,width-2));y=1+(hash(npc.id+':'+mapId+':y')%Math.max(1,height-2))}
 if(occupied.has(x+','+y)){
  let found=false;
  for(let radius=1;radius<Math.max(width,height)&&!found;radius++)for(let dy=-radius;dy<=radius&&!found;dy++)for(let dx=-radius;dx<=radius&&!found;dx++){
   const nx=x+dx,ny=y+dy;if(nx<0||ny<0||nx>=width||ny>=height||occupied.has(nx+','+ny))continue;x=nx;y=ny;found=true;
  }
 }
 npc.currentMap=mapId;npc.mapPosition={map:mapId,x,y};npc.patrolOrigin={map:mapId,x,y};npc.isWalking=false;
 npc.facingDirection=fireRedInitialFacing(npc,npc.facingDirection||'south');occupied.add(x+','+y);return npc.mapPosition;
}

function hoennConnectionPair(fromRecord,toRecord,connection){
 const dir=String(connection.direction||'').toLowerCase(),offset=Number(connection.offset)||0;let from,to;
 if(dir==='up'){to={x:Math.max(0,Math.min(toRecord.width-1,Math.floor(toRecord.width/2))),y:toRecord.height-1};from={x:Math.max(0,Math.min(fromRecord.width-1,to.x+offset)),y:0}}
 else if(dir==='down'){to={x:Math.max(0,Math.min(toRecord.width-1,Math.floor(toRecord.width/2))),y:0};from={x:Math.max(0,Math.min(fromRecord.width-1,to.x+offset)),y:fromRecord.height-1}}
 else if(dir==='left'){to={x:toRecord.width-1,y:Math.max(0,Math.min(toRecord.height-1,Math.floor(toRecord.height/2)))};from={x:0,y:Math.max(0,Math.min(fromRecord.height-1,to.y+offset))}}
 else if(dir==='right'){to={x:0,y:Math.max(0,Math.min(toRecord.height-1,Math.floor(toRecord.height/2)))};from={x:fromRecord.width-1,y:Math.max(0,Math.min(fromRecord.height-1,to.y+offset))}}
 else return null;
 return {from,to,direction:dir};
}
function findHoennMapRoute(records,startId,destinationId){
 const byKey=new Map(records.map(record=>[normalizeHoennMapKey(record.id),record]));
 const start=byKey.get(normalizeHoennMapKey(startId)),destination=byKey.get(normalizeHoennMapKey(destinationId));
 if(!start||!destination)return null;if(start.id===destination.id)return [];
 const queue=[start],previous=new Map([[start.id,null]]);let found=false;
 for(let head=0;head<queue.length&&!found;head++){const record=queue[head];for(const connection of record.map.connections||[]){
  const target=byKey.get(normalizeHoennMapKey(connection.map));if(!target||previous.has(target.id))continue;
  const pair=hoennConnectionPair(record,target,connection);if(!pair)continue;
  previous.set(target.id,{from:record.id,pair});queue.push(target);if(target.id===destination.id){found=true;break}
 }}
 if(!found)return null;const edges=[];let cursor=destination.id;
 while(cursor!==start.id){const step=previous.get(cursor);if(!step)return null;edges.push({fromMap:step.from,toMap:cursor,fromTile:step.pair.from,toTile:step.pair.to,direction:step.pair.direction});cursor=step.from}
 return edges.reverse();
}
async function buildHoennTravelPath(npc,destinationMapId){
 const groups=await hoennMapGroupsPromise,layoutIndex=await hoennLayoutsPromise;
 const names=[...new Set([...(groups?.connections_include_order||[]),...(groups?.gMapGroup_TownsAndRoutes||[])])];
 const layoutById=new Map((layoutIndex.layouts||[]).map(layout=>[layout.id,layout]));
 const resolveName=value=>names.find(name=>normalizeHoennMapKey(name)===normalizeHoennMapKey(value))||String(value||'').replace(/^MAP_/i,'');
 getHoennConnectedLayout('LittlerootTown');
 const composite=await hoennCompositeLayoutPromiseCache.get('LittlerootTown');
 if(!composite?.maps?.length)return null;
 const records=composite.maps,path=[];
 const byKey=value=>records.find(item=>normalizeHoennMapKey(item.id)===normalizeHoennMapKey(value));
 let mapId=resolveName(npc.currentMap||npc.source?.map||''),record=byKey(mapId),position=null;
 const append=(id,points)=>{if(points?.length>1)points.slice(1).forEach(p=>path.push({map:id,x:p.x,y:p.y,dir:p.dir||''}))};
 const positionFor=(id,w,h)=>npc.mapPosition?.map===id?{x:Number(npc.mapPosition.x),y:Number(npc.mapPosition.y)}:npc.source?.map===id?{x:Number(npc.source.x),y:Number(npc.source.y)}:{x:Math.floor(w/2),y:Math.floor(h/2)};
 let destination=byKey(destinationMapId),destinationMap=null,destinationLayout=null,destinationIsInterior=false;
 if(!destination){
  destinationMap=await loadHoennMapJson(destinationMapId).catch(()=>null);if(!destinationMap)return null;
  destinationLayout=layoutById.get(destinationMap.layout);if(!destinationLayout)return null;
  destinationIsInterior=String(destinationMap.map_type||'')==='MAP_TYPE_INDOOR';
  if(!destinationIsInterior)return null;
 }else{
  destinationMap=destination.map;destinationLayout=destination.layout;
 }
 if(record){
  position=positionFor(mapId,record.width,record.height);
 }else{
  const sourceMap=await loadHoennMapJson(mapId).catch(()=>null);if(!sourceMap)return null;
  const sourceLayout=layoutIndex.layouts?.find(layout=>layout.id===sourceMap.layout);if(!sourceLayout)return null;
  const start=positionFor(mapId,Number(sourceLayout.width),Number(sourceLayout.height)),exits=[];
  for(const warp of sourceMap.warp_events||[]){
   const target=byKey(resolveName(warp.dest_map));if(!target)continue;
   const reverse=target.map.warp_events?.[Number(warp.dest_warp_id)||0];
   const arrival=reverse?{x:Number(reverse.x),y:Number(reverse.y)}:{x:Math.floor(target.width/2),y:Math.floor(target.height/2)};
   const segment=gridTilePath(sourceLayout,start,{x:Number(warp.x),y:Number(warp.y)},null,true);
   if(segment)exits.push({target,arrival,segment});
  }
  if(!exits.length)return null;
  exits.sort((a,b)=>a.segment.length-b.segment.length);
  const exit=exits[0];append(mapId,exit.segment);path.push({map:exit.target.id,x:exit.arrival.x,y:exit.arrival.y,dir:'south'});
  record=exit.target;mapId=record.id;position=exit.arrival;
 }
 if(!destinationIsInterior){
  destination=byKey(destinationMapId);if(!destination)return null;
  const route=findHoennMapRoute(records,mapId,destination.id);if(route===null)return null;
  for(const edge of route){
   const from=records.find(item=>item.id===edge.fromMap),to=records.find(item=>item.id===edge.toMap);
   const segment=gridTilePath({width:from.width,height:from.height},position,edge.fromTile,null,true);if(!segment)return null;
   append(from.id,segment);path.push({map:to.id,x:edge.toTile.x,y:edge.toTile.y,dir:edge.direction});record=to;mapId=to.id;position=edge.toTile;
  }
  const goal={x:Math.floor(destination.width/2),y:Math.floor(destination.height/2)};
  const final=gridTilePath({width:destination.width,height:destination.height},position,goal,null,true);if(!final)return null;append(destination.id,final);
  return path;
 }
 if(mapId===destinationMapId){
  const goal={x:Math.floor(destinationLayout.width/2),y:Math.floor(destinationLayout.height/2)};
  const final=gridTilePath(destinationLayout,position,goal,null,true);if(!final)return null;append(destinationMapId,final);return path;
 }
 let bestPath=null;
 for(const parent of records){
  for(const warp of parent.map.warp_events||[]){
   if(normalizeHoennMapKey(resolveName(warp.dest_map))!==normalizeHoennMapKey(destinationMapId))continue;
   const route=findHoennMapRoute(records,mapId,parent.id);if(route===null)continue;
   let candidate=path.slice(),candidateMap=mapId,candidateRecord=record,candidatePos={x:position.x,y:position.y},valid=true;
   for(const edge of route){
    const from=records.find(item=>item.id===edge.fromMap),to=records.find(item=>item.id===edge.toMap);
    const segment=gridTilePath({width:from.width,height:from.height},candidatePos,edge.fromTile,null,true);if(!segment){valid=false;break}
    if(segment.length>1)segment.slice(1).forEach(p=>candidate.push({map:from.id,x:p.x,y:p.y,dir:p.dir||''}));
    candidate.push({map:to.id,x:edge.toTile.x,y:edge.toTile.y,dir:edge.direction});
    candidateMap=to.id;candidateRecord=to;candidatePos={x:edge.toTile.x,y:edge.toTile.y};
   }
   if(!valid)continue;
   const approach=gridTilePath({width:parent.width,height:parent.height},candidatePos,{x:Number(warp.x),y:Number(warp.y)},null,true);if(!approach)continue;
   if(approach.length>1)approach.slice(1).forEach(p=>candidate.push({map:parent.id,x:p.x,y:p.y,dir:p.dir||''}));
   const arrivalWarp=destinationMap.warp_events?.[Number(warp.dest_warp_id)||0];
   const arrival=arrivalWarp?{x:Number(arrivalWarp.x),y:Number(arrivalWarp.y)}:{x:Math.floor(destinationLayout.width/2),y:Math.floor(destinationLayout.height/2)};
   const goal={x:Math.floor(destinationLayout.width/2),y:Math.floor(destinationLayout.height/2)};
   candidate.push({map:destinationMapId,x:arrival.x,y:arrival.y,dir:'south'});
   const inside=gridTilePath(destinationLayout,arrival,goal,null,true);if(!inside)continue;
   if(inside.length>1)inside.slice(1).forEach(p=>candidate.push({map:destinationMapId,x:p.x,y:p.y,dir:p.dir||''}));
   if(!bestPath||candidate.length<bestPath.length)bestPath=candidate;
  }
 }
 return bestPath;
}

function updateHoennNpcSpritePositions(){
 if(currentView!=='hoenn')return;
 root.querySelectorAll('.hoenn-map-tile[data-world-map-id]').forEach(stage=>{
  const mapId=stage.dataset.worldMapId,width=Number(stage.dataset.mapWidth)||Math.round(parseFloat(stage.style.width)/32)||24,height=Number(stage.dataset.mapHeight)||Math.round(parseFloat(stage.style.height)/32)||18;
  const residents=state.npcs.filter(n=>(n.currentMap||n.source?.map)===mapId),occupied=new Set();
  residents.forEach(n=>hoennMapPosition(n,mapId,width,height,occupied));
  const byId=new Map(residents.map(n=>[String(n.id),n]));
  stage.querySelectorAll('.world-overworld-npc').forEach(el=>{
   const npc=byId.get(String(el.dataset.id));if(!npc)return;
   const pos=hoennMapPosition(npc,mapId,width,height,new Set()),avatar=npcOverworldSprite(npc);
   el.style.left=((pos.x+.5)*32)+'px';el.style.top=((pos.y+1)*32)+'px';el.style.zIndex=String(10+pos.y);
   applyNpcSpritePose(el,npc,avatar);
   updateNpcFollowerSprite(npc,pos,mapId,stage);
  });
 });
}

function wanderHoennResidents(){
 if(currentView!=='hoenn'||!state.running)return;
 const stages=[...root.querySelectorAll('.hoenn-map-tile[data-world-map-id]')].filter(stage=>stage.querySelector('.hoenn-map-canvas')?.dataset.tilemapReady==='true');
 const vectors={north:{x:0,y:-1,dir:'north'},east:{x:1,y:0,dir:'east'},south:{x:0,y:1,dir:'south'},west:{x:-1,y:0,dir:'west'}},lookOrder=['north','east','south','west'];
 stages.forEach(stage=>{
  const mapId=stage.dataset.worldMapId,width=Number(stage.dataset.mapWidth)||Math.round(parseFloat(stage.style.width)/32)||24,height=Number(stage.dataset.mapHeight)||Math.round(parseFloat(stage.style.height)/32)||18;
  const residents=state.npcs.filter(n=>(n.currentMap||n.source?.map)===mapId).sort((a,b)=>String(a.id).localeCompare(String(b.id))),occupied=new Set();
  residents.forEach(n=>{const p=hoennMapPosition(n,mapId,width,height,occupied);occupied.add(p.x+','+p.y)});
  residents.forEach(n=>{
   const pos=n.mapPosition;if(!pos)return;
   if(n.travelPath?.length){n.isWalking=false;return}
   const seed=hash(n.id+':'+state.day+':'+state.minute+':emerald-walk'),policy=fireRedMovementPolicy(n);
   if(policy.lookAround){if(seed%5===0){const options=policy.faceDirections?.length?policy.faceDirections:lookOrder;if(policy.rotate){const at=Math.max(0,lookOrder.indexOf(n.facingDirection||'south')),step=policy.type==='ROTATE_COUNTERCLOCKWISE'?-1:1;n.facingDirection=lookOrder[(at+step+lookOrder.length)%lookOrder.length]}else if(options.length)n.facingDirection=options[(Math.floor(state.minute/15)+seed%options.length)%options.length]}n.isWalking=false;return}
   if(policy.stationary){n.isWalking=false;return}
   if(policy.inPlace){n.isWalking=seed%3===0;return}
   if(!policy.directions.length||seed%(policy.slower?7:4)===0){n.isWalking=false;return}
   if(!policy.sequence&&seed%4===0){n.isWalking=false;return}
   const origin=n.patrolOrigin?.map===mapId?n.patrolOrigin:pos,rangeX=Number.isFinite(Number(n.source?.movementRangeX))?Math.max(0,Number(n.source.movementRangeX)):2,rangeY=Number.isFinite(Number(n.source?.movementRangeY))?Math.max(0,Number(n.source.movementRangeY)):2;
   let choices=policy.directions.map((dir,index)=>({...vectors[dir],rank:(index+seed)%policy.directions.length}));
   if(policy.sequence){const index=Number(n.movementIndex||0)%policy.directions.length,expected=policy.directions[index];n.facingDirection=expected;n.movementIndex=index+1;choices.sort((a,b)=>(a.dir===expected?-1:0)-(b.dir===expected?-1:0))}
   else choices.sort((a,b)=>a.rank-b.rank);
   const next=choices.find(d=>Math.abs(pos.x+d.x-origin.x)<=rangeX&&Math.abs(pos.y+d.y-origin.y)<=rangeY&&pos.x+d.x>=0&&pos.y+d.y>=0&&pos.x+d.x<width&&pos.y+d.y<height&&!occupied.has((pos.x+d.x)+','+(pos.y+d.y)));
   if(next){occupied.delete(pos.x+','+pos.y);pos.x+=next.x;pos.y+=next.y;occupied.add(pos.x+','+pos.y);n.facingDirection=next.dir;n.isWalking=true}
   else{n.isWalking=false;if(!policy.sequence&&seed%3===0&&policy.directions.length)n.facingDirection=policy.directions[(seed>>>5)%policy.directions.length]}
  });
 });
 updateHoennNpcSpritePositions();
}

function renderNowCard(npc){const quote=memoryFor(npc);return `<div class="panel now-card"><div class="panel-header"><div class="panel-title">A moment in Kanto</div><div class="panel-subtitle">RIGHT NOW</div></div><div class="panel-content"><div class="resident-summary">${face(npc,'portrait')}<div><h3>${esc(npc.name)}</h3><p>${esc(npc.occupation)} · age ${npc.age}</p></div></div><div class="resident-tags"><span class="tag accent">${esc(actionFor(npc))}</span>${npc.traits.slice(0,2).map(t=>`<span class="tag">${esc(t)}</span>`).join('')}</div><div class="resident-quote"><b>ON THEIR MIND</b>“${esc(quote)}”</div><div class="relationship-row"><span>At</span><span class="relationship-pill">${esc(npc.currentLocation)}</span><span>·</span><span>${npc.team.length?`travels with ${esc(npc.team[0])}`:'taking a quiet day'}</span></div><button class="btn btn-lime btn-sm" style="margin-top:14px;width:100%" data-action="inspect-person" data-id="${npc.id}">Open resident profile ↗</button></div></div>`}
function memoryFor(npc){return npc.memories?.at(-1)||`${npc.name} is enjoying the day in ${npc.currentLocation}.`}
function actionFor(npc){const h=Math.floor(state.minute/60);if(h<6||h>=22)return 'Resting at home';if(h>=9&&h<17&&npc.workLocation===npc.currentLocation)return 'At work';if(npc.isTrainer&&h>=15&&h<19)return 'Training with their team';return choose(['Catching up with a neighbor','Taking the scenic route','Running an errand','Looking after a Pokémon'],hash(npc.id+state.day+Math.floor(state.minute/30)))}
function renderFeedItems(){return state.feed.slice(0,5).map(e=>`<div class="feed-item"><div class="feed-time">${formatClock(e.time)}</div><div class="feed-copy"><span class="feed-icon">${esc(e.icon||'·')}</span>${e.text}</div></div>`).join('')}
function refreshOverviewFeed(){const list=root.querySelector('.overview-grid .right-stack .feed-panel .feed-list');if(list)list.innerHTML=renderFeedItems()}
function renderFeed(){return `<div class="panel feed-panel"><div class="panel-header"><div class="panel-title">World journal</div><div class="live-label"><span></span>LIVE FEED</div></div><div class="feed-list">${renderFeedItems()}</div></div>`}

function peopleMiniPokemonSprite(name,record={}){
 const label=String(name||'Unknown Pokémon').trim();
 const baseName=label.replace(/^(?:alolan|galarian|hisuian|paldean)\s+/i,'').replace(/\s+(?:alolan|galarian|hisuian|paldean)$/i,'').trim();
 const species=speciesFor(label)||speciesFor(baseName);
 if(!species)return '<span class="people-mini-pokemon-fallback" role="img" aria-label="'+esc(label)+'" title="'+esc(label)+'">◒</span>';
 const wantedKey=speciesKey(label);
 const form=(Array.isArray(species.forms)?species.forms:[]).find(item=>speciesKey(item.name)===wantedKey||speciesKey(item.identifier)===wantedKey);
 const dex=Number(species?.pokedex?.nationalDex||species?.dex);
 const shiny=record?.shiny===true||record?.shiny===1||String(record?.shiny||'').toLowerCase()==='true';
 const gender=String(record?.gender??record?.genderLabel??'').toLowerCase();
 const female=gender==='female'||gender==='1'||gender==='f';
 // Prefer the checked-in HeartGold front sprite. It avoids a network dependency and
 // provides the later-generation species that were missing from the old Kanto-only art set.
 const localFemale=female?String(form?.femaleSprite||species?.femaleSprite||''):'';
 const localNormal=String(localFemale||form?.sprite||species?.sprite||'');
 const pokeApiNormal=dex>0?POKEAPI_SPRITE_ROOT+'/'+dex+'.png':'';
 const pokeApiShiny=dex>0?POKEAPI_SPRITE_ROOT+'/shiny/'+dex+'.png':'';
 const sprite=shiny?(pokeApiShiny||localNormal||pokeApiNormal):(localNormal||pokeApiNormal);
 if(!sprite)return '<span class="people-mini-pokemon-fallback" role="img" aria-label="'+esc(label)+'" title="'+esc(label)+'">◒</span>';
 const fallbacks=[...(shiny?[localNormal,pokeApiNormal]:[pokeApiNormal,species?.sprite,localFemale]),String(species?.sprite||'')].filter((value,index,list)=>value&&value!==sprite&&list.indexOf(value)===index);
 const fallbackData=esc(JSON.stringify(fallbacks));
 const onError="const list=JSON.parse(this.dataset.fallbacks||'[]');const next=list.shift();this.dataset.fallbacks=JSON.stringify(list);if(next){this.src=next;return}const holder=this.parentElement;if(holder)holder.textContent='◒';";
 const onLoad="this.classList.toggle('is-spritesheet',this.naturalWidth>this.naturalHeight*1.35)";
 return '<span class="people-mini-pokemon-sprite" role="img" aria-label="'+esc((shiny?'Shiny ':'')+label)+'" title="'+esc((shiny?'Shiny ':'')+label)+'"><img src="'+esc(sprite)+'" data-fallbacks="'+fallbackData+'" alt="" loading="lazy" onload="'+onLoad+'" onerror="'+onError+'"></span>';
}
function renderPeopleMiniProfile(n){
 if(!n)return '<div class="section-panel empty-state">Hover over a person or trainer to preview their profile.</div>';
 const stats=n.stats||{},region=String(n.currentRegion||(n.game==='emerald'?'hoenn':'kanto')).toUpperCase();
 const location=n.currentLocation||n.home||n.region||'Unknown',team=Array.isArray(n.team)?n.team:[];
 const teamHtml=team.length?team.slice(0,6).map((pokemon,i)=>{
  const name=typeof pokemon==='string'?pokemon:(pokemon?.species||pokemon?.name||'Unknown Pokémon');
  const savedRecord=n.teamPokemon?.[i]||{},sourceRecord=n.source?.trainerParty?.[i]||{};
  const shinyValue=savedRecord.shiny??sourceRecord.shiny??(typeof pokemon==='object'?pokemon?.shiny:undefined);
  const shiny=shinyValue===true||shinyValue===1||String(shinyValue||'').toLowerCase()==='true';
  const spriteRecord={...sourceRecord,...(typeof pokemon==='object'?pokemon:{}),...savedRecord,shiny};
  const level=Number(n.teamLevels?.[i]||savedRecord.level||sourceRecord.level)||5;
  const followerInfo=heartGoldFollowerInfo(n,i,name,spriteRecord),isFollowing=activeNpcFollowerIndex(n)===i;
  return '<div class="people-mini-team-card'+(shiny?' is-shiny':'')+'">'+peopleMiniPokemonSprite(name,spriteRecord)+(shiny?'<span class="people-mini-shiny-star" title="Shiny Pokémon" aria-label="Shiny Pokémon">★</span>':'')+'<b>'+esc(name)+'</b><small>Lv. '+level+' · '+esc(followerInfo.genderLabel)+'</small><button type="button" class="people-mini-follower-toggle'+(isFollowing?' is-following':'')+'" data-action="toggle-npc-follower" data-id="'+esc(n.id)+'" data-pokemon-index="'+i+'">'+(isFollowing?'Return to party':'Summon to follow')+'</button></div>';
 }).join(''):'<div class="people-mini-empty">No Pokémon are assigned to this trainer.</div>';
  const earnedAwards=n.badgesEdited
  ?awardValues(n.badges||[])
  :[...awardValues(n.badges||[]),...awardValues(n.earnedBadges||[]),...awardValues(n.awards||[]),...awardValues(n.source?.badges||[]),...awardValues(n.source?.earnedBadges||[]),...awardValues(initialActorBadges(n))];
 const awards=[
  ['KANTO BADGES',badgeRowHTML(earnedAwards)],
  ['HOENN BADGES',hoennBadgeRowHTML(earnedAwards)],
  ['BATTLE FRONTIER',frontierBadgeRowHTML(earnedAwards)],
  ['JOHTO BADGES',regionalLeagueBadgeRowHTML('Johto',earnedAwards)],
  ['SINNOH BADGES',regionalLeagueBadgeRowHTML('Sinnoh',earnedAwards)],
  ['UNOVA BADGES',regionalLeagueBadgeRowHTML('Unova',earnedAwards)]
 ].map(([label,html])=>'<div class="people-mini-award"><b>'+label+'</b>'+html+'</div>').join('');
 const wellness=[['ENERGY',stats.energy],['MOOD',stats.mood],['SOCIAL',stats.social],['SKILL',stats.skill]].map(([label,value])=>{
  const score=Math.max(0,Math.min(100,Number(value)||0));
  return '<div class="people-mini-stat"><small>'+label+'</small><span class="meter"><span style="width:'+score+'%"></span></span><b>'+score+'</b></div>';
 }).join('');
 const source=n.source||{};
 return '<div class="section-panel people-mini-profile">'+
  '<div class="people-mini-hero">'+
   '<div class="people-mini-overworld-stage">'+face(n,'people-mini-overworld-portrait')+'</div>'+
   '<div class="people-mini-title"><div class="eyebrow">'+(n.isTrainer?'TRAINER':'RESIDENT')+' · '+region+'</div><h3>'+esc(n.name)+'</h3><p>'+esc(n.occupation||'Resident')+'</p></div>'+
  '</div>'+
  '<div class="people-mini-facts">'+
   '<div><small>CURRENT LOCATION</small><b>'+esc(location)+'</b></div>'+
   '<div><small>FAMILY / GROUP</small><b>'+esc(n.family||'Unassigned')+'</b></div>'+
   '<div><small>TRAINER ID</small><b>'+esc(n.trainerId||profileTrainerId(n.id))+'</b></div>'+
   '<div><small>PARTY</small><b>'+team.length+' / 6 Pokémon</b></div>'+
  '</div>'+
  '<div class="inspector-actions people-mini-actions"><button class="btn btn-dark btn-sm" data-action="full-profile" data-id="'+esc(n.id)+'">Full profile ↗</button><button class="btn btn-light btn-sm" data-action="edit-person" data-id="'+esc(n.id)+'">Edit</button><button class="btn btn-light btn-sm" data-action="ask-npc" data-id="'+esc(n.id)+'">✳ Ask</button><button class="btn btn-light btn-sm" data-action="remove-person" data-id="'+esc(n.id)+'">Remove</button></div>'+
  '<div class="inspector-section"><h4>Pokémon party · '+team.length+'</h4><div class="people-mini-team-grid">'+teamHtml+'</div></div>'+
  '<div class="inspector-section"><h4>Regional badges & symbols</h4><div class="people-mini-award-grid">'+awards+'</div></div>'+
  '<div class="inspector-section"><h4>Wellbeing</h4><div class="people-mini-stats">'+wellness+'</div></div>'+
  '<div class="source-note">'+esc(source.map||source.mapSection||'World data')+' · '+esc(source.graphicsId||'Overworld portrait')+'</div>'+
 '</div>';
}
function peopleSortHeader(label,field){
 const active=peopleSort===field,indicator=active?(peopleSortDirection==='asc'?'↑':'↓'):'↕';
 return '<button type="button" class="people-sort-button '+(active?'active':'')+'" data-people-sort="'+field+'" aria-label="Sort by '+label+'" aria-sort="'+(active?(peopleSortDirection==='asc'?'ascending':'descending'):'none')+'">'+label+' <span>'+indicator+'</span></button>';
}
function handlePeoplePointerOver(e){
 const row=e.target?.closest?.('.people-list .person-row');
 if(!row||!root.contains(row)||row.contains(e.relatedTarget))return;
 const id=String(row.dataset.id||'');
 if(!id||id===String(hoveredPersonId||''))return;
 hoveredPersonId=id;
 root.querySelectorAll('.people-list .person-row.is-previewed').forEach(item=>item.classList.remove('is-previewed'));
 row.classList.add('is-previewed');
 const npc=state.npcs.find(person=>String(person.id)===id),inspector=root.querySelector('.person-inspector');
 if(npc&&inspector)inspector.innerHTML=renderPeopleMiniProfile(npc);
}
function renderPeople(){
 // People mini profiles can contain any National Dex species. Load the bundled
 // HeartGold sprite manifest once, then refresh only the inspector (not the page)
 // so the list scroll position and selected row are preserved.
 if(!nationalDexReady){
  ensureNationalDex().then(()=>{
   if(currentView!=='people')return;
   const inspector=root.querySelector('.person-inspector');
   if(!inspector)return;
   const currentRows=filteredPeople(),currentHover=currentRows.find(n=>String(n.id)===String(hoveredPersonId));
   inspector.innerHTML=renderPeopleMiniProfile(currentHover||selectedNPC());
  }).catch(error=>console.warn('National Dex sprites could not be loaded for the People inspector:',error));
 }
 const rows=filteredPeople(),hovered=rows.find(n=>String(n.id)===String(hoveredPersonId)),selected=hovered||selectedNPC();
 const action='<div class="search-wrap"><input class="search-control" data-search placeholder="Find a resident, trainer, Pokémon or town…" value="'+esc(searchTerm)+'" /></div><select class="select-control" data-people-region aria-label="Filter current region">'+['All','Kanto','Hoenn'].map(x=>'<option '+(peopleRegion===x?'selected':'')+'>'+x+'</option>').join('')+'</select><select class="select-control" data-people-filter>'+['All','Working','Resting'].map(x=>'<option '+(peopleFilter===x?'selected':'')+'>'+x+'</option>').join('')+'</select><button class="btn btn-dark btn-sm" data-action="new-person">+ Add person</button>';
 const trainers=state.npcs.length,emerald=state.npcs.filter(n=>n.game==='emerald').length;
 return header('KANTO & HOENN PEOPLE','Two regions. One living world.',state.npcs.length.toLocaleString()+' trainer profiles · '+(state.npcs.length-emerald)+' FireRed · '+emerald+' Emerald · every resident is a trainer.',action)+'<div class="people-layout"><div class="section-panel"><div class="list-head"><span>Person</span>'+peopleSortHeader('Occupation','occupation')+peopleSortHeader('Current location','location')+'<span>Mood</span>'+peopleSortHeader('Team','team')+'</div><div class="people-list">'+(rows.length?rows.map(n=>'<button class="person-row '+(state.selectedId===n.id?'selected ':'')+(String(hoveredPersonId)===String(n.id)?'is-previewed':'')+'" data-action="select-person" data-id="'+esc(n.id)+'" type="button"><span class="person-name">'+face(n,'mini-portrait')+'<span><strong>'+esc(n.name)+'</strong><small>'+'Trainer · '+String(n.currentRegion||'kanto').toUpperCase()+' · '+esc(n.family||'Unassigned')+'</small></span></span><span class="person-cell">'+esc(n.occupation)+'</span><span class="person-cell">'+esc(n.currentLocation||n.home||n.region||'Unknown')+'</span><span class="mood-cell"><span class="meter"><span style="width:'+(Number(n.stats?.mood)||0)+'%"></span></span>'+(Number(n.stats?.mood)||0)+'</span><span class="person-cell">'+(n.team?.length?'<span class="team-orb">◒</span> '+n.team.length:'—')+'</span></button>').join(''):'<div class="empty-state">No people match this search.</div>')+'</div><div class="panel-header"><span class="panel-subtitle">SHOWING '+rows.length+' OF '+state.npcs.length+'</span><span class="panel-subtitle">FIRERED + EMERALD SOURCE DATA</span></div></div><div class="person-inspector">'+renderPeopleMiniProfile(selected)+'</div></div>';
}
function filteredPeople(){
 const q=searchTerm.trim().toLowerCase();
 const filtered=state.npcs.filter(n=>{
  const source=n.source||{},currentRegion=n.currentRegion||(n.game==='emerald'?'hoenn':'kanto');
  const haystack=[n.name,n.occupation,n.home,n.currentLocation,n.workLocation,source.region,source.map,source.mapSection,source.trainerId,...(n.traits||[]),...(n.team||[]),...(source.trainerParty||[]).map(p=>p.species)].join(' ').toLowerCase();
  if(q&&!haystack.includes(q))return false;
  if(peopleRegion!=='All'&&currentRegion!==peopleRegion.toLowerCase())return false;
  // Residents and trainers are one combined population; every person is a trainer.
  if(peopleFilter==='Working'&&actionFor(n)!=='At work')return false;
  if(peopleFilter==='Resting'&&!actionFor(n).includes('Resting'))return false;
  return true;
 });
 const value=n=>{
  if(peopleSort==='occupation')return String(n.occupation||'');
  if(peopleSort==='location')return String(n.currentLocation||n.home||n.region||'');
  if(peopleSort==='team')return Number(n.team?.length)||0;
  return String(n.name||'');
 };
 return filtered.sort((a,b)=>{
  const av=value(a),bv=value(b),comparison=typeof av==='number'?av-bv:av.localeCompare(bv,undefined,{sensitivity:'base'});
  return (peopleSortDirection==='desc'?-comparison:comparison)||String(a.name||'').localeCompare(String(b.name||''));
 });
}

const TRAINER_SPECIAL_FRONT_PICS={
 'brock':'leader_brock_front_pic.png','misty':'leader_misty_front_pic.png','lt. surge':'leader_lt_surge_front_pic.png','erika':'leader_erika_front_pic.png','koga':'leader_koga_front_pic.png','sabrina':'leader_sabrina_front_pic.png','blaine':'leader_blaine_front_pic.png','giovanni':'leader_giovanni_front_pic.png','lorelei':'elite_four_lorelei_front_pic.png','bruno':'elite_four_bruno_front_pic.png','agatha':'elite_four_agatha_front_pic.png','lance':'elite_four_lance_front_pic.png','blue':'champion_rival_front_pic.png','professor oak':'professor_oak_front_pic.png','wally':'wally_front_pic.png'
};
const TRAINER_GFX_FRONT_PICS={
 YOUNGSTER:'youngster_front_pic.png',LASS:'lass_front_pic.png',BUG_CATCHER:'bug_catcher_front_pic.png',BEAUTY:'beauty_front_pic.png',BIKER:'biker_front_pic.png',BIRD_KEEPER:'bird_keeper_front_pic.png',BLACK_BELT:'black_belt_front_pic.png',CAMPER:'camper_front_pic.png',CHANNELER:'channeler_front_pic.png',COOLTRAINER_M:'cool_trainer_m_front_pic.png',COOLTRAINER_F:'cool_trainer_f_front_pic.png',CRUSH_GIRL:'crush_girl_front_pic.png',CRUSH_KIN:'crush_kin_front_pic.png',CUE_BALL:'cue_ball_front_pic.png',DRAGON_TAMER:'dragon_tamer_front_pic.png',ENGINEER:'engineer_front_pic.png',FISHER:'fisherman_front_pic.png',GAMER:'gamer_front_pic.png',GENTLEMAN:'gentleman_front_pic.png',GUITARIST:'guitarist_front_pic.png',HIKER:'hiker_front_pic.png',JUGGLER:'juggler_front_pic.png',LADY:'lady_front_pic.png',NINJA_BOY:'ninja_boy_front_pic.png',PARASOL_LADY:'parasol_lady_front_pic.png',PICNICKER:'picnicker_front_pic.png',POKE_MANIAC:'pokemaniac_front_pic.png',POKEMANIAC:'pokemaniac_front_pic.png',POKEFAN_M:'pokefan_m_front_pic.png',POKEFAN_F:'pokefan_f_front_pic.png',PKMN_RANGER_M:'pokemon_ranger_m_front_pic.png',PKMN_RANGER_F:'pokemon_ranger_f_front_pic.png',PSYCHIC_M:'psychic_m_front_pic.png',PSYCHIC_F:'psychic_f_front_pic.png',RICH_BOY:'rich_boy_front_pic.png',ROCKER:'rocker_front_pic.png',ROCKET_M:'rocket_grunt_m_front_pic.png',ROCKET_F:'rocket_grunt_f_front_pic.png',SAILOR:'sailor_front_pic.png',SCIENTIST:'scientist_front_pic.png',SUPER_NERD:'super_nerd_front_pic.png',SWIMMER_M:'swimmer_m_front_pic.png',SWIMMER_F:'swimmer_f_front_pic.png',TUBER_M:'tuber_m_front_pic.png',TUBER_F:'tuber_f_front_pic.png',POKEMON_BREEDER:'pokemon_breeder_front_pic.png',AROMA_LADY:'aroma_lady_front_pic.png',EXPERT_M:'expert_m_front_pic.png',EXPERT_F:'expert_f_front_pic.png',BURGLAR:'burglar_front_pic.png',RUIN_MANIAC:'ruin_maniac_front_pic.png',PAINTER:'painter_front_pic.png',TAMER:'tamer_front_pic.png',COLLECTOR:'collector_front_pic.png',KINDLER:'kindler_front_pic.png',BATTLE_GIRL:'battle_girl_front_pic.png',INTERVIEWER:'interviewer_front_pic.png',OLD_COUPLE:'old_couple_front_pic.png',TWINS:'twins_front_pic.png',SIS_AND_BRO:'sis_and_bro_front_pic.png',SR_AND_JR:'sr_and_jr_front_pic.png',YOUNG_COUPLE:'young_couple_front_pic.png',COOL_COUPLE:'cool_couple_front_pic.png'
};
const TRAINER_ID_FRONT_PICS=[
 ['ELITE_FOUR_LANCE','elite_four_lance_front_pic.png'],['ELITE_FOUR_LORELEI','elite_four_lorelei_front_pic.png'],['ELITE_FOUR_BRUNO','elite_four_bruno_front_pic.png'],['ELITE_FOUR_AGATHA','elite_four_agatha_front_pic.png'],
 ['LEADER_BROCK','leader_brock_front_pic.png'],['LEADER_MISTY','leader_misty_front_pic.png'],['LEADER_LT_SURGE','leader_lt_surge_front_pic.png'],['LEADER_ERIKA','leader_erika_front_pic.png'],['LEADER_KOGA','leader_koga_front_pic.png'],['LEADER_SABRINA','leader_sabrina_front_pic.png'],['LEADER_BLAINE','leader_blaine_front_pic.png'],['LEADER_GIOVANNI','leader_giovanni_front_pic.png'],['CHAMPION','champion_rival_front_pic.png'],
 ['PKMN_RANGER','pokemon_ranger_m_front_pic.png'],['AROMA_LADY','aroma_lady_front_pic.png'],['RUIN_MANIAC','ruin_maniac_front_pic.png'],['TWINS','twins_front_pic.png'],['SIS_AND_BRO','sis_and_bro_front_pic.png'],['YOUNG_COUPLE','young_couple_front_pic.png'],['COOL_COUPLE','cool_couple_front_pic.png'],['CRUSH_KIN','crush_kin_front_pic.png'],['CRUSH_GIRL','crush_girl_front_pic.png'],['SR_AND_JR','sr_and_jr_front_pic.png'],['COLLECTOR','collector_front_pic.png'],['COOLTRAINER','cool_trainer_m_front_pic.png'],['SWIMMER_FEMALE','swimmer_f_front_pic.png'],['SWIMMER_MALE','swimmer_m_front_pic.png'],['ROCKET_GRUNT','rocket_grunt_m_front_pic.png'],['TEAM_ROCKET','rocket_grunt_m_front_pic.png'],['POKEMANIAC','pokemaniac_front_pic.png'],['POKE_MANIAC','pokemaniac_front_pic.png'],['BUG_CATCHER','bug_catcher_front_pic.png'],['BIRD_KEEPER','bird_keeper_front_pic.png'],['BLACK_BELT','black_belt_front_pic.png'],['SUPER_NERD','super_nerd_front_pic.png'],['PSYCHIC','psychic_m_front_pic.png'],['YOUNGSTER','youngster_front_pic.png'],['FISHERMAN','fisherman_front_pic.png'],['GENTLEMAN','gentleman_front_pic.png'],['PICNICKER','picnicker_front_pic.png'],['CHANNELER','channeler_front_pic.png'],['SCIENTIST','scientist_front_pic.png'],['POKEFAN','pokefan_m_front_pic.png'],['LASS','lass_front_pic.png'],['HIKER','hiker_front_pic.png'],['SAILOR','sailor_front_pic.png'],['BIKER','biker_front_pic.png'],['BEAUTY','beauty_front_pic.png'],['TUBER','tuber_f_front_pic.png'],['CAMPER','camper_front_pic.png'],['JUGGLER','juggler_front_pic.png'],['GAMER','gamer_front_pic.png'],['ROCKER','rocker_front_pic.png'],['ENGINEER','engineer_front_pic.png'],['CUE_BALL','cue_ball_front_pic.png'],['DRAGON_TAMER','dragon_tamer_front_pic.png'],['BURGLAR','burglar_front_pic.png'],['TAMER','tamer_front_pic.png'],['GUITARIST','guitarist_front_pic.png'],['KINDLER','kindler_front_pic.png'],['EXPERT','expert_m_front_pic.png'],['LADY','lady_front_pic.png'],['PARASOL_LADY','parasol_lady_front_pic.png'],['PKMN_BREEDER','pokemon_breeder_front_pic.png'],['POKEMON_BREEDER','pokemon_breeder_front_pic.png'],['PAINTER','painter_front_pic.png']
];
function isBattleTrainer(npc){return isBattleTrainerProfile(npc,npc?.source,officialTrainerRows(npc));}
function emeraldTrainerBattlePic(npc){
 const source=npc?.source||{},trainerId=officialTrainerRows(npc)?.[0]?.trainerId||npc?.teamDetails?.find(mon=>mon.trainerId)?.trainerId||source.trainerId||'';
 const hint=[trainerId,source.trainerId,source.graphicsId,source.script,npc?.occupation,npc?.name].filter(Boolean).join(' ').toUpperCase();
 const special=[
  [/ROXANNE/,'leader_roxanne.png'],[/BRAWLY/,'leader_brawly.png'],[/WATTSON/,'leader_wattson.png'],[/FLANNERY/,'leader_flannery.png'],
  [/NORMAN/,'leader_norman.png'],[/WINONA/,'leader_winona.png'],[/TATE|LIZA/,'leader_tate_and_liza.png'],[/JUAN/,'leader_juan.png'],
  [/SIDNEY/,'elite_four_sidney.png'],[/PHOEBE/,'elite_four_phoebe.png'],[/GLACIA/,'elite_four_glacia.png'],[/DRAKE/,'elite_four_drake.png'],
  [/WALLACE/,'champion_wallace.png'],[/STEVEN/,'steven.png'],[/ARCHIE/,'aqua_leader_archie.png'],[/MAXIE/,'magma_leader_maxie.png'],
  [/ANABEL/,'salon_maiden_anabel.png'],[/TUCKER/,'dome_ace_tucker.png'],[/GRETA/,'arena_tycoon_greta.png'],[/NOLAND/,'factory_head_noland.png'],
  [/LUCY/,'pike_queen_lucy.png'],[/SPENSER/,'palace_maven_spenser.png'],[/BRANDON/,'pyramid_king_brandon.png'],
  [/WALLY/,'wally.png'],[/BRENDAN/,'brendan_rs.png'],[/MAY/,'may.png']
 ];
 const named=special.find(([pattern])=>pattern.test(hint));if(named)return named[1];
 const classes=[
  [/AQUA.*ADMIN.*F|AQUA_ADMIN_F/,'aqua_admin_f.png'],[/AQUA.*ADMIN/,'aqua_admin_m.png'],[/AQUA.*GRUNT.*F|AQUA_MEMBER_F/,'aqua_grunt_f.png'],[/AQUA/,'aqua_grunt_m.png'],
  [/MAGMA.*ADMIN/,'magma_admin.png'],[/MAGMA.*GRUNT.*F|MAGMA_MEMBER_F/,'magma_grunt_f.png'],[/MAGMA/,'magma_grunt_m.png'],
  [/AROMA_LADY|AROMA LADY/,'aroma_lady.png'],[/BATTLE_GIRL|BATTLE GIRL/,'battle_girl.png'],[/BEAUTY/,'beauty.png'],
  [/BIRD_KEEPER|BIRD KEEPER/,'bird_keeper.png'],[/BLACK_BELT|BLACK BELT/,'black_belt.png'],[/BUG_CATCHER|BUG CATCHER/,'bug_catcher.png'],
  [/BUG_MANIAC|BUG MANIAC/,'bug_maniac.png'],[/CAMPER/,'camper.png'],[/COLLECTOR/,'collector.png'],
  [/COOLTRAINER_F|COOLTRAINER.*FEMALE|WOMAN_5/,'cooltrainer_f.png'],[/COOLTRAINER|COOL TRAINER|MAN_3/,'cooltrainer_m.png'],
  [/CYCLING_TRIATHLETE_F/,'cycling_triathlete_f.png'],[/CYCLING_TRIATHLETE_M/,'cycling_triathlete_m.png'],
  [/SWIMMING_TRIATHLETE_F/,'swimming_triathlete_f.png'],[/SWIMMING_TRIATHLETE_M/,'swimming_triathlete_m.png'],
  [/RUNNING_TRIATHLETE_F/,'running_triathlete_f.png'],[/RUNNING_TRIATHLETE_M|TRIATHLETE/,'running_triathlete_m.png'],
  [/DRAGON_TAMER|DRAGON TAMER/,'dragon_tamer.png'],[/EXPERT_F/,'expert_f.png'],[/EXPERT/,'expert_m.png'],
  [/FISHERMAN|FISHER/,'fisherman.png'],[/GENTLEMAN/,'gentleman.png'],[/GUITARIST/,'guitarist.png'],
  [/HEX_MANIAC|HEX MANIAC/,'hex_maniac.png'],[/HIKER/,'hiker.png'],[/INTERVIEWER/,'interviewer.png'],[/KINDLER/,'kindler.png'],
  [/LADY/,'lady.png'],[/LASS/,'lass.png'],[/NINJA_BOY|NINJA BOY/,'ninja_boy.png'],[/OLD_COUPLE|OLD COUPLE/,'old_couple.png'],
  [/PARASOL_LADY|PARASOL LADY/,'parasol_lady.png'],[/PICNICKER/,'picnicker.png'],[/POKEFAN_F|POKEFAN.*FEMALE/,'pokefan_f.png'],[/POKEFAN/,'pokefan_m.png'],
  [/POKEMANIAC|MANIAC/,'pokemaniac.png'],[/BREEDER.*F|BREEDER.*WOMAN/,'pokemon_breeder_f.png'],[/BREEDER/,'pokemon_breeder_m.png'],
  [/RANGER.*F|WOMAN_2/,'pokemon_ranger_f.png'],[/RANGER/,'pokemon_ranger_m.png'],[/PSYCHIC_F/,'psychic_f.png'],[/PSYCHIC/,'psychic_m.png'],
  [/RICH_BOY|RICH BOY/,'rich_boy.png'],[/RUIN_MANIAC|RUIN MANIAC/,'ruin_maniac.png'],[/SAILOR/,'sailor.png'],
  [/SCHOOL_KID_F/,'school_kid_f.png'],[/SCHOOL_KID/,'school_kid_m.png'],[/SCIENTIST/,'cooltrainer_m.png'],
  [/SIS_AND_BRO|SIS AND BRO/,'sis_and_bro.png'],[/SR_AND_JR|SR AND JR/,'sr_and_jr.png'],[/SWIMMER_F|SWIMMER F/,'swimmer_f.png'],
  [/SWIMMER_M|SWIMMER/,'swimmer_m.png'],[/TUBER_F|TUBER F/,'tuber_f.png'],[/TUBER/,'tuber_m.png'],[/TWINS|TWIN/,'twins.png'],
  [/YOUNG_COUPLE|YOUNG COUPLE/,'young_couple.png'],[/YOUNGSTER/,'youngster.png']
 ];
 const match=classes.find(([pattern])=>pattern.test(hint));
 return match?match[1]:(/FEMALE|WOMAN|GIRL|LASS|BEAUTY|SIS/.test(hint)?'cooltrainer_f.png':'cooltrainer_m.png');
}
function trainerBattlePic(npc){
 const isEmerald=String(npc?.game||npc?.source?.game||'').toLowerCase().includes('emerald');
 if(isEmerald)return emeraldTrainerBattlePic(npc);

 const shortName=String(npc?.name||'').split(' · ')[0].trim().toLowerCase(),source=npc?.source||{};
 const partyTrainerId=officialTrainerRows(npc)?.[0]?.trainerId||source.trainerId||'';
 const rawGfx=String(source.graphicsId||'').replace(/^OBJ_EVENT_GFX_/i,'').toUpperCase();
 const normalizedGfx=rawGfx.replace(/_(?:WATER|LAND)$/,'');
 const trainerId=String(partyTrainerId).replace(/^TRAINER_/,'').toUpperCase();
 for(const [token,file] of TRAINER_ID_FRONT_PICS){if(trainerId.includes(token)){
  if(token==='ROCKET_GRUNT'||token==='TEAM_ROCKET')return /ROCKET_F/.test(rawGfx)?'rocket_grunt_f_front_pic.png':file;
  if(token==='SWIMMER_FEMALE')return file;
  if(token==='SWIMMER_MALE')return file;
  if(token==='POKEFAN')return /WOMAN|FEMALE/.test(rawGfx)?'pokefan_f_front_pic.png':'pokefan_m_front_pic.png';
  if(token==='PSYCHIC')return /WOMAN|FEMALE/.test(rawGfx)?'psychic_f_front_pic.png':'psychic_m_front_pic.png';
  if(token==='EXPERT')return /WOMAN|FEMALE/.test(rawGfx)?'expert_f_front_pic.png':'expert_m_front_pic.png';
  if(token==='COOLTRAINER')return /COOLTRAINER_F|WOMAN|FEMALE/.test(rawGfx)?'cool_trainer_f_front_pic.png':file;
  if(token==='PKMN_RANGER')return /WOMAN|FEMALE|GIRL|_F/.test(rawGfx)||/MADELINE|BETH|KATELYN/.test(trainerId)?'pokemon_ranger_f_front_pic.png':file;
  if(token==='TUBER'&&/TUBER_M/.test(rawGfx))return 'tuber_m_front_pic.png';
  return file;
 }}
 if(TRAINER_SPECIAL_FRONT_PICS[shortName])return TRAINER_SPECIAL_FRONT_PICS[shortName];
 const gfxMap={AGATHA:'elite_four_agatha_front_pic.png',BLAINE:'leader_blaine_front_pic.png',BROCK:'leader_brock_front_pic.png',BRUNO:'elite_four_bruno_front_pic.png',BLUE:'champion_rival_front_pic.png',ERIKA:'leader_erika_front_pic.png',GIOVANNI:'leader_giovanni_front_pic.png',KOGA:'leader_koga_front_pic.png',LANCE:'elite_four_lance_front_pic.png',LORELEI:'elite_four_lorelei_front_pic.png',LT_SURGE:'leader_lt_surge_front_pic.png',MISTY:'leader_misty_front_pic.png',SABRINA:'leader_sabrina_front_pic.png',BLACK_BELT:'black_belt_front_pic.png',BEAUTY:'beauty_front_pic.png',BIKER:'biker_front_pic.png',BUG_CATCHER:'bug_catcher_front_pic.png',CAMPER:'camper_front_pic.png',CHANNELER:'channeler_front_pic.png',COOLTRAINER_F:'cool_trainer_f_front_pic.png',COOLTRAINER_M:'cool_trainer_m_front_pic.png',CRUSH_GIRL:'crush_girl_front_pic.png',FISHER:'fisherman_front_pic.png',GENTLEMAN:'gentleman_front_pic.png',HIKER:'hiker_front_pic.png',LASS:'lass_front_pic.png',PICNICKER:'picnicker_front_pic.png',POKE_MANIAC:'pokemaniac_front_pic.png',ROCKER:'rocker_front_pic.png',ROCKET_F:'rocket_grunt_f_front_pic.png',ROCKET_M:'rocket_grunt_m_front_pic.png',SAILOR:'sailor_front_pic.png',SCIENTIST:'scientist_front_pic.png',SWIMMER_F_LAND:'swimmer_f_front_pic.png',SWIMMER_F_WATER:'swimmer_f_front_pic.png',SWIMMER_M_LAND:'swimmer_m_front_pic.png',SWIMMER_M_WATER:'swimmer_m_front_pic.png',TUBER_F:'tuber_f_front_pic.png',TUBER_M_WATER:'tuber_m_front_pic.png'};
 if(gfxMap[rawGfx])return gfxMap[rawGfx];
 if(gfxMap[normalizedGfx])return gfxMap[normalizedGfx];
 const byGfx=TRAINER_GFX_FRONT_PICS[normalizedGfx];if(byGfx)return byGfx;
 const occupation=String(npc?.occupation||'').toLowerCase();
 const roleMap=[[/bug catcher/,'BUG_CATCHER'],[/bird keeper/,'BIRD_KEEPER'],[/black belt/,'BLACK_BELT'],[/pok[eé] ?mani|pokemaniac/,'POKE_MANIAC'],[/rocket/,'ROCKET_M'],[/scientist/,'SCIENTIST'],[/fisher|angler/,'FISHER'],[/sailor/,'SAILOR'],[/hiker/,'HIKER'],[/psychic/,'PSYCHIC_M'],[/cooltrainer|cool trainer/,'COOLTRAINER_M'],[/picnicker/,'PICNICKER'],[/beauty/,'BEAUTY'],[/lass/,'LASS'],[/youngster/,'YOUNGSTER'],[/camper/,'CAMPER'],[/gentleman/,'GENTLEMAN'],[/biker/,'BIKER'],[/juggler/,'JUGGLER'],[/gamer/,'GAMER'],[/engineer/,'ENGINEER'],[/tamer/,'TAMER'],[/channeler/,'CHANNELER'],[/pokemon ranger|pkmn ranger/,'PKMN_RANGER_M'],[/aroma lady/,'AROMA_LADY'],[/ruin maniac/,'RUIN_MANIAC']];
 const entry=roleMap.find(([pattern])=>pattern.test(occupation));if(entry)return TRAINER_GFX_FRONT_PICS[entry[1]]||gfxMap[normalizedGfx]||'';
 return isBattleTrainer(npc)?'youngster_front_pic.png':'';
}
function trainerBattlePortrait(npc){
 const customPortrait=customTrainerPortraitPath(npc);
 if(customPortrait)return '<span class="npc-profile-portrait npc-profile-trainer custom-trainer-battle-portrait"><img src="'+esc(customPortrait)+'" alt="'+esc(npc?.name||'Nurse Joy')+' custom battle trainer sprite" loading="eager" onerror="this.remove()" /></span>';
 const isProfessorOak=String(npc?.game||npc?.source?.game||'').toLowerCase().includes('firered')&&String(npc?.name||'').split(' · ')[0].trim().toLowerCase()==='professor oak';
 const isProfessorBirch=String(npc?.game||npc?.source?.game||'').toLowerCase().includes('emerald')&&/prof(?:essor)?\.?\s*birch|professor birch/i.test(String(npc?.name||''));
  if(!isBattleTrainer(npc)&&!isProfessorOak&&!isProfessorBirch)return face(npc,'npc-profile-portrait');
 const isEmerald=String(npc?.game||npc?.source?.game||'').toLowerCase().includes('emerald');
 const supplied=String(npc?.trainerFrontPic||'').replace(/^pret-pokefirered\//,'pokefirered/');
 const file=supplied||trainerBattlePic(npc);
 const prefix=isEmerald?'pokeemerald/graphics/trainers/front_pics/':'pokefirered/graphics/trainers/front_pics/';
 const src=/^(pokeemerald|pokefirered|assets)\//.test(file)?file:prefix+String(file).split('/').pop();
 const battleFallback=isEmerald?'pokeemerald/graphics/trainers/front_pics/cooltrainer_m.png':'pokefirered/graphics/trainers/front_pics/youngster_front_pic.png';
 return '<span class="npc-profile-portrait npc-profile-trainer '+(isEmerald?'hoenn-trainer':'')+'"><img src="'+esc(src)+'" data-battle-fallback="'+esc(battleFallback)+'" alt="'+esc(npc.name)+' battle trainer sprite" loading="eager" onerror="if(this.dataset.battleFallback&&!this.dataset.fallbackTried){this.dataset.fallbackTried=1;this.src=this.dataset.battleFallback}else{this.remove()}" /></span>';
}
function awardSet(earned=[]){return new Set(awardValues(earned).map(normalizeAwardName).filter(Boolean))}
function badgeRowHTML(earned=[]){
 const have=awardSet(earned);
 return '<div class="badge-row kanto-badge-row">'+badges.map(b=>{
  const has=have.has(normalizeAwardName(b));
  return '<span class="badge-display-item '+(has?'is-earned':'is-unearned')+'" title="'+b+' Badge · '+(has?'earned':'not earned')+'" aria-label="'+b+' Badge'+(has?' earned':' not earned')+'"><i class="badge-icon '+(has?'earned':'unearned')+'"></i><small>'+b+'</small></span>';
 }).join('')+'</div>';
}
function hoennBadgeRowHTML(earned=[]){
 const have=awardSet(earned);
 return '<div class="badge-row hoenn-badge-row">'+hoennBadges.map(b=>{
  const has=have.has(normalizeAwardName(b));
  return '<span class="badge-display-item" title="'+b+' Badge · '+(has?'earned':'not earned')+'" aria-label="'+b+' Badge'+(has?' earned':' not earned')+'"><i class="hoenn-badge '+(has?'earned':'unearned')+'"></i><small>'+b+'</small></span>';
 }).join('')+'</div>';
}
function frontierBadgeRowHTML(earned=[]){
 const have=awardSet(earned);
 return '<div class="badge-row frontier-badge-row">'+FRONTIER_SYMBOLS.map(symbol=>{
  const baseName=symbol.name.replace(/ Symbol$/,'');const aliases=[symbol.name,baseName,'Battle '+symbol.name,'Battle '+baseName,'Battle Frontier '+symbol.name,'Battle Frontier '+baseName,symbol.key,symbol.facility,symbol.facility+' Symbol'];
  const has=aliases.some(alias=>have.has(normalizeAwardName(alias)));
  return '<span class="badge-display-item" title="'+symbol.name+' · '+symbol.facility+' · '+(has?'earned':'not earned')+'" aria-label="'+symbol.name+' '+(has?'earned':'not earned')+'"><i class="frontier-symbol '+symbol.key+' '+(has?'earned':'unearned')+'"></i><small>'+symbol.name.replace(' Symbol','')+'</small></span>';
 }).join('')+'</div>';
}

function regionalLeagueBadgeRowHTML(region,earned=[]){
  const regionKey=String(region||'').toLowerCase(),have=awardSet(earned),entries=OTHER_REGION_GYM_BADGES.filter(entry=>String(entry.region||'').toLowerCase()===regionKey);
  return '<div class="badge-row regional-league-badge-row">'+entries.map(entry=>{
   const has=have.has(normalizeAwardName(entry.badge)),sinnohIndex=regionKey==='sinnoh'?sinnohBadges.findIndex(name=>normalizeAwardName(name)===normalizeAwardName(entry.badge)):-1,sprite=regionKey==='johto'?JOHTO_BADGE_SPRITES[normalizeAwardName(entry.badge)]:'',unovaModel=regionKey==='unova'?window.PALLET_UNOVA_BADGE_MODELS?.[normalizeAwardName(entry.badge)]:'';
   const art=sprite?'<img src="'+esc(sprite)+'" alt="" loading="lazy">':unovaModel?'<model-viewer src="'+esc(unovaModel)+'" alt="'+esc(entry.badge)+' Badge" loading="lazy" reveal="auto" disable-zoom interaction-prompt="none" environment-image="neutral" shadow-intensity="0.25">'+esc(entry.badge)+' Badge</model-viewer>':sinnohIndex>=0?'':esc(entry.badge.slice(0,2).toUpperCase());
   const classes='regional-badge-art '+(sprite?'johto-badge-art ':'')+(sinnohIndex>=0?'sinnoh-badge-art ':'')+(unovaModel?'unova-badge-art ':'')+(has?'earned':'unearned');
   const style=sinnohIndex>=0?' style="--badge-index:'+sinnohIndex+'"':'';
   return '<span class="badge-display-item" title="'+esc(entry.badge)+' Badge · '+(has?'earned':'not earned')+'"><i class="'+classes+'"'+style+'>'+art+'</i><small>'+esc(entry.badge)+'</small></span>';
  }).join('')+'</div>';
}

function renderInspector(n){
 if(!n)return '<div class="section-panel empty-state">Select a resident to inspect their profile.</div>';
 const source=n.source||'';
 const teamCount=n.team?.length||0;
 return `<div class="section-panel"><div class="inspector-top"><div class="resident-summary">${face(n,'portrait')}<div><div class="eyebrow">${n.isTrainer?'TRAINER':'RESIDENT'} · AGE ${n.age}</div><h3 style="margin:6px 0 0;font:650 17px var(--display)">${esc(n.name)}</h3><p style="margin:4px 0;color:#869187;font-size:10px">${esc(n.occupation)}</p></div></div><div class="chip-row" style="margin-top:13px"><span class="soft-chip">₽ ${Math.max(0,Number(n.money)||0).toLocaleString('en-CA')} Poké Dollars</span><span class="soft-chip">ID ${esc(n.trainerId||profileTrainerId(n.id))}</span>${(n.traits||[]).map(t=>`<span class="soft-chip">${esc(t)}</span>`).join('')}</div><div class="inspector-actions"><button class="btn btn-dark btn-sm" data-action="full-profile" data-id="${esc(n.id)}">Full profile ↗</button><button class="btn btn-light btn-sm" data-action="edit-person" data-id="${esc(n.id)}">Edit</button><button class="btn btn-light btn-sm" data-action="ask-npc" data-id="${esc(n.id)}">✳ Ask</button><button class="btn btn-light btn-sm" data-action="remove-person" data-id="${esc(n.id)}">Remove</button></div><div class="source-note">${esc(n.trainerId||profileTrainerId(n.id))} · ₽${Math.max(0,Number(n.money)||0).toLocaleString('en-CA')} · FIRERED SOURCE · ${esc(source.map||'Custom resident')} · ${esc(source.graphicsId||'CUSTOM SPRITE')}${Number.isFinite(Number(source.x))?` · TILE ${source.x}, ${source.y}`:''}</div></div><div class="inspector-section"><h4>Wellbeing</h4>${Object.entries({Energy:n.stats.energy,Mood:n.stats.mood,Social:n.stats.social,Skill:n.stats.skill}).map(([k,v])=>`<div class="stat-line"><span>${k}</span><span class="meter"><span style="width:${v}%"></span></span><em>${v}</em></div>`).join('')}</div><div class="inspector-section"><h4>Pokémon · ${teamCount}</h4><div class="team-list">${teamCount?n.team.map((p,i)=>`<div class="team-entry">${pokemonThumb(p,'team-entry-sprite')}<span>${esc(p)} <small>Lv. ${Number(n.teamLevels?.[i])||5} · ${esc(n.teamPokemon?.[i]?.nature||'Nature pending')}</small></span></div>`).join(''):'<span style="font-size:10px;color:#9da497">No Pokémon party is linked in the source event. Add one from Edit profile.</span>'}</div></div><div class="inspector-section"><h4>Badges · ${n.badges.length}</h4>${badgeRowHTML(n.badges||[])}<div class="chip-row" style="margin-top:8px">${n.badges.length?n.badges.map(b=>`<span class="soft-chip">${esc(b)}</span>`).join(''):'<span style="font-size:10px;color:#9da497">No badges earned</span>'}</div></div><div class="inspector-section"><h4>Carrying</h4><div class="chip-row">${n.items.map(x=>`<span class="soft-chip">${esc(x)}</span>`).join('')||'<span style="font-size:10px;color:#9da497">No items assigned</span>'}</div></div><div class="inspector-section"><h4>Recent memories</h4>${(n.memories||[]).slice(-3).reverse().map(m=>`<div class="memory-entry">${esc(m)}</div>`).join('')}<button class="btn btn-light btn-sm" style="margin-top:7px" data-action="add-memory" data-id="${esc(n.id)}">+ Add memory</button></div></div>`;
}
function defaultMovesForSpecies(name,level=5){const species=catalog?.species?.find(x=>x.name.toLowerCase()===String(name).toLowerCase());const moves=species?.pokedex?.levelUpMoves||[];const learned=moves.filter(m=>Number(m.level||0)<=Number(level||5)).map(m=>m.name);return (learned.length?learned:moves.slice(0,4).map(m=>m.name)).slice(-4)}
function legendarySpeciesForDex(dex){
 const number=Number(dex);
 return catalog?.species?.find(item=>Number(item.pokedex?.nationalDex)===number)||window.PALLET_HEARTGOLD_DEX?.species?.find(item=>Number(item.pokedex?.nationalDex)===number)||catalog?.species?.find(item=>Number(item.dex)===number)||null;
}
function legendaryPokemonProfile(record,species){
 const saved=record.pokemonProfile&&typeof record.pokemonProfile==='object'?record.pokemonProfile:{};
 const encounter=legendaryEncounterSpawnForDex(record.dex);
 const level=clamp(saved.level??encounter?.level??50,1,100);
 const generated=makeSimulatedPokemonData('legendary-'+record.dex,species?.name||record.name,0,level);
 const profile={
  ...generated,...saved,level,
  nature:String(saved.nature||'Unknown'),
  ability:String(saved.ability||species?.abilities?.[0]||''),
  heldItem:String(saved.heldItem||''),
  gender:String(saved.gender||species?.pokedex?.genderType||'Unknown'),
  ivs:{...Object.fromEntries(GEN3_STAT_KEYS.map(key=>[key,31])),...(saved.ivs||{})},
  evs:{...emptyGen3Values(),...(saved.evs||{})},
  moves:Array.isArray(saved.moves)?saved.moves.map(move=>typeof move==='string'?move:move?.name||'').slice(0,4):defaultMovesForSpecies(species?.name||record.name,level).slice(-4),
  currentHp:saved.currentHp==null?null:clamp(saved.currentHp,0,9999)
 };
 while(profile.moves.length<4)profile.moves.push('');
 if(profile.currentHp==null)profile.currentHp=calculateGen3Stats(species,level,profile).hp;
 record.pokemonProfile=profile;
 return profile;
}
function legendaryMapChoiceForRecord(record){
 const spawn=legendaryEncounterSpawnForDex(record?.dex);
 if(record?.locationMapId){const game=record.locationMapGame||(catalog?.worldMaps?.[record.locationMapId]?'firered':'emerald');return String(game)+'|'+String(record.locationMapId)}
 if(spawn)return (spawn.game==='emerald'?'emerald':'firered')+'|'+spawn.map;
 const normalise=value=>String(value||'').toLowerCase().replace(/[^a-z0-9]/g,'');
 const wanted=normalise(record?.location);
 const fireRed=Object.entries(catalog?.worldMaps||{}).find(([id,map])=>normalise(map.displayName||map.name||id)===wanted||normalise(id)===wanted);
 if(fireRed)return 'firered|'+fireRed[0];
 const emerald=(catalog?.emeraldPlaces||[]).find(place=>normalise(place.name)===wanted||normalise(place.id)===wanted);
 return emerald?'emerald|'+emerald.id:'';
}
function legendaryMapChoices(){
 const fireRed=Object.entries(catalog?.worldMaps||{}).map(([id,map])=>({value:'firered|'+id,label:String(map.displayName||map.name||id)})).sort((a,b)=>a.label.localeCompare(b.label));
 const emerald=(catalog?.emeraldPlaces||[]).map(place=>({value:'emerald|'+place.id,label:String(place.name||place.id)})).sort((a,b)=>a.label.localeCompare(b.label));
 return {fireRed,emerald};
}
function legendaryMapChoiceLabel(choice){
 if(!choice)return 'Choose an overworld map';
 const [game,id]=String(choice).split('|');
 if(game==='emerald')return hoennMapDisplayName(id);
 return catalog?.worldMaps?.[id]?.displayName||catalog?.worldMaps?.[id]?.name||id||'Choose an overworld map';
}
function legendaryMapChoiceOptions(selected){
 const choices=legendaryMapChoices();
 const options=(items)=>items.map(item=>'<option value="'+esc(item.value)+'" '+(item.value===selected?'selected':'')+'>'+esc(item.label)+'</option>').join('');
 return '<option value="">Choose an overworld map…</option><optgroup label="FireRed · Kanto & Sevii Islands">'+options(choices.fireRed)+'</optgroup><optgroup label="Emerald · Hoenn & Event Islands">'+options(choices.emerald)+'</optgroup>';
}
function refreshLegendaryStatPreview(form){
 if(!form||form.id!=='legendary-profile-form')return;
 const record=legendaryRecordForDex(form.dataset.dex),species=legendarySpeciesForDex(form.dataset.dex);
 if(!record||!species)return;
 const level=clamp(form.querySelector('[name="level"]')?.value,1,100);
 const nature=String(form.querySelector('[name="nature"]')?.value||'Unknown');
 const profile=record.pokemonProfile||legendaryPokemonProfile(record,species);
 const stats=calculateGen3Stats(species,level,{...profile,nature});
 const hp=form.querySelector('[name="currentHp"]');
 if(hp){hp.max=String(stats.hp);if(Number(hp.value)>stats.hp)hp.value=String(stats.hp);}
 const currentHp=hp?clamp(hp.value,0,stats.hp):stats.hp;
 const values={hp:currentHp+' / '+stats.hp,attack:stats.attack,defense:stats.defense,specialAttack:stats.specialAttack,specialDefense:stats.specialDefense,speed:stats.speed};
 Object.entries(values).forEach(([key,value])=>{const target=form.querySelector('[data-legendary-stat="'+key+'"]');if(target)target.textContent=String(value)});
}
function handleLegendaryModalInput(event){
 const form=event.target.closest?.('#legendary-profile-form');
 if(form&&['level','nature','currentHp'].includes(event.target.name))refreshLegendaryStatPreview(form);
}
function handleLegendaryModalChange(event){
 const form=event.target.closest?.('#legendary-profile-form');
 if(!form)return;
 if(event.target.name==='locationMapChoice'){
  const choice=String(event.target.value||''),button=form.querySelector('[data-action="open-legendary-record-map"]');
  if(button){button.dataset.mapChoice=choice;button.disabled=!choice;button.textContent=choice?'Open '+legendaryMapChoiceLabel(choice)+' overworld ↗':'Choose a map above'}
 }
 if(['level','nature'].includes(event.target.name))refreshLegendaryStatPreview(form);
}
function ensureLegendaryRecords(){
 if(!state)return;
 const saved=Array.isArray(state.legendaryRecords)?state.legendaryRecords:[];
 const byDex=new Map(saved.map(record=>[Number(record.dex),record]));
 const defaults=LEGENDARY_POKEMON_INDEX.flatMap(group=>group.dex.map(dex=>{
  const species=legendarySpeciesForDex(dex),existing=byDex.get(dex)||{};
  const name=species?.name||'Pokémon #'+dex,region=LEGENDARY_REGION_FOR_DEX(dex);
  const record={dex,name,classification:group.classification,region,location:LEGENDARY_DEFAULT_LOCATIONS[dex]||'Not recorded yet',status:'Not caught',sightings:0,lastSeen:'',notes:'',thoughts:'',caughtByTrainer:'',...existing,dex,name,classification:group.classification,region};
  if(LEGENDARY_DEFAULT_LOCATIONS[dex]&&(!existing.location||existing.location==='Not recorded yet'||(dex===151&&existing.location==='Event-only · no standard FireRed encounter location')))record.location=LEGENDARY_DEFAULT_LOCATIONS[dex];
  if(record.status==='Untracked')record.status='Not caught';
  record.caughtByTrainer=String(record.caughtByTrainer||'').trim();
  return record;
 }));
 state.legendaryRecords=defaults;
 return defaults;
}
function legendaryRecordForDex(dex){
 const number=Number(dex);
 return (state?.legendaryRecords||[]).find(record=>Number(record.dex)===number)||null;
}
function renderLegendaryPokemon(){
 const records=ensureLegendaryRecords()||[],q=searchTerm.toLowerCase();
 const list=records.filter(record=>(legendaryFilter==='All'||record.classification===legendaryFilter)&&(!q||[record.name,record.classification,record.region,record.location,record.status,record.notes,record.thoughts,record.caughtByTrainer].join(' ').toLowerCase().includes(q))).sort((a,b)=>Number(a.dex)-Number(b.dex));
 const counts={All:records.length,Legendary:records.filter(x=>x.classification==='Legendary').length,Mythical:records.filter(x=>x.classification==='Mythical').length};
 const actions='<div class="search-wrap"><input class="search-control" data-search placeholder="Search Pokémon, region, location or notes…" value="'+esc(searchTerm)+'" /></div>';
 const filters=['All','Legendary','Mythical'].map(name=>'<button type="button" class="filter-pill '+(legendaryFilter===name?'active':'')+'" data-action="legendary-filter" data-filter="'+name+'">'+name+' <b>'+counts[name]+'</b></button>').join('');
 const cards=list.map(record=>{
  const species=legendarySpeciesForDex(record.dex),types=(species?.types||[]).map(type=>dexTypeLabel(type,'micro')).join('');
  const spawn=legendaryEncounterSpawnForDex(record.dex);
  const sprite=POKEAPI_SPRITE_ROOT+'/'+Number(record.dex)+'.png';
  const caught=record.caughtByTrainer?'<small class="legendary-record-caught-by">Caught by '+esc(record.caughtByTrainer)+'</small>':(record.status==='Captured'?'<small class="legendary-record-caught-by">Trainer not recorded</small>':'');
  return '<button type="button" class="legendary-record-card" data-action="legendary-detail" data-dex="'+record.dex+'"><span class="legendary-record-art">'+dexSpriteMarkup(sprite,record.name,record.dex,'legendary-pokemon-sprite')+'</span><span class="legendary-record-copy"><span class="legendary-record-meta"><i class="'+(record.classification==='Mythical'?'mythical':'legendary')+'">'+record.classification+'</i><small>#'+String(record.dex).padStart(3,'0')+' · '+esc(record.region)+'</small></span><strong>'+esc(record.name)+'</strong><span class="legendary-record-types">'+types+'</span><small class="legendary-record-location">⌖ '+esc(record.location||'Location not recorded')+'</small>'+caught+'<span class="legendary-record-footer"><small>'+esc(record.status||'Not caught')+' · '+Math.max(0,Number(record.sightings)||0)+' sightings</small><small>'+(spawn?(spawn.game==='emerald'?'HOENN OVERWORLD ↗':'FIRERED OVERWORLD ↗'):'OPEN FIELD NOTES ↗')+'</small></span></span></button>';
 }).join('');
 return header('WORLD DATA · FIELD JOURNAL','Legendary Pokémon','Track Legendary and Mythical Pokémon across regions, record sightings, locations, field notes and personal thoughts.',actions)+
  '<div class="legendary-summary-grid"><div class="legendary-summary-stat"><small>ALL TRACKED SPECIES</small><b>'+records.length+'</b></div><div class="legendary-summary-stat"><small>LEGENDARY</small><b>'+counts.Legendary+'</b></div><div class="legendary-summary-stat"><small>MYTHICAL</small><b>'+counts.Mythical+'</b></div><div class="legendary-summary-stat"><small>LOCATED / CAUGHT</small><b>'+records.filter(x=>['Located','Captured'].includes(x.status)).length+'</b></div></div>'+
  '<div class="section-panel legendary-directory"><div class="catalog-toolbar"><div class="filter-pills">'+filters+'</div><span class="catalog-count">'+list.length+' RECORDS · '+legendaryFilter.toUpperCase()+'</span></div><div class="legendary-record-grid">'+(cards||'<div class="empty-state">No Legendary or Mythical Pokémon match that search.</div>')+'</div></div>';
}
function openLegendaryProfile(dex){
 const record=legendaryRecordForDex(dex),species=legendarySpeciesForDex(dex);
 if(!record||!species)return;
 const description=species.pokedex?.description||'No Pokédex description is available.';
 const spawn=legendaryEncounterSpawnForDex(dex);
 const statuses=['Not caught','Rumoured','Sighted','Located','Captured','Released'];
 const options=statuses.map(status=>'<option value="'+status+'" '+(record.status===status?'selected':'')+'>'+status+'</option>').join('');
 const sprite=POKEAPI_SPRITE_ROOT+'/'+Number(record.dex)+'.png';
 const profile=legendaryPokemonProfile(record,species),calculatedStats=calculateGen3Stats(species,profile.level,profile),currentHp=clamp(profile.currentHp,0,calculatedStats.hp);
 const genderValue=String(profile.gender||'Unknown').toLowerCase(),genderLabel=genderValue==='genderless'?'Genderless':genderValue==='male'?'Male':genderValue==='female'?'Female':'Unknown';
 const natureOptions=['Unknown',...GEN3_NATURES].map(nature=>'<option value="'+esc(nature)+'" '+(profile.nature===nature?'selected':'')+'>'+esc(nature)+(natureEffectLabel(nature)?' '+esc(natureEffectLabel(nature)):'')+'</option>').join('');
 const genderOptions=['Unknown','Genderless','Male','Female'].map(gender=>'<option value="'+gender+'" '+(genderLabel===gender?'selected':'')+'>'+gender+'</option>').join('');
 const abilityOptions=(species.abilities||[]).filter(Boolean).map(ability=>'<option value="'+esc(ability)+'" '+(profile.ability===ability?'selected':'')+'>'+esc(ability)+'</option>').join('');
 const statTiles=[['hp',currentHp+' / '+calculatedStats.hp,'HP'],['attack',calculatedStats.attack,'Attack'],['defense',calculatedStats.defense,'Defense'],['specialAttack',calculatedStats.specialAttack,'Sp. Atk'],['specialDefense',calculatedStats.specialDefense,'Sp. Def'],['speed',calculatedStats.speed,'Speed']].map(([key,value,label])=>'<div class="legendary-stat-tile"><small>'+label+'</small><b data-legendary-stat="'+key+'">'+value+'</b></div>').join('');
 const moveInputs=Array.from({length:4},(_,index)=>'<div class="form-group"><label>Move '+(index+1)+'</label><input class="form-control" name="move'+(index+1)+'" maxlength="60" value="'+esc(profile.moves[index]||'')+'" placeholder="Move name…" /></div>').join('');
 const mapChoice=legendaryMapChoiceForRecord(record),mapLabel=legendaryMapChoiceLabel(mapChoice);
 const mapControl='<div class="legendary-location-control"><label>Known location / last known area</label><select class="form-control" name="locationMapChoice">'+legendaryMapChoiceOptions(mapChoice)+'</select><button type="button" class="btn btn-light legendary-open-map-button" data-action="open-legendary-record-map" data-map-choice="'+esc(mapChoice)+'" '+(mapChoice?'':'disabled')+'>'+(mapChoice?'Open '+esc(mapLabel)+' overworld ↗':'Choose a map above')+'</button><small class="form-hint">Select the relevant game map, then use the button to open its overworld.</small></div>';
 const body='<div class="legendary-profile-hero"><div class="legendary-profile-art">'+dexSpriteMarkup(sprite,record.name,record.dex,'legendary-pokemon-sprite')+'</div><div><div class="eyebrow">'+record.classification.toUpperCase()+' · NATIONAL DEX #'+String(record.dex).padStart(3,'0')+'</div><h3>'+esc(record.name)+'</h3><p>'+esc(record.region)+' · '+(species.types||[]).map(esc).join(' / ')+'</p></div></div><p class="legendary-profile-description">'+esc(description)+'</p>'+
  '<form id="legendary-profile-form" data-dex="'+record.dex+'"><div class="form-row"><div class="form-group"><label>Tracking status</label><select class="form-control" name="status">'+options+'</select></div><div class="form-group"><label>Sighting count</label><input class="form-control" name="sightings" type="number" min="0" max="9999" value="'+Math.max(0,Number(record.sightings)||0)+'" /></div></div>'+
  '<div class="form-group"><label>Caught by trainer</label><input class="form-control" name="caughtByTrainer" maxlength="100" value="'+esc(record.caughtByTrainer||'')+'" placeholder="Leave blank until this Pokémon is caught" /><small class="form-hint">Only enter a trainer after the Pokémon has been captured. A trainer name is required when status is Captured.</small></div>'+
  mapControl+
  '<div class="form-group"><label>Last seen</label><input class="form-control" name="lastSeen" maxlength="100" value="'+esc(record.lastSeen||'')+'" placeholder="Date, day, game or save…" /></div>'+
  '<section class="legendary-pokemon-build"><div class="legendary-build-heading"><div><b>POKÉMON PROFILE</b><small>Individual stats · editable build details</small></div><span>GEN III CALCULATION</span></div>'+
  '<div class="form-row"><div class="form-group"><label>Level</label><input class="form-control" name="level" type="number" min="1" max="100" value="'+profile.level+'" /></div><div class="form-group"><label>Nature</label><select class="form-control" name="nature">'+natureOptions+'</select></div></div>'+
  '<div class="form-row"><div class="form-group"><label>Held item</label><input class="form-control" name="heldItem" maxlength="100" value="'+esc(profile.heldItem)+'" placeholder="No held item" /></div><div class="form-group"><label>Ability</label>'+(abilityOptions?'<select class="form-control" name="ability">'+abilityOptions+'</select>':'<input class="form-control" name="ability" maxlength="100" value="'+esc(profile.ability)+'" />')+'</div></div>'+
  '<div class="form-row"><div class="form-group"><label>Gender</label><select class="form-control" name="gender">'+genderOptions+'</select></div><div class="form-group"><label>Current HP</label><input class="form-control" name="currentHp" type="number" min="0" max="'+calculatedStats.hp+'" value="'+currentHp+'" /><small class="form-hint">Maximum HP is calculated from level, IVs and base stats.</small></div></div>'+
  '<div class="legendary-stat-grid">'+statTiles+'</div>'+
  '<div class="legendary-stat-footnote">Battle stats are calculated using Generation III formulas, the selected nature, 31 default IVs and 0 default EVs.</div>'+
  '<div class="legendary-move-grid">'+moveInputs+'</div>'+
  '<div class="legendary-profile-iv-ev"><span><small>IVs</small>'+esc(gen3ValueSummary(profile.ivs))+'</span><span><small>EVs</small>'+esc(gen3ValueSummary(profile.evs))+'</span></div>'+
  '</section>'+
  '<div class="form-group"><label>Field notes · evidence, conditions, game version</label><textarea class="form-control" name="notes" rows="3" maxlength="3000" placeholder="Record encounter requirements, clues, sightings or map details…">'+esc(record.notes||'')+'</textarea></div>'+
  '<div class="form-group"><label>Thoughts / observations</label><textarea class="form-control" name="thoughts" rows="4" maxlength="3000" placeholder="What do you think this Pokémon is doing? What have you noticed?">'+esc(record.thoughts||'')+'</textarea></div></form>';
 const footer='<button class="btn btn-light" data-close-modal>Cancel</button><button class="btn btn-dark" type="submit" form="legendary-profile-form">Save field record</button>';
 openModal(esc(record.name)+' · Field record',body,footer,'legendary-profile-modal');
}
function renderPokemon(){
 const q=searchTerm.toLowerCase(),list=catalog.species.filter(s=>!q||s.name.toLowerCase().includes(q)||String(s.pokedex?.nationalDex||s.dex).includes(q)||(s.types||[]).some(type=>type.toLowerCase().includes(q))||(s.abilities||[]).some(ability=>ability.toLowerCase().includes(q))||(s.forms||[]).some(form=>form.name.toLowerCase().includes(q)));
 const card=(species,form=null)=>{
  const name=form?.name||species.name,number=species.pokedex?.nationalDex||species.dex,types=form?.types?.length?form.types:(species.types||[]),sprite=form?.sprite||species.sprite;
  const formRegion=form?.region?String(form.region).toUpperCase()+' FORM':'';
  return `<div class="catalog-card pokemon-card" data-action="species-card" data-dex="${species.dex}" ${form?.identifier?`data-form-identifier="${esc(form.identifier)}"`:''} title="Open ${esc(name)} Pokédex entry">
   <div class="catalog-art pokemon-art pokemon-dex-art" style="background:${typePalette[species.dex%typePalette.length]}">${dexSpriteMarkup(sprite,name,number)}</div>
   <div class="pokemon-card-copy"><strong>${esc(name)}</strong><div class="pokemon-card-types">${types.map(type=>dexTypeLabel(type,'micro')).join('')||'<span class="dex-type-fallback">Type data unavailable</span>'}</div><small class="pokemon-dex-number">#${String(number).padStart(3,'0')}${formRegion?' · '+formRegion:''}</small></div>
  </div>`;
 };
 const cards=list.map(species=>{
  const regional=(species.forms||[]).filter(form=>form.isRegional&&form.sprite&&!/cap/i.test(String(form.identifier||'')));
  return [card(species),...regional.map(form=>card(species,form))].join('');
 }).join('');
 return `${header('NATIONAL DEX','Every species in the National Pokédex.',`${catalog.species.length.toLocaleString('en-CA')} Pokémon with larger sprites, regional forms and expanded species data.`, `<div class="search-wrap"><input class="search-control" data-search placeholder="Search species, type, ability or form…" value="${esc(searchTerm)}" /></div>`)}<div class="section-panel"><div class="catalog-toolbar"><span class="panel-subtitle">NATIONAL POKÉDEX · #001–#1025</span><span class="catalog-count">${list.length.toLocaleString('en-CA')} SPECIES · REGIONAL FORMS INCLUDED</span></div><div class="catalog-grid pokemon-catalog-grid">${cards}</div></div>`;
}
function renderPlaces(){
 const q=searchTerm.toLowerCase(),list=catalog.places.filter(p=>(placeRegion==='All'||p.region===placeRegion)&&(!q||String(p.name+' '+p.region+' '+p.id).toLowerCase().includes(q)));
 const actions='<div class="search-wrap"><input class="search-control" data-search placeholder="Search a place…" value="'+esc(searchTerm)+'" /></div><select class="select-control" data-place-region>'+['All','Kanto','Sevii Islands','Hoenn'].map(x=>'<option '+(placeRegion===x?'selected':'')+'>'+x+'</option>').join('')+'</select>';
 return header('WORLD ATLAS','Every path has a story.',catalog.places.length+' places across Kanto, the Sevii Islands and Hoenn.',actions)+'<div class="section-panel"><div class="catalog-toolbar"><span class="panel-subtitle">REGIONAL MAP DIRECTORY</span><span class="catalog-count">'+list.length+' PLACES · '+placeRegion.toUpperCase()+'</span></div><div class="place-list">'+list.map(p=>{
  const emerald=p.game==='emerald',region=emerald?'hoenn':'kanto',mapAction=emerald?'select-hoenn-map':(catalog.worldMaps?.[p.id]?'select-world-map':'select-place');
  const people=state.npcs.filter(n=>(n.currentRegion||(n.game==='emerald'?'hoenn':'kanto'))===region&&(n.currentLocation===p.name||n.currentLocation===p.district||n.home===p.district)).length;
  return '<button class="place-card '+(state.selectedTown===p.name?'active':'')+'" data-action="'+mapAction+'" data-map="'+esc(p.id)+'" data-place="'+esc(p.name)+'" data-region="'+esc(p.region)+'" data-town="'+esc(townForMap(p.id)||'')+'" data-hoenn-map="'+esc(p.id)+'"><span class="place-mark">⌖</span><span><strong>'+esc(p.name)+'</strong><small>'+esc(p.region)+' · '+people+' residents</small></span></button>';
 }).join('')+'</div></div>';
}

function normalizeHoennMapKey(value){return String(value||'').replace(/^MAP_/i,'').replace(/[^a-z0-9]/gi,'').toLowerCase()}
function resolveHoennPlace(mapRef){
 const key=normalizeHoennMapKey(mapRef);if(!key)return null;
 return (catalog.emeraldPlaces||[]).find(place=>normalizeHoennMapKey(place.id)===key||normalizeHoennMapKey(place.name)===key)||null;
}
function prettyHoennMapName(value){
 return String(value||'').replace(/^MAP_/i,'').split('_').filter(Boolean).map(part=>/^\d+[A-Z]$/i.test(part)?part.toUpperCase():part.charAt(0).toUpperCase()+part.slice(1).toLowerCase()).join(' ');
}
function hoennMapDisplayName(mapRef){
 const value=String(mapRef||'').replace(/^MAP_/i,'');
 const key=normalizeHoennMapKey(value);
 const event=Object.values(EVENT_ISLAND_REGIONS).find(item=>normalizeHoennMapKey(item.mapName)===key);
 if(event)return event.name;
 if(value==='FarawayIsland_Interior')return 'Faraway Island · Forest';
 if(value==='BirthIsland_Harbor')return 'Birth Island · Harbor';
 if(value==='BattleFrontier_OutsideWest'||value==='BattleFrontier_OutsideEast')return 'Battle Frontier · Outside overworld';
 return resolveHoennPlace(value)?.name||prettyHoennMapName(value);
}

async function ensureHoennPlace(mapRef){
 const existing=resolveHoennPlace(mapRef);if(existing){const event=eventIslandRegionForPlace(existing);if(event)existing.district=EVENT_ISLAND_REGIONS[event].district;return existing}
 const key=normalizeHoennMapKey(mapRef);if(!key)return null;
 const groups=await hoennMapGroupsPromise;
 const names=Object.values(groups||{}).filter(Array.isArray).flat();
 const mapName=names.find(name=>normalizeHoennMapKey(name)===key);if(!mapName)return null;
 const baseId=mapName.split('_')[0],base=resolveHoennPlace(baseId),event=Object.entries(EVENT_ISLAND_REGIONS).find(([,item])=>normalizeHoennMapKey(item.mapName)===normalizeHoennMapKey(mapName)),name=hoennMapDisplayName(mapName);
 const place={id:mapName,name,district:event?event[1].district:(base?.district||base?.name||name),region:'Hoenn',game:'emerald',mapSection:base?.mapSection||'',connections:[]};
 catalog.emeraldPlaces.push(place);
 if(!catalog.places.some(item=>item.id===place.id))catalog.places.push(place);
 return place;
}
function openHoennScene(mapId,arrival=null,preserveReturn=false){
 const place=resolveHoennPlace(mapId);if(!place){toast('That Emerald map is not available in the map catalogue.');return false}
 if(!preserveReturn)state.hoennMapReturn=null;
 state.selectedHoennMap=place.id;state.selectedTown=place.district||place.name;const eventRegion=eventIslandRegionForPlace(place);state.overviewRegion=['birth','navel'].includes(eventRegion)?'hoenn':(eventRegion||'hoenn');
 state.hoennMapCameraTarget=arrival?{map:place.id,...arrival}:null;
 currentView='hoenn';searchTerm='';setActiveNavigation();
 document.querySelector('#crumb-current').textContent=hoennMapDisplayName(place.id).toUpperCase()+' · '+(eventIslandRegionForPlace(place)?'EVENT ISLAND':'HOENN');render();persist();return true;
}
async function enterHoennWarp(button){
 let target;
 try{target=await ensureHoennPlace(button.dataset.targetHoennMap)}
 catch(error){console.warn('Emerald warp destination could not be loaded',error);toast('Could not load that Emerald destination map.');return}
 if(!target){toast('The destination map is not present in the Emerald map index.');return}
 state.hoennMapReturn={map:button.dataset.sourceHoennMap||state.selectedHoennMap,x:Number(button.dataset.sourceX)||0,y:Number(button.dataset.sourceY)||0};
 openHoennScene(target.id,{warpIndex:Number(button.dataset.targetWarp)||0},true);
}
function returnHoennWarp(){
 const back=state.hoennMapReturn;if(!back)return;
 state.hoennMapReturn=null;
 openHoennScene(back.map,{x:Number(back.x)||0,y:Number(back.y)||0},true);
}
const hoennLayoutsPromise=fetch('./pokeemerald/data/layouts/layouts.json').then(r=>{if(!r.ok)throw new Error('Emerald layouts unavailable');return r.json()});
const hoennMapGroupsPromise=fetch('./pokeemerald/data/maps/map_groups.json').then(r=>{if(!r.ok)throw new Error('Emerald map index unavailable');return r.json()});
const HOENN_PRIMARY_PALETTE_COUNT=6; // NUM_PALS_IN_PRIMARY from pokeemerald/include/fieldmap.h (13 total BG palette banks).
function hoennPaletteTileset(primary,secondary,paletteIndex){return paletteIndex<HOENN_PRIMARY_PALETTE_COUNT?primary:secondary}
const hoennMapJsonCache=new Map(),hoennTileSetCache=new Map(),hoennRenderedTileCache=new Map(),hoennTilePaletteCache=new Map(),hoennTileAnimationCache=new Map();
const hoennCompositeLayoutCache=new Map(),hoennCompositeLayoutPromiseCache=new Map();
const HOENN_OUTDOOR_MAPS=new Set(['BattleFrontier_OutsideWest','BattleFrontier_OutsideEast','FarawayIsland_Entrance','BirthIsland_Exterior','NavelRock_Exterior']);
async function loadHoennMapJson(id){
 if(!hoennMapJsonCache.has(id))hoennMapJsonCache.set(id,fetch('./pokeemerald/data/maps/'+encodeURIComponent(id)+'/map.json').then(r=>{if(!r.ok)throw new Error('Map missing: '+id);return r.json()}));
 return hoennMapJsonCache.get(id);
}
async function buildHoennConnectedLayout(startMapId){
 const groups=await hoennMapGroupsPromise,layoutIndex=await hoennLayoutsPromise;
 const connectionOrder=groups?.connections_include_order||groups?.gMapGroup_TownsAndRoutes||[];
 const connectionNames=new Set(connectionOrder);
 const mainNames=new Set(groups?.gMapGroup_TownsAndRoutes||[]);
 const layoutById=new Map((layoutIndex.layouts||[]).map(layout=>[layout.id,layout]));
 const mapNameByKey=new Map([...connectionNames].map(name=>[normalizeHoennMapKey(name),name]));
 const resolveMapName=value=>mapNameByKey.get(normalizeHoennMapKey(value))||'';
 const surfaceTypes=new Set(['MAP_TYPE_TOWN','MAP_TYPE_CITY','MAP_TYPE_ROUTE','MAP_TYPE_OCEAN_ROUTE']);
 const startMap=await loadHoennMapJson(startMapId),startLayout=layoutById.get(startMap.layout);
 if(!startLayout)throw new Error('No Emerald layout found for '+startMapId);
 if(!surfaceTypes.has(String(startMap.map_type||''))){
  const record={id:startMapId,map:startMap,layout:startLayout,width:Number(startLayout.width),height:Number(startLayout.height),x:0,y:0};
  return {maps:[record],width:record.width,height:record.height,rootMapId:startMapId};
 }
 const positions=new Map([[startMapId,{x:0,y:0}]]),records=new Map(),queue=[startMapId],queued=new Set([startMapId]);
 const expandConnectedMaps=async()=>{
  while(queue.length){
   const batch=queue.splice(0,8);
   const loaded=await Promise.allSettled(batch.map(async name=>{
    const map=await loadHoennMapJson(name),layout=layoutById.get(map.layout);
    if(!layout)throw new Error('No Emerald layout found for '+name);
    return {id:name,map,layout,width:Number(layout.width),height:Number(layout.height)};
   }));
   const batchRecords=loaded.filter(item=>item.status==='fulfilled').map(item=>item.value).filter(record=>surfaceTypes.has(String(record.map.map_type||'')));
   const targetNames=[...new Set(batchRecords.flatMap(record=>(record.map.connections||[]).map(connection=>resolveMapName(connection.map))).filter(name=>connectionNames.has(name)&&!queued.has(name)))];
   const targetResults=await Promise.all(targetNames.map(async name=>{
    try{
     const map=await loadHoennMapJson(name),layout=layoutById.get(map.layout);
     if(!layout||!surfaceTypes.has(String(map.map_type||'')))return null;
     return {id:name,map,layout,width:Number(layout.width),height:Number(layout.height)};
    }catch{return null}
   }));
   const targetByName=new Map(targetResults.filter(Boolean).map(record=>[record.id,record]));
   for(const record of batchRecords){
    records.set(record.id,record);
    const origin=positions.get(record.id);
    for(const connection of record.map.connections||[]){
     const targetName=resolveMapName(connection.map),target=targetByName.get(targetName);
     if(!target||queued.has(targetName))continue;
     const offset=Number(connection.offset)||0;
     let next;
     if(connection.direction==='up')next={x:origin.x+offset,y:origin.y-target.height};
     else if(connection.direction==='down')next={x:origin.x+offset,y:origin.y+record.height};
     else if(connection.direction==='left')next={x:origin.x-target.width,y:origin.y+offset};
     else if(connection.direction==='right')next={x:origin.x+record.width,y:origin.y+offset};
     else continue;
     positions.set(targetName,next);queued.add(targetName);queue.push(targetName);
    }
   }
  }
 };
 await expandConnectedMaps();
 if(!records.has(startMapId))throw new Error('The selected Emerald map could not be assembled: '+startMapId);

 // Resolve the complete connected atlas in canonical Hoenn map order. A plain
 // breadth-first placement lets a route discovered from one side win even when
 // a town/route connection reached later gives a different origin.
 const connectionRank=new Map(connectionOrder.map((name,index)=>[name,index]));
 const layoutPriority=name=>{
  // Route 115 -> Route 114 is the stable western anchor for Fallarbor.
  // Process both before Route 111 and Route 112: each can reach Route 113
  // from the north/east before Fallarbor has a chance to place it.
  const route111Rank=connectionRank.get('Route111')??26;
  if(name==='Route115')return route111Rank-0.2;
  if(name==='Route114')return route111Rank-0.1;
  return connectionRank.get(name)??Number.MAX_SAFE_INTEGER;
 };
 // Preserve Emerald's original connection offsets. Fallarbor Town and Route 113
 // both specify zero, so their atlas origins must share the same vertical position.
 const layoutOffset=(sourceId,connection,targetName)=>{
  const offset=Number(connection.offset)||0;
  // Route 103 is two tiles taller than the 20-tile route grid. Its connection
  // places Route 110 correctly, but the unadjusted Route 108 -> Route 109
  // offset leaves Slateport two tiles north of Route 110's southern edge.
  // Correct that local atlas join (and its inverse) without changing Emerald's
  // source map JSON or disturbing the Route 110 -> Slateport zero-offset join.
  if(sourceId==='Route108'&&targetName==='Route109')return offset-2;
  if(sourceId==='Route109'&&targetName==='Route108')return offset+2;
  return offset;
};
 positions.clear();
 positions.set(startMapId,{x:0,y:0});
 const placementQueue=[startMapId],placedMaps=new Set();
 while(placementQueue.length){
  placementQueue.sort((a,b)=>layoutPriority(a)-layoutPriority(b)||a.localeCompare(b));
  const currentId=placementQueue.shift();
  if(placedMaps.has(currentId))continue;
  placedMaps.add(currentId);
  const record=records.get(currentId),origin=positions.get(currentId);
  if(!record||!origin)continue;
  for(const connection of record.map.connections||[]){
   const targetName=resolveMapName(connection.map),target=records.get(targetName);
   if(!target||positions.has(targetName))continue;
   const offset=layoutOffset(currentId,connection,targetName);
   let next;
   if(connection.direction==='up')next={x:origin.x+offset,y:origin.y-target.height};
   else if(connection.direction==='down')next={x:origin.x+offset,y:origin.y+record.height};
   else if(connection.direction==='left')next={x:origin.x-target.width,y:origin.y+offset};
   else if(connection.direction==='right')next={x:origin.x+record.width,y:origin.y+offset};
   else continue;
   positions.set(targetName,next);
   placementQueue.push(targetName);
  }
 }

 // The Battle Frontier is geographically offshore and is not joined to the mainland by a walkable map connection.
 // Keep its two original exterior maps together as a detached eastern island cluster.
 if(records.has('LittlerootTown')&&connectionNames.has('BattleFrontier_OutsideWest')&&!records.has('BattleFrontier_OutsideWest')){
  let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
  for(const [id,record] of records){
   const origin=positions.get(id);
   minX=Math.min(minX,origin.x);minY=Math.min(minY,origin.y);
   maxX=Math.max(maxX,origin.x+record.width);maxY=Math.max(maxY,origin.y+record.height);
  }
  const frontier=await loadHoennMapJson('BattleFrontier_OutsideWest'),frontierLayout=layoutById.get(frontier.layout);
  if(frontierLayout){
   positions.set('BattleFrontier_OutsideWest',{x:maxX+42,y:minY+Math.round((maxY-minY)*.34)});
   queued.add('BattleFrontier_OutsideWest');queue.push('BattleFrontier_OutsideWest');
   await expandConnectedMaps();
  }
 }

 // Southern Island is a small offshore landmark on the Hoenn regional map, separate from the connected mainland routes.
 if(records.has('LittlerootTown')&&!records.has('SouthernIsland_Exterior')){
  const island=await loadHoennMapJson('SouthernIsland_Exterior').catch(()=>null);
  const islandLayout=island?layoutById.get(island.layout):null;
  if(island&&islandLayout){
   let minX=Infinity,minY=Infinity,maxY=-Infinity;
   for(const [id,record] of records){const origin=positions.get(id);minX=Math.min(minX,origin.x);minY=Math.min(minY,origin.y);maxY=Math.max(maxY,origin.y+record.height)}
   positions.set('SouthernIsland_Exterior',{x:minX-Number(islandLayout.width)-48,y:minY+Math.round((maxY-minY)*.78)});
   records.set('SouthernIsland_Exterior',{id:'SouthernIsland_Exterior',map:island,layout:islandLayout,width:Number(islandLayout.width),height:Number(islandLayout.height)});
  }
 }

 // Opening the Battle Frontier directly still shows the same complete Hoenn canvas, with the frontier as the camera focus.
 const canonicalAnchor=['LittlerootTown','OldaleTown','PetalburgCity','RustboroCity','SlateportCity','DewfordTown','MauvilleCity','VerdanturfTown','LavaridgeTown','FallarborTown','FortreeCity','LilycoveCity','MossdeepCity','SootopolisCity','EverGrandeCity','PacifidlogTown'].find(id=>positions.has(id));
 if(canonicalAnchor&&canonicalAnchor!==startMapId)return buildHoennConnectedLayout(canonicalAnchor);
 if(!canonicalAnchor&&connectionNames.has(startMapId)&&startMapId!=='LittlerootTown')return buildHoennConnectedLayout('LittlerootTown');

 let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
 for(const [id,record] of records){
  const origin=positions.get(id);minX=Math.min(minX,origin.x);minY=Math.min(minY,origin.y);
  maxX=Math.max(maxX,origin.x+record.width);maxY=Math.max(maxY,origin.y+record.height);
 }
 const maps=[...records.values()].map(record=>{
  const origin=positions.get(record.id);
  return {...record,x:origin.x-minX,y:origin.y-minY};
 }).sort((a,b)=>a.y-b.y||a.x-b.x||a.id.localeCompare(b.id));
 return {maps,width:maxX-minX,height:maxY-minY,rootMapId:startMapId};
}

function getHoennConnectedLayout(mapId){
 if(hoennCompositeLayoutCache.has(mapId))return hoennCompositeLayoutCache.get(mapId);
 if(!hoennCompositeLayoutPromiseCache.has(mapId)){
  const promise=buildHoennConnectedLayout(mapId).then(layout=>{
   if(layout){hoennCompositeLayoutCache.set(mapId,layout);for(const record of layout.maps||[])hoennCompositeLayoutCache.set(record.id,layout)}else hoennCompositeLayoutCache.set(mapId,null);
   if(currentView==='hoenn'&&state.selectedHoennMap===mapId){render();persist()}
   return layout;
  }).catch(error=>{
   console.warn('Could not build connected Emerald overworld',mapId,error);
   hoennCompositeLayoutCache.set(mapId,null);
   if(currentView==='hoenn'&&state.selectedHoennMap===mapId){toast('Could not assemble the connected Emerald maps.');render()}
   return null;
  });
  hoennCompositeLayoutPromiseCache.set(mapId,promise);
 }
 return null;
}

function emeraldTilesetSlug(value){return String(value||'').replace(/^gTileset_/,'').replace(/([a-z0-9])([A-Z])/g,'$1_$2').toLowerCase()}
function parseEmeraldPalette(value){return String(value||'').trim().split(/\r?\n/).slice(3).map(line=>line.trim().split(/\s+/).map(Number)).filter(row=>row.length>=3).slice(0,16)}
async function loadHoennTilePalettes(tileset,paletteIndexes){
 const base='./pokeemerald/data/tilesets/'+tileset.key+'/palettes/';
 await Promise.all([...paletteIndexes].map(async index=>{
  const key=tileset.key+':'+index;
  if(!hoennTilePaletteCache.has(key))hoennTilePaletteCache.set(key,fetch(base+String(index).padStart(2,'0')+'.pal').then(response=>{if(!response.ok)throw new Error('No palette '+key);return response.text()}).then(parseEmeraldPalette));
  tileset.palettes[index]=await hoennTilePaletteCache.get(key);
 }));
}
const HOENN_TILE_ANIMATIONS={
 'primary/general':[
  {file:'flower/0.png',destinations:[508],tiles:4},
  {file:'water/0.png',destinations:[432],tiles:30},
  {file:'sand_water_edge/0.png',destinations:[464],tiles:10},
  {file:'waterfall/0.png',destinations:[496],tiles:6},
  {file:'land_water_edge/0.png',destinations:[480],tiles:10}
 ],
 'secondary/rustboro':[
  {file:'windy_water/0.png',destinations:[128],tiles:4},
  {file:'windy_water/7.png',destinations:[132],tiles:4},
  {file:'windy_water/6.png',destinations:[136],tiles:4},
  {file:'windy_water/5.png',destinations:[140],tiles:4},
  {file:'windy_water/4.png',destinations:[144],tiles:4},
  {file:'windy_water/3.png',destinations:[148],tiles:4},
  {file:'windy_water/2.png',destinations:[152],tiles:4},
  {file:'windy_water/1.png',destinations:[156],tiles:4},
  {file:'fountain/0.png',destinations:[448],tiles:4}
 ],
 'secondary/dewford':[
  {file:'flag/0.png',destinations:[170],tiles:6}
 ],
 'secondary/slateport':[
  {file:'balloons/0.png',destinations:[224],tiles:4}
 ],
 'secondary/mauville':[
  {file:'flower_1/0.png',destinations:[96],tiles:4},
  {file:'flower_1/4.png',destinations:[100,104,108,112,116,120,124],tiles:4},
  {file:'flower_2/0.png',destinations:[128],tiles:4},
  {file:'flower_2/4.png',destinations:[132,136,140,144,148,152,156],tiles:4}
 ],
 'secondary/lavaridge':[
  {file:'steam/0.png',destinations:[288],tiles:4},
  {file:'steam/2.png',destinations:[292],tiles:4},
  {file:'../../cave/anim/lava/0.png',destinations:[160],tiles:4}
 ],
 'secondary/ever_grande':[
  {file:'flowers/0.png',destinations:[224],tiles:4},
  {file:'flowers/7.png',destinations:[228],tiles:4},
  {file:'flowers/6.png',destinations:[232],tiles:4},
  {file:'flowers/5.png',destinations:[236],tiles:4},
  {file:'flowers/4.png',destinations:[240],tiles:4},
  {file:'flowers/3.png',destinations:[244],tiles:4},
  {file:'flowers/2.png',destinations:[248],tiles:4},
  {file:'flowers/1.png',destinations:[252],tiles:4}
 ],
 'secondary/pacifidlog':[
  {file:'log_bridges/0.png',destinations:[464],tiles:30},
  {file:'water_currents/0.png',destinations:[496],tiles:8}
 ],
 'secondary/underwater':[
  {file:'seaweed/0.png',destinations:[496],tiles:4}
 ],
 'secondary/cave':[
  {file:'lava/0.png',destinations:[416],tiles:4}
 ],
 'secondary/battle_frontier_outside_west':[
  {file:'flag/0.png',destinations:[218],tiles:6}
 ],
 'secondary/battle_frontier_outside_east':[
  {file:'flag/0.png',destinations:[218],tiles:6}
 ]
};
async function loadHoennAnimationPixels(url){
 if(!hoennTileAnimationCache.has(url))hoennTileAnimationCache.set(url,new Promise((resolve,reject)=>{
  const image=new Image();image.onload=()=>{
   try{
    const sheet=document.createElement('canvas');sheet.width=image.naturalWidth;sheet.height=image.naturalHeight;
    const context=sheet.getContext('2d',{willReadFrequently:true});context.imageSmoothingEnabled=false;context.drawImage(image,0,0);
    resolve({width:sheet.width,height:sheet.height,pixels:context.getImageData(0,0,sheet.width,sheet.height).data});
   }catch(error){reject(error)}
  };image.onerror=()=>reject(new Error('Missing Emerald animation tile asset: '+url));image.src=url;
 }));
 return hoennTileAnimationCache.get(url);
}
async function applyHoennTilesetAnimations(key,pixels,sheetWidth,sheetHeight){
 const animations=HOENN_TILE_ANIMATIONS[key]||[];
 if(!animations.length)return;
 await Promise.all(animations.map(async animation=>{
  const url='./pokeemerald/data/tilesets/'+key+'/anim/'+animation.file;
  try{
   const frame=await loadHoennAnimationPixels(url),sourceColumns=frame.width/8,sourceRows=frame.height/8;
   if(!Number.isInteger(sourceColumns)||!Number.isInteger(sourceRows)||sourceColumns<1)throw new Error('Invalid animation sheet dimensions');
   const availableTiles=sourceColumns*sourceRows;
   if(availableTiles!==animation.tiles)throw new Error('Unexpected tile count for '+animation.file+': '+availableTiles+' (expected '+animation.tiles+')');
   for(const destination of animation.destinations){
    if(destination<0||destination+animation.tiles>(sheetWidth/8)*(sheetHeight/8))throw new Error('Animation destination exceeds '+key+' tilesheet');
    for(let tile=0;tile<animation.tiles;tile++){
     const sourceX=(tile%sourceColumns)*8,sourceY=Math.floor(tile/sourceColumns)*8,destinationId=destination+tile,destinationX=(destinationId%(sheetWidth/8))*8,destinationY=Math.floor(destinationId/(sheetWidth/8))*8;
     for(let row=0;row<8;row++){
      const sourceOffset=((sourceY+row)*frame.width+sourceX)*4,destinationOffset=((destinationY+row)*sheetWidth+destinationX)*4;
      pixels.set(frame.pixels.subarray(sourceOffset,sourceOffset+32),destinationOffset);
     }
    }
   }
  }catch(error){console.warn('Emerald animated tiles could not be restored',key,animation.file,error)}
 }));
}
async function loadHoennTileset(type,name){
 const slug=emeraldTilesetSlug(name),key=type+'/'+slug;
 if(!hoennTileSetCache.has(key))hoennTileSetCache.set(key,(async()=>{
  const base='./pokeemerald/data/tilesets/'+type+'/'+slug+'/';
  const [metaBuffer,image]=await Promise.all([
   fetch(base+'metatiles.bin').then(r=>{if(!r.ok)throw new Error('No metatiles: '+key);return r.arrayBuffer()}),
   new Promise((ok,no)=>{const img=new Image();img.onload=()=>ok(img);img.onerror=()=>no(new Error('No tiles: '+key));img.src=base+'tiles.png'})
  ]);
  const sheet=document.createElement('canvas');sheet.width=image.naturalWidth;sheet.height=image.naturalHeight;
  const ctx=sheet.getContext('2d',{willReadFrequently:true});ctx.imageSmoothingEnabled=false;ctx.drawImage(image,0,0);
  const pixels=ctx.getImageData(0,0,sheet.width,sheet.height).data;
  await applyHoennTilesetAnimations(key,pixels,sheet.width,sheet.height);
  return {key,meta:new DataView(metaBuffer),pixels,sheetWidth:sheet.width,tileColumns:Math.floor(sheet.width/8),tileRows:Math.floor(sheet.height/8),palettes:[]};
 })());
 return hoennTileSetCache.get(key);
}
function getHoennTile(ts,id,pal,transparentZero=false,paletteTileset=ts){
 // Tile graphics use the primary/secondary VRAM split, but palettes use their own 6/7 bank split.
 // Include the palette source in the cache key because primary tiles can use a map's secondary palette bank.
 const paletteKey=paletteTileset?.key||ts.key,key=ts.key+':'+id+':'+paletteKey+':'+pal+':'+(transparentZero?'upper':'base');if(hoennRenderedTileCache.has(key))return hoennRenderedTileCache.get(key);
 const tile=document.createElement('canvas');tile.width=8;tile.height=8;
 const c=tile.getContext('2d'),data=c.createImageData(8,8),palette=paletteTileset.palettes[pal]||[];
 for(let y=0;y<8;y++)for(let x=0;x<8;x++){
  const columns=ts.tileColumns||16,src=((Math.floor(id/columns)*8+y)*ts.sheetWidth+(id%columns)*8+x)*4,dst=(y*8+x)*4;
  if(src+3>=ts.pixels.length||!ts.pixels[src+3])continue;
  // Emerald's 4-bit tiles.png files use a reversed grayscale PLTE: white is palette index 0 and black is index 15.
  const rawIndex=ts.pixels[src],index=Math.max(0,Math.min(15,Math.round((255-rawIndex)/17)));
  if(transparentZero&&index===0)continue;
  const rgb=palette[index]||[rawIndex,rawIndex,rawIndex];
  data.data[dst]=rgb[0]||0;data.data[dst+1]=rgb[1]||0;data.data[dst+2]=rgb[2]||0;data.data[dst+3]=255;
 }
 c.putImageData(data,0,0);hoennRenderedTileCache.set(key,tile);return tile;
}
function drawHoennTile(ctx,primary,secondary,descriptor,x,y,transparentZero=false){
 // Metatile tile IDs address one shared 0x400-tile VRAM range: primary 0–511, secondary 512–1023.
 const globalTileId=descriptor&1023,ts=globalTileId>=512?secondary:primary,id=globalTileId>=512?globalTileId-512:globalTileId;
 if(id>=(ts.tileColumns||16)*(ts.tileRows||32))return;
 const paletteIndex=(descriptor>>>12)&15,paletteTileset=hoennPaletteTileset(primary,secondary,paletteIndex);
 const tile=getHoennTile(ts,id,paletteIndex,transparentZero,paletteTileset),h=!!(descriptor&1024),v=!!(descriptor&2048);
 if(!h&&!v){ctx.drawImage(tile,x,y);return}
 ctx.save();ctx.translate(x+(h?8:0),y+(v?8:0));ctx.scale(h?-1:1,v?-1:1);ctx.drawImage(tile,0,0);ctx.restore();
}
function renderHoennWarpButtons(map,mapId,width,height){
 const seen=new Set();
 return (map.warp_events||[]).map(warp=>{
  const x=Number(warp.x),y=Number(warp.y),target=String(warp.dest_map||'');
  if(!target||!Number.isInteger(x)||!Number.isInteger(y)||x<0||y<0||x>=width||y>=height)return '';
  if(!/^MAP_/i.test(target)||target==='MAP_DYNAMIC'||target==='MAP_UNDEFINED')return '';
  const destination=resolveHoennPlace(target),targetId=destination?.id||target,label=hoennMapDisplayName(target);
  const signature=x+','+y+','+target+','+warp.dest_warp_id;if(seen.has(signature))return '';seen.add(signature);
  return '<button class="world-map-door hoenn-world-map-door" type="button" data-action="enter-hoenn-warp" data-target-hoenn-map="'+esc(targetId)+'" data-source-hoenn-map="'+esc(mapId)+'" data-target-warp="'+esc(warp.dest_warp_id||0)+'" data-source-x="'+x+'" data-source-y="'+y+'" style="left:'+(x*32)+'px;top:'+(y*32)+'px" aria-label="Enter '+esc(label)+'" title="Enter '+esc(label)+'"><span>↗</span></button>';
 }).join('');
}
function setupHoennMapCamera(stage,mapId,map){
 const viewport=stage?.closest('.world-map-camera');if(!viewport)return;
 const target=state.hoennMapCameraTarget?.map===mapId?state.hoennMapCameraTarget:null;
 const originX=Number(stage.dataset.worldX)||0,originY=Number(stage.dataset.worldY)||0;
 let focus;
 if(target){
  let x=Number(target.x),y=Number(target.y);
  if(Number.isInteger(Number(target.warpIndex))){
   const warp=(map.warp_events||[])[Number(target.warpIndex)];
   if(warp){x=Number(warp.x);y=Number(warp.y)}
  }
  if(Number.isFinite(x)&&Number.isFinite(y))focus={x:originX+x,y:originY+y};
 }else if(state.hoennMapScroll?.map!==mapId){
  const width=Number(stage.dataset.mapWidth)||Math.round(parseFloat(stage.style.width)/32)||24,height=Number(stage.dataset.mapHeight)||Math.round(parseFloat(stage.style.height)/32)||18;
  focus={x:originX+width/2,y:originY+height/2};
 }
 setupWorldMapCamera(viewport,'hoenn',mapId,focus);
 if(target)state.hoennMapCameraTarget=null;
}

async function setupHoennTileMap(){
 const canvases=[...root.querySelectorAll('.hoenn-map-canvas')];if(!canvases.length)return;
 const selected=canvases.find(canvas=>canvas.dataset.hoennMap===state.selectedHoennMap),selectedStage=selected?.closest('.hoenn-map-tile');
 const centerX=Number(selectedStage?.dataset.worldX)||0,centerY=Number(selectedStage?.dataset.worldY)||0;
 canvases.sort((a,b)=>{
  const distance=canvas=>{const stage=canvas.closest('.hoenn-map-tile');return canvas.dataset.hoennMap===state.selectedHoennMap?-1:Math.abs((Number(stage?.dataset.worldX)||0)-centerX)+Math.abs((Number(stage?.dataset.worldY)||0)-centerY)};
  return distance(a)-distance(b);
 });
 let cursor=0;
 const worker=async()=>{while(cursor<canvases.length){const canvas=canvases[cursor++];await setupHoennTileMapCanvas(canvas)}};
 await Promise.all(Array.from({length:Math.min(6,canvases.length)},worker));
}
async function setupHoennTileMapCanvas(canvas){
 if(!canvas)return;
 const id=canvas.dataset.hoennMap;if(!id)return;
 if(canvas.dataset.tilemapReady==='true'||canvas.dataset.tilemapLoading==='true')return;
 canvas.dataset.tilemapLoading='true';
 try{
  const [map,index]=await Promise.all([loadHoennMapJson(id),hoennLayoutsPromise]);
  if(!canvas.isConnected||canvas.dataset.hoennMap!==id)return;
  const layout=(index.layouts||[]).find(x=>x.id===map.layout);if(!layout)throw new Error('No layout for '+id);
  const width=Number(layout.width),height=Number(layout.height),stage=canvas.closest('.hoenn-stage');
  if(!stage)throw new Error('No map stage for '+id);
  const preview=stage.classList.contains('event-region-stage');
  stage.style.width=width*32+'px';stage.style.height=height*32+'px';stage.dataset.mapWidth=String(width);stage.dataset.mapHeight=String(height);
  const mapCamera=stage.closest('.world-map-camera');if(mapCamera)syncWorldMapCamera(mapCamera);
  if(preview){
   const viewport=stage.parentElement,maxWidth=Math.max(240,viewport?.clientWidth||720),maxHeight=Math.max(240,viewport?.clientHeight||420);
   const scale=Math.min(maxWidth/(width*32),maxHeight/(height*32),1.4);
   stage.style.position='absolute';stage.style.left='50%';stage.style.top='50%';
   stage.style.transform='translate(-50%,-50%) scale('+scale+')';stage.style.transformOrigin='center center';
  }
  const label=stage.closest('.town-world-panel')?.querySelector('.hoenn-map-dimensions')||stage.closest('.event-island-regional-map')?.querySelector('.hoenn-map-dimensions');
  if(label)label.textContent='MAP '+id+' · '+width+' × '+height+' tiles';
  const [buffer,primary,secondary]=await Promise.all([
   fetch('./pokeemerald/'+layout.blockdata_filepath).then(r=>{if(!r.ok)throw new Error('No map blocks for '+id);return r.arrayBuffer()}),
   loadHoennTileset('primary',layout.primary_tileset),loadHoennTileset('secondary',layout.secondary_tileset)
  ]);
  if(!canvas.isConnected||canvas.dataset.hoennMap!==id)return;
  const blocks=new DataView(buffer),count=Math.floor(buffer.byteLength/2),expectedCells=width*height;
  if(count<expectedCells)throw new Error('Incomplete map block data for '+id+' ('+count+'/'+expectedCells+' cells)');
  const usedPalettes=new Map([[primary,new Set()],[secondary,new Set()]]);
  for(let cell=0;cell<expectedCells;cell++){
   const block=blocks.getUint16(cell*2,true)&1023,owner=block<512?primary:secondary,offset=(block&511)*16;
   if(offset+16>owner.meta.byteLength)throw new Error('Invalid metatile reference in '+id);
   for(let part=0;part<8;part++){
    const descriptor=owner.meta.getUint16(offset+part*2,true),paletteIndex=(descriptor>>>12)&15;
    usedPalettes.get(hoennPaletteTileset(primary,secondary,paletteIndex)).add(paletteIndex);
   }
  }
  await Promise.all([...usedPalettes].map(([tileset,indexes])=>loadHoennTilePalettes(tileset,indexes)));
  if(!canvas.isConnected||canvas.dataset.hoennMap!==id)return;
  canvas.width=width*16;canvas.height=height*16;
  const ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=false;
  for(let cell=0;cell<count;cell++){
   const block=blocks.getUint16(cell*2,true)&1023,ts=block<512?primary:secondary,offset=(block&511)*16;
   if(offset+16>ts.meta.byteLength)continue;
   const x=(cell%width)*16,y=Math.floor(cell/width)*16;
   for(let part=0;part<4;part++){
    drawHoennTile(ctx,primary,secondary,ts.meta.getUint16(offset+part*2,true),x+(part%2)*8,y+Math.floor(part/2)*8);
    drawHoennTile(ctx,primary,secondary,ts.meta.getUint16(offset+(part+4)*2,true),x+(part%2)*8,y+Math.floor(part/2)*8,true);
   }
  }
  const objectLayer=stage.querySelector('.hoenn-map-object-layer');
  if(objectLayer){
   const onMap=preview?[]:state.npcs.filter(n=>(n.game==='emerald'||String(n.source?.game||'').toLowerCase().includes('emerald'))&&(n.source?.map===id||n.currentMap===id));
   const hoennEncounterSpawns=preview?[]:LEGENDARY_HOENN_OVERWORLD_SPAWNS.filter(spawn=>spawn.map===id);
   const isReplacedEncounterObject=object=>{
    const graphicsId=String(object.graphics_id||'').toUpperCase(),x=Number(object.x),y=Number(object.y);
    if(id==='SkyPillar_Top'&&graphicsId.includes('RAYQUAZA'))return true;
    if(id==='SouthernIsland_Interior'&&graphicsId==='OBJ_EVENT_GFX_VAR_1'&&x===13&&y===2)return true;
    return hoennEncounterSpawns.some(spawn=>spawn.x===x&&spawn.y===y);
   };
   objectLayer.innerHTML=(map.object_events||[]).filter(object=>object.graphics_id&&!isReplacedEncounterObject(object)&&!onMap.some(n=>
    (n.source?.localId&&n.source.localId===object.local_id)||
    (String(n.source?.graphicsId||'').toUpperCase()===String(object.graphics_id).toUpperCase()&&Number(n.source?.x)===Number(object.x)&&Number(n.source?.y)===Number(object.y))
   )).map(object=>{
    const graphicsId=String(object.graphics_id||''),sprite=emeraldObjectSpritePath(graphicsId);if(!sprite)return '';
    const frame=spriteFrame(sprite,graphicsId),sheetWidth=frame[2]/Math.max(1,frame[0])*100,x=Number(object.x)||0,y=Number(object.y)||0;
    const title=esc(graphicsId.replace(/^OBJ_EVENT_GFX_/i,'').replace(/_/g,' '));
    return '<span class="hoenn-map-object" title="'+title+'" style="left:'+((x+.5)*32)+'px;top:'+((y+1)*32)+'px;width:'+(frame[0]*2)+'px;height:'+(frame[1]*2)+'px;--sprite:url('+esc(sprite)+');--sheet-w:'+sheetWidth+'%"><i class="world-overworld-character" aria-hidden="true"></i></span>';
   }).join('');
  }
  const legendaryLayer=stage.querySelector('.hoenn-legendary-layer');
  if(legendaryLayer&&!preview)legendaryLayer.innerHTML=renderLegendaryOverworldPokemon(id,'emerald');
  const warpLayer=stage.querySelector('[data-hoenn-warp-layer]');
  if(warpLayer&&!preview)warpLayer.innerHTML=renderHoennWarpButtons(map,id,width,height);
  canvas.dataset.tilemapReady='true';delete canvas.dataset.tilemapError;delete canvas.dataset.tilemapLoading;
  auditNpcOverworldSprites();
  if(!preview&&currentView==='hoenn'){
   updateHoennNpcSpritePositions();
   if(id===state.selectedHoennMap)setupHoennMapCamera(stage,id,map);
  }
 }catch(error){delete canvas.dataset.tilemapLoading;canvas.dataset.tilemapError=String(error?.message||error);console.warn('Hoenn map tile load failed',id,error)}
}

function renderHoennScene(){
 const mapId=state.selectedHoennMap||'LittlerootTown',place=resolveHoennPlace(mapId),eventRegion=eventIslandRegionForPlace(place),frontierOutside=/^BattleFrontier_Outside/.test(mapId),sceneTitle=eventRegion?EVENT_ISLAND_REGIONS[eventRegion].name:(frontierOutside?'Battle Frontier · Outside overworld':hoennMapDisplayName(mapId)),regionLabel=eventRegion?EVENT_ISLAND_REGIONS[eventRegion].name.toUpperCase()+' · EVENT ISLAND':(frontierOutside?'HOENN · BATTLE FRONTIER':'HOENN · POKÉMON EMERALD'),sceneDescription=eventRegion?'Original Pokémon Emerald event-island overworld · explore the island entrances and return doors.':(frontierOutside?'Original Pokémon Emerald Battle Frontier exterior · both outdoor sections are stitched together from the game map connections.':'Original Emerald towns and routes stitched together from the game’s map connections.'),composite=getHoennConnectedLayout(mapId);
 if(!composite){const failed=hoennCompositeLayoutCache.has(mapId);return '<div class="world-map-experience hoenn-map-experience"><div class="connected-map-loading"><strong>'+(failed?'Emerald map could not be assembled':'Connecting the Hoenn overworld…')+'</strong><small>'+(failed?'Return to the regional overview and try another map.':'Loading original Emerald town and route connections')+'</small><button class="world-map-overview-btn" data-action="back-overview">← Regional overview</button></div></div>';}
 const places=catalog.emeraldPlaces||[],sectionPlaces=places.filter(p=>p.mapSection===place?.mapSection);
 const outdoor=sectionPlaces.find(p=>HOENN_OUTDOOR_MAPS.has(p.id))||sectionPlaces.find(p=>!p.id.includes('_'))||sectionPlaces[0]||place;
 const selectedRecord=composite.maps.find(record=>record.id===mapId)||composite.maps[0],map=selectedRecord.map;
 const isInterior=!['MAP_TYPE_TOWN','MAP_TYPE_CITY','MAP_TYPE_ROUTE'].includes(String(map.map_type||''))&&!HOENN_OUTDOOR_MAPS.has(mapId);
 const residents=state.npcs.filter(n=>(n.currentMap||n.source?.map)===mapId).sort((a,b)=>String(a.id).localeCompare(String(b.id))),selected=residents.find(n=>n.id===state.selectedId)||residents[0];
 const residentList=residents.length?residents.map(n=>'<button class="town-resident-row '+(n.id===state.selectedId?'selected':'')+'" data-action="inspect-person" data-id="'+esc(n.id)+'">'+face(n,'mini-portrait')+'<span><strong>'+esc(n.name)+'</strong><small>'+esc(n.occupation)+' · '+esc(n.source?.graphicsId||'Emerald resident')+'</small></span><i>↗</i></button>').join(''):'<div class="empty-state">No Emerald actors are recorded on this map.</div>';
 const mapConnections=(map.connections||[]).map(connection=>{
  const target=String(connection.map||'').replace(/^MAP_/i,'');
  return '<button class="world-map-link" data-action="select-hoenn-map" data-hoenn-map="'+esc(target)+'">'+esc(hoennMapDisplayName(target))+' <small>'+esc(connection.direction||'connected')+'</small></button>';
 }).join('');
 const exitButton=isInterior&&outdoor?'<button class="world-map-link" data-action="select-hoenn-map" data-hoenn-map="'+esc(outdoor.id)+'">← Exit to '+esc(outdoor.name)+'</button>':'';
 const connections=exitButton+mapConnections;
 const hoennReturn=state.hoennMapReturn?'<button class="world-map-return-btn" data-action="return-hoenn-warp">← Return to '+esc(hoennMapDisplayName(state.hoennMapReturn.map))+'</button>':'';
 const biomeFor=record=>record.map.map_type==='MAP_TYPE_TOWN'||record.map.map_type==='MAP_TYPE_CITY'?'town':/Lava|Chimney/i.test(record.id)?'volcanic':'route';
 const tiles=composite.maps.map(record=>{
  const mapResidents=state.npcs.filter(n=>(n.currentMap||n.source?.map)===record.id).sort((a,b)=>String(a.id).localeCompare(String(b.id))),occupied=new Set();
  const marks=mapResidents.map(n=>{
   const pos=hoennMapPosition(n,record.id,record.width,record.height,occupied);
   return renderSceneFollower(n,pos,record.id)+renderSceneNpc(n,{x:pos.x,y:pos.y},null);
  }).join('');
  const width=record.width*32,height=record.height*32,left=record.x*32,top=record.y*32;
  return '<div class="hoenn-stage hoenn-map-tile biome-'+biomeFor(record)+'" data-hoenn-map="'+esc(record.id)+'" data-world-map-id="'+esc(record.id)+'" data-world-map-type="'+esc(record.map.map_type||'')+'" data-world-x="'+record.x+'" data-world-y="'+record.y+'" title="'+esc(hoennMapDisplayName(record.id))+'" style="left:'+left+'px;top:'+top+'px;width:'+width+'px;height:'+height+'px">'+
   '<canvas class="hoenn-map-canvas" aria-hidden="true" data-hoenn-map="'+esc(record.id)+'"></canvas>'+
   '<div class="hoenn-map-object-layer" aria-hidden="true"></div>'+
   '<div class="hoenn-legendary-layer" role="group" aria-label="Legendary encounters"></div>'+
   '<div class="hoenn-world-door-layer world-overworld-door-layer" data-hoenn-warp-layer></div>'+marks+
  '</div>';
 }).join('');
 const atlas='<div class="world-map-atlas hoenn-map-atlas" style="width:'+(composite.width*32)+'px;height:'+(composite.height*32)+'px">'+tiles+'</div>';
 const stage='<div class="world-map-camera hoenn-stage-scroll" data-map-camera data-camera-kind="hoenn" data-map-name="'+esc(mapId)+'" data-hoenn-map="'+esc(mapId)+'" tabindex="0" role="region" aria-label="'+esc(sceneTitle)+' connected Emerald overworld. Drag to pan and scroll to zoom.">'+
  '<div class="world-map-scroll-space"><div class="world-map-scaled-surface">'+atlas+'</div></div></div>';
 const inspector=renderWorldMapInspector({
  regionLabel:regionLabel,
  title:sceneTitle,
  description:sceneDescription,
  mapInfo:'MAP '+esc(mapId)+' · '+selectedRecord.width+' × '+selectedRecord.height+' tiles · '+composite.maps.length+' connected areas',
  residents:residents,
  residentList:residentList,
  connections:connections,
  returnControl:hoennReturn,
  residentUnit:'NPCS'
 });
 return '<div class="world-map-experience hoenn-map-experience">'+stage+inspector+'</div>';
}

const ITEM_CATEGORY_ORDER = [
 'Poké Balls',
 'Medicine & Recovery',
 'Berries',
 'Evolution Stones & Items',
 'TMs & HMs',
 'Battle & Held Items',
 'Fossils & Relics',
 'Type & Form Items',
 'Sweets, Candies & Mints',
 'Treasures & Materials',
 'Mail & Accessories',
 'Tools & Field Gear',
 'Key & Story Items',
 'Other Items'
];
function itemCategory(item){
 const name=String(item?.name||'').replace(/_/g,' ').toUpperCase().replace(/\s+/g,' ').trim(),id=Number(item?.id);
 if(/\bBALL$/.test(name)&&!['AIR BALLOON','IRON BALL','SMOKE BALL'].includes(name))return 'Poké Balls';
 if((id>=537&&id<=583)||/\bSTONE\b|KEYSTONE|AUGURITE|PEAT BLOCK|LINKING CORD|PRISM SCALE|RAZOR (CLAW|FANG)|DUBIOUS DISC|ELECTIRIZER|MAGMARIZER|PROTECTOR|REAPER CLOTH|UP GRADE|DRAGON SCALE|METAL COAT|DEEP SEA (TOOTH|SCALE)|KING.?S ROCK|SACHET|WHIPPED DREAM|SWEET APPLE|TART APPLE|EVERSTONE|GALARICA (CUFF|TWIG|WREATH)|AUSPICIOUS ARMOR|MALICIOUS ARMOR|CHIPPED POT|CRACKED POT|METAL ALLOY/.test(name))return 'Evolution Stones & Items';
 if(/BERRY/.test(name))return 'Berries';
 if(/^TM\s*\d+|^HM\s*\d+/.test(name))return 'TMs & HMs';
 if(/FOSSIL|OLD AMBER|RELIC (COPPER|SILVER|GOLD|VASE|BAND|STATUE|CROWN)/.test(name))return 'Fossils & Relics';
 if(/MAIL$|SCARF/.test(name))return 'Mail & Accessories';
 if(/POTION|ANTIDOTE|BURN HEAL|ICE HEAL|AWAKENING|PARALYZE HEAL|FULL RESTORE|FULL HEAL|REVIVE|ETHER|ELIXIR|MOOMOO MILK|MOOMOO CHEESE|FRESH WATER|SODA POP|LEMONADE|ENERGY POWDER|ENERGY ROOT|HEAL POWDER|REVIVAL HERB|LAVA COOKIE|SACRED ASH|OLD GATEAU|CASTELIACONE|PEWTER CRUNCHIES|SHALOUR SABLE|BIG MALASADA|LUMIOSE GALETTE/.test(name))return 'Medicine & Recovery';
 if(/MINT$|CANDY|SWEET$|SWEET HEART/.test(name))return 'Sweets, Candies & Mints';
 if(/MEMORY$|DRIVE$|GEM$|NECTAR$|PLATE$|RUSTED (SHIELD|SWORD)/.test(name))return 'Type & Form Items';
 if(/HP UP|PROTEIN|^IRON$|CARBOS|CALCIUM|RARE CANDY|PP UP|ZINC|PP MAX|GUARD SPEC|DIRE HIT|X ATTACK|X DEFEND|X SPEED|X ACCURACY|X SPECIAL|CHOICE|EXP SHARE|BRIGHT POWDER|WHITE HERB|QUICK CLAW|SOOTHE BELL|MENTAL HERB|SILVER POWDER|AMULET COIN|CLEANSE TAG|SOUL DEW|FOCUS BAND|LUCKY EGG|SCOPE LENS|LEFTOVERS|LIGHT BALL|SOFT SAND|MIRACLE SEED|BLACK GLASSES|BLACK BELT|MAGNET|MYSTIC WATER|SHARP BEAK|POISON BARB|NEVER MELT ICE|SPELL TAG|TWISTED SPOON|CHARCOAL|DRAGON FANG|SILK SCARF|SHELL BELL|INCENSE|LUCKY PUNCH|METAL POWDER|THICK CLUB|STICK|ABSORB BULB|BINDING BAND|CELL BATTERY|EVIOLITE|ROCKY HELMET|ASSAULT VEST|LUMINOUS MOSS|SNOWBALL|WEAKNESS POLICY|PROTECTIVE PADS|TERRAIN EXTENDER|BLUNDER POLICY|EJECT PACK|EJECT BUTTON|HEAVY DUTY BOOTS|THROAT SPRAY|UTILITY UMBRELLA|ABILITY SHIELD|BOOSTER ENERGY|CLEAR AMULET|COVERT CLOAK|LEADERS CREST|LOADED DICE|MIRROR HERB|PUNCHING GLOVE|PIXIE PLATE|BLACK SLUDGE|ICY ROCK|SMOOTH ROCK|HEAT ROCK|DAMP ROCK|GRIP CLAW|ZOOM LENS|METRONOME|IRON BALL|LAGGING TAIL|DESTINY KNOT|QUICK POWDER|FLAME ORB|TOXIC ORB|MACHO BRACE|SMOKE BALL|AIR BALLOON|RING TARGET|ELECTRIC SEED|GRASSY SEED|MISTY SEED|PSYCHIC SEED|ABILITY PATCH|ROOM SERVICE/.test(name))return 'Battle & Held Items';
 if(/NUGGET|PEARL|STARDUST|STAR PIECE|SHARD|COMET|GIMMIGHOUL COIN|HONEY|MULCH|TINY MUSHROOM|BIG MUSHROOM|SOOT SACK|GOLD TEETH|RUBY|SAPPHIRE|SHOAL SALT|SHOAL SHELL|HEART SCALE|BALM MUSHROOM|UNREMARKABLE TEACUP|MASTERPIECE TEACUP/.test(name))return 'Treasures & Materials';
 if(/REPEL$|ESCAPE ROPE|POKE DOLL|FLUFFY TAIL|FLUTE$|ROD$|ITEMFINDER|WAILMER PAIL|MACH BIKE|ACRO BIKE|BICYCLE|GOGGLES|GO GOGGLES|POWDER JAR|OLD ROD|GOOD ROD|SUPER ROD|COIN CASE|SCANNER/.test(name))return 'Tools & Field Gear';
 if(/BICYCLE|BIKE|ROD$|TICKET|PASS$|TOWN MAP|MAP$|KEY$|CASE$|POUCH|SCOPE|SEEKER|GOGGLES|VOUCHER|PARCEL|LETTER|CARD$|DEVON GOODS|DEVON SCOPE|FAME CHECKER|TEACHY TV|BAG|BOX|FLUTE|JAR|MACHINE|RECORDER|CHARM|ORB$|CAPSULE|TV$|AUTOGRAPH|TEA$|MASK$|RING$|SYRUPY APPLE|CROWN|SOLARIZER|LUNARIZER|CUBE|REINS|SCROLL|CORE|GLOBE|CRYSTAL|BOTTLE|FEATHER|METEORITE|LOCK CAPSULE|ENIGMA STONE|JADE ORB|DNA SPLICERS|REVEAL GLASS|ICEROOT CARROT|SHADEROOT CARROT|ROTOM CATALOG/.test(name))return 'Key & Story Items';
 return 'Other Items';
}
function renderItems(){
 const q=searchTerm.toLowerCase();
 const list=(catalog.items||[]).filter(item=>!q||(String(item.name||'')+' '+String(item.id)).toLowerCase().includes(q));
 const grouped=new Map(ITEM_CATEGORY_ORDER.map(category=>[category,[]]));
 list.forEach(item=>{
  const category=itemCategory(item);
  if(!grouped.has(category))grouped.set(category,[]);
  grouped.get(category).push(item);
 });
 const sections=ITEM_CATEGORY_ORDER.map(category=>{
  const items=grouped.get(category)||[];
  if(!items.length)return '';
  items.sort((a,b)=>Number(a.id)-Number(b.id)||String(a.name).localeCompare(String(b.name)));
  const cards=items.map(item=>{
   const art=item.icon?'<img src="'+esc(item.icon)+'" alt="" loading="lazy" />':'◇';
   return '<div class="catalog-card item-card"><div class="catalog-art item-art">'+art+'</div><div><strong>'+esc(formatItem(item.name))+'</strong><small>ITEM #'+String(item.id).padStart(3,'0')+'</small></div></div>';
  }).join('');
  return '<section class="item-category"><div class="item-category-heading"><h3>'+esc(category)+'</h3><span>'+items.length+' ITEMS</span></div><div class="catalog-grid">'+cards+'</div></section>';
 }).join('');
 const searchBox='<div class="search-wrap"><input class="search-control" data-search placeholder="Search items…" value="'+esc(searchTerm)+'" /></div>';
 const pageHeader=header('BAG & INVENTORY','Objects in circulation.',(catalog.items||[]).length+' named game items, organized by category. Give an item to any resident from their profile.',searchBox);
 return pageHeader+'<div class="section-panel items-catalogue"><div class="catalog-toolbar"><span class="panel-subtitle">ITEM CATALOGUE</span><span class="catalog-count">'+list.length+' / '+(catalog.items||[]).length+' ITEMS</span></div>'+(sections||'<div class="empty-state">No matching items found.</div>')+'</div>';
}
function formatItem(item){return item.replace(/\bTm (\d+)\b/i,'TM $1').replace(/\bHm (\d+)\b/i,'HM $1').replace(/\bPok[eé] Ball/i,'Poké Ball').replace(/\bHp\b/i,'HP')}
function renderProdigies(){return typeof window.renderProdigiesPage==='function'?window.renderProdigiesPage():header('PEOPLE','Prodigies','Rival trainers and other notable people across the Pokémon regions.')}
function familyRoleOrder(role){return ({grandparent:0,parent:1,partner:2,sibling:3,child:4,grandchild:5})[role]??6}
function renderFamily(){const families=[...new Set(state.npcs.map(n=>n.family).filter(name=>name&&name!=='Unassigned'))];const selectedFamily=state.npcs.find(n=>n.id===state.selectedId)?.family;const ordered=selectedFamily&&selectedFamily!=='Unassigned'?[selectedFamily,...families.filter(x=>x!==selectedFamily)]:families;return `${header('RELATIONSHIPS','Roots, branches, chosen family.',`${families.length} assigned family groups · assign family and role in any resident profile.`)}<div class="panel"><div class="panel-header"><div class="panel-title">Family tree archive</div><span class="panel-subtitle">${families.length} HOUSEHOLDS</span></div><div class="family-canvas">${ordered.length?`<div class="family-groups">${ordered.map(f=>{const members=state.npcs.filter(n=>n.family===f).sort((a,b)=>familyRoleOrder(a.familyRole)-familyRoleOrder(b.familyRole));return `<div class="family-tree"><h3>⌘ &nbsp;${esc(f)}</h3>${members.slice(0,2).map(n=>`<div class="family-person" data-action="select-person" data-id="${n.id}">${esc(n.name)}<small>${esc(n.familyRole||'relative')} · ${esc(n.occupation)} · ${n.age}</small></div>`).join('')}<div class="family-link"></div><div class="family-children">${members.slice(2).map(n=>`<div class="family-person" data-action="select-person" data-id="${n.id}">${esc(n.name)}<small>${esc(n.familyRole||'relative')} · ${esc(n.occupation)} · ${n.age}</small></div>`).join('')||'<div class="family-person" style="color:#a0a695">No children recorded</div>'}</div></div>`}).join('')}</div>`:'<div class="empty-state">No family relationships are assumed from map data. Open a profile and assign a family name and role to build this tree.</div>'}</div></div>`}


function findItemRecord(name){
 const key=String(name||'').trim().replace(/[_-]+/g,' ').replace(/\s+/g,' ').toLowerCase();
 return catalog?.items?.find(item=>String(item.name||'').trim().replace(/[_-]+/g,' ').replace(/\s+/g,' ').toLowerCase()===key)||null;
}
function heldItemHTML(name){
 if(!name)return '<span class="held-item-none">None</span>';
 const item=findItemRecord(name),label=formatItem(String(item?.name||name).replace(/_/g,' '));
 return `<span class="held-item-display">${item?.icon?`<img src="${esc(item.icon)}" alt="" loading="lazy" />`:'<i>◇</i>'}<b>${esc(label)}</b></span>`;
}
function pokemonMoveRecord(species,moveName){
 const dex=species?.pokedex||window.PALLET_POKEDEX?.[String(species?.dex)]||{};
 for(const list of [dex.levelUpMoves||[],dex.tmhmMoves||[],dex.tutorMoves||[],dex.eggMoves||[]]){
  const found=(Array.isArray(list)?list:[]).find(move=>speciesKey(move?.name)===speciesKey(moveName));
  if(found)return found;
 }
 return null;
}
function gen3ExperienceForLevel(growthRate,level){
 const n=Math.max(1,Math.min(100,Math.floor(Number(level)||1))),cube=n*n*n,rate=String(growthRate||'Medium Fast').toLowerCase().replace(/[^a-z]/g,'');
 if(rate==='fast')return Math.floor(4*cube/5);
 if(rate==='slow')return Math.floor(5*cube/4);
 if(rate==='mediumslow')return Math.max(0,Math.floor(6*cube/5-15*n*n+100*n-140));
 if(rate==='erratic'){
  if(n<=50)return Math.floor(cube*(100-n)/50);
  if(n<=68)return Math.floor(cube*(150-n)/100);
  if(n<=98)return Math.floor(cube*Math.floor((1911-10*n)/3)/500);
  return Math.floor(cube*(160-n)/100);
 }
 if(rate==='fluctuating'){
  if(n<=15)return Math.floor(cube*(Math.floor((n+1)/3)+24)/50);
  if(n<=36)return Math.floor(cube*(n+14)/50);
  return Math.floor(cube*(Math.floor(n/2)+32)/50);
 }
 return cube;
}
function pokemonExperienceProgress(species,record,level){
 const growth=species?.growthRate||species?.pokedex?.growthRate||'Medium Fast',minimum=gen3ExperienceForLevel(growth,level),next=level>=100?minimum:gen3ExperienceForLevel(growth,level+1),stored=Number(record?.experience??record?.exp),current=Number.isFinite(stored)?Math.max(minimum,Math.min(next,stored)):minimum,percent=level>=100?100:(next>minimum?Math.max(0,Math.min(100,Math.round((current-minimum)/(next-minimum)*100))):0);
 return {current,minimum,next,percent,nextLevel:level>=100?100:level+1};
}
async function openPokemonMoveLearn(npcId,pokemonIndex){
 try{await ensurePokedexDetails()}catch(error){toast(error.message||'Pokémon move data could not be loaded.');return}
 const npc=state.npcs.find(person=>String(person.id)===String(npcId));if(!npc)return;
 const sourceParty=Array.isArray(npc.source?.trainerParty)?npc.source.trainerParty:[],name=(npc.team||[])[pokemonIndex]||sourceParty[pokemonIndex]?.species;
 if(!name){toast('That Pokémon party slot is empty.');return}
 const species=speciesFor(name),level=Number(npc.teamLevels?.[pokemonIndex]||sourceParty[pokemonIndex]?.level||5),known=(npc.teamMoves?.[pokemonIndex]?.length?npc.teamMoves[pokemonIndex]:(sourceParty[pokemonIndex]?.moves||defaultMovesForSpecies(name,level))).map(move=>typeof move==='string'?move:move?.name||'').filter(Boolean).slice(0,4),knownKeys=new Set(known.map(speciesKey));
 const learnable=(species?.pokedex?.levelUpMoves||[]).filter(move=>Number(move.level||0)<=level&&!knownKeys.has(speciesKey(move.name)));
 if(!learnable.length){toast('No additional level-up moves are available for '+name+' at Lv. '+level+'.');return}
 const options=learnable.map(move=>'<option value="'+esc(move.name)+'">'+esc(move.name)+' · Lv. '+Number(move.level||1)+' · '+esc(move.type||'Normal')+' · '+(move.pp??'—')+' PP</option>').join('');
 const forgetControl=known.length>=4?'<div class="form-group"><label for="forget-pokemon-move">Choose a move to forget</label><select id="forget-pokemon-move" class="form-control" name="forgetIndex" required><option value="">Select a move to replace…</option>'+known.map((move,index)=>'<option value="'+index+'">'+esc(move)+'</option>').join('')+'</select><small class="form-hint">This Pokémon already knows four moves. One must be forgotten before it can learn another.</small></div>':'<p class="form-hint">This Pokémon has '+known.length+' of 4 moves. The new move will fill the next open slot.</p>';
 const body='<form id="learn-pokemon-move-form" data-person-id="'+esc(npc.id)+'" data-pokemon-index="'+pokemonIndex+'"><div class="form-group"><label for="learn-pokemon-move">Move '+(known.length>=4?'to learn':'to add')+'</label><select id="learn-pokemon-move" class="form-control" name="move" required><option value="">Choose a level-up move…</option>'+options+'</select></div>'+forgetControl+'</form>';
 openModal('Learn a move · '+esc(name),body,'<button class="btn btn-light" data-close-modal>Cancel</button><button class="btn btn-dark" type="submit" form="learn-pokemon-move-form">Learn move</button>');
}

function renderNpcPokemon(npc){
 const sourceParty=Array.isArray(npc.source?.trainerParty)?npc.source.trainerParty:[];
 const useSourceParty=sourceParty.length>0&&!npc.teamUserEdited;
 const party=(useSourceParty?sourceParty.map((p,i)=>({name:p.species,level:p.level,heldItem:p.heldItem||'',moves:p.moves||npc.teamMoves?.[i]||[]})):(npc.team||[]).map((name,i)=>({name,level:npc.teamLevels?.[i]||5,heldItem:npc.teamPokemon?.[i]?.heldItem||'',moves:npc.teamMoves?.[i]||[]}))).slice(0,6);
 const cards=party.map((member,index)=>{
  const species=speciesFor(member.name),name=species?.name||String(member.name||'Unknown'),record=npc.teamPokemon?.[index]||makeSimulatedPokemonData(npc.id,name,index,member.level||5),level=Number(member.level)||Number(record.level)||5,stats=species?calculateGen3Stats(species,level,record):{},statLabels={hp:'HP',attack:'ATK',defense:'DEF',specialAttack:'SP.ATK',specialDefense:'SP.DEF',speed:'SPE'},moves=(member.moves||[]).map(move=>typeof move==='string'?move:move?.name||'').filter(Boolean).slice(0,4),heldItem=member.heldItem||record.heldItem||'';
  const followerInfo=heartGoldFollowerInfo(npc,index,name,record),isFollowing=activeNpcFollowerIndex(npc)===index;
  const nature=GEN3_NATURES.find(value=>value.toLowerCase()===String(record.nature||'Hardy').toLowerCase())||'Hardy';
  const natureEffect=natureEffectLabel(nature),natureTooltip=natureEffect||'Neutral nature — no stat changes',ability=pokemonAbilityFor(species,record),types=(species?.types||[]).map(t=>dexTypeLabel(t,'micro')).join('')||'<span>Type data unavailable</span>';
  const statHtml=GEN3_STAT_KEYS.map(key=>'<span><i>'+statLabels[key]+'</i><b>'+(stats[key]??'—')+'</b></span>').join('');
  const maxHp=Number(stats.hp)||0,storedHp=record.currentHp??record.currentHP??record.hp,currentHp=storedHp==null?maxHp:Math.max(0,Math.min(maxHp,Number(storedHp)||0)),hpPercent=maxHp?Math.round(currentHp/maxHp*100):0,hpTone=hpPercent>50?'healthy':hpPercent>20?'mid':'low',exp=pokemonExperienceProgress(species,record,level);
  const progressHtml='<div class="npc-party-progress">'+
   '<div class="npc-party-progress-row"><small>HP</small><div class="npc-party-progress-track"><i class="hp '+hpTone+'" style="width:'+hpPercent+'%"></i></div><span>'+currentHp+'/'+(maxHp||'—')+'</span></div>'+
   '<div class="npc-party-progress-row"><small>EXP</small><div class="npc-party-progress-track"><i class="exp" style="width:'+exp.percent+'%"></i></div><span>'+exp.percent+'% · '+(level>=100?'MAX LEVEL':'Lv. '+exp.nextLevel)+'</span></div></div>';
  const moveSlots=Array.from({length:4},(_,slot)=>{
   const moveName=moves[slot];
   if(!moveName)return '<div class="npc-party-move npc-party-move-empty"><b>Empty slot</b><small>—</small></div>';
   const move=pokemonMoveRecord(species,moveName),type=String(move?.type||'unknown').toLowerCase().replace(/[^a-z0-9-]/g,''),maxPp=Number(move?.pp)||0,storedPp=record.movePp?.[moveName]??record.movePp?.[speciesKey(moveName)],currentPp=maxPp?Math.max(0,Math.min(maxPp,Number(storedPp??maxPp)||0)):0;
   return '<div class="npc-party-move npc-move-type-'+(type||'unknown')+'" title="'+esc((move?.type||'Type data unavailable')+' type · '+(maxPp?currentPp+'/'+maxPp+' PP':'PP unavailable'))+'"><b>'+esc(moveName)+'</b><small>PP '+(maxPp?currentPp+'/'+maxPp:'—')+'</small></div>';
  }).join('');
  const moveHtml='<div class="npc-party-moves"><div class="npc-party-moves-head"><small>KNOWN MOVES</small><button type="button" data-action="learn-pokemon-move" data-id="'+esc(npc.id)+'" data-pokemon-index="'+index+'">＋ Learn move</button></div><div class="npc-party-move-grid">'+moveSlots+'</div></div>';
  const details=species?'<div class="npc-species-extra">Catch rate: '+(species.catchRate??'—')+' · Base EXP: '+(species.expYield??'—')+'</div>':'<div class="npc-species-extra">Species details are not present in the bundled Pokédex data.</div>';
  return '<article class="npc-pokemon-card"><div class="npc-pokemon-card-top"><div class="npc-party-art">'+pokemonThumb(name,'npc-party-sprite')+'</div><div class="npc-party-heading"><strong>'+esc(name)+'</strong>'+progressHtml+'<div class="npc-type-chips">'+types+'</div></div></div>'+
   '<div class="npc-pokemon-appearance">'+esc(followerInfo.genderLabel)+(followerInfo.shiny?' · ✦ Shiny':' · Standard')+'</div>'+
   '<button type="button" class="npc-pokemon-follower-action'+(isFollowing?' is-active':'')+'" data-action="toggle-npc-follower" data-id="'+esc(npc.id)+'" data-pokemon-index="'+index+'">'+(isFollowing?'Return to party':'Summon to follow')+'</button>'+
   '<div class="npc-party-info-grid">'+
    '<div class="npc-party-info-card"><small>ABILITY</small><div class="npc-party-info-value">'+esc(ability)+'</div></div>'+
    '<div class="npc-party-info-card"><small>NATURE</small><div class="npc-party-info-value"><span class="npc-nature-value" title="'+esc(natureTooltip)+'" aria-label="'+esc(nature+' nature: '+natureTooltip)+'"><b>'+esc(nature)+'</b></span></div></div>'+
    '<div class="npc-party-info-card npc-party-info-card-held"><small>HELD ITEM</small><div class="npc-party-info-value">'+heldItemHTML(heldItem)+'</div></div>'+
   '</div>'+
   '<div class="npc-gen3-block"><div class="npc-gen3-heading"><b>GEN III BATTLE STATS</b><span class="npc-level-chip">LEVEL '+level+'</span></div><div class="npc-gen3-stats">'+statHtml+'</div><div class="npc-gen3-values"><div><small>INDIVIDUAL VALUES · IVs</small><span>'+esc(gen3ValueSummary(record.ivs))+'</span></div><div><small>EFFORT VALUES · EVs</small><span>'+esc(gen3ValueSummary(record.evs))+'</span></div></div><div class="npc-gen3-footnote">Stats calculated at level '+level+' using Generation III formulas.</div></div>'+moveHtml+details+'</article>';
 }).join('');
 const emptySlots=Array.from({length:6-party.length},(_,index)=>{const slot=party.length+index+1;return '<article class="npc-pokemon-card npc-pokemon-empty-slot" aria-label="Empty party slot '+slot+'"><div class="npc-empty-slot-mark">＋</div><strong>Empty party slot</strong><small>Slot '+slot+' of 6</small><span>Assign Pokémon from Edit profile</span></article>';}).join('');
 return '<div class="npc-pokemon-grid">'+cards+emptySlots+'</div>'+(npc.teamSource||npc.teamNote?'<div class="npc-team-source"><b>'+esc(npc.teamSource||'Party source')+'</b>'+(npc.teamNote?' · '+esc(npc.teamNote):'')+'</div>':'');
}
function renderNpcPcStorage(npc){
 const stored=Array.isArray(npc.pcPokemon)?npc.pcPokemon:[];
 const summary='<summary><span>Pokémon stored in PC</span><b>'+stored.length+' stored</b></summary>';
 if(!stored.length)return `<details class="npc-pc-storage">${summary}<div class="compact-empty">No Pokémon are stored in this character’s PC. Use Edit profile to add Pokémon to their storage.</div></details>`;
 return `<details class="npc-pc-storage" data-lazy-pc-storage data-person-id="${esc(npc.id)}">${summary}<div class="npc-pc-content"><div class="compact-empty">Open to load stored Pokémon.</div></div></details>`;
}
function renderNpcPcStorageCards(npc){
 const stored=Array.isArray(npc.pcPokemon)?npc.pcPokemon:[];
 return `<div class="npc-pc-grid">${stored.map(record=>{const name=record.species||record.name||'Unknown Pokémon',level=Number(record.level)||5;return `<article class="npc-pc-card"><div class="npc-pc-art">${pokemonThumb(name,'npc-pc-sprite')}</div><div class="npc-pc-info"><b>${esc(name)}</b><small>Lv. ${level} · ${esc(record.nature||'Nature pending')}</small><span class="npc-pc-held">${heldItemHTML(record.heldItem||'')}</span></div></article>`}).join('')}</div>`;
}
function handleLazyPcStorageToggle(event){
 const details=event.target;
 if(!details?.matches?.('details[data-lazy-pc-storage]')||!details.open||details.dataset.loaded==='true')return;
 const npc=state.npcs.find(person=>String(person.id)===String(details.dataset.personId));
 const content=details.querySelector('.npc-pc-content');
 if(!npc||!content)return;
 details.dataset.loaded='true';
 content.innerHTML=renderNpcPcStorageCards(npc);
}
function openPersonProfileInternal(id){
 const requested=String(id??'').trim();
 const npc=state.npcs.find(n=>String(n.id)===requested)||state.npcs.find(n=>String(n.name||'').trim().toLowerCase()===requested.toLowerCase());
 if(!npc){console.warn('Could not resolve person profile:',requested);toast('This person profile could not be found.');return;}
 state.selectedId=npc.id;hoveredPersonId=null;
 const selectionRows=currentView==='people'?root.querySelectorAll('.people-list .person-row'):root.querySelectorAll('.town-resident-row');
 selectionRows.forEach(row=>row.classList.toggle('selected',String(row.dataset.id)===String(npc.id)));
 if(currentView==='people'){
  const inspector=root.querySelector('.person-inspector');
  if(inspector)inspector.innerHTML=renderPeopleMiniProfile(npc);
 }
 // Profile selection is transient UI state; don't serialize the entire world just to open a profile.
 const source=npc.source||{},mapName=npc.currentMap||source.map||'',mapTitle=catalog.worldMaps?.[mapName]?.displayName||source.region||npc.currentLocation||npc.home||'Unknown area';
 const sourceEvents=Array.isArray(source.events)?source.events:[];
 const isTrainer=isBattleTrainer(npc),profileId=npc.trainerId||profileTrainerId(npc.id);
 const sourceRows=[['NPC trainer ID',profileId],['Battle trainer ID',source.trainerId||'No original battle ID'],['Source game',source.game||(npc.game==='emerald'?'Pokémon Emerald':'Pokémon FireRed')],['Map',source.map||npc.currentMap||'Custom profile'],['Current region',npc.currentRegion==='hoenn'?'Hoenn':'Kanto'],['Map ID',source.mapId||'—'],['Event / local ID',source.localId||'—'],['Sprite graphic',source.graphicsId||'Custom sprite'],['Tile position',Number.isFinite(Number(source.x))?`${source.x}, ${source.y} · elevation ${source.elevation??'—'}`:'Not specified'],['Movement',source.movementType||'Simulation routine'],['Movement range',source.movementRangeX!=null?`${source.movementRangeX} × ${source.movementRangeY??0} tiles`:'Not specified'],['Event script',source.script||'—'],['Event flag',source.flag||'—']];
 const wellbeingStats={Hunger:npc.stats?.hunger??75,Energy:npc.stats?.energy??75,Mood:npc.stats?.mood??75,Social:npc.stats?.social??65,Skill:npc.stats?.skill??60};
 const statRows=Object.entries(wellbeingStats).map(([label,value])=>{const v=Math.max(0,Math.min(100,Number(value)||0)),tone=v>60?'good':v>30?'mid':'low',status=label==='Hunger'?(v>60?'Well-fed & satiated':v>30?'Peckish':'Hungry'):label==='Energy'?(v>60?'Wide awake & rested':v>30?'Moderate energy':'Drowsy / tired'):label==='Mood'?(v>75?'Joyful & confident':v>40?'Content':'Downcast / upset'):label==='Social'?(v>70?'Connected & outgoing':v>40?'Satisfied':'Lonely / solitary'):(v>80?'Master tactician':v>50?'Experienced':'Apprentice');return '<div class="npc-vital-card"><div class="npc-vital-top"><b>'+label+'</b><strong>'+v+'%</strong></div><div class="npc-vital-track"><i class="'+tone+'" style="width:'+v+'%"></i></div><small>'+status+'</small><button type="button" data-action="wellbeing-'+label.toLowerCase()+'" data-id="'+esc(npc.id)+'">'+({Hunger:'🍽 Feed +20',Energy:'💤 Rest +25',Mood:'✨ Cheer +15',Social:'💬 Socialize +15',Skill:'⚔ Train +10'}[label])+'</button></div>'}).join('');
 const inventoryItems=(npc.items||[]).map((name,index)=>{const item=findItemRecord(name),icon=item?.icon||'',label=formatItem(String(item?.name||name).replace(/_/g,' '));return '<div class="npc-inventory-item"><span class="npc-inventory-icon">'+(icon?'<img src="'+esc(icon)+'" alt="" loading="lazy">':'◇')+'</span><b>'+esc(label)+'</b><button type="button" data-action="use-inventory-item" data-id="'+esc(npc.id)+'" data-index="'+index+'">Use</button></div>'}).join('');
 const itemOptions=(catalog.items||[]).map(item=>'<option value="'+esc(item.name)+'">'+esc(formatItem(item.name))+'</option>').join('');
 const inventoryHTML='<section class="npc-profile-section npc-profile-inventory"><div class="npc-profile-section-head"><h4>Carried bag & items</h4><span>'+(npc.items||[]).length+' ITEMS</span></div><div class="npc-inventory-grid">'+(inventoryItems||'<div class="compact-empty">No items in this NPC’s bag yet.</div>')+'</div><div class="npc-inventory-give"><select class="select-control" data-profile-item-select aria-label="Choose an item to give"><option value="">Choose an item…</option>'+itemOptions+'</select><button class="btn btn-dark btn-sm" type="button" data-action="give-inventory-item" data-id="'+esc(npc.id)+'">＋ Give item</button><button class="btn btn-light btn-sm" type="button" data-action="edit-person" data-id="'+esc(npc.id)+'">Edit bag</button></div></section>';
 const memories=(npc.memories||[]).slice(-5).reverse();

 const gameKey = String(npc.game || source.game || 'firered').toLowerCase();
 const gameLabel = gameKey.includes('emerald') ? 'POKÉMON EMERALD · HOENN' : 'POKÉMON FIRERED · KANTO';
 const familyDetails = npc.family ? (esc(npc.family) + ' · ' + esc(npc.familyRole || 'member')) : 'Not assigned';
 const profileMoney = '₽ ' + Math.max(0,Number(npc.money)||0).toLocaleString('en-CA');
 const overviewFacts = [
  ['HOME', npc.home || source.region || 'Unknown home'],
  ['CURRENT LOCATION', npc.currentLocation || mapTitle],
  ['OCCUPATION', npc.occupation || 'Not assigned'],
  ['WALLET', profileMoney]
 ].map(([label,value])=>'<div class="npc-profile-fact"><small>'+esc(label)+'</small><strong>'+esc(value)+'</div>').join('');
 const traitChips = (npc.traits || []).map(trait=>'<span class="soft-chip">'+esc(trait)+'</span>').join('') || '<span class="npc-muted">No traits recorded</span>';
 const body=`<div class="npc-profile-content">
  <section class="npc-profile-overview">
   <div class="npc-profile-hero">
    <div class="npc-profile-summary">
     ${trainerBattlePortrait(npc)}
     <div class="npc-profile-name">
      <div class="npc-profile-kickers"><span class="npc-profile-game-chip">${gameLabel}</span><span class="eyebrow">${isTrainer?'TRAINER / BATTLE EVENT':'RESIDENT / MAP CHARACTER'} · AGE ${npc.age??'—'}</span></div>
      <h3>${esc(npc.name)}</h3>
      <p>${esc(npc.occupation||'Resident')} · ${esc(actionFor(npc))}</p>
     </div>
    </div>
    <div class="npc-profile-actions">
     <button class="btn btn-dark btn-sm" data-action="edit-person" data-id="${esc(npc.id)}">Edit profile</button>
     <button class="btn btn-light btn-sm" data-action="ask-npc" data-id="${esc(npc.id)}">✳ Ask</button>
     <button class="btn btn-light btn-sm" data-action="add-memory" data-id="${esc(npc.id)}">+ Memory</button>
     <button class="btn btn-light btn-sm" data-action="remove-person" data-id="${esc(npc.id)}">Remove</button><button class="btn btn-light btn-sm" data-action="travel-region" data-id="${esc(npc.id)}" data-region="${npc.currentRegion==='hoenn'?'kanto':'hoenn'}">Travel to ${npc.currentRegion==='hoenn'?'Kanto':'Hoenn'} ↗</button>
    </div>
   </div>
   <div class="npc-profile-facts">${overviewFacts}</div>
  </section>
  <section class="npc-profile-section npc-profile-wellbeing"><div class="npc-profile-section-head"><h4>Wellbeing & vital stats</h4><span>HUNGER · ENERGY · MOOD · SOCIAL · SKILL</span></div><div class="npc-vital-grid">${statRows}</div></section>
  <section class="npc-profile-section">
   <div class="npc-profile-section-head"><h4>Trainer record & awards</h4><span>${awardValues(npc.badges).length} EARNED AWARDS</span></div>
   <div class="npc-profile-awards">
    <div class="npc-profile-award-group"><div class="npc-profile-award-title">Kanto Gym Badges <span>8</span></div>${badgeRowHTML(npc.badges||[])}</div>
    <div class="npc-profile-award-group"><div class="npc-profile-award-title">Hoenn Gym Badges <span>8</span></div>${hoennBadgeRowHTML(npc.badges||[])}</div>
    <div class="npc-profile-award-group"><div class="npc-profile-award-title">Battle Frontier Symbols <span>7</span></div>${frontierBadgeRowHTML(npc.badges||[])}</div>
    <div class="npc-profile-award-group"><div class="npc-profile-award-title">Johto Gym Badges <span>8</span></div>${regionalLeagueBadgeRowHTML('Johto',npc.badges||[])}</div>
    <div class="npc-profile-award-group"><div class="npc-profile-award-title">Sinnoh Gym Badges <span>8</span></div>${regionalLeagueBadgeRowHTML('Sinnoh',npc.badges||[])}</div>
    <div class="npc-profile-award-group"><div class="npc-profile-award-title">Unova Gym Badges <span>8</span></div>${regionalLeagueBadgeRowHTML('Unova',npc.badges||[])}</div>
   </div>
  </section>
  <section class="npc-profile-section">
   <div class="npc-profile-section-head"><h4>Pokémon party</h4><span>${npc.team?.length||0} ON RECORD</span></div>
   ${renderNpcPokemon(npc)}
   ${renderNpcPcStorage(npc)}
  </section>
  ${inventoryHTML}
  <div class="npc-profile-bottom-grid">
    <section class="npc-profile-section">
     <div class="npc-profile-section-head"><h4>Personality & connections</h4><span>RESIDENT PROFILE</span></div>
     <div class="npc-character-grid">
      <div class="npc-character-box"><small>Personality</small><p>${esc(npc.personality||npc.traits?.[0]||'Not yet defined')}</p><div class="chip-row" style="margin-top:9px">${traitChips}</div></div>
      <div class="npc-character-box"><small>Family & relationships</small><p>${familyDetails}</p><p style="margin-top:7px">${npc.family?'Assigned household':'No family group has been assigned.'}</p></div>
     </div>
    </section>
   <section class="npc-profile-section">
    <div class="npc-profile-section-head"><h4>Recent memories</h4><button class="btn btn-light btn-sm" data-action="add-memory" data-id="${esc(npc.id)}">+ Add</button></div>
    ${memories.length?memories.map(m=>'<div class="memory-entry">'+esc(m)+'</div>').join(''):'<div class="compact-empty">No memories recorded yet.</div>'}
   </section>
  </div>
  <section class="npc-profile-section">
   <div class="npc-profile-section-head"><h4>Original game event data</h4><span>${esc(source.game||'CUSTOM')}</span></div>
   <div class="npc-source-grid">${sourceRows.map(([label,value])=>'<div class="npc-source-item"><small>'+esc(label)+'</small><b>'+esc(value)+'</b></div>').join('')}</div>
   ${sourceEvents.length?'<div class="npc-source-grid npc-source-event-grid">'+sourceEvents.map((event,index)=>'<div class="npc-source-item"><small>Appearance '+String(index+1).padStart(2,'0')+' · '+esc(event.map||'Hoenn')+'</small><b>'+esc(event.localId||event.name||'Rival event')+'</b><small>'+esc(event.script||'Event script unavailable')+' · '+esc(event.flag||'No event flag')+'</small></div>').join('')+'</div>':''}
  </section>
 </div>`;

 openModal(esc(npc.name),body,'<button class="btn btn-dark" data-close-modal>Done</button>','npc-profile-modal');
 const profileModal=document.querySelector('.npc-profile-modal');
 if(profileModal)profileModal.dataset.personId=String(npc.id);
 if((npc.team||[]).length){
  const profileId=String(npc.id);
  ensurePokedexDetails().then(()=>{
   const modal=document.querySelector('.npc-profile-modal');
   if(!modal||modal.dataset.personId!==profileId)return;
   if(!npc.teamUserEdited){
    npc.teamMoves=(npc.team||[]).map((name,index)=>{
     const saved=npc.teamMoves?.[index],sourceMoves=npc.source?.trainerParty?.[index]?.moves,level=Number(npc.teamLevels?.[index])||5;
     return saved?.length?[...saved]:sourceMoves?.length?[...sourceMoves]:defaultMovesForSpecies(name,level);
    });
   }
   const partySection=[...modal.querySelectorAll('.npc-profile-section')].find(section=>section.querySelector('.npc-profile-section-head h4')?.textContent.trim()==='Pokémon party');
   const grid=partySection?.querySelector('.npc-pokemon-grid');
   if(grid)grid.outerHTML=renderNpcPokemon(npc);
  }).catch(error=>console.warn('Detailed Pokémon move data could not be loaded for this profile.',error));
 }
}

function renderPersonProfileRecovery(npc){
 const source=npc.source&&typeof npc.source==='object'?npc.source:{};
 const stats=npc.stats&&typeof npc.stats==='object'?npc.stats:{};
 const party=Array.isArray(npc.team)?npc.team:[];
 const badges=Array.isArray(npc.badges)?npc.badges:[];
 const items=Array.isArray(npc.items)?npc.items:[];
 const memories=Array.isArray(npc.memories)?npc.memories.slice(-8).reverse():[];
 let sprite=String(npc.avatar||'assets/sprites/people/man.png');
 try{sprite=npcOverworldSprite(npc)||sprite}catch{}
 const facts=[
  ['Region',npc.currentRegion||'kanto'],
  ['Home',npc.home||source.region||'Unknown'],
  ['Current location',npc.currentLocation||npc.home||source.map||'Unknown'],
  ['Occupation',npc.occupation||'Resident'],
  ['Trainer ID',npc.trainerId||profileTrainerId(npc.id)],
  ['Poké Dollars',Math.max(0,Number(npc.money)||0).toLocaleString('en-CA')]
 ].map(([label,value])=>'<div class="npc-profile-fact"><small>'+esc(label)+'</small><strong>'+esc(value)+'</strong></div>').join('');
 const statRows=[['Energy',stats.energy],['Mood',stats.mood],['Social',stats.social],['Skill',stats.skill]].map(([label,value])=>{
  const score=Math.max(0,Math.min(100,Number(value??75)||0));
  return '<div class="npc-vital-card"><div class="npc-vital-top"><b>'+label+'</b><strong>'+score+'%</strong></div><div class="npc-vital-track"><i class="good" style="width:'+score+'%"></i></div></div>';
 }).join('');
 const partyRows=party.map((member,index)=>{
  const name=typeof member==='string'?member:(member?.species||member?.name||'Unknown Pokémon');
  const moves=(npc.teamMoves?.[index]||[]).map(move=>typeof move==='string'?move:move?.name||'').filter(Boolean);
  return '<div class="npc-pokemon-card"><div class="npc-party-heading"><strong>'+esc(name)+'</strong><span>Lv. '+(Number(npc.teamLevels?.[index])||Number(member?.level)||5)+'</span></div><small>'+esc(moves.join(' · ')||'Moves not recorded')+'</small></div>';
 }).join('')||'<div class="compact-empty">No Pokémon party is linked to this character.</div>';
 const badgeHtml=badges.map(value=>'<span class="soft-chip">'+esc(value)+'</span>').join('')||'<span class="compact-empty">No badges recorded.</span>';
 const itemHtml=items.map(value=>'<span class="soft-chip">'+esc(value)+'</span>').join('')||'<span class="compact-empty">No carried items recorded.</span>';
 const memoryHtml=memories.map(value=>'<div class="memory-entry">'+esc(value)+'</div>').join('')||'<div class="compact-empty">No memories recorded.</div>';
 const sourceRows=[['Game',source.game||npc.game||'FireRed'],['Map',source.map||npc.currentMap||'—'],['Map ID',source.mapId||'—'],['Sprite graphic',source.graphicsId||'—'],['Trainer ID',source.trainerId||'—'],['Event script',source.script||'—'],['Local ID',source.localId||'—'],['Event flag',source.flag||'—']].map(([label,value])=>'<div class="npc-source-item"><small>'+esc(label)+'</small><b>'+esc(value)+'</b></div>').join('');
 return '<div class="npc-profile-content"><section class="npc-profile-overview"><div class="npc-profile-hero"><div class="npc-profile-summary"><span class="npc-profile-portrait"><img src="'+esc(sprite)+'" alt="'+esc(npc.name||'Character')+' overworld sprite" style="width:100%;height:100%;object-fit:contain;image-rendering:pixelated" onerror="this.onerror=null;this.src=&quot;assets/sprites/people/man.png&quot;"></span><div class="npc-profile-name"><div class="npc-profile-kickers"><span class="npc-profile-game-chip">POKÉMON FIRERED · KANTO</span><span class="eyebrow">'+(npc.isTrainer?'TRAINER':'RESIDENT')+'</span></div><h3>'+esc(npc.name||'Unknown person')+'</h3><p>'+esc(npc.occupation||'Resident')+'</p></div></div><div class="npc-profile-actions"><button class="btn btn-dark btn-sm" data-action="edit-person" data-id="'+esc(npc.id)+'">Edit profile</button><button class="btn btn-light btn-sm" data-action="ask-npc" data-id="'+esc(npc.id)+'">✳ Ask</button><button class="btn btn-light btn-sm" data-action="add-memory" data-id="'+esc(npc.id)+'">+ Memory</button></div></div><div class="npc-profile-facts">'+facts+'</div></section><section class="npc-profile-section"><div class="npc-profile-section-head"><h4>Wellbeing</h4></div><div class="npc-vital-grid">'+statRows+'</div></section><section class="npc-profile-section"><div class="npc-profile-section-head"><h4>Pokémon party</h4><span>'+party.length+' ON RECORD</span></div><div class="npc-pokemon-grid">'+partyRows+'</div></section><section class="npc-profile-section"><div class="npc-profile-section-head"><h4>Kanto badges</h4></div><div class="chip-row">'+badgeHtml+'</div></section><section class="npc-profile-section"><div class="npc-profile-section-head"><h4>Carried items</h4></div><div class="chip-row">'+itemHtml+'</div></section><section class="npc-profile-section"><div class="npc-profile-section-head"><h4>Recent memories</h4></div>'+memoryHtml+'</section><section class="npc-profile-section"><div class="npc-profile-section-head"><h4>Original game event data</h4></div><div class="npc-source-grid">'+sourceRows+'</div></section></div>';
}
function openPersonProfile(id){
 const requested=String(id??'').trim();
 const npc=state.npcs.find(person=>String(person.id)===requested)||state.npcs.find(person=>String(person.name||'').trim().toLowerCase()===requested.toLowerCase());
 if(!npc)return openPersonProfileInternal(id);
 npc.source=npc.source&&typeof npc.source==='object'?npc.source:{};
 npc.stats=npc.stats&&typeof npc.stats==='object'?npc.stats:{};
 npc.stats={hunger:75,energy:75,mood:75,social:65,skill:60,...npc.stats};
 npc.traits=Array.isArray(npc.traits)?npc.traits:[];
 npc.items=Array.isArray(npc.items)?npc.items:[];
 npc.memories=Array.isArray(npc.memories)?npc.memories:[];
 npc.badges=Array.isArray(npc.badges)?npc.badges:[];
 npc.team=Array.isArray(npc.team)?npc.team:[];
 npc.teamLevels=Array.isArray(npc.teamLevels)?npc.teamLevels:[];
 npc.teamMoves=Array.isArray(npc.teamMoves)?npc.teamMoves:[];
 npc.teamPokemon=Array.isArray(npc.teamPokemon)?npc.teamPokemon:[];
 npc.pcPokemon=Array.isArray(npc.pcPokemon)?npc.pcPokemon:[];
 const baseName=String(npc.name||'').split(' · ')[0].trim().toLowerCase();
 if(/elite four|rival trainer/i.test(String(npc.occupation||''))||['blue','bruno','agatha','lance','lorelei'].includes(baseName))npc.isTrainer=true;
 try{return openPersonProfileInternal(npc.id)}
 catch(error){
  console.error('Full person profile renderer failed; opening recovered profile instead.',npc.id,error);
  openModal(esc(npc.name||'Person profile'),renderPersonProfileRecovery(npc),'<button class="btn btn-dark" data-close-modal>Done</button>','npc-profile-modal');
  toast('Opened a recovered profile for '+(npc.name||'this person')+'.');
 }
}
function handlePersonProfileClickCapture(event){
 const target=event.target?.closest?.('[data-action="select-person"],[data-action="inspect-person"],[data-action="full-profile"]');
 if(!target||!root.contains(target)||event.__palletProfileOpened)return;
 event.__palletProfileOpened=true;
 event.preventDefault();
 openPersonProfile(target.dataset.id||target.dataset.personId||'');
}
function handleActionKeydown(e){if((e.key==='Enter'||e.key===' ')&&e.target.matches('[data-action][role="button"]')){e.preventDefault();handleClick({target:e.target})}}
function handleInput(e){if(e.target.matches('[data-search]')){const cursor=e.target.selectionStart;searchTerm=e.target.value;render();const next=root.querySelector('[data-search]');next?.focus();next?.setSelectionRange(cursor,cursor)}}
function handleChange(e){
 if(e.target.matches('[data-overview-region]')){
  const region=e.target.value;
  e.target.blur();
  if(EVENT_ISLAND_REGIONS[region]){
   const event=EVENT_ISLAND_REGIONS[region];
   state.overviewRegion=region;
   ensureHoennPlace(event.mapName).then(place=>{
    if(!place){toast('The event-island map could not be loaded.');return}
    place.district=event.district;
    openHoennScene(place.id);
   }).catch(error=>{console.warn('Event island map could not be opened',error);toast('The event-island map could not be opened.');});
   return;
  }
  if(['kanto','sevii123','sevii45','sevii67','hoenn'].includes(region)){
   state.overviewRegion=region;
   if(region==='hoenn'&&!HOENN_TOWNS.includes(state.selectedTown))state.selectedTown='Littleroot Town';
   if(region!=='hoenn'&&(HOENN_TOWNS.includes(state.selectedTown)||Object.values(EVENT_ISLAND_REGIONS).some(item=>item.name===state.selectedTown)))state.selectedTown='Pallet Town';
   render();persist();
  }
  return;
 }
 if(e.target.matches('[data-people-filter]')){peopleFilter=e.target.value;render();return}
 if(e.target.matches('[data-people-region]')){peopleRegion=e.target.value;render();return}
 if(e.target.matches('[data-place-region]')){placeRegion=e.target.value;render();return}
}
function handleClick(e){
 const sortButton=e.target.closest('[data-people-sort]');
 if(sortButton){
  const field=sortButton.dataset.peopleSort;
  if(field){
   if(peopleSort===field)peopleSortDirection=peopleSortDirection==='asc'?'desc':'asc';
   else{peopleSort=field;peopleSortDirection='asc'}
   hoveredPersonId=null;render();
  }
  return;
 }
 const btn=e.target.closest('[data-action],[data-view]');if(!btn)return;
 if(btn.dataset.view){navigate(btn.dataset.view);return}
 const action=btn.dataset.action;
 if(action&&action.startsWith('league-')){handleLeagueClick(action,btn);return}
 if(action==='legendary-filter'){legendaryFilter=['All','Legendary','Mythical'].includes(btn.dataset.filter)?btn.dataset.filter:'All';render();return}
 if(action==='legendary-detail'){openLegendaryProfile(Number(btn.dataset.dex));return}
 if(action==='open-legendary-map'){const mapName=btn.dataset.map;if(mapName){closeModal();openMapScene(mapName)}return}
 if(action==='open-legendary-record-map'){
  const choice=String(btn.dataset.mapChoice||'').split('|'),game=choice[0],mapName=choice[1];
  if(!mapName){toast('Choose an overworld map first.');return}
  const ownerForm=btn.closest('#legendary-profile-form'),record=legendaryRecordForDex(ownerForm?.dataset.dex);
  if(record){record.locationMapGame=game;record.locationMapId=mapName;record.location=legendaryMapChoiceLabel(game+'|'+mapName);persist()}
  closeModal();
  if(game==='emerald'){ensureHoennPlace(mapName).then(place=>{if(place)openHoennScene(place.id);else toast('That Emerald map could not be opened.')}).catch(()=>toast('That Emerald map could not be opened.'))}
  else if(catalog.worldMaps?.[mapName])openMapScene(mapName);
  else toast('That FireRed map is unavailable.');
  return;
 }
 if(action==='toggle-npc-follower'){
  const npc=state.npcs.find(person=>String(person.id)===String(btn.dataset.id)),index=Number(btn.dataset.pokemonIndex),pokemonName=npc?npcPokemonNameAt(npc,index):'';
  const sourceParty=Array.isArray(npc?.source?.trainerParty)?npc.source.trainerParty:[],partyCount=sourceParty.length&&!npc?.teamUserEdited?sourceParty.length:(npc?.team||[]).length;
  if(!npc||!pokemonName||!Number.isInteger(index)||index<0||index>=Math.min(6,partyCount)){toast('Choose a Pokémon from this NPC’s party first.');return}
  const returning=activeNpcFollowerIndex(npc)===index;
  if(returning){
   npc.followingPokemonIndex=null;
   npc.memories=[...(npc.memories||[]),'Returned '+pokemonName+' to the party.'].slice(-24);
   addFeed('◌','<strong>'+esc(npc.name)+'</strong> returned '+esc(pokemonName)+' to the party.');
   toast(pokemonName+' returned to '+npc.name+'’s party.');
  }else{
   npc.followingPokemonIndex=index;
   npc.memories=[...(npc.memories||[]),'Summoned '+pokemonName+' to follow.'].slice(-24);
   addFeed('✦','<strong>'+esc(npc.name)+'</strong> summoned '+esc(pokemonName)+' to follow.');
   toast(pokemonName+' is now following '+npc.name+'.');
  }
  npc.followerHistory=[];npc.followerPosition=null;
  state.selectedId=npc.id;
  persist();openPersonProfile(npc.id);return;
 }
 if(action==='learn-pokemon-move'){openPokemonMoveLearn(btn.dataset.id,Number(btn.dataset.pokemonIndex));return}
 if(action==='toggle-run'){
  state.running=!state.running;
  if(currentView==='hoenn'||currentView==='town')syncWorldMapSimulationControls();else render();
  persist();return;
 }
 if(action==='speed'){
  state.speed=Number(btn.dataset.speed);
  if(currentView==='hoenn'||currentView==='town')syncWorldMapSimulationControls();else render();
  persist();return;
 }
 if(action==='select-person'||action==='inspect-person'||action==='full-profile'){if(!e.__palletProfileOpened)openPersonProfile(btn.dataset.id||btn.dataset.personId);return}
 if(action==='edit-person'){openEditPerson(btn.dataset.id);return}
 if(action==='new-person'){openNewPerson();return}
 if(action==='ask-npc'){openAsk(btn.dataset.id);return}
 if(action==='add-memory'){openMemory(btn.dataset.id);return}
 if(action==='travel-region'){
  const npc=state.npcs.find(n=>n.id===btn.dataset.id);if(!npc)return;
  const destination=btn.dataset.region==='hoenn'?'hoenn':'kanto',from=npc.currentRegion||(npc.game==='emerald'?'hoenn':'kanto');
  if(destination===from){toast(npc.name+' is already in '+(destination==='hoenn'?'Hoenn':'Kanto')+'.');return}
  if(!npcHasTeleport(npc)){toast(npc.name+' needs a Pokémon that knows Teleport to travel between Kanto and Hoenn.');return}
  const location=destination==='hoenn'?'Slateport City':'Vermilion City';
  npc.travelPath=[];npc.travelGoal=null;npc.travelPlanning=false;npc.currentRegion=destination;npc.currentLocation=location;npc.currentMap=destination==='hoenn'?'SlateportCity':'VermilionCity';npc.mapPosition=null;npc.patrolOrigin=null;npc.isWalking=false;
  npc.memories=[...(npc.memories||[]),'Used Pokémon Teleport to travel from '+(from==='hoenn'?'Hoenn':'Kanto')+' to '+(destination==='hoenn'?'Hoenn':'Kanto')+'.'].slice(-24);
  state.selectedId=npc.id;state.overviewRegion=destination;state.selectedTown=location;currentView='overview';
  addFeed('✦','<strong>'+esc(npc.name)+'</strong> used Teleport to reach '+(destination==='hoenn'?'Hoenn':'Kanto')+'.');
  closeModal();persist();render();toast(npc.name+' used Teleport to travel to '+(destination==='hoenn'?'Hoenn':'Kanto')+'.');return;
 }
 if(action==='remove-person'){
  const npc=state.npcs.find(person=>person.id===btn.dataset.id);if(!npc)return;
  if(state.npcs.length<2){toast('Keep one person in the simulation.');return}
  if(!window.confirm('Remove '+npc.name+' from this simulation?'))return;
  state.removedNpcIds=[...new Set([...(state.removedNpcIds||[]),String(npc.id)])];
  state.npcs=state.npcs.filter(person=>person.id!==npc.id);state.selectedId=state.npcs[0]?.id||'';closeModal();render();persist();toast(npc.name+' was removed from the simulation.');return;
 }
 if(action==='map-zoom-in'||action==='map-zoom-out'||action==='map-zoom-reset'){const camera=root.querySelector('.world-map-camera');if(camera){const factor=action==='map-zoom-in'?1.2:action==='map-zoom-out'?(1/1.2):1;zoomWorldMap(camera,action==='map-zoom-reset'?1:mapZoomValue()*factor)}return}
 if(action==='back-overview'){currentView='overview';setActiveNavigation();render();return}
 if(action==='select-place'){const p=catalog.places.find(x=>x.name===btn.dataset.place);const town=btn.dataset.town||townForMap(p?.id);if(town){openTownOverworld(town)}else if(p?.id&&catalog.worldMaps?.[p.id])openMapScene(p.id);else{state.selectedTown=p?.name||state.selectedTown;render();persist()}return}
 if(action==='select-map'){openTownOverworld(btn.dataset.town);return}
 if(action==='select-hoenn-map'){const mapId=btn.dataset.hoennMap;ensureHoennPlace(mapId).then(place=>{if(place)openHoennScene(place.id)}).catch(()=>toast('That Emerald map could not be opened.'));return}
 if(action==='enter-hoenn-warp'){enterHoennWarp(btn);return}
 if(action==='return-hoenn-warp'){returnHoennWarp();return}
 if(action==='select-route'){const mapName=catalog.routeMapKeys?.[btn.dataset.routeNumber];if(mapName)openMapScene(mapName);return}
 if(action==='select-world-map'){openMapScene(btn.dataset.map);return}
 if(action==='enter-warp'){const target=btn.dataset.targetMap,sourceMap=btn.dataset.sourceMap||sceneMapName(),warpIndex=Number(btn.dataset.targetWarp)||0,destination=catalog.worldMaps?.[target]?.warps?.[warpIndex];if(!destination){state.mapReturn={map:sourceMap,x:Number(btn.dataset.sourceX)||0,y:Number(btn.dataset.sourceY)||0}}else state.mapReturn=null;openMapScene(target,destination?{x:destination.x,y:destination.y}:null,true);return}
 if(action==='return-previous-map'){const back=state.mapReturn;if(back){state.mapReturn=null;openMapScene(back.map,{x:back.x,y:back.y})}return}
 if(action==='species-card'){const species=catalog.species.find(x=>x.dex===Number(btn.dataset.dex));if(species)openSpecies(species,{form:btn.dataset.formIdentifier||''});return}
}
function handleModalClick(e){
 if(e.target.classList.contains('modal-backdrop')||e.target.closest('[data-close-modal]')){e.preventDefault();closeModal();return}
 const clickedDexButton=e.target.closest('.dex-modal button');if(clickedDexButton)e.preventDefault();
 const modal=e.target.closest('.dex-modal');
 const shinyToggle=e.target.closest('button[data-dex-shiny]'),genderToggle=e.target.closest('button[data-dex-gender]');
 if(modal&&(shinyToggle||genderToggle)){
  e.preventDefault();
  const species=catalog.species.find(x=>String(x.dex)===modal.dataset.dex);
  if(species){const shiny=shinyToggle?shinyToggle.dataset.dexShiny==='1':modal.dataset.dexShiny==='1';const gender=genderToggle?genderToggle.dataset.dexGender:(modal.dataset.dexGender||'Male');openSpecies(species,{shiny,gender,form:modal.dataset.dexForm||''});}
  return;
 }
 const jump=e.target.closest('[data-dex-jump]');
 if(modal&&jump){
  e.preventDefault();e.stopPropagation();
  const sectionName=jump.dataset.dexJump;
  modal.querySelectorAll('[data-dex-section]').forEach(panel=>{panel.hidden=panel.dataset.dexSection!==sectionName;});
  modal.querySelectorAll('[data-dex-jump]').forEach(tab=>{const active=tab===jump;tab.classList.toggle('is-active',active);tab.setAttribute('aria-selected',active?'true':'false');});
  const selectedPanel=modal.querySelector(`[data-dex-section="${sectionName}"]`);
  selectedPanel?.scrollIntoView({behavior:'smooth',block:'nearest'});return;
 }
 const evolution=e.target.closest('[data-dex-species]');
 if(modal&&evolution){
  e.preventDefault();
  const species=catalog.species.find(x=>String(x.dex)===evolution.dataset.dexSpecies);
  if(species)openSpecies(species);return;
 }
 const move=e.target.closest('[data-dex-move]');
 if(modal&&move){e.preventDefault();showDexMove(modal,move.dataset.dexMove);return}
 if(modal&&e.target.closest('[data-dex-move-close]')){e.preventDefault();const panel=modal.querySelector('#dex-move-inspector');if(panel){panel.hidden=true;panel.innerHTML=''}return}
 const modalAction=e.target.closest('[data-modal-action]')?.dataset.modalAction;
 if(modalAction==='refresh-ollama'){e.preventDefault();checkOllama(true);return}
 if(e.target.closest('[data-action],[data-view]'))handleClick(e);
}
function openModal(title,body,footer='',modalClass=''){document.querySelector('#modal-root').innerHTML=`<div class="modal-backdrop"><section class="modal ${esc(modalClass)}" role="dialog" aria-modal="true"><div class="modal-header"><h2>${title}</h2><button class="btn btn-light btn-sm" data-close-modal aria-label="Close">✕</button></div><div class="modal-body">${body}</div>${footer?`<div class="modal-actions">${footer}</div>`:''}</section></div>`}
function locationOptions(selected=''){const names=[...new Set([...towns,...(catalog?.places||[]).map(place=>place.name),selected].filter(Boolean))];return names.map(name=>`<option ${selected===name?'selected':''}>${esc(name)}</option>`).join('')}
function openNewPerson(){const townOpts=locationOptions('Pallet Town');openModal('Create a person',`<form id="new-person-form"><div class="form-row"><div class="form-group"><label>Person name</label><input class="form-control" name="name" placeholder="A new neighbor" required /></div><div class="form-group"><label>Age</label><input class="form-control" name="age" type="number" min="1" max="120" value="24" /></div></div><div class="form-group"><label>Occupation</label><input class="form-control" name="occupation" value="Trainer" /></div><div class="form-row"><div class="form-group"><label>Home town or map</label><select class="form-control" name="home">${townOpts}</select></div><div class="form-group"><label>Family group</label><input class="form-control" name="family" value="Independent" /></div></div><div class="form-group"><label>Personality traits · comma separated</label><input class="form-control" name="traits" value="Curious, Kind" /></div><div class="modal-section"><h3>Optional trainer details</h3><div class="form-group"><label>Pokémon party</label><input class="form-control" name="team" placeholder="Pikachu, Pidgeotto" /><small class="form-hint">Party limit: 6 Pokémon. Extra Pokémon entered here move to PC storage automatically.</small></div><div class="form-group"><label>Badges</label><input class="form-control" name="badges" placeholder="Boulder, Cascade" /></div><div class="form-group"><label>Items</label><input class="form-control" name="items" value="Poké Ball, Potion" /></div></div></form>`,`<button class="btn btn-light" data-close-modal>Cancel</button><button class="btn btn-dark" type="submit" form="new-person-form">Create person</button>`)}
function openEditPerson(id){const n=state.npcs.find(x=>x.id===id);if(!n)return;const townOpts=locationOptions(n.home);openModal('Edit person profile',`<form id="edit-form" data-person-id="${n.id}"><div class="form-row"><div class="form-group"><label>Person name</label><input class="form-control" name="name" value="${esc(n.name)}" required /></div><div class="form-group"><label>Age</label><input class="form-control" type="number" min="1" max="120" name="age" value="${n.age}" /></div></div><div class="form-row"><div class="form-group"><label>Occupation</label><input class="form-control" name="occupation" value="${esc(n.occupation)}" /></div><div class="form-group"><label>Poké Dollars</label><input class="form-control" name="money" type="number" min="0" step="1" value="${Math.max(0,Number(n.money)||0)}" /></div></div><div class="form-row"><div class="form-group"><label>Home town or map</label><select class="form-control" name="home">${townOpts}</select></div><div class="form-group"><label>Family group</label><input class="form-control" name="family" value="${esc(n.family||'Independent')}" /></div></div><div class="form-row"><div class="form-group"><label>Family role</label><input class="form-control" name="familyRole" value="${esc(n.familyRole||'unassigned')}" /></div><div class="form-group"><label>Personality traits · comma separated</label><input class="form-control" name="traits" value="${esc(n.traits.join(', '))}" /></div></div><div class="modal-section"><h3>Trainer profile</h3><div class="form-group"><label>Pokémon party · comma separated</label><input class="form-control" name="team" value="${esc(n.team.join(', '))}" placeholder="Pikachu, Pidgeotto" /><small class="form-hint">Party limit: 6 Pokémon. Extra Pokémon entered here move to PC storage automatically.</small></div><div class="form-group"><label>Moves for each Pokémon · one line per Pokémon</label><textarea class="form-control" name="teamMoves" rows="4" placeholder="Blastoise: Surf, Hydro Pump, Bite, Protect">${esc((n.team||[]).map((name,i)=>`${name}: ${(n.teamMoves?.[i]||[]).map(m=>typeof m==='string'?m:m.name||'').filter(Boolean).join(', ')}`).join('\n'))}</textarea><small class="form-hint">Example: Blastoise: Surf, Hydro Pump. Surf movement also requires the Soul Badge.</small></div><div class="form-group"><label>Held items · one line per Pokémon (Species: Item)</label><textarea class="form-control" name="teamHeldItems" rows="3" placeholder="Pikachu: Light Ball&#10;Snorlax: Leftovers">${esc((n.team||[]).map((name,i)=>`${name}: ${n.teamPokemon?.[i]?.heldItem||n.source?.trainerParty?.[i]?.heldItem||''}`).join('\n'))}</textarea><small class="form-hint">Use an item name from the FireRed bag catalogue, or leave blank for no held item.</small></div><div class="form-group"><label>Pokémon stored in PC · comma separated (optional level)</label><textarea class="form-control" name="pcPokemon" rows="3" placeholder="Eevee Lv. 12, Geodude Lv. 18">${esc((n.pcPokemon||[]).map(p=>`${p.species||p.name} Lv. ${p.level||5}`).join(', '))}</textarea></div><div class="form-group"><label>Earned badges & Frontier Symbols · comma separated</label><input class="form-control" name="badges" value="${esc(n.badges.join(', '))}" placeholder="Boulder, Stone, Tower Symbol, Dome Symbol" /><small class="form-hint">Accepts Gym Badges from Kanto, Johto, Hoenn, Sinnoh and Unova, plus all seven Battle Frontier Symbols.</small></div><div class="form-group"><label>Carried items · comma separated</label><input class="form-control" name="items" value="${esc(n.items.join(', '))}" placeholder="Poké Ball, Potion" /></div></div><div class="form-row"><div class="form-group"><label>Mood · 0–100</label><input class="form-control" name="mood" type="number" min="0" max="100" value="${n.stats.mood}" /></div><div class="form-group"><label>Energy · 0–100</label><input class="form-control" name="energy" type="number" min="0" max="100" value="${n.stats.energy}" /></div></div><div class="form-group"><label><input type="checkbox" name="ai" ${n.ai?'checked':''} /> Let Ollama help this resident think and remember</label></div></form>`,`<button class="btn btn-light" data-close-modal>Cancel</button><button class="btn btn-dark" type="submit" form="edit-form">Save profile</button>`)}
function openMemory(id){openModal('Add a memory',`<form id="memory-form" data-person-id="${id}"><div class="form-group"><label>What should this resident remember?</label><textarea class="form-control" name="memory" rows="5" maxlength="500" placeholder="A moment, promise, or important event…" required></textarea></div></form>`,`<button class="btn btn-light" data-close-modal>Cancel</button><button class="btn btn-dark" type="submit" form="memory-form">Save memory</button>`)}
function openAsk(id){const n=state.npcs.find(x=>x.id===id);if(!n)return;openModal(`Talk with ${esc(n.name)}`,`<div class="resident-summary" style="margin-bottom:17px">${face(n,'portrait')}<div><h3 style="margin:0;font:650 14px var(--display)">${esc(n.name)}</h3><p style="margin:4px 0;color:#879187;font-size:10px">${esc(n.occupation)} · ${esc(n.traits.join(' · '))}</p></div></div><form id="ask-form" data-person-id="${n.id}"><div class="form-group"><label>What would you like to ask?</label><textarea class="form-control" name="prompt" rows="3" placeholder="How are things in ${esc(n.home)}?" required></textarea></div><div class="ollama-box"><div class="ollama-status"><i class="${ollamaModels.length?'ok':''}"></i>${ollamaModels.length?`Connected · ${esc(state.aiModel||ollamaModels[0])}`:'Ollama is offline or no local model is installed.'}</div></div></form><div id="ai-response" style="font-size:11px;line-height:1.6;color:#5b695b;margin-top:14px"></div>`,`<button class="btn btn-light" data-close-modal>Close</button><button class="btn btn-dark" type="submit" form="ask-form" ${ollamaModels.length?'':'disabled'}>✳ Ask resident</button>`)}
function dexNum(value){return value==null?'—':String(value).padStart(3,'0')}
const DEX_TYPE_SPRITES={normal:'normal',fighting:'fighting',fight:'fighting',flying:'flying',poison:'poison',ground:'ground',rock:'rock',bug:'bug',ghost:'ghost',steel:'steel',mystery:'mystery','???':'mystery',fire:'fire',water:'water',grass:'grass',electric:'electric',psychic:'psychic',ice:'ice',dragon:'dragon',dark:'dark'};
function dexTypeLabel(type,size=''){
 const key=String(type||'').trim().toLowerCase(),slug=DEX_TYPE_SPRITES[key];
 if(!slug)return `<span class="dex-type-fallback">${esc(type||'Unknown')}</span>`;
 return `<img class="firered-type-label ${size}" src="assets/sprites/types/${slug}.png" alt="${esc(type)} type" title="${esc(type)}" loading="lazy" />`;
}
function dexMoveTable(title,moves,kind){
 const rows=(moves||[]).map(m=>`<tr><td>${esc(kind==='level'?`Lv. ${m.level}`:m.machine||'—')}</td><td><button type="button" class="dex-move-link" data-dex-move="${esc(m.name)}">${esc(m.name)}</button></td><td>${dexTypeLabel(m.type,'compact')}</td><td>${esc(m.category||'—')}</td><td>${m.power??'—'}</td><td>${m.accuracy==null?'—':`${m.accuracy}%`}</td><td>${m.pp??'—'}</td><td>${m.effectChance?`${m.effectChance}%`:'—'}</td><td class="dex-move-description">${esc(m.description||'')}</td></tr>`).join('');
 return `<details class="dex-move-group" ${moves?.length?'':'disabled'}><summary><span>${esc(title)}</span><small>${(moves||[]).length} moves</small></summary>${rows?`<div class="dex-table-wrap"><table class="dex-move-table"><thead><tr><th>${kind==='level'?'Level':'Source'}</th><th>Move</th><th>Type</th><th>Class</th><th>Power</th><th>Accuracy</th><th>PP</th><th>Effect</th><th>Description</th></tr></thead><tbody>${rows}</tbody></table></div>`:'<p class="dex-no-moves">No moves in this category in the FireRed data.</p>'}</details>`;
}
function dexEffectiveness(d){
 const entries=Object.entries(d.typeEffectiveness||{}).sort((a,b)=>b[1]-a[1]);
 if(!entries.length)return '<p class="dex-muted">Type effectiveness data is unavailable.</p>';
 const weak=entries.filter(([,v])=>v>1),resist=entries.filter(([,v])=>v>0&&v<1),immune=entries.filter(([,v])=>v===0);
 const group=(label,items)=>items.length?`<div class="dex-effect-group"><b>${label}</b><div>${items.map(([type,m])=>`<span class="dex-effect-chip">${dexTypeLabel(type,'compact')} <strong>${m}×</strong></span>`).join('')}</div></div>`:'';
 return `${group('Weak to',weak)}${group('Resists',resist)}${group('Immune to',immune)}${!weak.length&&!resist.length&&!immune.length?'<p class="dex-muted">No type modifiers.</p>':''}`;
}
function evolutionEdgesFor(species){const data=species?.pokedex||window.PALLET_POKEDEX?.[String(species?.dex)]||{};return Array.isArray(data.evolutions)?data.evolutions:[];}
function findEvolutionSpecies(target){return catalog.species.find(other=>speciesKey(other.name)===speciesKey(target)||Number(other.dex)===Number(target));}
function evolutionChildren(species){return evolutionEdgesFor(species).map(edge=>({species:findEvolutionSpecies(edge.target),method:edge.method||'Evolution'})).filter(edge=>edge.species);}
function evolutionParents(species){return catalog.species.flatMap(other=>evolutionEdgesFor(other).filter(edge=>findEvolutionSpecies(edge.target)?.dex===species?.dex).map(edge=>({species:other,method:edge.method||'Evolution'})));}
function evolutionRoots(species,seen=new Set()){
 if(!species||seen.has(species.dex))return [];
 const nextSeen=new Set(seen);nextSeen.add(species.dex);const parents=evolutionParents(species);
 if(!parents.length)return [species];
 return parents.flatMap(parent=>evolutionRoots(parent.species,nextSeen));
}
function evolutionPathsFrom(species,path=[],incomingMethod='Origin',seen=new Set()){
 if(!species||seen.has(species.dex))return [];
 const nextSeen=new Set(seen);nextSeen.add(species.dex);const nextPath=[...path,{species,method:incomingMethod}],children=evolutionChildren(species);
 if(!children.length)return [nextPath];
 return children.flatMap(edge=>evolutionPathsFrom(edge.species,nextPath,edge.method,nextSeen));
}
function evolutionPathsForSpecies(current){
 const roots=[...new Map(evolutionRoots(current).map(root=>[root.dex,root])).values()];
 return roots.flatMap(root=>evolutionPathsFrom(root)).filter(path=>path.some(entry=>entry.species.dex===current.dex));
}
function evolutionFamilyHasBranches(species,seen=new Set()){
 if(!species||seen.has(species.dex))return false;
 const next=new Set(seen);next.add(species.dex);const children=evolutionChildren(species);
 return children.length>1||children.some(edge=>evolutionFamilyHasBranches(edge.species,next));
}
function renderEvolutionFamilyNode(species,current,method='Base form',seen=new Set()){
 if(!species||seen.has(species.dex))return '';
 const next=new Set(seen);next.add(species.dex);const children=evolutionChildren(species);
 const currentNode=species.dex===current.dex;
 const node=evolutionSpeciesNode(species,species.name,currentNode?'CURRENT SPECIES':'EVOLUTION',method,currentNode);
 if(!children.length)return `<div class="dex-evolution-family-node">${node}</div>`;
 return `<div class="dex-evolution-family-node">${node}<div class="dex-evolution-family-children">${children.map(edge=>`<div class="dex-evolution-family-child"><i aria-hidden="true">↓</i>${renderEvolutionFamilyNode(edge.species,current,edge.method,next)}</div>`).join('')}</div></div>`;
}
function evolutionSpeciesNode(species,name,label,method,current=false){
 const sprite=species?.sprite||'',content=`${sprite?pokemonSpriteMarkup(sprite,name,'dex-evolution-sprite'):'<span class="dex-evolution-missing">?</span>'}<span><small>${esc(label)}</small><b>${esc(name)}</b><em>${esc(method|| (current?'Current form':'Evolution link'))}</em></span>`;
 if(current||!species)return `<div class="dex-evolution-node ${current?'is-current':''}">${content}</div>`;
 return `<button type="button" class="dex-evolution-node" data-dex-species="${species.dex}" aria-label="Open ${esc(name)} Pokédex entry">${content}</button>`;
}
function showDexMove(modal,moveName){
 const species=catalog.species.find(x=>String(x.dex)===modal.dataset.dex);if(!species)return;
 const d=species.pokedex||window.PALLET_POKEDEX?.[String(species.dex)]||{};
 const groups=[['Level-up',d.levelUpMoves||[]],['TM / HM',d.tmhmMoves||[]],['Tutor',d.tutorMoves||[]],['Egg',d.eggMoves||[]]];
 let move=null,source='';
 for(const [label,list] of groups){const found=list.find(m=>String(m.name).toLowerCase()===String(moveName).toLowerCase());if(found){move=found;source=label;break}}
 const panel=modal.querySelector('#dex-move-inspector');if(!panel)return;
 if(!move){panel.innerHTML=`<p class="dex-muted">No detailed move data is available for ${esc(moveName)}.</p>`;panel.hidden=false;return}
 panel.innerHTML=`<header><div><small>FIRERED MOVE DETAILS · ${esc(source)}</small><h4>${esc(move.name)}</h4></div><button type="button" class="dex-move-close" data-dex-move-close aria-label="Close move details">✕</button></header><div class="dex-move-detail-body"><div class="dex-move-detail-type">${dexTypeLabel(move.type)}<span>${esc(move.category||'Unknown category')}</span></div><div class="dex-move-detail-stats"><span><small>POWER</small><b>${move.power??'—'}</b></span><span><small>ACCURACY</small><b>${move.accuracy==null?'—':`${move.accuracy}%`}</b></span><span><small>PP</small><b>${move.pp??'—'}</b></span><span><small>EFFECT CHANCE</small><b>${move.effectChance?`${move.effectChance}%`:'—'}</b></span><span><small>PRIORITY</small><b>${move.priority??0}</b></span><span><small>LEARN METHOD</small><b>${esc(move.level!=null?`Level ${move.level}`:move.machine||source)}</b></span></div><p>${esc(move.description||'No move description is available in the original FireRed data.')}</p></div>`;
 panel.hidden=false;panel.scrollIntoView({behavior:'smooth',block:'nearest'});
}
async function openSpecies(s,options={}){
 try{await ensureNationalDex()}catch(error){toast(error.message||'National Pokédex data could not be loaded.');return}
 s=catalog.species.find(item=>Number(item.dex)===Number(s.dex))||s;
 const d=s.pokedex||window.PALLET_POKEDEX?.[String(s.dex)]||{},owners=state.npcs.filter(n=>(n.team||[]).includes(s.name));
 const selectedForm=options.form?(s.forms||[]).find(form=>form.identifier===options.form):null;
 const displayName=selectedForm?.name||s.name,displayTypes=selectedForm?.types?.length?selectedForm.types:(s.types||[]);
 const national=d.nationalDex||s.dex,kanto=national<=151?national:null,shiny=!!options.shiny,gender=options.gender||(d.genderType==='female'?'Female':'Male');
 const normalSprite=selectedForm?.sprite||(gender==='Female'&&s.femaleSprite?s.femaleSprite:s.sprite);
 const generationShinySprite=national<=251
  ? `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-ii/crystal/shiny/${Number(national)}.png`
  : national<=386
   ? `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-iii/emerald/shiny/${Number(national)}.png`
   : `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/shiny/${Number(national)}.png`;
 const shinyFallback=`https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/shiny/${Number(national)}.png`;
 const mainSpriteMarkup=shiny
  ? `<img id="dex-main-sprite" class="dex-main-shiny-sprite" src="${esc(generationShinySprite)}" data-shiny-fallback="${esc(shinyFallback)}" alt="Shiny ${esc(displayName)}" onerror="if(this.dataset.shinyFallback&&!this.dataset.fallbackTried){this.dataset.fallbackTried='1';this.src=this.dataset.shinyFallback}else{this.remove()}" />`
  : dexSpriteMarkup(normalSprite,displayName,national,'dex-main-sprite-sheet');
 const statLabels=[['hp','HP'],['attack','Attack'],['defense','Defense'],['specialAttack','Sp. Atk'],['specialDefense','Sp. Def'],['speed','Speed']];
 const baseStats=s.baseStats||{},statTotal=statLabels.reduce((n,[key])=>n+Number(baseStats[key]||0),0);
 const stats=statLabels.map(([key,label])=>`<div class="dex-stat-row"><span>${label}</span><b>${baseStats[key]??'—'}</b><i><em style="width:${Math.min(100,(Number(baseStats[key]||0)/180)*100)}%"></em></i></div>`).join('');
 const rangeFor=(base,level,nature=1,isHP=false)=>{const calc=(iv,ev)=>{const raw=Math.floor(((2*Number(base||0)+iv+Math.floor(ev/4))*level)/100);return isHP?raw+level+10:Math.floor((raw+5)*nature)};return `${calc(0,0)}–${calc(31,252)}`};
 const maxStatRows=statLabels.map(([key,label])=>{const isHP=key==='hp',b=baseStats[key]||0;return `<tr><th>${label}</th>${[50,100].map(level=>isHP?`<td colspan="3">${rangeFor(b,level,1,true)}</td>`:[0.9,1,1.1].map(n=>`<td>${rangeFor(b,level,n,false)}</td>`).join('')).join('')}</tr>`}).join('');
 const genderBlock=d.genderType==='genderless'?'<div class="dex-gender-toggle"><span class="dex-toggle is-active">Genderless</span></div>':d.genderType==='male'||d.genderType==='female'?`<div class="dex-gender-toggle"><span class="dex-toggle is-active">${d.genderType==='male'?'Male only':'Female only'}</span></div>`:`<div class="dex-gender-toggle"><button type="button" class="dex-toggle ${gender==='Male'?'is-active':''}" data-dex-gender="Male">♂ Male ${d.malePercent??'—'}%</button><button type="button" class="dex-toggle ${gender==='Female'?'is-active':''}" data-dex-gender="Female">♀ Female ${d.femalePercent??'—'}%</button></div><div class="dex-gender-meter"><i style="width:${Number(d.malePercent||0)}%"></i><i style="width:${Number(d.femalePercent||0)}%"></i></div>`;
 const evolutionPaths=evolutionPathsForSpecies(s),evolutionRootsList=[...new Map(evolutionRoots(s).map(root=>[root.dex,root])).values()];
 const branchedFamily=evolutionRootsList.some(root=>evolutionFamilyHasBranches(root));
 const evolutionHTML=branchedFamily?`<div class="dex-evolution-tree dex-evolution-tree-branched">${evolutionRootsList.map(root=>renderEvolutionFamilyNode(root,s,'Base form')).join('')}</div>`:evolutionPaths.length?`<div class="dex-evolution-tree">${evolutionPaths.map((path,pathIndex)=>`<div class="dex-evolution-path" aria-label="Evolution path ${pathIndex+1}">${path.map((entry,index)=>`${index?'<i aria-hidden="true">→</i>':''}${evolutionSpeciesNode(entry.species,entry.species.name,entry.species.dex===s.dex?'CURRENT SPECIES':'EVOLUTION',entry.method,entry.species.dex===s.dex)}`).join('')}</div>`).join('')}</div>`:'<p class="dex-muted">No evolution family is listed in the National Pokédex data.</p>';
 const held=d.heldItems||{};const heldText=[held.common&&`Common: ${formatItem(held.common)}`,held.rare&&`Rare: ${formatItem(held.rare)}`].filter(Boolean).join(' · ')||'No wild-held item listed';
 const locations=d.locations||[];
 const facts=[['Height',d.heightM!=null?`${d.heightM.toFixed(1)} m`:'—'],['Weight',d.weightKg!=null?`${d.weightKg.toFixed(1)} kg`:'—'],['Capture rate',s.catchRate??'—'],['Base EXP',s.expYield??'—'],['Base friendship',d.friendship??s.friendship??'—'],['Egg cycles',d.eggCycles??'—'],['Egg steps',d.eggSteps?.toLocaleString?.()??'—'],['Growth rate',d.growthRate||s.growthRate||'—'],['Egg groups',(d.eggGroups||[]).join(' / ')||'Undiscovered'],['Body color',d.bodyColor||'—'],['EV yield',Object.entries(d.evYield||{}).map(([key,value])=>`${key} +${value}`).join(', ')||'—'],['Wild held items',heldText]].map(([k,v])=>`<div class="dex-fact"><small>${esc(k)}</small><b>${esc(v)}</b></div>`).join('');
 const abilities=(s.abilities||[]).map(a=>`<span class="dex-ability-chip">${esc(a)}</span>`).join('')||'<span class="dex-muted">No ability data</span>';
 const forms=(s.forms||[]).filter(form=>form.sprite);
 const formsHTML=forms.length?`<div class="dex-subhead">Alternate forms &amp; Mega Evolutions</div><div class="dex-form-grid">${forms.map(form=>{const total=Object.values(form.baseStats||{}).reduce((sum,value)=>sum+Number(value||0),0),kind=form.isMega?'MEGA EVOLUTION':form.isPrimal?'PRIMAL REVERSION':form.isRegional?'REGIONAL FORM':'ALTERNATE FORM';return `<article class="dex-form-card">${pokemonSpriteMarkup(form.sprite,form.name,'dex-form-sprite')}<div><small>${kind}</small><b>${esc(form.name)}</b><span>${(form.types||[]).map(type=>dexTypeLabel(type,'micro')).join(' ')}</span><em>Base stat total · ${total||'—'}</em></div></article>`;}).join('')}</div>`:'';

 const ownerHTML=owners.length?owners.map(n=>`<div class="dex-owner"><span class="mini-portrait">${esc(initials(n.name))}</span><div><b>${esc(n.name)}</b><small>${esc(n.occupation)} · ${esc(n.home)}</small></div></div>`).join(''):'<p class="dex-muted">No current residents or trainers are carrying this species.</p>';
 const jumpNav=`<nav class="dex-section-nav" role="tablist" aria-label="Pokédex sections"><button type="button" role="tab" aria-selected="true" class="is-active" data-dex-jump="overview">Overview</button><button type="button" role="tab" aria-selected="false" data-dex-jump="stats">Stats</button><button type="button" role="tab" aria-selected="false" data-dex-jump="evolution">Evolution</button><button type="button" role="tab" aria-selected="false" data-dex-jump="matchups">Type matchups</button><button type="button" role="tab" aria-selected="false" data-dex-jump="locations">Locations</button><button type="button" role="tab" aria-selected="false" data-dex-jump="people">People</button><button type="button" role="tab" aria-selected="false" data-dex-jump="moves">Moves</button></nav>`;
 const html=`<div class="dex-entry">
  <section class="dex-hero-card">
   <div class="dex-art-frame" style="--dex-art-bg:${typePalette[s.dex%typePalette.length]}">${mainSpriteMarkup}</div>
   <div class="dex-hero-info"><div class="dex-numberline"><span>National No. <b>${dexNum(national)}</b></span>${kanto?`<span>Kanto No. <b>${dexNum(kanto)}</b></span>`:''}<span>HeartGold Generations</span></div>
    <h2>${esc(displayName)}</h2><p>${esc(d.category||'Pokémon')}</p>
    <div class="dex-type-chips">${displayTypes.map(t=>dexTypeLabel(t)).join('')}</div>
    <div class="dex-appearance-controls"><div><small>APPEARANCE</small><div class="dex-gender-toggle"><button type="button" class="dex-toggle ${!shiny?'is-active':''}" data-dex-shiny="0">Normal</button><button type="button" class="dex-toggle ${shiny?'is-active':''}" data-dex-shiny="1">✦ Shiny</button></div></div><div><small>GENDER</small>${genderBlock}</div></div>
    <p class="dex-sprite-note">Species and form sprites use the bundled HeartGold Generations decompilation with automatic recovery for missing images. Gen I and II species use their first shiny-era Crystal artwork where available; Gen III species use Emerald shiny artwork.</p>
   </div>
  </section>
  ${jumpNav}
  <div class="dex-main-grid">
   <section class="dex-panel" data-dex-section="overview"><header><h3>Pokédex data</h3><span>SPECIES PROFILE</span></header><p class="dex-description">${esc(d.description||'No Pokédex description is available.')}</p><div class="dex-facts-grid">${facts}</div><div class="dex-subhead">Abilities</div><div class="dex-ability-list">${abilities}</div>${formsHTML}</section>
   <section class="dex-panel" data-dex-section="stats" hidden><header><h3>Base stats</h3><span>TOTAL ${statTotal}</span></header><div class="dex-stats">${stats}</div><details class="dex-maxstats-group"><summary>Maximum stat ranges · Levels 50 &amp; 100</summary><div class="dex-table-wrap"><table class="dex-move-table dex-maxstats-table"><thead><tr><th rowspan="2">Stat</th><th colspan="3">Level 50</th><th colspan="3">Level 100</th></tr><tr><th>Hindering</th><th>Neutral</th><th>Beneficial</th><th>Hindering</th><th>Neutral</th><th>Beneficial</th></tr></thead><tbody>${maxStatRows}</tbody></table></div><p class="dex-muted">Ranges use Generation III stat formulas, minimum 0 IV / 0 EV to maximum 31 IV / 252 EV. HP is unaffected by nature.</p></details><div class="dex-subhead">Effort values earned</div><div class="dex-ev-list">${Object.entries(d.evYield||{}).map(([key,value])=>`<span>${esc(key)} <b>+${value}</b></span>`).join('')||'<span>None</span>'}</div></section>
   <section class="dex-panel" data-dex-section="evolution" hidden><header><h3>Evolution</h3><span>NATIONAL DEX</span></header>${evolutionHTML}</section>
   <section class="dex-panel" data-dex-section="matchups" hidden><header><h3>Type matchups</h3><span>GENERATION III</span></header>${dexEffectiveness(d)}</section>
   <section class="dex-panel" data-dex-section="locations" hidden><header><h3>Locations</h3><span>WILD ENCOUNTERS</span></header>${locations.length?`<div class="dex-location-list">${locations.map(x=>`<span>${esc(x)}</span>`).join('')}</div>`:'<p class="dex-muted">No wild encounter location is listed for this species in FireRed data (it may be a gift, starter, evolution, trade, or event Pokémon).</p>'}</section>
   <section class="dex-panel" data-dex-section="people" hidden><header><h3>Known in this living world</h3><span>${owners.length} TRAINERS / RESIDENTS</span></header><div class="dex-owner-list">${ownerHTML}</div></section>
  </div>
  <section class="dex-panel dex-moves-panel" data-dex-section="moves" hidden><header><h3>Move learnsets</h3><span>AVAILABLE SOURCE DATA</span></header><p class="dex-muted">Detailed FireRed move tables are available for the original Kanto species. The expanded National Pokédex includes species, stats, types, abilities, evolutions and bundled forms; later-generation move learnsets are not part of this extracted browser dataset.</p>
   <div id="dex-move-inspector" class="dex-move-inspector" hidden></div>
   ${dexMoveTable('Level-up moves',d.levelUpMoves||[],'level')}
   ${dexMoveTable('TM / HM moves',d.tmhmMoves||[],'machine')}
   ${dexMoveTable('Move tutor moves',d.tutorMoves||[],'tutor')}
   ${dexMoveTable('Egg moves',d.eggMoves||[],'egg')}
  </section>
 </div>`;
 openModal(`Pokédex · ${esc(displayName)} · #${dexNum(national)}`,html,`<button type="button" class="btn btn-light" data-close-modal>Close entry</button><button type="button" class="btn btn-dark" data-add-species="${s.dex}">Give to selected resident</button>`,'dex-modal');
 const modal=document.querySelector('.dex-modal');if(modal){modal.dataset.dex=String(s.dex);modal.dataset.dexShiny=shiny?'1':'0';modal.dataset.dexGender=gender;modal.dataset.dexForm=selectedForm?.identifier||'';}
}
function openOllamaSettings(){openModal('Local intelligence · Ollama',`<p style="font-size:11px;color:#7f897e;line-height:1.6;margin-top:0">Give residents optional local conversations and reflective memories. The simulator connects to Ollama on this computer; their profile and saved memories stay in this browser.</p><div class="form-group"><label>Local model</label><select id="ollama-model" class="form-control"><option value="">${ollamaModels.length?'Choose a model…':'No models found'}</option>${ollamaModels.map(m=>`<option value="${esc(m)}" ${state.aiModel===m?'selected':''}>${esc(m)}</option>`).join('')}</select></div><div class="ollama-box"><div class="ollama-status"><i class="${ollamaModels.length?'ok':''}"></i>${ollamaModels.length?`${ollamaModels.length} local model${ollamaModels.length===1?'':'s'} available`:'Could not reach localhost:11434'}</div><button type="button" class="btn btn-light btn-sm" data-modal-action="refresh-ollama" style="margin-top:11px">Check again</button></div><div class="modal-section"><h3>How this works</h3><p style="font-size:10px;color:#849084;line-height:1.6;margin:0">Enable a resident in their profile, then open <b>Ask</b> to start a conversation. Their personality and recent memories shape each reply. Nothing is sent to a cloud service.</p></div>` ,`<button class="btn btn-light" data-close-modal>Close</button><button class="btn btn-dark" data-save-ollama>Save settings</button>`)}
function openWorldSettings(){openModal('World settings',`<div class="form-group"><label>World name</label><input id="world-name" class="form-control" value="${esc(state.worldName)}" /></div><div class="form-group"><label>Starting simulation day</label><input id="world-day" class="form-control" type="number" min="1" value="${state.day}" /></div><div class="ollama-box"><div class="ollama-status"><i class="${emulator.connected?'ok':''}"></i>${emulator.connected?`Live mGBA signal · ${esc(emulator.title||'Game Boy Advance')}`:'mGBA Lua link is optional. See README for setup.'}</div><p style="font-size:10px;color:#879184;line-height:1.5;margin:9px 0 0">The life simulation runs independently at real time. When connected, the game link reports the active ROM and frame count.</p></div>`,`<button class="btn btn-light" data-close-modal>Cancel</button><button class="btn btn-dark" data-save-world>Save changes</button>`)}

function parseHeldItemLines(text){
 const map=new Map();
 for(const line of String(text||'').split(/\r?\n/)){const at=line.indexOf(':');if(at<0)continue;const species=line.slice(0,at).trim().toLowerCase(),item=line.slice(at+1).trim();if(species)map.set(species,/^(none|no item|)$/i.test(item)?'':item);}
 return map;
}
function parsePcPokemonInput(text,ownerId,previous=[]){
 return String(text||'').split(/[\n,]/).map(x=>x.trim()).filter(Boolean).slice(0,100).map((entry,index)=>{
  const match=entry.match(/^(.*?)(?:\s+lv\.?\s*(\d+))?$/i),species=String(match?.[1]||entry).trim(),level=Math.max(1,Math.min(100,Number(match?.[2])||5));
  const old=previous.find(p=>speciesKey(p.species||p.name)===speciesKey(species));
  return old?{...old,species,level}:{...makeSimulatedPokemonData(`${ownerId}-pc`,species,index,level),species,level,heldItem:'',moves:defaultMovesForSpecies(species,level)};
 });
}
async function handleModalSubmit(e){
 e.preventDefault();
 const form=e.target;
 if(form.id==='legendary-profile-form'){
  const fd=new FormData(form),record=legendaryRecordForDex(form.dataset.dex);if(!record)return;
  const status=String(fd.get('status')||'Not caught'),caughtByTrainer=String(fd.get('caughtByTrainer')||'').trim();
  if(status==='Captured'&&!caughtByTrainer){toast('Enter the trainer who caught '+record.name+' before saving a Captured record.');return}
  const mapChoice=String(fd.get('locationMapChoice')||''),[mapGame,mapId]=mapChoice.split('|');
  record.status=status;record.caughtByTrainer=['Captured','Released'].includes(status)?caughtByTrainer:'';
  record.locationMapGame=mapId?mapGame:'';record.locationMapId=mapId||'';
  if(mapId)record.location=legendaryMapChoiceLabel(mapChoice);
  record.sightings=clamp(fd.get('sightings'),0,9999);record.lastSeen=String(fd.get('lastSeen')||'').trim();record.notes=String(fd.get('notes')||'').trim();record.thoughts=String(fd.get('thoughts')||'').trim();
  const profile=record.pokemonProfile||legendaryPokemonProfile(record,legendarySpeciesForDex(record.dex));
  profile.level=clamp(fd.get('level'),1,100);profile.nature=String(fd.get('nature')||'Unknown');profile.heldItem=String(fd.get('heldItem')||'').trim();profile.ability=String(fd.get('ability')||'').trim();profile.gender=String(fd.get('gender')||'Unknown');
  profile.moves=[1,2,3,4].map(index=>String(fd.get('move'+index)||'').trim()).filter(Boolean).slice(0,4);
  const computed=calculateGen3Stats(legendarySpeciesForDex(record.dex),profile.level,profile);
  profile.currentHp=clamp(fd.get('currentHp'),0,computed.hp);
  record.pokemonProfile=profile;
  const name=record.name;closeModal();persist();render();toast(name+' field record saved.');return;
 }
 if(form.id==='learn-pokemon-move-form'){
  const fd=new FormData(form),npc=state.npcs.find(person=>String(person.id)===String(form.dataset.personId)),index=Number(form.dataset.pokemonIndex),selected=String(fd.get('move')||'').trim();
  if(!npc||!selected)return;
  const pokemonName=npc.team?.[index]||npc.source?.trainerParty?.[index]?.species||'Pokémon',level=Number(npc.teamLevels?.[index]||npc.source?.trainerParty?.[index]?.level||5),sourceMoves=npc.teamMoves?.[index]?.length?npc.teamMoves[index]:(npc.source?.trainerParty?.[index]?.moves||defaultMovesForSpecies(pokemonName,level)),moves=sourceMoves.map(move=>typeof move==='string'?move:move?.name||'').filter(Boolean).slice(0,4);
  if(moves.some(move=>speciesKey(move)===speciesKey(selected))){toast(pokemonName+' already knows '+selected+'.');return}
  let forgotten='';
  if(moves.length>=4){
   const forgetIndex=Number(fd.get('forgetIndex'));
   if(!Number.isInteger(forgetIndex)||forgetIndex<0||forgetIndex>=moves.length){toast('Choose a move to forget before learning another.');return}
   forgotten=moves[forgetIndex];moves[forgetIndex]=selected;
  }else moves.push(selected);
  npc.teamMoves=(npc.team||[]).map((name,moveIndex)=>{
   const current=moveIndex===index?moves:(npc.teamMoves?.[moveIndex]?.length?npc.teamMoves[moveIndex]:(npc.source?.trainerParty?.[moveIndex]?.moves||defaultMovesForSpecies(name,npc.teamLevels?.[moveIndex]||5)));
   return current.map(move=>typeof move==='string'?move:move?.name||'').filter(Boolean).slice(0,4);
  });
  npc.teamUserEdited=true;npc.teamSource='Updated Pokémon party';npc.teamNote=forgotten?'A move was learned by replacing '+forgotten+'.':'A new move was learned.';
  npc.teamPokemon=npc.teamPokemon||[];
  const record=npc.teamPokemon[index]||makeSimulatedPokemonData(npc.id,pokemonName,index,level),moveData=pokemonMoveRecord(speciesFor(pokemonName),selected),movePp={...(record.movePp||{})};
  if(moveData?.pp!=null)movePp[selected]=Number(moveData.pp);
  npc.teamPokemon[index]={...record,species:pokemonName,level,movePp};
  const message=forgotten?pokemonName+' forgot '+forgotten+' and learned '+selected+'.':pokemonName+' learned '+selected+'.';
  closeModal();persist();openPersonProfile(npc.id);toast(message);return;
 }
 if(form.id==='new-person-form'){const fd=new FormData(form),home=String(fd.get('home')),name=String(fd.get('name')||'New resident').trim(),requestedTeam=listField(fd.get('team')),team=requestedTeam.slice(0,6),personId=`user-${Date.now()}`,person={id:personId,trainerId:profileTrainerId(personId),money:2500,pcPokemon:[],name,age:clamp(fd.get('age'),1,120),occupation:String(fd.get('occupation')||'Resident').trim(),home,workLocation:home,currentLocation:home,family:String(fd.get('family')||'Independent').trim(),familyRole:'relative',currentMap:TOWN_MAPS[home]?.mapId||'PalletTown',mapPosition:null,traits:listField(fd.get('traits')),personality:'Curious',isTrainer:team.length>0||/trainer|gym|elite|leader/i.test(String(fd.get('occupation'))),team,teamLevels:team.map(()=>5),teamMoves:team.map(name=>defaultMovesForSpecies(name,5)),teamUserEdited:team.length>0,teamSource:team.length?'User-created party':'',badges:listField(fd.get('badges')).map(resolveBadgeSelection).filter(Boolean),items:listField(fd.get('items')),stats:{energy:75,mood:72,social:55,skill:40},memories:[`Arrived in ${home} on Day ${state.day}.`],ai:false};person.pcPokemon=parsePcPokemonInput(requestedTeam.slice(6).join(', '),personId,[]);person.teamPokemon=teamPokemonDataFor(person,person.team,person.teamLevels,[],false);state.npcs.unshift(person);state.selectedId=person.id;closeModal();navigate('people');persist();toast(`${person.name} joined the world.`)}if(form.id==='edit-form'){const fd=new FormData(form),n=state.npcs.find(x=>x.id===form.dataset.personId);if(!n)return;n.name=String(fd.get('name')||n.name).trim();n.age=clamp(fd.get('age'),1,120);n.occupation=String(fd.get('occupation')||'Resident').trim();n.money=Math.max(0,Math.floor(Number(fd.get('money'))||0));n.trainerId=n.trainerId||profileTrainerId(n.id);n.pcPokemon=parsePcPokemonInput(fd.get('pcPokemon'),n.id,n.pcPokemon||[]);n.home=fd.get('home');n.workLocation=n.home;n.currentLocation=n.home;if(!n.source?.map){n.currentMap=TOWN_MAPS[n.home]?.mapId||n.currentMap;n.mapPosition=null}n.family=String(fd.get('family')||'Independent').trim();n.familyRole=String(fd.get('familyRole')||'relative').trim();n.traits=listField(fd.get('traits'));n.personality=n.traits[0]||'Curious';const previousTeam=n.team||[],previousLevels=n.teamLevels||[],previousMoves=n.teamMoves||[],previousPokemon=n.teamPokemon||[],previousFollowerName=npcPokemonNameAt(n,activeNpcFollowerIndex(n)),usedPrevious=new Set();const requestedTeam=listField(fd.get('team'));n.team=requestedTeam.slice(0,6);const pcSpecies=new Set((n.pcPokemon||[]).map(p=>speciesKey(p.species||p.name)));const overflow=requestedTeam.slice(6).filter(name=>{const key=speciesKey(name);if(pcSpecies.has(key))return false;pcSpecies.add(key);return true;});n.pcPokemon=[...(n.pcPokemon||[]),...parsePcPokemonInput(overflow.join(', '),n.id,[])].filter(record=>!n.team.some(name=>speciesKey(name)===speciesKey(record.species||record.name)));n.teamUserEdited=true;n.teamLevels=n.team.map(name=>{const i=previousTeam.findIndex((p,index)=>p.toLowerCase()===name.toLowerCase()&&!usedPrevious.has(index));if(i>=0){usedPrevious.add(i);return previousLevels[i]||5}return 5});n.teamPokemon=n.team.map((name,index)=>{const i=previousTeam.findIndex((p,oldIndex)=>p.toLowerCase()===name.toLowerCase()&&oldIndex===index);const fallback=previousTeam.findIndex((p,oldIndex)=>p.toLowerCase()===name.toLowerCase()&&!usedPrevious.has(oldIndex));const oldIndex=i>=0?i:fallback;if(oldIndex>=0&&previousPokemon[oldIndex])return {...clonePokemonData(previousPokemon[oldIndex]),species:name,level:n.teamLevels[index]};return makeSimulatedPokemonData(n.id,name,index,n.teamLevels[index])});const heldItemRows=parseHeldItemLines(fd.get('teamHeldItems'));n.teamPokemon=n.teamPokemon.map((record,index)=>{const key=String(n.team[index]||'').toLowerCase();return {...record,heldItem:heldItemRows.has(key)?heldItemRows.get(key):(record.heldItem||'')}});const moveRows=new Map(String(fd.get('teamMoves')||'').split(/\r?\n/).map(line=>{const split=line.indexOf(':');if(split<0)return null;const key=line.slice(0,split).trim().toLowerCase(),moves=line.slice(split+1).split(',').map(x=>x.trim()).filter(Boolean).slice(0,4);return key? [key,moves]:null;}).filter(Boolean));n.teamMoves=n.team.map(name=>{const row=moveRows.get(name.toLowerCase());if(row)return [...row];const i=previousTeam.indexOf(name);return i>=0&&previousMoves[i]?.length?[...previousMoves[i]]:defaultMovesForSpecies(name,n.teamLevels[n.team.indexOf(name)]||5)});if(previousFollowerName){const nextFollowerIndex=n.team.findIndex(name=>heartGoldFollowerKey(name)===heartGoldFollowerKey(previousFollowerName));n.followingPokemonIndex=nextFollowerIndex>=0?nextFollowerIndex:null}else if(activeNpcFollowerIndex(n)>=n.team.length)n.followingPokemonIndex=null;n.followerHistory=[];n.followerPosition=null;n.teamSource='User-edited party';n.teamNote='Party edited by the world owner.';n.badges=listField(fd.get('badges')).map(resolveBadgeSelection).filter(Boolean);n.badgesEdited=true;n.items=listField(fd.get('items'));n.isTrainer=n.team.length>0||n.badges.length>0||/trainer|gym|elite|leader/i.test(n.occupation);n.stats.mood=clamp(fd.get('mood'),0,100);n.stats.energy=clamp(fd.get('energy'),0,100);n.ai=fd.get('ai')==='on';state.selectedId=n.id;closeModal();render();persist();toast(`${n.name}'s profile updated.`)}
 if(form.id==='memory-form'){const n=state.npcs.find(x=>x.id===form.dataset.personId);if(n){n.memories.push(formDataText(form,'memory'));n.memories=n.memories.slice(-24);addFeed('✎',`<strong>${esc(n.name)}</strong> added a new memory to their journal.`);closeModal();render();persist();toast('Memory saved to this world.')}}
 if(form.id==='ask-form')await askResident(form);
}
function formDataText(form,key){return new FormData(form).get(key).toString().trim()}
function listField(value){return String(value||'').split(',').map(x=>x.trim()).filter(Boolean)}
function clamp(value,min,max){const n=Number(value);return Number.isFinite(n)?Math.max(min,Math.min(max,n)):min}
function closeModal(){document.querySelector('#modal-root').innerHTML=''}
function addFeed(icon,text){state.feed.unshift({time:state.minute,icon,text});state.feed=state.feed.slice(0,40)}
function toast(message){const item=document.createElement('div');item.className='toast';item.textContent=message;document.querySelector('#toast-root').append(item);setTimeout(()=>item.remove(),3000)}

function startClock(){
 clearInterval(eventTimer);
 eventTimer=setInterval(()=>{
  if(!state?.running)return;
  const before=state.minute;state.minute+=state.speed;
  if(state.minute>=1440){state.day++;state.minute%=1440;addFeed('☼',`<strong>Day ${state.day}</strong> begins across Kanto. The routines start again.`)}
  if(Math.floor(before/5)!==Math.floor(state.minute/5))advanceWorld();
  advanceVisibleNpcMovement();
  renderClock();
  if(Math.floor(before/60)!==Math.floor(state.minute/60)){
   if(!document.querySelector('#modal-root .modal')){
    if(currentView==='overview')render();
    else if(currentView==='town'||currentView==='hoenn'){const journal=root.querySelector('.world-map-inspector-journal');if(journal)journal.innerHTML=renderFeed()}
   }
   queuePersist();
  }
 },1000);
}
function syncWorldMapSimulationControls(){
 const running=!!state.running;
 root.querySelectorAll('[data-action="toggle-run"]').forEach(button=>{
  button.classList.toggle('btn-light',running);button.classList.toggle('btn-lime',!running);
  button.textContent=running?'Ⅱ Pause':'▶ Resume';
 });
 root.querySelectorAll('.world-map-live-label').forEach(label=>{
  label.innerHTML='<i></i>'+(running?'WORLD SIMULATION LIVE':'WORLD PAUSED');
 });
 root.querySelectorAll('[data-action="speed"]').forEach(button=>button.classList.toggle('active',Number(button.dataset.speed)===Number(state.speed)));
}
function npcMapTravelOptions(npc,region){
 const options=[],seen=new Set();
 const add=(mapId,label)=>{
  mapId=String(mapId||'').replace(/^MAP_/i,'');if(!mapId||seen.has(mapId))return;
  seen.add(mapId);options.push({mapId,label:String(label||mapId)});
 };
 if(region==='hoenn'){
  const places=catalog.emeraldPlaces||[],currentMap=String(npc.currentMap||npc.source?.map||'');
  const isSurface=place=>!!place&&(HOENN_OUTDOOR_MAPS.has(place.id)||!String(place.id).includes('_'));
  const current=resolveHoennPlace(currentMap)||places.find(place=>normalizeHoennMapKey(place.id)===normalizeHoennMapKey(currentMap));
  const outdoor=isSurface(current)?current:places.find(place=>place.district===current?.district&&isSurface(place));
  if(!isSurface(current)){if(outdoor)add(outdoor.id,outdoor.name);return options}
  (current?.connections||[]).forEach(connection=>{
   const target=resolveHoennPlace(connection.targetMap||connection.map);
   if(target&&isSurface(target))add(target.id,target.name);
  });
  if(outdoor){
   places.filter(place=>place.district===outdoor.district&&place.id!==outdoor.id&&!isSurface(place)&&!String(place.id).includes('Cave')&&!String(place.id).includes('Underwater')).forEach(place=>add(place.id,place.name));
  }
  return options;
 }
 const currentMap=String(npc.currentMap||npc.source?.map||''),map=catalog.worldMaps?.[currentMap];
 if(!map)return options;
 if(!travelMapIsOutdoor(map)){
  (map.warps||[]).forEach(warp=>{
   const target=catalog.worldMaps?.[warp.targetMap];
   if(target&&travelMapIsOutdoor(target))add(warp.targetMap,target.displayName||target.name);
  });
  return options;
 }
 (map.connections||[]).forEach(connection=>{
  const target=catalog.worldMaps?.[connection.targetMap];
  if(target&&travelMapIsOutdoor(target))add(connection.targetMap,target.displayName||target.name);
 });
 (map.warps||[]).forEach(warp=>{
  const target=catalog.worldMaps?.[warp.targetMap];
  if(target&&String(target.mapType||'')==='MAP_TYPE_INDOOR')add(warp.targetMap,target.displayName||target.name);
 });
 return options;
}

function refreshHoennOverworldScene(){
 if(currentView!=='hoenn'||!root)return;
 root.querySelectorAll('.hoenn-map-tile[data-world-map-id]').forEach(stage=>{
  const mapId=stage.dataset.worldMapId,width=Number(stage.dataset.mapWidth)||Math.round(parseFloat(stage.style.width)/32)||24,height=Number(stage.dataset.mapHeight)||Math.round(parseFloat(stage.style.height)/32)||18;
  stage.querySelectorAll('.world-overworld-npc:not(.world-overworld-legendary),.world-overworld-follower').forEach(element=>element.remove());
  const residents=state.npcs.filter(n=>(n.currentMap||n.source?.map)===mapId).sort((a,b)=>String(a.id).localeCompare(String(b.id))),occupied=new Set();
  const marks=residents.map(n=>{
   const pos=hoennMapPosition(n,mapId,width,height,occupied);
   return renderSceneFollower(n,pos,mapId)+renderSceneNpc(n,{x:pos.x,y:pos.y},null);
  }).join('');
  stage.insertAdjacentHTML('beforeend',marks);
 });
}

function advanceVisibleNpcMovement(){
 if(!state?.running)return;
 let mapChanged=false;
 state.npcs.forEach(npc=>{
  if(!npc.travelPath?.length)return;
  const result=advanceNpcTravel(npc);if(result.mapChanged)mapChanged=true;
 });
 if(currentView==='town'){
  if(mapChanged)refreshFireRedOverworldScene();
  wanderWorldMapResidents();updateWorldMapSpritePositions();
 }else if(currentView==='hoenn'){
  if(mapChanged)refreshHoennOverworldScene();
  wanderHoennResidents();updateHoennNpcSpritePositions();
 }
 const travelling=state.npcs.filter(n=>n.travelPath?.length).length;
 root?.querySelectorAll('[data-world-map-traveler-count]').forEach(el=>{el.textContent=travelling+' WALKING'});
 if(mapChanged&&currentView==='town')updateWorldMapInspectorPreview(sceneMapName());
 if(state.minute%15===0)queuePersist();
}

function advanceWorld(){
 const busyHour=Math.floor(state.minute/60)>=9&&Math.floor(state.minute/60)<17;
 const visibleMaps=new Set();
 if(currentView==='town')root?.querySelectorAll('.world-map-submap[data-world-map-id]').forEach(el=>visibleMaps.add(el.dataset.worldMapId));
 else if(currentView==='hoenn')root?.querySelectorAll('.hoenn-map-tile[data-world-map-id]').forEach(el=>visibleMaps.add(el.dataset.worldMapId));
 const visibleResidents=visibleMaps.size?state.npcs.filter(n=>visibleMaps.has(n.currentMap||n.source?.map)):[];
 const residentsToMove=visibleResidents.length?visibleResidents:state.npcs;
 const moveCount=Math.min(busyHour?32:18,residentsToMove.length);
 let hourlyEvent=false;
 for(let i=0;i<moveCount;i++){
  const n=residentsToMove[(state.seed+state.day*47+state.minute*13+i*29)%residentsToMove.length];if(!n)continue;
  if(n.travelPath?.length||n.travelGoal||n.travelPlanning||Number(n.travelRetryAt||0)>state.minute)continue;
  const region=n.currentRegion||(n.game==='emerald'?'hoenn':'kanto');
  const options=npcMapTravelOptions(n,region);
  const localOption=options.length?options[hash(n.id+':'+state.day+':'+state.minute+':destination')%options.length]:null;
  let started=false;
  if(localOption&&hash(n.id+':'+state.minute+':walk-trip')%3!==0)started=startNpcTravel(n,localOption,region,{forceWalk:true});
  if(!started){
   const pool=region==='hoenn'?HOENN_TOWNS:towns;
   const homeRegion=n.homeRegion||(n.game==='emerald'?'hoenn':'kanto'),workRegion=n.workRegion||homeRegion;
   const localHome=homeRegion===region?n.home:(region==='hoenn'?'Slateport City':'Vermilion City'),localWork=workRegion===region?n.workLocation:localHome;
   let next;
   if(Math.floor(state.minute/60)<6||Math.floor(state.minute/60)>=22)next=localHome||pool[0];
   else if(busyHour&&n.occupation!=='Trainer')next=localWork||localHome||pool[0];
   else if(n.isTrainer&&Math.floor(state.minute/60)>=15)next=choose(pool,hash(n.id+state.minute+state.day));
   else next=choose(pool,hash(n.name+state.minute+n.family));
   if(next&&next!==n.currentLocation&&hash(n.id+state.minute)%4===0)started=startNpcTravel(n,next,region,{forceWalk:true});
  }
  if(started&&hash(n.id+state.minute)%3===0){n.stats.social=Math.min(100,n.stats.social+1);n.stats.energy=Math.max(8,n.stats.energy-1)}
  if(!started&&options.length)n.travelRetryAt=state.minute+20;
 }
 const resident=state.npcs[(state.seed+state.day*31+state.minute*11)%state.npcs.length];
 if(resident&&state.minute%60===0){
  hourlyEvent=true;const activity=actionFor(resident);
  if(resident.stats.energy<18){resident.stats.energy=Math.min(100,resident.stats.energy+15);resident.memories.push(formatClock(state.minute)+' · Took a breather at home.')}
  else{resident.stats.energy=Math.max(5,resident.stats.energy-3);resident.stats.mood=clamp(resident.stats.mood+(hash(resident.id+state.minute)%7)-3,5,100)}
  resident.memories=resident.memories.slice(-24);addFeed(resident.isTrainer?'✳':'♧','<strong>'+esc(resident.name)+'</strong> is '+activity.toLowerCase()+' in '+esc(resident.currentLocation)+'.');
 }
 state.feed=state.feed.slice(0,40);
 if(!document.querySelector('#modal-root .modal')){
  if((currentView==='town'||currentView==='hoenn')&&hourlyEvent){const journal=root.querySelector('.world-map-inspector-journal');if(journal)journal.innerHTML=renderFeed()}
  else if(currentView==='overview'||currentView==='people')render();
 }
 queuePersist();
}
function renderClock(){const mapClock=root.querySelector('#world-map-clock');if(mapClock)mapClock.textContent=`DAY ${String(state.day).padStart(2,'0')} · ${formatClock(state.minute)}`;document.querySelector('#footer-clock').textContent=`DAY ${String(state.day).padStart(2,'0')} · ${formatClock(state.minute)}`;const crumb=document.querySelector('#crumb-current');if(currentView==='overview')crumb.textContent=`DAY ${String(state.day).padStart(2,'0')} · ${formatClock(state.minute).toUpperCase()}`;else if(currentView==='hoenn')crumb.textContent=`${(catalog.emeraldPlaces.find(p=>p.id===state.selectedHoennMap)?.name||'HOENN').toUpperCase()} · OVERWORLD`;else if(currentView==='town')crumb.textContent=`${(catalog.worldMaps?.[sceneMapName()]?.displayName||state.selectedTown).toUpperCase()} · OVERWORLD`}
function persist(){try{localStorage.setItem('pallet-world-v2',JSON.stringify(state))}catch{toast('Browser storage is full. Export your world to keep a backup.')}}
function queuePersist(){clearTimeout(saveTimer);saveTimer=setTimeout(persist,1100)}
function exportWorld(){const blob=new Blob([JSON.stringify(state,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`pallet-world-day-${state.day}.json`;a.click();URL.revokeObjectURL(url);toast('World export saved.')}
function importWorld(e){const file=e.target.files?.[0];if(!file)return;const reader=new FileReader();reader.onload=()=>{try{const data=JSON.parse(String(reader.result));if(!Array.isArray(data.npcs)||!data.npcs.length)throw new Error('This is not a Pallet world export.');const byId=canonicalActorById(catalog);const base=makeWorld(catalog),saved=data.npcs.map(n=>{const hydrated=hydrateSavedNpc(n,byId),game=String(hydrated.game||hydrated.source?.game||'firered').toLowerCase();return {...hydrated,currentRegion:hydrated.currentRegion||(game.includes('emerald')?'hoenn':'kanto'),homeRegion:hydrated.homeRegion||(game.includes('emerald')?'hoenn':'kanto'),workRegion:hydrated.workRegion||(game.includes('emerald')?'hoenn':'kanto'),currentMap:hydrated.currentMap||TOWN_MAPS[hydrated.home]?.mapId||hydrated.source?.map||'',mapPosition:hydrated.mapPosition||null};}),ids=new Set(saved.map(n=>String(n.id))),removed=new Set(data.removedNpcIds||[]),missing=base.npcs.filter(n=>n.source?.region==='Saffron City'&&!ids.has(String(n.id))&&!removed.has(String(n.id)));state={...base,...data,npcs:[...saved,...missing],removedNpcIds:[...removed]};ensureLegendaryRecords();persist();render();toast('World imported.')}catch(err){toast(err.message||'Could not read that world file.')}};reader.readAsText(file);e.target.value=''}

function connectEmulator(){if(!('EventSource'in window))return;try{const es=new EventSource(apiPath('/api/live'));es.addEventListener('emulator',e=>{try{emulator=JSON.parse(e.data);updateEmulator();}catch{}});es.onerror=()=>{if(emulator.lastAt&&Date.now()-emulator.lastAt>5000){emulator.connected=false;updateEmulator()}}}catch{}}
function updateEmulator(){const fresh=emulator.connected&&Date.now()-emulator.lastAt<5000;document.querySelector('#emu-light').classList.toggle('connected',fresh);document.querySelector('#emu-state').textContent=fresh?'FIRERED CONNECTED':'SIMULATION ONLY';document.querySelector('#emu-substate').textContent=fresh?`${emulator.code||'GBA'} · frame ${Number(emulator.frame||0).toLocaleString()}`:'mGBA link not detected';const chip=document.querySelector('#emulator-chip');chip.classList.toggle('emulator-live',fresh);document.querySelector('#emulator-chip-text').textContent=fresh?'ROM LIVE · mGBA':'SIM RUNNING';}

async function checkOllama(notify){try{const r=await fetch(apiPath('/api/ollama/models'));if(!r.ok)throw new Error();const data=await r.json();ollamaModels=(data.models||[]).map(m=>typeof m==='string'?m:m.name).filter(Boolean);if(!state.aiModel&&ollamaModels.length)state.aiModel=ollamaModels[0];if(notify)toast(ollamaModels.length?`${ollamaModels.length} Ollama model(s) available.`:'Ollama is not running or has no models.');const select=document.querySelector('#ollama-model');if(select)select.innerHTML=`<option value="">Choose a model…</option>${ollamaModels.map(m=>`<option value="${esc(m)}" ${state.aiModel===m?'selected':''}>${esc(m)}</option>`).join('')}`;const status=document.querySelector('.ollama-status');if(status){status.innerHTML=`<i class="${ollamaModels.length?'ok':''}"></i>${ollamaModels.length?`${ollamaModels.length} local model${ollamaModels.length===1?'':'s'} available`:'Could not reach localhost:11434'}`;document.querySelectorAll('#modal-root button[type="submit"]').forEach(b=>{if(b.form?.id==='ask-form')b.disabled=!ollamaModels.length})}}catch{ollamaModels=[];if(notify)toast('Could not reach the local Ollama service. Start Ollama and check again.')}}
async function askResident(form){const n=state.npcs.find(x=>x.id===form.dataset.personId);const prompt=formDataText(form,'prompt'),out=document.querySelector('#ai-response');const submit=document.querySelector('#modal-root button[type="submit"][form="ask-form"]');if(!n||!prompt)return;if(!ollamaModels.length){toast('Ollama is not connected.');return}submit.disabled=true;submit.textContent='Thinking…';out.innerHTML='<div class="memory-entry">Listening to the resident…</div>';try{const r=await fetch(apiPath('/api/ollama/chat'),{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({model:state.aiModel||ollamaModels[0],npc:{name:n.name,age:n.age,occupation:n.occupation,home:n.home,traits:n.traits,team:n.team,family:n.family,memories:(n.memories||[]).slice(-8)},prompt})});const data=await r.json();if(!r.ok)throw new Error(data.error||'Ollama did not respond.');const reply=data.reply||'…';out.textContent=reply;n.memories.push(`Conversation · ${prompt} → ${reply.slice(0,220)}`);n.memories=n.memories.slice(-24);addFeed('✳',`<strong>${esc(n.name)}</strong> shared a thought in a conversation.`);persist()}catch(e){out.textContent=e.message;toast(e.message)}finally{submit.disabled=false;submit.textContent='✳ Ask resident'}}

function handleModalSubmitButtons(e){/* reserved */}
document.querySelector('#modal-root').addEventListener('click',e=>{if(e.target.closest('[data-save-ollama]')){const model=document.querySelector('#ollama-model')?.value;if(model)state.aiModel=model;persist();closeModal();toast('Ollama settings saved.')}if(e.target.closest('[data-save-world]')){state.worldName=document.querySelector('#world-name').value.trim()||'Kanto, after the credits';state.day=clamp(document.querySelector('#world-day').value,1,99999);closeModal();persist();render();toast('World settings saved.')}if(e.target.closest('[data-add-species]')){const dex=Number(e.target.closest('[data-add-species]').dataset.addSpecies),s=catalog.species.find(x=>x.dex===dex),n=selectedNPC();if(s&&n){n.team=n.team||[];if(!n.team.includes(s.name)){if(n.team.length<6){n.team.push(s.name);n.teamLevels=n.teamLevels||[];n.teamMoves=n.teamMoves||[];n.teamPokemon=n.teamPokemon||[];n.teamLevels.push(5);n.teamMoves.push(defaultMovesForSpecies(s.name,5));n.teamPokemon.push(makeSimulatedPokemonData(n.id,s.name,n.team.length-1,5));}else{n.pcPokemon=parsePcPokemonInput(s.name,n.id,n.pcPokemon||[]);}}n.teamUserEdited=true;n.teamSource='User-edited party';n.teamNote='Pokémon added from the Pokédex.';n.isTrainer=true;closeModal();render();persist();toast(`${s.name} joined ${n.name}'s party.`)}}});

