# Thoda Zyada

A party game for friends in one room, played on phones over the home Wi-Fi.

## Start a party

You need Node 22 or newer on the laptop.

```
npm install      # once
npm start
```

The terminal shows a link and a QR code, and the big screen opens in the browser. Everyone scans the code with their phone camera, types a name, and someone taps Start. Phones and laptop must be on the same Wi-Fi. If phones cannot open the link, allow incoming connections for Node in the Mac's firewall settings.

Put the big-screen page on a TV if you have one; the game also works with phones alone.

Options: `npm start -- --new` forgets the saved game. `--port 4000` uses another port. `--no-open` does not open the big screen.

A game in progress is saved as it goes. If the laptop sleeps or the server restarts, phones reconnect and the game continues. A saved game older than six hours is dropped.

## Cards

`cards/party.txt` and `cards/after-hours.txt`, one card per line: `left end | right end`. Edit them freely and restart.

## Checks

```
npm run play -- --quick    # scoring check and a walk through every rule, about 70 s
npm run play               # the above plus 20 full games with phones misbehaving, about 15 min
npm run perf -- --quick    # the speed table, about 80 s
npm run perf               # the speed table including 30 rounds of memory, about 5 min
```

Both need Google Chrome installed. Failures leave screenshots in `checks/out/`.

How the game works and why: `docs/PROJECT.md`. Where things stand: `docs/STATUS.md`.
