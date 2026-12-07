# Qila Fateh — Mohalla Obstacle Game

A fun obstacle game inspired by castle-storming obstacle-race shows. Everything in it (name, characters, rounds, commentary) is original.
Plain HTML/CSS/JS with no libraries. The online leaderboard runs on Google Apps Script + Google Sheets.

## Go live with the Google Sheet (about 5 minutes, one time)
The game is served by Google Apps Script, so the leaderboard saves straight into your Google Sheet.
1. Open the Google Sheet (ID `1N3X_rpng1i4UxBmvRnXLdzlv6MtoMdoor4a-eG-QvGA`) → **Extensions → Apps Script**.
2. Delete everything in `Code.gs` and paste in **apps-script/Code.gs**.
3. Click **+ → HTML**, name it exactly `Index`, delete its contents and paste in **apps-script/Index.html**. Save (Ctrl+S).
4. In the function dropdown pick **setup** → **Run** → allow access (Review permissions → your account → Advanced → Go to project → Allow). This creates the **QilaFateh** tab.
5. **Deploy → New deployment →** ⚙ **Web app**. Execute as: **Me**. Who has access: **Anyone**. Click **Deploy** and copy the URL ending in `/exec`.
6. Share that link. Anyone who opens it can play, and every finished run adds a row to the QilaFateh tab.

**After you change the code later:** Deploy → Manage deployments → ✎ Edit → Version: **New version** → Deploy (the link stays the same).
If "Anyone" is missing in step 5, your Google Workspace admin has blocked public web apps. Use a personal Gmail account instead.

### What the sheet stores (tab QilaFateh)
Timestamp · Date (IST) · Player · Character · Score · Rounds cleared · Champion · Time (s) · Round points · Device (random ID) · Run ID · Mode.
**Photos are never sent.** The leaderboard shows the best score per player name, all-time and today (IST).
The server checks every score (round order, points per round, total, time) and rejects impossible ones. A retry with the same Run ID is not saved twice.

## Option B: host the HTML/CSS/JS files yourself (GitHub Pages, Netlify, any website)
1. Do steps 1–5 above once, so you have the Apps Script `/exec` link.
2. Open `js/config.js` and paste that link into `API_URL: ''`.
3. Upload `index.html`, the `css/` folder and the `js/` folder to your host. Scores go to the same Google Sheet.
(Apps Script answers these calls through its built-in JSON API: `doPost` in Code.gs.)

## Option C: play offline
Open `index.html` in a browser. Everything works, but scores stay on that device only.
After editing files in `js/` or `css/`, run `python3 build.py` to rebuild `apps-script/Index.html`.

## What's new in v5 (fair, reliable, daily)
- **Fairer clue rounds:** fake stones send ripple rings through the water and shake more; paper doors flutter in the wind (real doors stay still and the handle sparkles). Every round card shows a 💡 tip.
- **Welcome guide** on first launch, and a **⚙️ Settings** screen: sound, music, vibration, calm mode (less shaking/confetti), clear device scores, delete all players and photos.
- **📅 Daily Challenge:** everyone gets the same stones, doors, rangoli and maze each day (India date). Only your **first** daily run counts on the Daily board; replays are saved as practice. A retry after a fail gets a new layout, so failing doesn't reveal the answer.
- **Name + 4-digit PIN:** a name belongs to whoever claims it first. The PIN is stored only as a coded (HMAC) value in the tab QilaFateh_Players. 8 wrong PINs lock that name for 15 minutes.
- **Cheat test hooks removed** from the live game (they only exist on localhost for testing).
- Sheet: new column **Mode** (normal / daily:DATE / practice:DATE) in QilaFateh, and a new tab **QilaFateh_Players**. Old QilaFateh tabs are upgraded automatically.

## What's new in v4 (animation)
- Arms and legs now have elbows and knees, so running, jumping, ducking, throwing and climbing look natural.
- Moves blend smoothly from one pose to the next instead of snapping.
- The body leans with speed, landings squash and jumps stretch, and idle characters breathe.
- Clothes swing: Dolly's dupatta, Tauji's turban tail and kurta, Chhotu's tie and bag, Rinku's food bag.
- Dust puffs under the feet when running, eyes that look around with a shine, rosy cheeks, outlined bodies with soft shading.
- Screen shake is smooth instead of jittery.

## What's new in v3
- Background music (dhol groove made in code) with its own 🎵 on/off switch. It gets quieter during play.
- 1–3 ⭐ stars for every round (3★ = 80%+ of the round's maximum points, 2★ = 55%+).
- Badges at the end: 🔥 personal best, 🏰 Qila Fateh, 💯 Flawless, 🌟 Star master, ⚡ Speedster (under 6 min), total stars.
- Each player's best score shows on their card. Character select shows what each character is best at.
- Loading screen, 📤 Share button for the photo card (on phones that allow it).

## How to play
1. **New Player** → type a name → pick 1 of 5 characters → add your photo (camera or gallery). Drag to move, pinch / wheel / slider to zoom, rotate if needed.
2. Your face goes on the character's head for the whole game.
3. Clear 10 rounds. You have **3 chances**. Failing a round costs 1 chance and you retry it. 0 chances = game over.

## Characters (stats 1–5: speed / jump / luck / aim)
| Character | Speed | Jump | Luck | Aim |
|---|---|---|---|---|
| Pappu Pehelwan | 2 | 3 | 2 | 3 |
| Chhotu Toofan | 5 | 4 | 2 | 2 |
| Dolly Didi | 3 | 3 | 4 | 4 |
| Tauji Thakur | 2 | 2 | 5 | 3 |
| Rinku Rider | 4 | 4 | 2 | 5 |

Luck makes hints appear more often (stones, doors, bridge). Aim helps in the fort round.

## Rounds
| # | Round | Goal | Keys |
|---|---|---|---|
| 1 | Kachche Pathar | Cross 6 rows of stones; 1 per row is fake | ← → jump |
| 2 | Matka Barsaat | Run past falling pots (watch the shadows) | ← → |
| 3 | Rangoli Yaad | Repeat the colour sequence (4, 5, 6) | 1 2 3 4 / tap |
| 4 | Bamboo Pul | Walk the wobbly bridge, keep balance | hold ↑/W, ← → |
| 5 | Tyre Pahadi | Climb the slope, dodge rolling tyres | ← → jump |
| 6 | Laddoo Lapko | Catch 20 laddoos, avoid 3 mirchis | ← → |
| 7 | Sahi Darwaza | Pick the real door on 4 walls | ← → Space |
| 8 | Ghoomta Danda | Jump low poles, duck high poles, 20 s | ↑/Space, C/Shift |
| 9 | Bhool Bhulaiya | Reach the EXIT, avoid the Tauji guards | arrows / WASD |
| 10 | Qila Fateh | Hit 12 fort windows, duck the water | aim + Space, C/Shift |

The phone shows touch buttons for each round. Esc / ⏸ = pause.

## Scores and privacy
- Online: name, character, score, rounds and time go to the Google Sheet. If the internet drops, the score waits on the phone and uploads later.
- Players (max 8) and the device scoreboard (top 20) are stored in this browser (localStorage).
- Photos never leave the device. "Delete" on a player removes the photo.
- You can download a shareable photo card (PNG) at the end.

## Files
`index.html`, `css/style.css`, `js/data.js` (characters, rounds, commentary), `js/audio.js` (sound effects), `js/art.js` (drawing), `js/faceeditor.js`, `js/stages.js` + `js/stages2.js` (the 10 rounds), `js/game.js` (flow, HUD, scores), `js/net.js` (online leaderboard).
`apps-script/Code.gs` + `apps-script/Index.html`: the two files you paste into Apps Script. `build.py` rebuilds Index.html.

## Known limits
- Tested in headless Chrome (desktop + phone size). Not yet tested on real phones or Safari.
- A determined cheater can still fake a believable score, because the game runs in the browser. The server blocks impossible scores only.
- Two different people with the same name share one leaderboard row (best score counts).
- No character voice/meme audio yet (planned).
