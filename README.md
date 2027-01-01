# Hubberts Bridge

Work the manual level crossing at [Hubberts Bridge](https://en.wikipedia.org/wiki/Hubberts_Bridge), Lincolnshire. Cars queue across the tracks, Alan and Keith swing the gates by hand, and the next train is due in ten minutes. Or leave **Auto signals** on and follow a golfer round Boston West.

**[Play Hubberts Bridge in your browser](https://jamiethompson.github.io/hubberts-bridge/)**

<img width="1071" height="718" alt="image" src="https://github.com/user-attachments/assets/798dc429-a659-4846-99b4-a0b39a27f139" />

## Play locally

Use Node.js 24 with npm. The game includes its artwork, fonts and timetables. You can play and run the standard checks without installing any packages.

```sh
npm start
```

Open [http://127.0.0.1:43173/](http://127.0.0.1:43173/). The local server serves `game/` on the loopback interface. Use the same address and port to resume a saved shift. Stop the server with Ctrl+C.

## Work the crossing

- Drag the map to pan. Double-click or pinch to switch between normal size and 2×.
- **Timetable** lets you pick a date or replay a train’s approach. One real second advances the village clock by a minute. Use **Next train** to skip a quiet spell.
- Switch off **Auto signals** to take charge. Clear the signal early enough for the keepers to close both gates. If traffic blocks the tracks, **Summon Alan** stops the queue. He slows down if you call him out too often.
- Open the shift selector at the top left for three turn-based puzzles. Each shift keeps your best percentage of trains on time.
- Open **Village → Diary** to visit a particular moment. **Return** takes you back to your previous date and time. The [village guide](VILLAGE.md) lists events, example dates and sources.

## Wind, sound and rare visits

Tap the weather for wind direction, speed and gusts. Watch the flags at Boston West or a tee shot in a crosswind. Turn on **Settings → Live countryside** to hear woodland sounds blend with underwater sounds near the South Forty Foot Drain. The two live microphones have a separate volume control.

New Commons divisions can bring travellers to Boardsides. A new Lords division starts a fictional Lancaster flyover, even in winter. Search **Village → Diary** for **Travellers** or **Lancaster** to replay the latest visit or see an ordinary one. The [village guide](VILLAGE.md) explains timing and sources.

## Radio

Click the radio in the top bar or press **R**. The default preset, [Birdsong.fm](https://www.birdsong.fm/), plays nature sounds and shows **Internet Radio** beneath its name. Other presets include [Story time](https://ebitradio.co.uk/stories) from Boston’s EB IT Radio, Endeavour FM, Lincs Sound, Magna Radio and BBC Radio Lincolnshire. Drag the dial or use the arrows to change station.

Each time the game opens, the radio tunes to your last station at **1% volume**, starting with Birdsong.fm on a first visit. If your browser blocks autoplay, click, tap or press a key in the game to start listening. The panel stays closed until you open it.

The radio streams directly from the station in real time, even if you skip to the next train. Close the panel to keep listening or press **Stop** to disconnect. Volume changes last for the current session.

You’ll hear soft static while the radio tunes in. If the display says **No signal**, the static continues. Tap the same preset to retry, choose another station or press **Stop**.

If your browser can’t play BBC Radio Lincolnshire’s HLS stream directly, the radio loads [hls.js](https://github.com/video-dev/hls.js) from jsDelivr when you tune in.

## Data and saved games

The simulation runs in your browser. It saves shifts, preferences, imported timetable data, recent visits and cached weather in local storage. The game requests updates from public sources for transport, weather, bank holidays, river conditions and parliamentary divisions. If a source is unavailable, it can use bundled schedules, cached records and simulated conditions.

The village clock follows UK local time. Published timetables and local records inform the simulation. Delays, individual journeys and many village events are fictional. Check **Timetable → Data sources** and **Village → Village data** for coverage and sources.

## Development

| Command | Purpose |
| --- | --- |
| `npm test` | Run the Node.js tests |
| `npm run build` | Recreate `dist/` and refresh the timetables and bank holidays |
| `npm run validate` | Check the contents, module syntax and asset references in `dist/` |
| `npm run check` | Run the tests, build and validation in sequence |

The contents of `dist/` can be served from a static web server. The local preview server is only needed during development.

### Feed updates

GitHub Actions builds and publishes the game on pushes to `main`, on manual runs and daily at 04:17 UTC. Each build checks the Network Rail working timetable, bus routes 36, B5X and M3, and England and Wales bank holidays from GOV.UK. The build log compares each feed with the checked-in snapshot. If a source times out or fails validation, the game keeps its bundled data for that source.

Only the parsed records go into `dist/build-feeds.mjs`. The build leaves `game/` unchanged. The browser counts a successful build check towards its daily refresh and can still use newer cached data or a file you import. Older diary dates retain their bundled records when a feed moves on.

For automatic updates, each bus timetable period must include both directions through Hubberts Bridge. A missing direction leaves the previous usable timetable or the bundled schedule in place. Operators can still reduce the frequency or cancel individual journeys. You can import a one-way file manually in **Timetable → Data sources**.

Use `HUBBERTS_OFFLINE=1 npm run build` or `HUBBERTS_OFFLINE=1 npm run check` to skip network requests and use the checked-in snapshots. `npm start` always serves `game/`.

### Browser caching

Each build adds one random `?v=` value to the stylesheet, manifest and all local JavaScript URLs, including the feed snapshot and timetable worker. This lets a daily build refresh the data even when the commit stays the same. Images and fonts use a hash of their contents, so unchanged files keep their URLs. The build version never appears in local storage keys. Saved games and settings carry over on the same origin.

### Artwork

Run `npm install` to install the optional scenery tools. Edit the map generator in `draw-scenery.mjs` and the district modules at the repository root. Use `npm run check:scenery` to check the existing layers, or `npm run build:scenery` to regenerate and check them. Regeneration overwrites the generated files in `game/`.

For font changes, install fontTools in a Python 3 virtual environment and run `python3 scripts/lettering.py`.
