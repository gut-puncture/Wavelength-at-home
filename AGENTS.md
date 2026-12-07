# Thoda Zyada

A party game for one living room. Three to twelve friends join from their phones on the home Wi-Fi; one person gives a spoken clue for a hidden spot on a dial between two ends ("Snack | Full meal"), and the team drags markers to guess where it is. It runs from one command on Shailesh's laptop; a TV or the laptop screen can act as the big screen, but phones are complete without it.

## Setting it up for someone to play

If a person asked you to set this game up so they can play, this is all you need. You do not need to read the code.

1. Check `node --version` is 22 or newer. If not, install the current Node LTS first.
2. Start it, and keep it running for the whole party (run it in the background or in its own terminal):
   `npx -y github:gut-puncture/Wavelength-at-home`
   From a clone, `npm install` and then `npm start` do the same.
3. It prints a join link such as `http://192.168.1.19:3210` and a QR code, and opens the big screen in the browser. Give the person the link.
4. Tell them: every phone must be on the same Wi-Fi as this computer. Each person opens the link or scans the code, types a name, and anyone taps Start. Three to twelve players.
5. If phones cannot open the link, the computer's firewall is blocking it. On a Mac, allow incoming connections for Node when asked (or in System Settings > Network > Firewall); on Windows, allow Node on private networks. Guest Wi-Fi often blocks phones from reaching each other; use the main network.

Options: `--new` forgets a saved game, `--port 4000` picks the port, `--no-open` skips opening the big screen. Stop with Ctrl+C. The game in progress is saved and survives a restart for six hours.

## Working on the code

The name lives only in `shared/config.js` (`GAME_NAME`). It must never be "Wavelength", and the look must not copy that game's art.

## Priorities, in order

1. How it feels: simple enough that nobody needs help, with one bold moment (the reveal).
2. Never getting stuck: phones sleep, leave and come back all night.
3. Speed, on old phones too. The budgets are in `checks/perf.js`.

Security is light on purpose: home Wi-Fi, no accounts, nothing stored about anyone.

## Rules of this project

- Judge only the running product. Never review or polish a plan.
- The laptop alone decides the game. `server/game.js` holds one table of states and moves, the code form of the table in `docs/PROJECT.md`. Change both together. Phones only draw what they are told.
- The hidden target is sent only to the clue giver, and to everyone at the reveal.
- A player is their phone, not their connection. A refresh, a locked screen or a Wi-Fi blip never costs a seat.
- Every screen always says what to do now, or who everyone is waiting for (`client/core/status.js`).
- Game logic and look are separate: `client/core/` is logic, `client/look/<name>/` is a look. A look can be replaced whole and must keep the hooks listed in `docs/PROJECT.md`.
- The look's colours, type and components, with their values, are listed in `docs/DESIGN.md`. Every colour means one thing everywhere.
- Nobody edits `checks/` to make a check pass. Budgets change only by the lead, with the reason written in `docs/STATUS.md`.
- No unit tests. No new dependency without a reason written in `docs/PROJECT.md`.
- Cards: off limits are religion, caste and politics, in every deck.

## Run and check

- `npm install`, then `npm start`: starts the game, prints the join link and QR code, opens the big screen.
- `npm run play -- --quick`: the robot run's short form (about 70 s). Use while working.
- `npm run play`: the full robot run, 20 games (about 15 minutes). Run before calling a slice done.
- `npm run perf -- --quick` (about 80 s) and `npm run perf` (about 5 minutes): the speed table.

## Where things live

- `shared/`: numbers and arithmetic used by both sides. `server/`: the one server and the game. `client/core/`: phone logic. `client/look/gulmohar/`: the look (`plain/` is the bare placeholder). `cards/`: the two decks, one card per line. `checks/`: the two standing checks.
- `docs/PROJECT.md`: what was agreed and why. `docs/STATUS.md`: where things stand; rewrite it when they change. `docs/PROCESS.md`: how we work; read it before building.
