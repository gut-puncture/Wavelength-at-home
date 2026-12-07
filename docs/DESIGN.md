# The gulmohar look: values

Files: `client/look/gulmohar/` (`look.js`, `look.css`, `sound.js`, two fonts). Default look in `shared/config.js`.

## Colour (one meaning each)

| Name | Value | Means |
|---|---|---|
| night | `#16110E` | background |
| cream | `#FFF1DC` | people and words; a solid cream dot is you |
| dusk | `#CDBDA8` | words that wait; the team not acting; the losing team |
| line | `#7A6B5C` | rules under headings, disabled edges |
| leaf | `#3F7D2F` | the crown's leaflets |
| bark | `#6E5540` | the crown's ribs and the ground line |
| deep | `#C2210F` | outer petals, 2 points; the exact line |
| scarlet | `#F2452A` | petals, 3 points |
| pale | `#FFE7A6` | middle petal, 4 points; the closest player |

## Type

| Use | Font | Phone | Big screen |
|---|---|---|---|
| Name, card ends, scores, headlines | Fraunces 600 | 18 to 58 px | 4 to 14 vh |
| Sentences, names, buttons | Figtree 500 to 700 | 16 to 20 px | 3.6 to 5 vh |

## Components

| Thing | Form |
|---|---|
| Dial | half crown: 21 fronds, 8 pairs of leaflets each, on a ground line; each frond is its own picture |
| Leaning fronds | while a marker moves, the fronds within 2 fronds of it lean away by up to 4.2 degrees (0.2 s, a small overshoot) and stand back 0.24 s after it rests; your own stay parted while your finger is down |
| Blossoms | the tree keeps the score: a small scarlet flower with a pale centre for every point. Two teams: left half for the left team, right half for the right team, two a point. One team: the whole crown, one a point. Blossoms just earned open (0.36 s, one after another) |
| Picked up | a cream ring opens round your marker while your finger is on the dial |
| Answer | five petals from the centre, tips past the crown; a line at the exact spot |
| Marker | 18 px ring; yours 24 px solid; closest pale; same spot: in a row towards the centre |
| Name | flag on a pole above the crown; yours solid cream; closest pale, with "closest"; a pole never crosses another pole, plate or marker (it leans away, or the name joins the "+N more" count) |
| Needle | hollow while the guess can move, solid once locked |
| Lock | cream arcs close in from both ends; the button fills with night left to right |
| Bet | the side not picked goes dark |
| Main action | filled leaflet, corners 30 8 30 8 px, 56 to 68 px tall; Next sits right, every other action left |
| Other actions | underlined words, 48 px tall |
| Name box | 34 px Fraunces on a 3 px line |
| Score | name, score, colon, score, name; acting team cream, other dusk; under it in dusk 16 px: "your team" below your own team, and "First to 10" or "Last turn"; a name too long for its side moves above the numbers |
| Reveal | one burst: all five petals open together in 0.3 s, a little past their size and back; lock to result readable is about 0.65 s. A 4 drops six pale petals; a miss drops four leaves; dead centre (needle within 0.8 of the target) puts the whole tree in pale flower for a second. The new score lands with a small bounce. Until the flower has opened (about 0.4 s) the old score stays up and the caption is empty; then "+N for <team>" (or "0 The needle missed"), and the needle takes the colour of the petal it hit |
| Fixed rooms | on a phone in play the sentence (3 lines), the caption (68 px) and the action keep a fixed height, so the dial never moves when words change; a long sentence steps its type down to 16 px |
| Room | on a phone the words and the crown share one column: 24 px from each side (20 on short phones, 16 on phones under 360 wide); 14 px above the score and 16 below the last row; 14 px between the sentence and its button, 8 between the button and the quiet links; the dial's touch area still runs edge to edge |
| Words | never broken inside a word: card ends, team names and roster names step down in size or change layout until they fit (card ends 18 px at the smallest) |
| Tall phone | spare height becomes larger words (`--grow`), then three even gaps (`--air`): under the score, under the card ends, under the action |
| Late join | big screen, during play: 13vh QR code and the address, top left under the score |
| Hold buttons | a tap under 0.5 s shakes the button and reads "Hold, don't tap" for 1.8 s |
| Round result | under the dial: points, team, and under the team one quiet line about the round in dusk 16 px (`reaction()` in `client/core/status.js`: 16 lines for each score, taken in turn through the night, plus rare ones); the bet below. Hidden on phones under 360 wide when there is a bet line |
| In the hand | a tick for each frond the finger crosses, a short buzz at the lock, a double one at the reveal. Android vibrates; an iPhone (iOS 18 and later) ticks through a hidden switch |
| Join | the tree with one flower, and one blossom for each person already in; a blossom pops in as someone joins while you type |
| Lobby | a name that has just arrived slides in from the left over 0.3 s; nothing else moves |
| Clue giver | the flower opens (the reveal's 0.3 s burst, no petals, no sound) when the target arrives and again after a swap; new card ends rise 8 px into place over 0.28 s, the right end 0.05 s behind. After a swap the link's place reads "Swapped" |
| Bet | the picked side presses in (0.26 s) and the other half of the dial darkens over 0.16 s |
| Taps | every button that does something gives one 10 ms tick in the hand |
| Game over | the tree in full flower, winner, score, mind reader. The five flowers open one after another, 70 ms apart, the middle one first; the headline and the lines under it rise in; a three-beat buzz in the hand. A phone that arrives late or refreshes sees it already open |
| Sound | plucked strings on the big screen, after one click (bottom right). The hold is silent; the lock is one string sliding up for a third of a second and a soft knock; the reveal is one quick note a point as the flower finishes opening |

## Layout

Phone, top to bottom: score, sky for the name flags (takes all spare height), dial, caption, card ends, sentence, action, bottom row (swap card, end game, skip my turn, each in a fixed place).
Big screen: score; card ends standing on the ground line at the feet of the dial; result under it; sentence at the bottom.
Checked by `npm run play` at 320x568, 360x800, 390x844, 430x932, 1366x768, 1920x1080.
