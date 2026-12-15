# Platinum trainer card art

These static trainer frames are copied from the `front_scan.png` files in the upstream [pret/pokeplatinum](https://github.com/pret/pokeplatinum) decompilation, under `res/trainers/classes/`. The bundled files cover Sinnoh's eight Gym Leaders, the four Elite Four members and Champion Cynthia.

The source PNGs use an indexed palette background rather than an alpha channel. `data/league-ui.js` crops the first frame and converts the source background color to transparency for the league cards.

Barry's rival portrait is copied from `pokeplatinum/res/trainers/classes/rival/front_scan.png`. It is processed by the same first-frame crop and palette-background transparency helper as the other Platinum trainer card sprites.


## Playable protagonists

`lucas.png` and `dawn.png` are the original Platinum `front_scan.png` trainer frames for the Sinnoh protagonists. They are bundled here because the `pokeplatinum` source checkout is excluded from the published GitHub Pages site. Prodigies uses the shared trainer-sprite helper to crop the first frame and convert the indexed palette background to transparency.
