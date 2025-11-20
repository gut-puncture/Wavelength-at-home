You are designing a **very simple, browser-based version of the party game “Wavelength”** for a **single house party**.

There will be **one laptop** acting as the host machine, running the game on a local server. Around **10 friends** will join from their phones by opening a **single web address** on the same home Wi-Fi network. There will be **only one lobby and one game at a time**.

Your job is to propose a **complete product and interaction design** for this simple web experience. You do not need to worry about scaling to many lobbies or internet-wide users. Focus only on this one-room, one-laptop, one-lobby situation.

---

## A. Core Game Rules (Source Of Truth)

Use these rules as the single source of truth for how the game itself works.

1. There are exactly **two teams**, which we can call Team A and Team B by default.
2. The game is played in **rounds**, and each round belongs to exactly one team.
3. At the start of that team’s round, **one person on that team becomes the Psychic** by tapping a button on their phone when it is their team’s turn.
4. A **spectrum card** is drawn. Each card has two opposite labels, for example:

   * “Hot – Cold”
   * “Cheap – Expensive”
   * “Genius – Idiot”
   * “Moral – Immoral”
5. One side of the card is chosen to be the spectrum line for this round. For example: “Cheap – Expensive”.
6. A **hidden target position** is randomly generated somewhere on this spectrum. You can treat this spectrum as a number line from 0 to 100, where 0 is the left label and 100 is the right label.
7. Only the **Psychic** sees the exact target position on their phone. They also see the spectrum labels.
8. The Psychic thinks of exactly **one clue word or phrase** that they feel sits at that target position on the spectrum. For example:

   * Spectrum: “Cheap – Expensive”
   * Target: 73
   * Psychic might clue: “MacBook Pro”.
9. In this digital version, the Psychic will **say the clue out loud in real life**. There is no need to type the clue into the game. The game only needs to show who the Psychic is and which spectrum is in play.
10. The Psychic’s team then **discusses the clue in real life** and tries to guess where on the spectrum the Psychic is aiming.
11. Members of the Psychic’s team will **interact with the game to set a guess** along the same 0 to 100 line. The design should allow multiple players on that team to suggest positions, and then the game will lock in a single team guess.
12. After the team guess is locked in, the **hidden target is revealed** on the shared screen, and the team scores points based on how close their guess is to the target:

    * If the guess falls inside a narrow “inner target band”, the team gets more points.
    * If the guess falls inside a wider “outer target band”, the team gets fewer points.
    * If the guess falls completely outside the target band, the team gets zero points.
13. Both teams should see a clear, visual reveal and the updated scores.
14. Teams **alternate turns**, and a new Psychic is chosen for the active team each time.
15. The first team to reach a **target score** (for example, 10 points) wins the game.

You can assume people will talk out loud and manage social details themselves. The digital product only needs to handle: card display, targeting, guessing, scoring, and turn order.

---

## B. Constraints And Goals For This House Party Version

Design for **one small group in one living room**, not for internet scale.

1. **Players and connection model**

   * Around **10 players** will participate.
   * One **laptop** sits on a table and shows the “main board” view (for example, in a browser).
   * All players connect on their phones using a **single shared link** or local address shown on the laptop screen.
   * Everyone is on the **same home Wi-Fi network**.

2. **Lobby and team setup**

   * There is **only one lobby and one game** per party session. There are no multiple rooms or complex lobby lists.
   * When a player opens the link, they enter their **name** and choose to join **Team A or Team B**.
   * The design should allow players to **edit team names** (for example, “Cats” and “Dogs”) in a simple way. It is enough if any player can edit team names.

3. **Psychic selection and visibility**

   * The system keeps track of which team’s turn it is.
   * When it is a team’s turn, **any player on that team can tap a button “Become Psychic”** on their phone.
   * Once a player becomes the Psychic, everyone sees on the main board who the Psychic is and which team is active.

4. **Clues and guesses**

   * The Psychic sees the **spectrum card, chosen side, and hidden target** only on their phone.
   * The Psychic **says the clue out loud**. The other players do not need to see it on screen.
   * Team members on the Psychic’s team can interact with the spectrum to **suggest or set a guess**. The design should support multiple people from that team interacting with the spectrum in some clear way.
   * The non-active team only watches and does not need to make an extra left or right guess. Keep this version simple with scoring only based on the active team’s accuracy.

5. **Scoring and winning**

   * The game should **automatically calculate the score** for each round based on the distance between the team’s guess and the hidden target.
   * The design must define a clear and simple scoring system with an inner band and optional outer band.
   * The scoreboard should always be visible or easily reachable from the main board, so everyone in the room can track progress.

6. **New game and exiting**

   * There should be a **very simple way to start a new game**.
   * For example, you can design it so that:

     * When a game ends, a “Start New Game” button appears on the main board and on phones.
     * Or when all players leave the current game, the system returns to the lobby and waits for a new game to be created.
   * You should choose one simple approach and design that flow clearly.

---

## C. What You Need To Design

Based on these rules and constraints, design a **complete but simple digital product and interaction specification**. Cover at least the following sections.

### 1. Core Game Model (Data And Logic)

Describe the basic data model and logic. You do not need to use any specific programming language. Just explain the concepts clearly.

1.1 Entities
Describe how you represent the following in the system:

* Player (name, team, whether they are the current Psychic, connection status).
* Team (name, score, list of players).
* Lobby (list of players, team names, whether a game is running or waiting).
* Game (target score, current round number, which team’s turn it is).
* Round (active team, Psychic, spectrum card, side chosen, hidden target, team guess, points scored).
* Spectrum card (two opposite labels, for example “Cheap – Expensive”).

1.2 Spectrum and target
Explain:

* How you represent the spectrum as a curved meter (for example 0 to 100 with 0 as the left label and 100 as the right label).
* How you randomly generate a hidden target value for each round.

1.3 Scoring logic
Explain:

* How you define the “inner target band” and any “outer band” around the target.
* How you translate the distance between the guess and the target into points for the active team.
* How you update the running team scores and how many points are needed to win the game.

1.4 Single lobby simplification
Make it clear that there is **only one lobby and one game** on the server at a time, and explain how that keeps the logic simple.

---

### 2. Game Flow (States And Transitions)

Lay out the full life cycle of a game in clear states. For each state, describe:

* What the players see.
* What actions they can take.
* How the state ends and which state comes next.

At minimum, cover these states:

2.1 Lobby state

* New players open the link, enter name, choose a team, and see themselves appear in the lobby list.
* Show team names and allow simple editing of team names as per section B.

2.2 Game setup

* Someone taps a button like “Start Game” once both teams are ready.
* The game sets scores to zero, sets the target winning score, and moves to the first round.

2.3 Round start

* The system shows which team is active and asks that team to choose a Psychic.
* Players on that team see a “Become Psychic” button, and the first one to tap becomes the Psychic.

2.4 Card and target generation

* The system draws a random spectrum card and randomly picks which side is used as left and right.
* The system generates the hidden target and shows it only on the Psychic’s phone, along with the spectrum labels.

2.5 Clue phase

* The Psychic sees the card and target and thinks of a clue.
* The Psychic announces the clue out loud. No text entry is needed.
* The rest of the players see the spectrum labels but not the target.

2.6 Guess suggestion and final guess

* Members of the Psychic’s team see an **interactive spectrum control** on their phones (a curved meter which can be intuitively used by sliding and generate scores with precision; this should be exceptional game design).
* They can slide and submit a suggested position. This action should be exceptionally smooth and is the MOST IMPORTANT part of the game mechanics and the entire game.
* You should specify how the system decides the **final team guess**. For example, you can choose:

  * The average of all submitted suggestions.
  * The median of all submitted suggestions.
    Pick a simple rule and describe it clearly.
* Once the final team guess is set, everyone sees the team’s guess pointer on the main board, but still no target.

2.7 Reveal and scoring

* The hidden target is revealed with a clear animation.
* The system shows both the guess and the target on the spectrum, as well as the inner and outer scoring bands.
* The system calculates and displays the points earned this round.
* The scoreboard updates for both teams.

2.8 Next round or end of game

* If neither team has reached the winning score, the game moves to the next round and switches the active team.
* If a team reaches the winning score, show an end-of-game state with:

  * The winning team.
  * Total scores.
  * A simple “Start New Game” action that brings everyone back to a fresh setup.

---

### 3. Screens And Visual Behaviour

Describe, in concrete terms, what is on each screen and how it behaves visually. You do not need to specify colors or art style in detail, but you should describe the important visual elements and animations.

3.1 Laptop “main board” view
Design a main board view that is shown on the laptop and can be glanced at by everyone in the room. It should:

* Show team names and scores at all times.
* Show whose turn it is and who the Psychic is.
* Show the spectrum line with left and right labels.
* Show the team’s guess pointer when it is set.
* Show the target position only after the reveal.
* Show clear feedback during scoring, such as highlighted bands and numeric points.

3.2 Player phone view in lobby
Describe:

* The simple screen where a player enters their name and chooses a team.
* How they can see who else is in the lobby and on which team.

3.3 Player phone view during their team’s turn (non-Psychic)
Describe:

* What they see during clue and discussion (spectrum labels, team, round info).
* The interaction used to suggest a guess (for example, a slider with a “Submit” button).
* What they see after their suggestion is accepted or after the final team guess is decided.

3.4 Player phone view for the Psychic
Describe:

* The extra elements they see: spectrum card, hidden target position, and a message that reminds them to speak the clue out loud.
* How the interface hides the target from everyone else nearby.

3.5 Player phone view when it's not their team's turn
Describe:

* What they see during clue and discussion (spectrum labels, psychic name, round info, team scores).
* How the main team's guesses are shown to them
* How the reveal animation works.

3.6 Reveal animation
Describe a **simple but clear animation** for reveal. For example:

* The target pointer could slide or fade into view from behind a mask on the spectrum line.
* The inner and outer scoring bands could light up briefly.
* The points gained this round could appear near the active team’s score and then merge into the scoreboard.

---

### 4. Player Inputs And Controls

List and describe all the interactions in complete sentences so you or another instance of you can implement them.

4.1 Joining

* Players open the link, type a name, tap a button to join Team A or Team B, and then tap “Join Game”.

4.2 Team names

* Describe how and where players can rename teams, and whether this is restricted to one player or allowed for everyone.

4.3 Becoming the Psychic

* When it is a team’s turn, all members of that team see a “Become Psychic” button.
* When one player taps it, they become the Psychic and the button disappears for others.

4.4 Suggesting and locking guesses

* Describe clearly how players submit a guess position on the spectrum (for example, drag slider, tap a position, then tap “Submit”).
* Describe how long this phase lasts and whether there is a simple countdown timer.
* Describe exactly how the final team guess is determined from the individual suggestions.

4.5 Basic controls for the host or everyone

* Describe how the game can be started from the lobby.
* Describe how a game can be restarted or a new game can be created after one ends.
* Describe any simple safeguards, such as a confirmation before resetting scores.

---

### 5. Simple Technical Outline (High Level)

You do not need code, but you should provide a brief, clear outline that a developer can understand.

Explain at a high level:

* That there is a single server process running on the laptop which keeps the game state.
* That every phone and the laptop main board connect to this server and receive state updates so that everyone sees the same thing.
* That the game logic (cards, targets, scoring, turn order) runs on the server so that players cannot cheat by changing their local state.
* That the server sends state changes to all connected devices whenever something important happens (for example, new round, new Psychic, guess locked, reveal, score update).
* That if a player refreshes their browser, they can rejoin the current game by entering the same name and choosing their team again, and the server will send them the current state.

You can mention any approach to real-time updates that you find simple and reliable. You do not need to go deep into infrastructure or performance concerns, because this is only for one small group on one network.

---

## D. Output Style

* Do not just restate the rules. Assume you fully understand them and make concrete design decisions where needed.
* Provide a **structured product specification** with clear headings and full sentences.
* Be very concrete and specific. Avoid vague phrases like “add some animations”. Instead, say exactly **what moves, when it moves, and why it helps players understand what is happening**.
* Keep the design **simple enough** that one instance of AI model can build it quickly for a single house party, but detailed enough that they do not need to guess any important behaviour.
