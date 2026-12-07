# Thoda Zyada

A party game for 3 to 12 friends in one room, played on their phones over your home Wi-Fi. The name is Hindi for "a little too much".

Run this on your computer (it needs [Node](https://nodejs.org) 22 or newer), then have everyone scan the QR code it prints:

```
npx -y github:gut-puncture/Wavelength-at-home
```

Using an AI agent? Give it this repository's link and ask it to set the game up. Its instructions are in `AGENTS.md`.

## How a round plays

Each round has one card with two ends, such as "Total introvert | Total extrovert", and a dial that runs from one end to the other.

1. One player, the clue giver, sees a hidden target somewhere on the dial. They say one clue out loud that points at it.
2. Their team argues about where the clue points. Each guesser drags their own marker on the dial, and everyone sees the markers move. The team's guess is the middle marker.
3. When the team agrees, any guesser holds the Lock button for 0.6 seconds. Anyone who moves their marker during the hold cancels it.
4. The other team bets whether the real target is left or right of the guess.
5. The target is revealed on every screen at once.

<p>
  <img src="docs/readme/phone-clue.png" width="250" alt="The clue giver's phone: the hidden target shown as a flower on the dial, between Total introvert and Total extrovert">
  <img src="docs/readme/phone-guess.png" width="250" alt="A guesser's phone: three named markers on the dial and a button to hold to lock the guess">
</p>

*Left: only the clue giver sees the target. Right: the team drags markers and argues.*

![The big screen at the reveal: the target opens on the dial with every marker still in place, and the scores update](docs/readme/big-screen-reveal.png)

*The reveal on the big screen.*

### Scoring

The dial runs from 0 to 100. The guessing team scores by how close its guess is to the target:

| Distance from the target | Points |
|---|---|
| up to 4 | 4 |
| up to 10 | 3 |
| up to 16 | 2 |
| further | 0 |

The other team scores 1 if the target is on the side they bet.

The first team to reach 10 wins, once both teams have had the same number of turns. If the scores are level, play goes on until one team leads.

### Teams

With 4 or more players, the game deals two teams at random. In the lobby, tap a name to move that person, tap Shuffle to deal again, or tap a team name to change it. Each team needs at least 2 people.

With 2 or 3 players, everyone plays together with no bets. You play 7 cards for a total out of 28.

The game picks the clue giver in turn. A clue giver can swap the card once, or skip their turn.

## What you need

- A computer with Node 22 or newer.
- A phone for each player, on the same Wi-Fi as the computer.
- Optionally a TV for the big screen. Phones alone are enough.

## Starting a game

1. Run the command above. To run from a copy of the repository instead, clone it, then run `npm install` once and `npm start`.
2. The terminal prints a join link and a QR code. The big screen opens in your browser; put that window on a TV if you have one.
3. Each player scans the code or opens the link, and types a name.
4. Anyone taps Start.

People can join at any time; a late joiner plays from the next round. If a phone locks, refreshes or loses Wi-Fi, the player keeps their seat and returns to the current screen.

Sound comes only from the big screen, after you click "Turn sound on" there.

To end a game early, hold "Hold to end game" on any phone for 1.5 seconds. Stop the game on the computer with Ctrl+C.

### Options

Add these to the end of the command. With `npm start`, put `--` first: `npm start -- --new`.

| Option | What it does |
|---|---|
| `--new` | Forgets the saved game and starts clean |
| `--port 4000` | Uses port 4000 instead of 3210 |
| `--no-open` | Does not open the big screen |

The game saves itself as it goes. If you stop and start it again within six hours, it continues from the same point and the phones reconnect by themselves.

## If something goes wrong

**Phones cannot open the link**

- Check that the phone is on the same Wi-Fi as the computer, not on mobile data.
- The computer's firewall may be blocking the game. On a Mac, allow incoming connections for Node when asked, or in System Settings > Network > Firewall. On Windows, allow Node on private networks.
- Guest Wi-Fi often stops phones from reaching the computer. Use the main network.

**A phone says it cannot reach the laptop**

It keeps trying and comes back by itself once the Wi-Fi returns or the game is running again.

**A phone died, or its browser forgot the player**

Join again with the same name. The game asks "Is that you?" and gives the seat back.

**The clue giver walked away**

After 10 seconds their teammates can pass the turn to the next person. No single person leaving can stop the game.

**"Port is already in use"**

You asked for a port with `--port` and something else has it, often the game already running in another terminal. Pick another port, or leave `--port` out and the game finds a free one.

## Cards

There are two decks: the party deck, and an after-hours deck (18+) that is off until someone switches it on in the lobby. No deck has cards about religion, caste or politics.

To change the cards, clone the repository and edit `cards/party.txt` and `cards/after-hours.txt`. Each line is one card:

```
left end | right end
```

Restart the game to load your changes.

## Privacy

The game runs only on your home network. There are no accounts. The only thing saved is the game in progress (names and scores), in a file on your computer.
