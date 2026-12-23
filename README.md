# Pool Shark

Bet your clout. Become the best pool shark in the city. A browser game by Tiny Mana Studios.

- `index.html` is the website. `play.html` is the game.
- There is no build step. Host the folder anywhere static, or run `npm start` and open http://localhost:5173.
- `npm test` plays shots and full matches without a screen.

| File | What it does |
| --- | --- |
| `js/physics.js` | Ball motion, spin, cushions, pockets |
| `js/rules.js` | Eight-ball, nine-ball and solo rules |
| `js/ai.js` | How rivals pick and hit shots |
| `js/career.js` | **Halls, rivals, odds, cues and quotes. Tune the game here.** |
| `js/table.js` | The 3D table, cameras and aim lines |
| `js/main.js` | Screens, controls and match flow |
| `js/sound.js` | All sounds, made in code |

`vendor/three.js` is three.js 0.188 (MIT), trimmed to the parts used. Fonts are Barlow and Barlow Condensed (OFL).
