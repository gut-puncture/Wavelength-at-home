# Thoda Zyada: what we are building

A party game for one living room. One person sees a hidden target on a dial that runs between two ends, such as "Snack" and "Full meal". They say one clue out loud. Their team argues about where the clue points, drags markers on a shared dial, and locks a guess. The closer the guess, the more points.

Shailesh accepted this design on 2026-12-06. The states-and-moves table below is what `server/game.js` implements; change the two together.

## Use cases

- Today: Shailesh hosts friends at home. Three to twelve people, drinks in hand, attention coming and going. At least one has never played; someone joins late; phones lock constantly. A game takes 15 to 20 minutes and "again" is one tap.
- The laptop always hosts, on the home Wi-Fi, from one command. A TV or the laptop screen may show the big screen. Phones are complete without it.
- Later, possibly: playing over the internet. Not built. Nothing blocks it: the page finds the server from its own address, and one server holds one room.

Friends are Indian and the humour is theirs: English with Hinglish where it is funnier. Off limits in every deck: religion, caste, politics.

## Core concepts

| Concept | What it is | Responsible for |
|---|---|---|
| Room | The one party, living on the laptop | The state of the game; saved to disk on every change |
| Player | A phone with a name | A seat. The phone remembers a secret; the seat belongs to that secret, not to the connection |
| Team | A or B, with a funny editable name | A score. Used when 4 or more play |
| Round | One card, one hidden target, one clue giver, the guessers' markers, the locked guess, the other team's bet, the result | One turn |
| Dial | A half circle from 0 at the left end to 100.0 at the right (stored as 0 to 1000) | Where markers, needle and target sit |
| Marker | One guesser's own named dot on the dial | That person's opinion, seen live by everyone |
| Needle | The middle marker (the median). With an even number, halfway between the two middle ones | The team's guess |
| Deck | Party cards, plus after-hours cards if switched on | No card repeats in a night |
| Big screen | The page at `/screen` | Join code, the dial and reveal shown large, all sound. No seat, nothing to press |

There is no host. Anyone starts the game; the next clue giver starts each round.

## States and moves

"Here" means the phone is connected and on screen. "Away" means it is not. "Long away" means away for 10 seconds or more.

| State | Move | Who may | When | What happens |
|---|---|---|---|---|
| lobby | join | a phone with no seat | name is usable; fewer than 12 players | Seat on the smaller team (random if level), at the back of the clue-giving line |
| any | join, same name | a phone with no seat | the name belongs to a seat | That seat's phone here: refused ("add a letter"). Away: the phone asks "<name> is already in this game. Is that you?" Yes (`claim`) takes the seat back and its old phone, if it returns, is told where the seat went; No asks for a different name |
| lobby | move_player | any player | | That player goes to the other team |
| lobby | shuffle | any player | | Teams are dealt again at random |
| lobby | team_name | any player | name is usable | Team renamed |
| lobby | after_hours | any player | | After-hours deck on or off |
| lobby | remove | any player | the target is away | Their seat is deleted |
| lobby | start | any player | 2 or more here; with 4 or more here, each team has 2 here | New game. 4 or more here: two teams. 2 or 3: everyone together. Go to **clue** |
| clue | swap_card | clue giver | not yet swapped this turn | New card and new target |
| clue | skip_me | clue giver | another teammate is here | The skipper goes to the back of the team's line; the next teammate here gets a new card and target. Every screen is told who skipped |
| clue | pass | a teammate; anyone if no teammate is here | clue giver long away | The next teammate here gets a new card and target; the away giver keeps their place in line. Every screen is told whose phone was away. If nobody can take it, the turn is skipped |
| clue | skip_turn | clue giver | every guesser long away | Next turn begins (no points) |
| clue | clue_given | clue giver | a guesser is here | The giver goes to the back of the team's line. Go to **guess** |
| guess | marker | a guesser | | Their marker moves. Moving 1.0 or more during a hold cancels the hold |
| guess | hold / release | a guesser | at least one marker counts | Held for 0.6 s by at least one person the whole time: the needle is locked. Two teams and a bettor is here: go to **bet**. Otherwise: **reveal** |
| guess | skip_turn | any player | every guesser long away | Next turn begins (no points) |
| bet | pick | other team | | The team's bet becomes left or right. Changing side cancels a hold |
| bet | hold / release | other team | a side is picked | Held 0.6 s: go to **reveal** |
| bet | reveal_now | guessing team | 20 s have passed, or every bettor long away | Go to **reveal** with no bet |
| reveal | next | the next clue giver; anyone if that person is long away | 2.5 s after the reveal | Game decided: go to **over**. Otherwise next round: **clue**, given by the first in the team's line whose phone is here (anyone passed over keeps their place) |
| over | again | any player | 2 or more here | New game, same teams, other team first. Go to **clue** |
| over | to_lobby | any player | | Back to **lobby** to change teams |
| clue, guess, bet, reveal | end_hold / end_release | any player | | Held 1.5 s: go to **over**, marked "ended early" |
| clue, guess, bet, reveal | end_cancel | any player | someone is holding | The hold is cancelled |
| any | join | a phone with no seat | as in lobby | Seat on the smaller team; plays from the next round |
| any | connection lost or back | | | Here or away changes; the seat stays |

The clue-giving line: every player is in one line, in the order they joined; a team's line is its members in that order. A turn's clue is given by the first person in the line whose phone is here. Giving a clue or choosing Skip my turn sends you to the back; being passed over because your phone was away does not, so you go first once you are back.

A phone that is away cannot make moves. A marker counts towards the needle while its owner is here or away for under 10 seconds.

### Scoring

- Distance between needle and target: up to 4.0 scores 4, up to 10.0 scores 3, up to 16.0 scores 2, further scores 0.
- The other team's bet scores 1 if the target is on the side they picked. Needle exactly on the target: no bet point.
- Two teams: the game ends once a team has 10 or more, both teams have had the same number of clue turns (skipped turns count), and the scores differ. The higher score wins. If the first team reaches 10 on its turn, the other team gets one last turn, and the bet still counts in it. Level after equal turns: play goes on in pairs of turns until one team leads after a pair. Every screen says "Last turn." during a turn that evens the turns while a team has 10 or more, and the reveal before it says which team gets one last turn.
- Together (2 or 3 players at the start): 7 cards, a total out of 28, and a rating line.
- The target is never within 5.0 of either end.

Reasoning for the bands: with a guess that is usually within about 15 of the target, a turn scores about 2 on average and the other team's bet adds about half a point, so a team reaches 10 in four or five of its own turns and a game lasts 8 to 10 turns, 15 to 20 minutes.

## Rules that always hold

1. The target is on the laptop and the clue giver's phone only, until the reveal.
2. The clue giver cannot place a marker, lock, or bet.
3. A guess cannot be locked with no marker placed. A game cannot start with a team of one.
4. Every screen always says what to do now, or who everyone is waiting for, by name.
5. One person leaving never stops the game: every state has a way on that does not need them (the pass, skip, reveal-without-bet and next rules above).
6. The reveal starts at the same instant on every screen, and nobody can move past it for 2.5 seconds.
7. A seat belongs to a phone. Refresh, lock, app switch and Wi-Fi blips never change who you are.
8. No card repeats in a night (until all have been played).
9. The laptop decides everything. A phone that sends a move it may not make is ignored.
10. Dragging the dial never scrolls the page, and the marker is under the finger at any screen size.
11. A tap is ignored for a third of a second after the screen changes or after another tap, so a double tap cannot press what appears under the finger.

Deliberately allowed to change: the cards, the look, team names, the score bands and timings in `shared/config.js`, the game's name.

## Flows

Each step says what the person sees and does. Failure cases follow each flow.

### Hosting

1. Shailesh runs `npm start`. The terminal prints the link and a QR code. The big screen opens in the browser showing the QR code, the link, and who has joined.
2. If the game was running less than six hours ago, it picks up where it was. `npm start -- --new` starts clean.

- The port is taken: the server tries the next one and prints the link it ended up with.
- Phones cannot reach the laptop (firewall, different Wi-Fi): the README says what to check. Not yet tried on real phones.

### Joining

1. Scan the code. The page shows the game's name, "Type your name to join", a name box and Join.
2. Type a name, tap Join. You see the lobby with your name in it.

- Empty name: "Type a name first."
- Name already used by someone who is here: "Someone here already has that name. Add a letter?"
- Name of someone who is away: "<name> is already in this game. Is that you?" with "Yes, take my seat back" and "No, I'm someone else". Yes takes the seat: this is how a person whose phone died, or whose browser forgot them, gets back in. No asks for a different name. A seat is never taken silently.
- A seat was taken back on another phone and the old phone returns: "<name>'s seat is now on another phone. To play on this one, join with a different name."
- A phone that still remembers its own seat always gets it back without being asked.
- Thirteenth person: the page says the game is full, and that someone who was playing can type their name to take their seat back. A new name gets "This game is full (12 players). You can watch on the big screen."
- Very long name: cut to 14 characters.

### Lobby

1. With 2 or 3 people here, the lobby lists everyone and says you will all play together.
2. With 4 or more, it shows two teams. Tap a name to move that person. Tap Shuffle to deal again. Tap a team name to change it.
3. The after-hours switch adds the adult deck. It is off unless someone turns it on.
4. Anyone taps Start.

- Alone: "Waiting for one more person to join."
- A team with one person: Start is off and the screen says "<team> needs 2 people. Tap a name to move them over."
- Someone joined and left: they show as away; anyone can remove them.

### Clue giver

1. The game picks you: the first in your team's line whose phone is here. Your phone vibrates (Android). You see the card's two ends and the dial with the target bands. "Your turn. Only you can see the target. Say one clue out loud that points at it, then tap the button."
2. Optional: Swap card, once. Or Skip me, and the next teammate gets a new card.
3. Say the clue. Tap "I have said my clue".
4. While your team guesses you see their markers move, with the target still showing. "Poker face."
5. At the reveal you see the result like everyone else.

- Your phone locks or dies before the clue: after 10 seconds your teammates see "Pass to the next person". If you come back first, nothing changed. If they pass, you return as a guesser, and you are still first in line for your team's next turn. Your phone sleeps through the reveal when you were due: the next teammate goes, every screen says your phone was away, and you keep your place.
- Nobody on your team is here to guess: "Wait for them, or skip this turn."
- Your phone locks during the guess: nothing stops. On unlock you see the current screen.

### Guesser

1. During the clue: "Waiting for Rohan to say a clue out loud." You see the card.
2. After the clue: "Where does Rohan's clue point? Drag on the dial to place your marker." Your marker follows your finger at once. You see teammates' markers move and the needle resting at the middle one.
3. "Argue it out. When the needle sits right, anyone presses and holds Lock." A bar fills on every phone for 0.6 seconds. Anyone moving their marker by 1.0 or more cancels it; a resting finger's tremble does not. Two people can hold together.
4. Locked. With two teams you wait for the other team's bet.

- You leave mid-guess: your marker stops counting after 10 seconds and counts again when you return.
- Every guesser leaves: after 10 seconds anyone can tap "Skip this turn".
- You refresh: same seat, same marker.

### Other-team bettor (two teams)

1. During the clue and guess you watch the same dial live. "Team X is guessing. You bet next."
2. After the lock: "Is the real target left or right of their needle? Tap one." The team shares one bet; the last tap wins and shows on every teammate's phone.
3. Anyone on the team presses and holds Lock for 0.6 seconds. Tapping the other side cancels the hold.

- Nobody on your team is here at the lock: the bet is skipped.
- Your team does nothing for 20 seconds: the guessing team gets "Reveal without their bet".

### Reveal

1. Every screen shows the target bands at the same instant, with every marker still on the dial, the closest one marked, and one line: who scored what, whether the bet won, who was closest. The big screen plays a sound; Android phones vibrate.
2. After 2.5 seconds the next clue giver sees "You give the next clue. Tap Next when everyone has seen this." Everyone else: "Waiting for Priya to start the next round."

- The next clue giver is away for 10 seconds: anyone can tap Next.

### Late joiner

1. Scan, name, Join at any time. "You are in, on <team>. You play from the next round." You watch the current round live.
2. From the next round you are a guesser, bettor or clue giver like anyone else.

### Returning phone

- Unlock, switch back to the browser, or Wi-Fi returns: the phone reconnects by itself and shows the current screen. Measured at under a second.
- Refresh: the same.
- While the laptop cannot be reached: "Cannot reach the laptop running the game. Check you are on the same Wi-Fi. Trying again…" It keeps trying and recovers alone.
- The laptop restarts: every phone shows that message, then returns to the same point in the game.

### Big screen

- Lobby: QR code, link, and teams as people join. "Scan the code to join. Start from any phone."
- Game: the card, the dial with live markers and needle, scores, and who everyone is waiting for. It never shows the target before the reveal.
- Sound comes only from here, after one click on "Turn sound on" (browsers require a click).
- It is optional. If it is closed, nothing changes for the phones.

### Two or three players

Everyone is one team. The clue giver rotates through all players; the others guess. No bets. After 7 cards: a total out of 28 and a rating line. A fourth person who joins mid-game simply plays along.

### Game end and play again

1. After the deciding reveal, the next clue giver taps "See the result".
2. Two teams: "<team> wins, 11 to 10." Together: "18 out of 28" and the rating. Also the "mind reader": whoever was closest most often.
3. Anyone taps Play again: a new game starts at once, same teams, other team first. Or Change teams: back to the lobby.

### Ending early

Any phone: press and hold "Hold to end game" for 1.5 seconds. Every other phone shows "<name> is ending the game. Tap anywhere to stop them." One tap cancels. The big screen says "Tap any phone in the game to stop them."

## Delight

| Moment | What people should feel | What the product does |
|---|---|---|
| **The reveal** (the one bold moment) | A gasp, then blame: "Priya was RIGHT and we ignored her" | The target opens at the same instant on every phone and the big screen, with everyone's named markers still on the dial and the closest one marked. Sound from the big screen, a buzz on Android phones. All the look's boldness is spent here |
| The lock | A dare to object, then a bloom | 0.6 s hold, filling on every phone at once; anyone can break it by moving. One short rising note on the big screen, then the flower opens in one burst |
| The tree | "We're winning" without reading a number | Every point is a blossom on the tree; by the end it is in flower |
| The line | A laugh on the tenth round | One quiet line under the points, with real names, taken in turn so it does not come round again soon. The laptop sends two facts for it with the result: how many rounds tonight scored the same, and how many 4s this clue giver has had |
| The shared dial | "Why is Rohan all the way over there?" | Your marker is under your finger instantly; everyone else's move live |
| Joining | "That was it?" | Scan, name, in. The tree on the join screen already carries a blossom for each friend who is in; your name slides into the lobby on every phone and the big screen |
| Your turn | "Only I know" | The flower opens for the clue giver alone, and again on a swapped card |
| The bet | A side taken, out loud | The picked side presses in and the other half of the dial goes dark |
| The end | "Look at that" | The whole tree comes into flower, one flower after another, in under a second |
| Again | Nobody asks "how do we restart" | One tap, same teams, and the first card is dealt in |

Everything else is quiet and instant. The skeleton has the mechanics of each moment; the look phase gives them their form.

## What every look must provide

A look is a folder in `client/look/`. The laptop writes one look into the page: the one asked for with `?look=<folder>`, else `DEFAULT_LOOK` in `shared/config.js`. The gulmohar look is one folder with its own script, stylesheet, sound and fonts; its values are in `docs/DESIGN.md`. It draws `app.view`, calls `app.tap`, `app.do`, `app.join` and `app.moveMarker`, and uses `attachDrag` and `attachHold` from `client/core/dial.js` for the dial and the hold buttons. It shows the sentence from `describe()` in `client/core/status.js`. Try one with `?look=<folder>`.

The robot run and the speed table reach the page only through these hooks, so a look must keep them:

- On `#app`: `data-phase`, `data-role`.
- `[data-now]`: the status sentence. `[data-conn]`: the cannot-reach-the-laptop message.
- `[data-do="<move>"]` on every tap button, shown only when `view.can[move]` (with `data-id` or `data-side` where the move needs one).
- `[data-hold]`, `[data-end]`, `[data-endhold]`: the lock button, the end-game button, the end-game notice.
- `[data-join-name]`, `[data-join-go]`, `[data-join-error]`; `[data-team-input="A|B"]`; `[data-after]`. The "Is that you?" question is drawn by `client/core/claim.js` into the join form: it writes the question into `[data-join-error]`, hides `[data-join-go]`, and adds two buttons after it with the look's `.btn` class (`[data-join-claim]`) and `.link` class (`[data-join-other]`). A look must keep those two classes as its main and quiet buttons.
- `[data-dial]` with `app.geometry()` returning its centre and radius in screen pixels; `[data-marker="<player id>"]` for each marker, an element whose centre is the marker's centre.
- `[data-score="A|B"]`, `[data-total]`, `[data-card-left]`, `[data-card-right]`.
- `[data-goal-teams]`: the line under the team score ("First to 10", or "Last turn" on the last turn).
- Nothing may move the dial on the page during a guess.

## Decisions and reasons

Agreed with Shailesh (2026-12-06):

1. One shared live dial with a marker each and a needle at the middle marker. Your own marker answers your finger whatever the Wi-Fi does; one joker cannot wreck the guess; the markers staying through the reveal give each round a story.
2. The game picks the clue giver in rotation, with "skip me". A volunteer button stalls the room.
3. One card swap per turn.
4. The other team bets left or right for 1 point, so no phone is idle.
5. No timers. The room sets the pace. (The only clocks are escape routes for absent people.)
6. First to 10. 2 or 3 players: together, 7 cards, a rating.
7. Random teams, one tap to move someone, funny editable team names.
8. Sound from the big screen only; Android phones vibrate; iPhones cannot.
9. His laptop, one command, a QR code. Internet play: not built, not blocked.
10. Party-safe default deck; after-hours deck off unless switched on. About 300 cards, his 42 kept. A fresh reader cuts weak cards; he marks none.
11. The look starts from the gulmohar tree with its red flowers.
12. The name is Thoda Zyada. He asked to keep "Wavelength"; we cannot use the commercial game's name or art for a recreation of its mechanic. Renaming is one line in `shared/config.js`.
13. No more stops for his input until the game is finished.

Decided by the lead since, in his interest:

| Decision | Reason |
|---|---|
| The clue is spoken, never typed | Everyone is in one room. Typing is slow and pulls eyes to phones; speaking starts the argument |
| The other team shares one bet (last tap wins) and locks it with the same hold | One thing to learn: "hold to lock" means the same everywhere. A vote would need a tie rule |
| The bet scores even on a perfect guess, unless the needle is exactly on the target | One rule with no exception to explain |
| Level at 10 or more: play on | A shared win is flat; one more round is a better ending |
| Anyone may tap Start and Play again | No host to find; a late joiner is handled anyway |
| A phone whose page is hidden counts as away | A locked phone and a person who left look the same to the room; the 10-second grace means a glance at a message costs nothing |
| Joining with the name of someone away asks "Is that you?" before taking their seat | The only way back for a dead phone or a browser that forgot, but a tester's friend typed the same name while the real one's phone was locked for 2.5 s and took the seat silently |
| The game ends only on equal turns; level after equal turns plays on in pairs | A tester's game ended 11:9 with the first team on 3 turns and the other on 2 |
| A clue giver passed over because their phone was away keeps their place in line; Skip my turn sends you to the back | A tester's next clue giver slept through one reveal and never gave a clue all game. Skipping is a choice; sleeping is not |
| Skipped turns give no points and go straight to the next turn | A reveal with no guess is a non-event |
| A hold is cancelled by a move of 1.0 or more, not by any move | A finger resting on the glass trembles; without this a lock could never finish |
| The reveal is scheduled a quarter of a second ahead on the laptop's clock | Each phone starts it at the same instant even if its message arrived late |
| Taps are ignored for a third of a second after a screen change or another tap | The robot run found a double tap on Swap landing on "Skip me" as the buttons moved |
| The dial's position is read at every touch event | The robot run found the page shifting under a finger mid-drag |
| A saved game older than six hours is dropped | Yesterday's party should not greet tonight's guests |
| Maximum 12 players | The dial gets crowded past that; 12 was the agreed top |

### The stack

| Part | Choice | Reason |
|---|---|---|
| Server | Node, one process, built-in `http` | One command, one address; Node is already on the laptop |
| Live connection | WebSocket, the `ws` package | 30 small messages a second per finger both ways; Node has no built-in server for it. Marker moves are short text batched every 25 ms (about 7 bytes a finger) |
| QR code | the `qrcode-generator` package | Draws the code in the terminal and on the page; writing an encoder by hand would be 300 lines to get wrong |
| Phone pages | Plain JavaScript modules, no framework, no build step | First load is 19 KB against a 150 KB budget and the name box is ready in 60 ms on a slowed phone. A framework would spend the budget on nothing a dozen elements need |
| Dial drawing | A few page elements moved with transforms, set inside the touch event | The marker moves before the next frame; a waiting screen runs no code at all |
| Checks | `playwright-core` driving the installed Chrome (development only) | Real pages, real touches, 13 screens at once |

Old code: deleted. Only the card list survived.

## How each old bug is closed

| # | Old bug | Closed by |
|---|---|---|
| 1 | A player was their connection | Rule 7. Robot: refresh, lock, leave and return, seat taken back by name |
| 2 | Clue giver's phone sleeps, round thrown away | The pass rule. Robot case: clue giver leaves mid-turn, teammates pass, they return as a guesser |
| 3 | Dial does not follow the finger | Rule 10; all dial arithmetic in screen pixels. Robot: every drag checks the marker is within 2.5 px of the finger, at widths from 320 to 768 |
| 4 | Dragging scrolls the page | Rule 10 (`touch-action: none`, set by the core). Robot: page scroll is checked after every step, and a scroll would cut the drag short and fail check 3 |
| 5 | Styling never loaded | One server serves everything. Robot case: styling present, no failed request |
| 6 | Two servers, hard-coded port | One server; pages find it from their own address; the terminal prints the link and QR code |
| 7 | Target sent to every phone | Rule 1; each screen gets its own view. Robot: every message every phone receives is checked |
| 8 | Clue giver could vote | Rule 2 in the table. Robot case |
| 9 | Anyone could lock with nothing placed | Rule 3 and the 0.6 s hold. Robot case |
| 10 | Anyone could skip the reveal or reset the game | The `next` and end-game rows. Robot case |
| 11 | Game could start with one per team | The `start` row. Robot case |
| 12 | No input checks | Names cleaned and cut; markers must be whole numbers 0 to 1000; junk ignored. Robot case |
| 13 | "Connecting…" forever | Plain message, automatic retry, state restored. Robot case: server killed and restarted mid-game |
| 14 | Labels that explain the layout, jargon buttons | Rule 4; all status text in `client/core/status.js` in plain words. Reviewed again with the look |
| 15 | First team got one more turn than the other | Equal turns before the end. Scoring check: games that run past 10 into a last turn, a level score and a pair; robot run checks every end and every "Last turn." |
| 16 | The same name silently took a locked phone's seat | "Is that you?" Robot case: a locked phone's name typed on a new phone, No, then Yes, then the old phone returns |
| 17 | A sleeping next clue giver lost their turn for good | The clue-giving line. Scoring check: the due giver sleeps through a reveal, keeps their place, then skips and goes to the back |
| 18 | Team names that read like status lines ("Typing… is guessing") | Those pairs replaced |
