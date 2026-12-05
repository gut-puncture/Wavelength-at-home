# The look

Written 2026-12-06, at the end of phase 3a of `docs/PROCESS.md`: three directions built as the finished dial screen, and a pick. The rest of the screens still wear the shared structure with no design of their own.

## The pick

**Canopy** is the default look (`DEFAULT_LOOK` in `shared/config.js`). The other two stay in `client/look/` and open with `?look=bloom` or `?look=leaf`. Shailesh's choice replaces this one whenever it comes.

Why Canopy, in his interest:

1. The tree he named is on the screen the moment anyone looks at it, from a phone or from across the room: one red crown. A gulmohar in flower is a bit too much, and that is also the game's name.
2. It is made for the room the game is played in. An evening, lights low, a television: a dark ground does not glare, and pale markers and names read from a sofa.
3. The reveal needs no explaining. The answer is light through the crown, and the brighter the light, the more points. In Bloom the order of the colours has to be learned (orange, red, then pale).
4. It is the furthest of the three from a look nobody chose. Bloom's pale ground and serif sit closest to that.

What Canopy gives up: red is on screen all the time, so the reveal is a change of light rather than the first appearance of colour. Bloom does that better, and Bloom's reveal looks most like the flower. If he prefers Bloom's reveal, that is the reason to switch.

Screenshots of all three: `.work/shots/directions/<name>-phone.png` (390 by 844), `-phone-360.png` (360 by 800), `-big.png` (1920 by 1080), and the same moment locking (`-lock`), betting (`-phone-bet`), revealed (`-reveal`) and as the clue giver sees it (`-phone-giver`). `node checks/shots.js bloom canopy leaf` stages the game and takes them again.

## The reference: the gulmohar

*Delonix regia*. From Madagascar, planted along Indian roads, school grounds and colony lanes since the nineteenth century. Krishnachura in Bengal, Vaaka in Kerala, the May-flower tree.

| What is true of the tree | Take | Leave |
|---|---|---|
| The flower has five petals. Four are alike, scarlet, spoon-shaped on a narrow stalk. The fifth stands upright, is a little larger, and is pale (white to yellow) streaked with red. Its streaks guide a sunbird to the nectar | The five slices of the target, with the middle one the pale one. The streaks as the mark of the exact answer (Bloom) | Drawing a flower as a picture anywhere |
| It flowers in the hottest weeks, April to June, when it has dropped most of its leaves. The crown is red with almost nothing else in it | The crown as one flat red shape (Canopy). Red arriving all at once (Bloom) | Sun, heat haze, summer props |
| The crown is a flat umbrella, wider than it is tall | The dial's half circle is already this shape. Nothing is added to make it a tree | Trunk, branches, a tree silhouette |
| The leaf is feathery: a midrib with 20 to 40 side ribs, each with rows of tiny paired leaflets. The leaflets fold shut at dusk and open at first light | The dial drawn as a midrib with paired leaflets, which also gives a scale fine enough to argue over (Leaf). Leaflets opening as the reveal (Leaf) | Leaf-shadow patterns behind things |
| Buds are green balls that split to show red. Ten long red stamens curve up from the centre | Green markers that turn red when proved right (Bloom) | Stamens as needles: tried on paper, it made people's markers and the team's needle look alike |
| After the first rain the petals lie as a red carpet on black road | The ground colour of Canopy: road and trunk after dark | Falling petals. It is confetti |
| Colours: scarlet leaning orange in sun, deeper where it turns from the light; the pale petal; yellow-green new leaf, deep green old leaf; grey-brown smooth bark | Every colour token below | Any colour not on the tree or around it |
| In memory: the end of exams, summer holidays, the walk home, friends under the one tree with shade | The game is friends arguing under one crown. Nothing more literal than that | Nostalgia text, school props |

## The organising idea

The product is one half circle that friends argue over, and one hidden answer that opens on it.

**The answer is the flower.** The target has five slices worth 2, 3, 4, 3 and 2. The flower has five petals, four alike and the middle one different. In every direction the target is drawn as five slices growing from the dial's centre, and the middle one is the pale one. This comes from the scoring, so it is true on every card.

**The dial is the crown.** A half circle wider than tall, with everyone gathered at its edge.

The three directions differ in one decision: what the tree's red is spent on.

## The three directions

Each brief was criticised once against Shailesh's brief and `.work/lessons.md` before any code. The faults found and the fixes are listed after the briefs.

### Bloom: red is the answer

The bare tree at noon in May. A pale ground, a thin dark branch for the dial, green buds for people. Nothing on the screen is red until the answer opens, so red means exactly one thing. The clue giver's phone is the only one in flower during a round.

| Token | Value | Reason |
|---|---|---|
| haze | `#F5EFE4` | The white-hot May sky behind a bare tree. The ground, so red has nothing to compete with |
| bark | `#33291F` | Trunk and twigs. All text, the branch, the needle, the buttons |
| dust | `#7A6C5D` | Bark seen through haze. Text on a screen that is only waiting |
| bud | `#6F8F2F` | The green bud before it splits. A person not yet proved right |
| scarlet, flame | `#DB2B1C`, `#F0643A` | The petal, and the petal in sun. The 3-point and 2-point slices |
| standard | `#FFE9A6` | The pale fifth petal. The 4-point slice, with red streaks pointing at the exact target |

- Type: Fraunces 600 for the card's two ends, the name and the score (a soft, slightly odd serif for the thing people read aloud). Figtree 500 to 700 for the sentence, names and buttons (open shapes that hold at 12 px).
- Boldness is spent on the reveal: the only red, and the only motion with a spring.
- Motion: petals unfurl from the centre in 560 ms with a slight overshoot, the outer pair first and the pale one last. Everything else is instant.

### Canopy: red is the dial

The tree at dusk in full flower. A dark ground, the dial as one solid red crown, people as pale markers standing on its edge, the needle a dark line across it. The answer is light coming through the crown: five shafts, the middle one the palest.

| Token | Value | Reason |
|---|---|---|
| tar | `#1B1512` | The road under the tree after dark, the trunk against the sky. The ground, and the needle |
| crown | `#D42A1C` | The leafless crown in flower. The dial: the thing being argued over |
| petal | `#F6E6CE` | The pale fifth petal. Text, people's markers, the lock closing in, the main button |
| dusk | `#A8968A` | The pale petal in poor light. Text on a screen that is only waiting |
| shaft | `#FFD772` | Low sun through branches. The 3-point light, and the marker that was closest |
| glow | `#F58B3A` | The same light at its edge. The 2-point light. The 4-point light is the petal colour at its brightest, `#FFF6DC` |

- Type: Bricolage Grotesque, two cuts. Condensed 800 for the card's two ends, the name and the score: it is narrow, so a long card end stays on two lines on a 360 px phone, and heavy enough to stand beside the red. Regular width 500 for everything else.
- Boldness is spent on the crown. The reveal is a change of light on it.
- Motion: heavy and slow. The crown parts over 700 ms, from the middle shaft outward, with no spring.

### Leaf: red is the people

The tree after the first rain, in full leaf. A deep green ground, the dial drawn as one feathery leaf (a midrib with 51 pairs of leaflets, one pair every 2.0 on the dial), and each person a red flower on it. The answer is light on five stretches of the leaf, where the leaflets open wide.

| Token | Value | Reason |
|---|---|---|
| shade | `#14301F` | Under the tree in July. The ground |
| frond | `#4E8A3A` | A grown leaflet. The dial |
| shoot | `#B9DC6A` | A new leaflet. The lit leaflets, and the lock closing in |
| rain, moss | `#EAF1DC`, `#8FA88A` | The washed sky between leaves, and the same in shade. Text, and waiting text |
| flower | `#F2442C` | The last flowers among new leaves. People's markers |
| standard | `#FFE9A6` | The pale fifth petal. The 4-point stretch, and the marker that was closest |

- Type: Instrument Serif italic for the card's two ends, the name and the score (the tree's own name is always printed in italic; the face is narrow and fine like the leaf). Instrument Sans 500 to 600 for everything else.
- Boldness is spent on the red markers against green: the people are the loudest thing on the screen.
- Motion: crisp. The lit leaflets come on in four steps over 380 ms, outer stretches first, as leaflets open at first light.

### The one round of criticism, and what changed

| Fault found | Fix |
|---|---|
| Bloom: a cream petal on a cream ground disappears | The pale petal is yellow-cream, streaked in scarlet, and always sits between two red ones |
| Bloom: green people and a red answer could read as right and wrong | Red is never used for an error anywhere; errors are in the text colour. The marker nearest the answer turns red, so red reads as "the answer", not "wrong" |
| Bloom: the screen before the reveal risks being bare | The card's two ends are set large and carry the screen |
| Canopy: a red mass on screen all night spends the boldness everywhere | Accepted as this direction's stance and said plainly. Red stays on the dial only: no red text, buttons or borders |
| Canopy: the 2-point light is close to the crown's red | Each shaft is outlined in the crown colour and carries its number |
| Leaf: leaflets look like a ruler, and nothing here is measured in units | No numbers on the scale and no longer or shorter ticks. They are a texture to judge distance by |
| Leaf: red names on green would vibrate | Only the dot is red. Names are in the text colour |
| All three: a drawn flower, falling petals or leaf shadows would be props | None are drawn. The only shapes are the dial, the markers and the five slices |

## The dial screen, part by part

These hold in all three directions. The code is `client/look/kit.js` and `kit.css`; a direction supplies its track, its five slices, its sizes and its stylesheet.

| Part | Decision | Reason |
|---|---|---|
| Order on a phone | Name and score at the top, the sentence in the open middle, then dial, card ends and buttons at the bottom | The dial sits where a thumb reaches it. The sentence says what to do, so it gets the room |
| The dial never moves in a guess | The sentence area takes the slack, and the space for one button is always kept | The lock button appears mid-guess; the dial must not shift under a finger |
| Card ends | Under the two ends of the dial, left one left, right one right | They name those two ends. No "or", no card frame |
| Markers | A dot exactly on the dial's edge; your own is larger with a ring | Yours is under your finger; the size says which is yours without colour |
| Name tags | Outside the half circle, upright, beside their marker. Tags that would overlap push each other apart along the arc and keep their order | Outside is where a dragging hand does not cover them, and the inside stays clear for the answer. Sliding apart avoids tags jumping as markers cross |
| Hairline to a marker | Only when a tag has been pushed well away from its dot | A line on every tag would be decoration |
| Needle | One line from the centre to the middle marker; thicker once locked | The team's guess; thickness says it can no longer move |
| The lock | The dial's edge fills from both ends towards the needle for 1.5 s, on every screen | The guess is closing in on one spot; it is large enough to see from the sofa, and a moving marker visibly stops it |
| The bet | The side the other team picked is tinted along the edge; holding fills that side | A bet is a claim about one side of the needle, so it is drawn on that side |
| The answer | Five slices from the centre, each with its points; a slice cut short by the end of the dial carries no number | Petals grow from the flower's centre; the numbers explain the score without a legend |
| The reveal | Opens only where the answer was hidden. The clue giver's phone, and a phone refreshed mid-reveal, show it already open | The clue giver saw it all along; replaying it would pretend otherwise |
| Closest marker | Takes the answer's colour, with its tag | "Priya was right" should be visible, not only written |
| Big screen | The same parts, larger: score in the middle of the top, the sentence, the dial, the card ends, the result line | One system. People who know the phone can read the television |
| Reduced motion | The answer appears without motion | For people who ask their phone for less movement |

## Fonts and size

All fonts are open-licence (SIL Open Font License), fetched once from Google Fonts as subsets of the 105 characters the game uses, and served from the laptop. Nothing loads from the internet during a game.

| Look | Fonts | First load, compressed (budget 150 KB) |
|---|---|---|
| canopy | Bricolage Grotesque condensed 800 (15.4 KB), regular 500 (16.3 KB) | 54.9 KB |
| bloom | Fraunces 600 (25.7 KB), Figtree (14.3 KB) | 63.4 KB |
| leaf | Instrument Serif italic (11.4 KB), Instrument Sans (23.9 KB) | 58.8 KB |

## Not done yet

- Join, lobby, clue-giver actions, game over and the two notices use the shared structure with the look's colours and type, and are not designed.
- On a tall phone (844 px) the middle of the dial screen is open space around the sentence. It is deliberate for now and is the first thing to revisit in phase 3b.
- Sound is still two beeps.
- `npm run perf` has not been re-run with the new look (the reveal's smoothness row, and the download row as the script measures it).
- No fresh player has checked the looks; that review belongs to phase 3b.
