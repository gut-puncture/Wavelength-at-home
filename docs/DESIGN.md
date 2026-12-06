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
| Dial | half crown: 21 fronds, 8 pairs of leaflets each, on a ground line |
| Answer | five petals from the centre, tips past the crown; a line at the exact spot |
| Marker | 18 px ring; yours 24 px solid; closest pale; same spot: in a row towards the centre |
| Name | flag on a pole above the crown; yours solid cream; closest pale, with "closest" |
| Needle | hollow while the guess can move, solid once locked |
| Lock | cream arcs close in from both ends; the button fills with night left to right |
| Bet | the side not picked goes dark |
| Main action | filled leaflet, corners 30 8 30 8 px, 56 to 68 px tall; Next sits right, every other action left |
| Other actions | underlined words, 48 px tall |
| Name box | 34 px Fraunces on a 3 px line |
| Score | name, score, colon, score, name; acting team cream, other dusk |
| Round result | under the dial: petal swatch, points, team; the bet beside it |
| Join | the tree with one flower |
| Game over | the tree in full flower, winner, score, mind reader |
| Sound | plucked strings on the big screen, after one click (bottom right) |

## Layout

Phone, top to bottom: score, sky for the name flags (takes all spare height), dial, caption, card ends, sentence, action, bottom row (swap card, end game, skip my turn, each in a fixed place).
Big screen: score; card ends standing on the ground line at the feet of the dial; result under it; sentence at the bottom.
Checked by `npm run play` at 320x568, 360x800, 390x844, 430x932, 1366x768, 1920x1080.
