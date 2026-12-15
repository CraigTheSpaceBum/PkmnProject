import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { basename, extname, join } from 'node:path';

const app = readFileSync('app.js', 'utf8');
const fireMarker = 'const SPRITE_FRAMES = ';
const fireStart = app.indexOf(fireMarker) + fireMarker.length;
const fireEnd = app.indexOf(';', fireStart);
assert.ok(fireStart >= fireMarker.length && fireEnd > fireStart, 'FireRed frame table must exist');
const fireFrames = JSON.parse(app.slice(fireStart, fireEnd));

const overrideMarker = 'const EMERALD_LOCAL_SPRITE_FRAME_OVERRIDES = Object.freeze(';
const overrideStart = app.indexOf(overrideMarker) + overrideMarker.length;
const overrideEnd = app.indexOf(');', overrideStart);
assert.ok(overrideStart >= overrideMarker.length && overrideEnd > overrideStart, 'Local Emerald frame overrides must exist');
const localOverrides = JSON.parse(app.slice(overrideStart, overrideEnd));

const emeraldFrameSource = readFileSync('data/emerald-sprite-frames.js', 'utf8');
const emeraldFrameStart = emeraldFrameSource.indexOf('=') + 1;
const emeraldFrameEnd = emeraldFrameSource.lastIndexOf(';');
const emeraldFrames = JSON.parse(emeraldFrameSource.slice(emeraldFrameStart, emeraldFrameEnd).trim());

const emeraldSource = readFileSync('data/emerald-data.js', 'utf8');
const actorsMarker = 'window.PALLET_EMERALD_ACTORS = ';
const actorsStart = emeraldSource.indexOf(actorsMarker);
assert.notEqual(actorsStart, -1, 'Emerald actor data must exist');
const actorsJsonStart = actorsStart + actorsMarker.length;
const actorsEnd = emeraldSource.indexOf('};\nwindow.PALLET_EMERALD_PLACES', actorsJsonStart);
assert.notEqual(actorsEnd, -1, 'Emerald actor data must end before the place catalogue');
const emeraldActors = JSON.parse(emeraldSource.slice(actorsJsonStart, actorsEnd + 1)).actors;
const fireRedActors = JSON.parse(readFileSync('data/fire-red-actors.json', 'utf8')).actors;

const kantoNames = [
  'Brock', 'Misty', 'Lt. Surge', 'Erika', 'Koga', 'Sabrina', 'Blaine', 'Giovanni',
  'Lorelei', 'Bruno', 'Agatha', 'Lance', 'Blue'
];
const hoennNames = [
  'Roxanne', 'Brawly', 'Wattson', 'Flannery', 'Norman', 'Winona', 'Tate & Liza',
  'Juan', 'Sidney', 'Phoebe', 'Glacia', 'Drake', 'Wallace'
];
const normaliseName = value => String(value || '').split(' · ')[0].trim().toLowerCase();

function pngDimensions(path) {
  assert.ok(existsSync(path), 'Missing overworld sprite: ' + path);
  const png = readFileSync(path);
  assert.equal(png.toString('ascii', 1, 4), 'PNG', 'Invalid PNG file: ' + path);
  return { width: png.readUInt32BE(16), height: png.readUInt32BE(20) };
}
function assertActorSprites(label, actors, names, frameTable, emerald = false) {
  const uniquePaths = new Set();
  for (const name of names) {
    const rows = actors.filter(actor => normaliseName(actor.name) === name.toLowerCase());
    assert.ok(rows.length, label + ': no live overworld actor found for ' + name);
    for (const actor of rows) {
      const path = actor.avatar;
      assert.ok(path, label + ': ' + actor.name + ' has no avatar path');
      if (uniquePaths.has(path)) continue;
      uniquePaths.add(path);
      const { width, height } = pngDimensions(path);
      const key = basename(path, extname(path)).toLowerCase();
      if (emerald) {
        const graphicsKey = String(actor.source?.graphicsId || '').replace(/^OBJ_EVENT_GFX_/, '');
        const sourceMeta = frameTable[graphicsKey];
        assert.ok(sourceMeta, label + ': missing frame metadata for ' + graphicsKey);
        const frameCount = localOverrides[key] || sourceMeta[2];
        assert.equal(width, sourceMeta[0] * frameCount, actor.name + ': ' + path + ' width does not match its ' + frameCount + '-frame sheet');
        assert.equal(height, sourceMeta[1], actor.name + ': ' + path + ' height does not match its frame metadata');
      } else {
        const frame = frameTable[key];
        assert.ok(frame, label + ': missing frame metadata for ' + path);
        assert.equal(width, frame[2], actor.name + ': ' + path + ' width does not match the FireRed frame table');
        assert.equal(height, frame[3], actor.name + ': ' + path + ' height does not match the FireRed frame table');
      }
    }
  }
  return uniquePaths.size;
}

const fireRedCount = assertActorSprites('FireRed', fireRedActors, kantoNames, fireFrames);
const hoennCount = assertActorSprites('Emerald', emeraldActors, hoennNames, emeraldFrames, true);

// Audit every local named Emerald NPC export as well as the gym and Elite Four sheets.
const emeraldDir = 'assets/sprites/emerald-people';
const localFiles = readdirSync(emeraldDir).filter(file => file.toLowerCase().endsWith('.png'));
for (const file of localFiles) {
  const path = join(emeraldDir, file);
  const key = basename(file, '.png').toLowerCase();
  const sourceMeta = emeraldFrames[key.toUpperCase()];
  assert.ok(sourceMeta, 'Missing Emerald source frame metadata for ' + file);
  const frameCount = localOverrides[key] || sourceMeta[2];
  const { width, height } = pngDimensions(path);
  assert.equal(width, sourceMeta[0] * frameCount, file + ' has an incorrect frame count (expected ' + frameCount + ')');
  assert.equal(height, sourceMeta[1], file + ' has an incorrect frame height');
}
for (const [name, count] of Object.entries(localOverrides)) {
  assert.ok(localFiles.includes(name + '.png'), 'Frame override references missing asset ' + name + '.png');
  assert.equal(count, 3, name + ' local override should declare the audited 3-frame layout');
}

console.log('Overworld sprite audit passed: ' + fireRedCount + ' Kanto/Indigo Plateau sheets, ' +
  hoennCount + ' Hoenn league sheets, and all ' + localFiles.length + ' local Emerald NPC sheets.');
