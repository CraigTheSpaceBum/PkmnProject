# Pallet — the FireRed & Emerald life simulator

Pallet is a real-time browser companion for Pokémon FireRed and Pokémon Emerald. It combines the original game's mapped human actors, sprite sheets, trainer teams, Kanto, Sevii Islands and Hoenn locations, Pokémon catalogue, and items with an editable life-simulation layer: personalities, occupations, stats, family groups, possessions, memories, and optional local Ollama conversations.

## Open the simulator

For a catalogue and simulation preview, open `index.html` in a desktop browser. The browser loads bundled source data and sprite sheets directly from this folder.

For the local Ollama API and live mGBA bridge, install Node.js 20 or newer and double-click `Start Pallet.cmd`, or run `npm start` in this folder. The launcher starts Ollama's local model service when it is not already responding, starts Pallet, and opens [http://127.0.0.1:4173](http://127.0.0.1:4173) in your desktop browser. This local URL is reachable only from the same computer/session where the server is running; the ChatGPT in-app browser runs separately. If you previously saw “site can’t be reached” inside ChatGPT, open the project in your desktop browser or use the direct `index.html` preview instead.

Edits, family groups, and memories are stored in that browser's local storage. Use **Export world** to back up the simulation or move it to another browser. Removing a resident removes only its simulation record; the original game source data remains on disk and can be regenerated.

## FireRed and Emerald data included

The bundled source snapshots contain 1,116 FireRed actor placements and 782 Pokémon Emerald actor records across Hoenn. The shared world directory combines Kanto, the Sevii Islands and 75 Emerald locations, with original source map IDs, local IDs, coordinates, scripts and available trainer parties retained. It includes 71 distinct original human sprite sheets, all 386 FireRed Pokémon front sprites and base stats/types/abilities, and 573 named items, including expanded HeartGold decomp item artwork, grouped into familiar catalogue categories. The regional map view includes FireRed's Kanto and three Sevii Islands maps plus the original Hoenn regional map. Hoenn scenes use Emerald event/map IDs and preserve NPC source coordinates. Some NPCs have multiple event placements or share an in-game label; they remain distinct by map and event ID.

Each actor keeps its source map/event IDs, coordinates, elevation, movement settings, graphics ID, script/flag identifiers, and any linked trainer roster. Personality, occupation, family, inventory, badge progress, and life stats are simulator fields that can be edited in the browser. The source NPCs do not all have canonical personal names, ages, or families in the ROM, so those simulation details are generated/editable annotations.

The data extractor is `tools/extract_fire_red_npcs.mjs`; it reads the local [`pret/pokefirered`](https://github.com/pret/pokefirered) checkout and writes `data/fire-red-actors.json`, `data/browser-data.js`, the original people/Pokémon/item/badge sprites under `assets/sprites/`, and the region-map SVGs under `assets/maps/`. Re-run it after updating that source checkout.

## Ollama characters

Pallet can use Ollama on the same computer for resident conversations. Ollama is installed locally and the `llama3.2:3b` model is downloaded. Keep Ollama running, start Pallet, and open **Ollama settings** to choose the model. Enable Ollama in a resident profile to chat. Chat prompts include that resident's traits and recent memories, and responses are saved to the local simulation. Requests go to `127.0.0.1:11434`, not a hosted service.

Ollama is optional. Without it, simulation, source data, and manual editing remain available.

## Running the ROM and quick-boot patch

The project folder contains the original local `Pokemon - Fire Red.gba`; the patch workflow leaves it untouched. The source patch in `pret-pokefirered/src/title_screen.c` skips the Game Freak intro and opens the main menu. `pret-pokefirered/src/main_menu.c` relabels the third menu entry **LIFE SIM** while preserving the New Game and Continue entries. In this source-only prototype, selecting LIFE SIM continues into the ROM; it does not launch the browser from the GBA.

To build a separate patched ROM, follow the upstream [`pret/pokefirered` Windows setup](https://github.com/pret/pokefirered/blob/master/INSTALL.md). The local ROM matches the project's base FireRed revision. The official devkitPro updater is staged in `downloads/`; install only its **GBA Development** component, then follow the MSYS2 package, libpng, and agbcc steps in the upstream instructions. Build with `make firered` inside the source checkout; it writes a separate `pokefirered.gba` there and leaves the local ROM untouched. The WSL build route needs WSL, which is not installed here. The official mGBA 0.10.5 portable build is extracted under `mgba-portable/`. Open the resulting ROM in mGBA. The included `mgba_bridge.lua` can report the ROM title, game code, and live frame counter to the browser when the local Pallet server is running and the script is loaded from **Tools → Scripting…** in mGBA 0.10 or newer.

The current emulator bridge is read-only. It confirms the running game and frame stream; it does not read NPC coordinates from emulator memory, move vanilla NPCs, change game memory, or write the save. Simulation edits live alongside the ROM in the browser. Direct game data editing can be done with [HexManiacAdvance](https://github.com/haven1433/HexManiacAdvance).

## Main files

- `index.html`, `styles.css`, `app.js` — browser UI, life simulation, and NPC editor.
- `data/browser-data.js` — bundled source data used by the file-open preview.
- `data/fire-red-actors.json` — extracted FireRed map actor records.
- `data/catalog.json` — species, item, and location catalogue.
- `assets/sprites/` — original FireRed character, Pokémon, item, badge, and map tile artwork.
- `assets/maps/` — original Kanto and Sevii maps composed from FireRed tile and layout data.
- `server.mjs` — local browser server, Ollama proxy, and mGBA signal stream.
- `Start Pallet.cmd` — starts the local server and opens the browser UI.
- `mgba_bridge.lua` — read-only mGBA title/frame signal bridge.
- `mgba-portable/` — official portable mGBA 0.10.5 extraction.
- `downloads/` — staged official mGBA and devkitPro downloads.
- `pret-pokefirered/` — upstream source checkout with the experimental quick-boot/menu patch.


### Emerald integration

- `data/emerald-data.js` bundles the `pret/pokeemerald` NPC and place snapshots so the browser preview can load Emerald data without a server.
- `assets/maps/hoenn.svg` is the regional Hoenn atlas; Emerald residents and trainer portraits are stored under `assets/sprites/emerald-people/` and `assets/sprites/emerald-trainers/`.
- NPCs keep their source-game/event identity while `currentRegion` tracks their current region. Open a full profile and use **Travel to Kanto / Hoenn** to move a person between regions.


## Sinnoh Gym badges

The Sinnoh badge artwork is bundled for the browser from the Platinum decompilation's original trainer-card badge-case graphics at `assets/sprites/sinnoh-badges.png`. The eight Coal, Forest, Cobble, Fen, Relic, Mine, Icicle and Beacon badges render in Gym Leader cards and NPC trainer award profiles, with earned badges shown in full colour.

## National Pokédex and HeartGold Generations sprites

The Pokédex now loads all **1,025 National Pokédex species** from `data/heartgold-pokedex.js`. Species and form artwork are served directly from the bundled `hg-engine-HeartGold-Generations-Full-Version/data/graphics/sprites/` assets and its generated `pokegra.mk` sprite manifest. The browser dataset includes 146 alternate forms with matching bundled sprites, including 48 Mega Evolution form entries, and supports female-specific artwork where present.

The HeartGold decompilation supplies the sprite/form assets and species source context. The expanded browser-facing stats, types, abilities, growth, egg groups, evolution links, current type matchups and flavor text are normalized from the public [PokeAPI v2 CSV dataset](https://github.com/PokeAPI/pokeapi/tree/master/data/v2/csv); original FireRed Pokédex details and Gen III base stats are retained for the original species where available. Detailed move learnsets remain FireRed-only in this browser snapshot; later-generation learnset tables have not been extracted into the web catalogue.


## Nintendo DS decompilation sources

The repository includes the Pokémon Black 2 and White 2 decompilation source under [`pokebw2/`](pokebw2/); see [`pokebw2/README.md`](pokebw2/README.md) for toolchain setup. Supply your own legally obtained base ROM in the upstream-required location; ROM images are not included.

The full Pokémon Platinum decompilation is maintained upstream at [`pret/pokeplatinum`](https://github.com/pret/pokeplatinum) and is not present in this branch. Pallet bundles the Platinum trainer-card frames it uses under `assets/sprites/platinum-trainers/` so GitHub Pages can serve the Sinnoh Gym Leaders, Elite Four and Cynthia portraits without depending on the full decompilation checkout.

These are source-code repositories for developers, not browser-playable games. Their large source trees remain available in GitHub but are excluded from the GitHub Pages output so the Pallet web app only deploys its website assets. Each decompilation has its own build instructions and toolchain requirements; neither has been built as part of the Pallet Pages deployment.
