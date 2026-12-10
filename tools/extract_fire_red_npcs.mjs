import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const game = path.join(root, 'pret-pokefirered');
const catalog = JSON.parse(fs.readFileSync(path.join(root, 'data/catalog.json'), 'utf8'));
const read = file => fs.readFileSync(path.join(game, file), 'utf8');
const enumText = read('include/constants/event_objects.h');
const ids = new Map([...enumText.matchAll(/^#define OBJ_EVENT_GFX_([A-Z0-9_]+)\s+(\d+)/gm)].map(m => [`OBJ_EVENT_GFX_${m[1]}`, Number(m[2])]));
const pointerText = read('src/data/object_events/object_event_graphics_info_pointers.h');
const pointers = new Map([...pointerText.matchAll(/\[OBJ_EVENT_GFX_([A-Z0-9_]+)\]\s*=\s*&gObjectEventGraphicsInfo_([A-Za-z0-9_]+)/g)].map(m => [`OBJ_EVENT_GFX_${m[1]}`, m[2]]));
const graphicsText = read('src/data/object_events/object_event_graphics_info.h');
const imageByInfo = new Map();
for (const match of graphicsText.matchAll(/const struct ObjectEventGraphicsInfo gObjectEventGraphicsInfo_([A-Za-z0-9_]+)\s*=\s*\{([\s\S]*?)\n\};/g)) {
  const table = match[2].match(/\.images\s*=\s*sPicTable_([A-Za-z0-9_]+)/)?.[1];
  if (table) imageByInfo.set(match[1], table);
}
const opponentIds = new Set([...read('include/constants/opponents.h').matchAll(/^#define (TRAINER_[A-Z0-9_]+)\s+\d+/gm)].map(match => match[1]));
const trainerEntries = new Map();
const trainerSource = read('src/data/trainers.h');
for (const match of trainerSource.matchAll(/^\s*\[(TRAINER_[A-Z0-9_]+)\]\s*=\s*\{([\s\S]*?)\n\s*\},/gm)) {
  const [, id, body] = match;
  if (!opponentIds.has(id)) continue;
  const classId = body.match(/\.trainerClass\s*=\s*(TRAINER_CLASS_[A-Z0-9_]+)/)?.[1] || '';
  const trainerName = body.match(/\.trainerName\s*=\s*_\("([^"]*)"\)/)?.[1] || '';
  const party = body.match(/\.party\s*=\s*[A-Z_]+\((sParty_[A-Za-z0-9_]+)\)/)?.[1] || '';
  trainerEntries.set(id, { id, classId, trainerName, party });
}
const partyByName = new Map();
for (const match of read('src/data/trainer_parties.h').matchAll(/static const struct TrainerMon[A-Za-z0-9_]+\s+(sParty_[A-Za-z0-9_]+)\[\]\s*=\s*\{([\s\S]*?)\n\};/g)) {
  const pokemon = [];
  for (const entry of match[2].matchAll(/\{([\s\S]*?)\}/g)) {
    const species = entry[1].match(/\.species\s*=\s*SPECIES_([A-Z0-9_]+)/)?.[1];
    if (!species) continue;
    pokemon.push({ species, level: Number(entry[1].match(/\.lvl\s*=\s*(\d+)/)?.[1] || 0), heldItem: entry[1].match(/\.heldItem\s*=\s*ITEM_([A-Z0-9_]+)/)?.[1] || '' });
  }
  partyByName.set(match[1], pokemon);
}
const trainerByScript = new Map();
const trainerScriptText = read('data/scripts/trainers.inc');
for (const match of trainerScriptText.matchAll(/^([A-Za-z0-9_]+)::\s*\r?\n([\s\S]*?)(?=^[A-Za-z0-9_]+::|\s*$)/gm)) {
  const trainer = match[2].match(/trainerbattle_[A-Za-z0-9_]+\s+(TRAINER_[A-Z0-9_]+)/)?.[1];
  if (trainer && trainerEntries.has(trainer)) trainerByScript.set(match[1], trainer);
}
const partyNameByConstant = new Map(catalog.species.map(species => [species.name.normalize('NFKD').replace(/[^A-Za-z0-9]/g, '').toUpperCase(), species.name]));
function speciesName(constant) { return partyNameByConstant.get(constant.replace(/_/g, '').toUpperCase()) || title(constant.replace(/_/g, ' ')); }
function speciesByConstant(constant) {
  if (constant === 'NIDORAN_F') return catalog.species.find(species => species.name === 'Nidoran♀');
  if (constant === 'NIDORAN_M') return catalog.species.find(species => species.name === 'Nidoran♂');
  const key = constant.replace(/_/g, '').toUpperCase();
  return catalog.species.find(species => species.name.normalize('NFKD').replace(/[^A-Za-z0-9]/g, '').toUpperCase() === key);
}
const speciesInfoText = read('src/data/pokemon/species_info.h');
let speciesStatsCount = 0;
for (const match of speciesInfoText.matchAll(/^\s*\[SPECIES_([A-Z0-9_]+)\]\s*=\s*\{[ \t]*\r?\n([\s\S]*?)^\s*\},/gm)) {
  const species = speciesByConstant(match[1]);
  if (!species) continue;
  const body = match[2];
  const number = field => Number(body.match(new RegExp(`\\.${field}\\s*=\\s*(\\d+)`))?.[1] || 0);
  const readEnumList = field => [...(body.match(new RegExp(`\\.${field}\\s*=\\s*\\{([^}]+)\\}`))?.[1] || '').matchAll(/[A-Z][A-Z0-9_]*/g)].map(value => value[0].replace(/^(TYPE|ABILITY|EGG_GROUP)_/, '')).filter(value => value !== 'NONE').map(value => title(value.replace(/_/g, ' ')));
  species.types = [...new Set(readEnumList('types'))];
  species.abilities = readEnumList('abilities');
  species.baseStats = { hp: number('baseHP'), attack: number('baseAttack'), defense: number('baseDefense'), speed: number('baseSpeed'), specialAttack: number('baseSpAttack'), specialDefense: number('baseSpDefense') };
  species.catchRate = number('catchRate');
  species.expYield = number('expYield');
  species.friendship = number('friendship');
  species.eggCycles = number('eggCycles');
  species.growthRate = title(body.match(/\.growthRate\s*=\s*GROWTH_([A-Z0-9_]+)/)?.[1]?.replace(/_/g, ' ') || 'Unknown');
  speciesStatsCount++;
}
const spriteDir = path.join(game, 'graphics/object_events/pics/people');
const localAssets = path.join(root, 'assets/sprites/people');
fs.mkdirSync(localAssets, { recursive: true });
for (const name of fs.readdirSync(spriteDir).filter(name => name.endsWith('.png'))) {
  fs.copyFileSync(path.join(spriteDir, name), path.join(localAssets, name));
}

function assetKey(value) {
  return String(value).normalize('NFKD').toLowerCase().replace(/[^a-z0-9]/g, '');
}
const pokemonSource = path.join(game, 'graphics/pokemon');
const pokemonAssets = path.join(root, 'assets/sprites/pokemon');
const pokemonFolders = new Map(fs.readdirSync(pokemonSource, { withFileTypes: true }).filter(entry => entry.isDirectory()).map(entry => [assetKey(entry.name), entry.name]));
fs.mkdirSync(pokemonAssets, { recursive: true });
const pokemonAliases = { 'Nidoran♀': 'nidoran_f', 'Nidoran♂': 'nidoran_m' };
const pokemonForms = { Unown: 'unown/a/front.png', Castform: 'castform/normal/front.png' };
let pokemonSpriteCount = 0;
for (const species of catalog.species) {
  const folder = pokemonAliases[species.name] || pokemonFolders.get(assetKey(species.name));
  const source = pokemonForms[species.name] ? path.join(pokemonSource, pokemonForms[species.name]) : folder && path.join(pokemonSource, folder, 'front.png');
  if (!source || !fs.existsSync(source)) continue;
  const filename = `${String(species.dex).padStart(3, '0')}.png`;
  fs.copyFileSync(source, path.join(pokemonAssets, filename));
  species.sprite = `assets/sprites/pokemon/${filename}`;
  pokemonSpriteCount++;
}

const itemSource = path.join(game, 'graphics/items/icons');
const itemAssets = path.join(root, 'assets/sprites/items');
const itemIcons = new Map(fs.readdirSync(itemSource).filter(name => name.endsWith('.png')).map(name => [assetKey(name.slice(0, -4)), name]));
const itemIconTable = read('src/data/item_icon_table.h');
const iconFileByItem = new Map([...itemIconTable.matchAll(/\[ITEM_([A-Z0-9_]+)\]\s*=\s*\{\s*gItemIcon_([A-Za-z0-9_]+)/g)].map(match => [assetKey(match[1]), itemIcons.get(assetKey(match[2])) || snake(match[2])]));
fs.mkdirSync(itemAssets, { recursive: true });
const itemIconAliases = {
  'BURN HEAL': 'status_heal', 'ICE HEAL': 'status_heal', 'AWAKENING': 'status_heal', 'PARALYZE HEAL': 'status_heal',
  'FULL RESTORE': 'large_potion', 'MAX POTION': 'large_potion', 'HYPER POTION': 'large_potion', 'SUPER POTION': 'large_potion',
  'SUPER REPEL': 'repel', 'MAX REPEL': 'repel', 'GUARD SPEC': 'battle_stat_item', 'DIRE HIT': 'battle_stat_item',
  'X ATTACK': 'battle_stat_item', 'X DEFEND': 'battle_stat_item', 'X SPEED': 'battle_stat_item', 'X ACCURACY': 'battle_stat_item', 'X SPECIAL': 'battle_stat_item',
  'TM01': 'tm_hm', 'TM02': 'tm_hm', 'TM03': 'tm_hm', 'TM04': 'tm_hm', 'TM05': 'tm_hm', 'TM06': 'tm_hm', 'TM07': 'tm_hm', 'TM08': 'tm_hm', 'TM09': 'tm_hm', 'TM10': 'tm_hm',
};
for (const item of catalog.items) {
  const iconName = itemIcons.get(assetKey(item.name)) || iconFileByItem.get(assetKey(item.name)) || itemIconAliases[item.name] || '';
  const source = iconName && path.join(itemSource, iconName.endsWith('.png') ? iconName : `${iconName}.png`);
  if (!source || !fs.existsSync(source)) continue;
  const filename = `${String(item.id).padStart(3, '0')}.png`;
  fs.copyFileSync(source, path.join(itemAssets, filename));
  item.icon = `assets/sprites/items/${filename}`;
}
const regionMapAssets = path.join(root, 'assets/maps');
fs.mkdirSync(regionMapAssets, { recursive: true });
const sourceMapGroups = JSON.parse(read('data/maps/map_groups.json'));
const sourceMapIndices = new Map();
sourceMapGroups.group_order.forEach((groupName, mapGroup) => (sourceMapGroups[groupName] || []).forEach((mapName, mapNum) => sourceMapIndices.set(mapName, { mapGroup, mapNum })));
fs.copyFileSync(path.join(game, 'graphics/region_map/region_map.png'), path.join(root, 'assets/sprites/region-map-tiles.png'));
fs.copyFileSync(path.join(game, 'graphics/trainer_card/badges.png'), path.join(root, 'assets/sprites/badges.png'));
// Region SVGs are drawn through <image>, where browsers block external files, so embed the tile sheet once as a data URI and reuse it with <use>.
const tileSheetDefs = `<defs><image id="rm" width="128" height="160" style="image-rendering:crisp-edges;image-rendering:pixelated" href="data:image/png;base64,${fs.readFileSync(path.join(root, 'assets/sprites/region-map-tiles.png')).toString('base64')}"/></defs>`;
function renderRegionMap(filename, titleText) {
  const bytes = fs.readFileSync(path.join(game, 'graphics/region_map', filename));
  const cells = Array.from({ length: bytes.length / 2 }, (_, i) => bytes.readUInt16LE(i * 2));
  const svg = cells.map((entry, i) => {
    const x = (i % 30) * 8;
    const y = Math.floor(i / 30) * 8;
    const tile = entry & 0x3ff;
    const tileX = (tile % 16) * 8;
    const tileY = Math.floor(tile / 16) * 8;
    const h = Boolean(entry & 0x400);
    const v = Boolean(entry & 0x800);
    const transform = h || v ? ` transform="translate(${h ? x * 2 + 8 : 0} ${v ? y * 2 + 8 : 0}) scale(${h ? -1 : 1} ${v ? -1 : 1})"` : '';
    return `<svg x="${x}" y="${y}" width="8" height="8" viewBox="${tileX} ${tileY} 8 8" preserveAspectRatio="none"${transform}><use href="#rm"/></svg>`;
  }).join('');
  const out = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="240" height="160" viewBox="0 0 240 160" shape-rendering="crispEdges" aria-label="${titleText} FireRed regional map">${tileSheetDefs}<rect width="240" height="160" fill="#8ecbd2"/>${svg}</svg>\n`;
  fs.writeFileSync(path.join(regionMapAssets, filename.replace('.bin', '.svg')), out);
}
const regionMapFiles = [['kanto.bin', 'Kanto'], ['sevii_123.bin', 'Sevii Islands 1–3'], ['sevii_45.bin', 'Sevii Islands 4–5'], ['sevii_67.bin', 'Sevii Islands 6–7']];
for (const [filename, titleText] of regionMapFiles) renderRegionMap(filename, titleText);
const sectionPoints = {};
for (const [region, layoutName] of [['kanto', 'region_map_layout_kanto.h'], ['sevii123', 'region_map_layout_sevii_123.h'], ['sevii45', 'region_map_layout_sevii_45.h'], ['sevii67', 'region_map_layout_sevii_67.h']]) {
  const sectionLayout = read(`src/data/region_map/${layoutName}`).split('[LAYER_DUNGEON]')[0].split('[LAYER_MAP]')[1] || '';
  let sectionRow = 0;
  for (const rowMatch of sectionLayout.matchAll(/\{([^{}]+)\}/g)) {
    const sections = [...rowMatch[1].matchAll(/MAPSEC_([A-Z0-9_]+)/g)].map(match => match[1]);
    if (!sections.length) continue;
    sections.forEach((section, x) => {
      if (section === 'NONE') return;
      (sectionPoints[section] ||= []).push({ x, y: sectionRow, region });
    });
    sectionRow++;
  }
}
catalog.mapSections = Object.fromEntries(Object.entries(sectionPoints).map(([section, points]) => {
  const region = points[0].region;
  const local = points.filter(point => point.region === region);
  return [section, { region, x: local.reduce((sum, p) => sum + p.x + 0.5, 0) / local.length, y: local.reduce((sum, p) => sum + p.y + 0.5, 0) / local.length }];
}));
for (const place of catalog.places) {
  const mapFile = path.join(game, place.sourcePath, 'map.json');
  if (fs.existsSync(mapFile)) place.mapSection = JSON.parse(fs.readFileSync(mapFile, 'utf8')).region_map_section || '';
  const mapIndex = sourceMapIndices.get(place.id);
  place.mapGroup = mapIndex?.mapGroup ?? -1;
  place.mapNum = mapIndex?.mapNum ?? -1;
}

function snake(value) {
  return value.replace(/([a-z0-9])([A-Z])/g, '$1_$2').replace(/([A-Z])([A-Z][a-z])/g, '$1_$2').replace(/([A-Za-z])(\d)/g, '$1_$2').toLowerCase();
}
function title(value) {
  return value.toLowerCase().replace(/\b[a-z]/g, letter => letter.toUpperCase()).replace(/\bSs\b/g, 'S.S.');
}
function hash(value) {
  let h = 2166136261;
  for (const c of value) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}
function mapTitle(value) { return title(value.replace(/_/g, ' ')); }
function regionTitle(value, fallback) {
  const name = String(value || '').replace(/^MAPSEC_/, '').replace(/_/g, ' ');
  return name ? title(name).replace(/\bRoute (\d+)\b/g, 'Route $1') : fallback;
}
const namedSprites = {
  PROF_OAK: 'Professor Oak', BLUE: 'Blue', BILL: 'Bill', LANCE: 'Lance', AGATHA: 'Agatha',
  DAISY: 'Daisy Oak', LORELEI: 'Lorelei', MR_FUJI: 'Mr. Fuji', BRUNO: 'Bruno', BROCK: 'Brock',
  MISTY: 'Misty', LT_SURGE: 'Lt. Surge', ERIKA: 'Erika', KOGA: 'Koga', SABRINA: 'Sabrina',
  BLAINE: 'Blaine', GIOVANNI: 'Giovanni', MOM: 'Mom', CELIO: 'Celio', TEACHY_TV_HOST: 'Teachy TV Host',
};
const jobs = {
  LITTLE_BOY: 'Student', LITTLE_GIRL: 'Student', YOUNGSTER: 'Trainer', BOY: 'Resident', BUG_CATCHER: 'Bug Catcher',
  SITTING_BOY: 'Resident', LASS: 'Trainer', WOMAN_1: 'Resident', CRUSH_GIRL: 'Trainer', MAN: 'Resident', ROCKER: 'Musician',
  FAT_MAN: 'Shopper', WOMAN_2: 'Resident', BEAUTY: 'Trainer', BALDING_MAN: 'Resident', WOMAN_3: 'Resident', OLD_MAN_1: 'Retiree',
  OLD_MAN_2: 'Retiree', OLD_MAN_LYING_DOWN: 'Retiree', OLD_WOMAN: 'Retiree', TUBER_M_WATER: 'Swimmer', TUBER_F: 'Swimmer',
  TUBER_M_LAND: 'Trainer', CAMPER: 'Trainer', PICNICKER: 'Trainer', COOLTRAINER_M: 'Cooltrainer', COOLTRAINER_F: 'Cooltrainer',
  SWIMMER_M_WATER: 'Swimmer', SWIMMER_F_WATER: 'Swimmer', SWIMMER_M_LAND: 'Swimmer', SWIMMER_F_LAND: 'Swimmer',
  WORKER_M: 'Worker', WORKER_F: 'Worker', ROCKET_M: 'Team Rocket', ROCKET_F: 'Team Rocket', GBA_KID: 'Game Boy fan',
  POKE_MANIAC: 'Poké Maniac', BIKER: 'Biker', BLACK_BELT: 'Black Belt', SCIENTIST: 'Scientist', HIKER: 'Hiker', FISHER: 'Fisher',
  CHANNELER: 'Channeler', CHEF: 'Chef', POLICEMAN: 'Police Officer', GENTLEMAN: 'Gentleman', SAILOR: 'Sailor', CAPTAIN: 'Captain',
  NURSE: 'Pokémon Center Nurse', CABLE_CLUB_RECEPTIONIST: 'Receptionist', UNION_ROOM_RECEPTIONIST: 'Receptionist',
  UNUSED_MALE_RECEPTIONIST: 'Receptionist', CLERK: 'Shop Clerk', MG_DELIVERYMAN: 'Delivery Worker', TRAINER_TOWER_DUDE: 'Trainer Tower Guide',
  PROF_OAK: 'Pokémon Professor', BLUE: 'Rival Trainer', BILL: 'Pokémon Researcher', LANCE: 'Elite Four Trainer', AGATHA: 'Elite Four Trainer',
  DAISY: 'Town Gardener', LORELEI: 'Elite Four Trainer', MR_FUJI: 'Caretaker', BRUNO: 'Elite Four Trainer', BROCK: 'Gym Leader',
  MISTY: 'Gym Leader', LT_SURGE: 'Gym Leader', ERIKA: 'Gym Leader', KOGA: 'Gym Leader', SABRINA: 'Gym Leader', BLAINE: 'Gym Leader',
  GIOVANNI: 'Gym Leader', MOM: 'Homekeeper', CELIO: 'Engineer', TEACHY_TV_HOST: 'TV Host', GYM_GUY: 'Gym Guide',
};
const traitPool = ['Patient','Curious','Competitive','Gentle','Restless','Loyal','Practical','Optimistic','Stubborn','Observant','Bold','Reserved','Generous','Proud','Playful','Methodical','Protective','Witty','Independent','Helpful'];
const badgeNames = ['Boulder','Cascade','Thunder','Rainbow','Soul','Marsh','Volcano','Earth'];
const mapsRoot = path.join(game, 'data/maps');
const actors = [];
for (const folder of fs.readdirSync(mapsRoot, { withFileTypes: true }).filter(entry => entry.isDirectory()).map(entry => entry.name).sort()) {
  const file = path.join(mapsRoot, folder, 'map.json');
  if (!fs.existsSync(file)) continue;
  const map = JSON.parse(fs.readFileSync(file, 'utf8'));
  const location = regionTitle(map.region_map_section, mapTitle(map.name || folder));
  const localNames = new Map();
  for (const [eventIndex, event] of (map.object_events || []).entries()) {
    const gfx = event.graphics_id || '';
    const gfxIndex = ids.get(gfx);
    if (gfxIndex === undefined || gfxIndex < 16 || gfxIndex > 91) continue;
    const suffix = gfx.replace('OBJ_EVENT_GFX_', '');
    const info = pointers.get(gfx);
    const picTable = info && imageByInfo.get(info);
    const candidates = [picTable && `${snake(picTable)}.png`, `${snake(suffix)}.png`].filter(Boolean);
    const avatarFile = candidates.find(candidate => fs.existsSync(path.join(localAssets, candidate)));
    const scriptName = String(event.script || '').replace(/^0x0$/, '');
    const scriptSuffix = scriptName.includes('_EventScript_') ? scriptName.split('_EventScript_').at(-1) : '';
    let sourceLabel = scriptSuffix || event.local_id || suffix;
    sourceLabel = sourceLabel.replace(/^LOCALID_/, '').replace(new RegExp(`^${folder.toUpperCase()}_`), '');
    let name = namedSprites[suffix] || title(sourceLabel.replace(/_/g, ' '));
    if (!namedSprites[suffix] && name === title(suffix.replace(/_/g, ' '))) name = title(suffix.replace(/_/g, ' '));
    if (!namedSprites[suffix] && name && !name.includes('·') && !name.includes('—')) name = `${name} · ${location}`;
    const occurrence = localNames.get(name) || 0;
    localNames.set(name, occurrence + 1);
    if (occurrence) name = `${name} ${occurrence + 1}`;
    const id = `${map.id || folder}:${event.local_id || event.script || `${gfx}-${event.x}-${event.y}`}`;
    const seed = hash(id);
    const trainerId = trainerByScript.get(scriptName);
    const gameTrainer = trainerId && trainerEntries.get(trainerId);
    const sourceParty = gameTrainer?.party ? (partyByName.get(gameTrainer.party) || []) : [];
    const isTrainer = Boolean(trainerId || (event.trainer_type && event.trainer_type !== 'TRAINER_TYPE_NONE'));
    if (gameTrainer?.trainerName) name = title(gameTrainer.trainerName);
    const traitA = traitPool[seed % traitPool.length];
    let traitB = traitPool[(seed >>> 7) % traitPool.length];
    if (traitA === traitB) traitB = traitPool[(seed + 5) % traitPool.length];
    const town = catalog.places.find(place => place.id === map.id)?.name || location;
    const startMood = 50 + (seed % 46);
    actors.push({
      id, name, age: 18 + (seed % 46), occupation: isTrainer ? (gameTrainer?.classId ? title(gameTrainer.classId.replace(/^TRAINER_CLASS_/, '').replace(/_/g, ' ')) : (jobs[suffix] || 'Pokémon Trainer')) : (jobs[suffix] || `Resident · ${title(suffix.replace(/_/g, ' '))}`),
      home: town, workLocation: town, currentLocation: town, family: namedSprites[suffix] === 'Professor Oak' || namedSprites[suffix] === 'Daisy Oak' || namedSprites[suffix] === 'Blue' ? 'Oak family' : 'Unassigned',
      familyRole: namedSprites[suffix] === 'Professor Oak' ? 'grandparent' : namedSprites[suffix] === 'Daisy Oak' ? 'grandchild' : namedSprites[suffix] === 'Blue' ? 'grandchild' : 'unassigned',
      traits: [traitA, traitB], personality: traitA, isTrainer: Boolean(isTrainer), team: sourceParty.map(mon => speciesName(mon.species)), teamLevels: sourceParty.map(mon => mon.level), badges: [], items: [],
      stats: { energy: 55 + (seed % 41), mood: startMood, social: 35 + ((seed >>> 11) % 61), skill: 25 + ((seed >>> 18) % 71) },
      memories: [`Seen in ${mapTitle(map.name || folder)} when this FireRed world was created.`], ai: false,
      avatar: avatarFile ? `assets/sprites/people/${avatarFile}` : '',
      source: { game: 'FireRed', map: map.name || folder, mapId: map.id || '', mapGroup: sourceMapIndices.get(folder)?.mapGroup ?? -1,
        mapNum: sourceMapIndices.get(folder)?.mapNum ?? -1, region: location, localId: event.local_id || '', localIdIndex: eventIndex + 1, graphicsId: gfx,
        x: event.x, y: event.y, elevation: event.elevation, movementType: event.movement_type || '', movementRangeX: event.movement_range_x || 0,
        movementRangeY: event.movement_range_y || 0, trainerType: event.trainer_type || '', trainerSightOrBerryTreeId: event.trainer_sight_or_berry_tree_id || '',
        script: scriptName, flag: event.flag || '', trainerId: trainerId || '', trainerParty: sourceParty, spriteSheet: avatarFile ? `pret-pokefirered/graphics/object_events/pics/people/${avatarFile}` : '' },
      sourceCharacter: namedSprites[suffix] || '',
    });
  }
}
actors.sort((a, b) => a.home.localeCompare(b.home) || a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
const payload = { source: { repository: 'pret/pokefirered', revision: 'local checkout', note: 'One record per human object-event placement in the FireRed source map JSON. Personality, age, family, wellbeing, and memories are simulation fields; location, sprite, coordinates, movement, event script, and trainer type are source fields.' }, count: actors.length, badges: badgeNames, actors };
fs.writeFileSync(path.join(root, 'data/fire-red-actors.json'), `${JSON.stringify(payload)}\n`);
fs.writeFileSync(path.join(root, 'data/catalog.json'), `${JSON.stringify(catalog, null, 2)}\n`);
fs.writeFileSync(path.join(root, 'data/browser-data.js'), `window.PALLET_DATA = ${JSON.stringify({ ...catalog, fireRedActors: payload })};\n`);
console.log(`Extracted ${actors.length} FireRed map actors to data/fire-red-actors.json`);
console.log(`Assigned FireRed people sprite sheets to ${actors.filter(actor => actor.avatar).length} actors.`);
console.log(`Copied ${pokemonSpriteCount} FireRed Pokémon front sprites and ${catalog.items.filter(item => item.icon).length} item icons.`);
