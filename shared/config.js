// Every number and name the game is built on. Server and phones both read this file.
// To rename the game, change GAME_NAME. Nothing else holds the name.
export const GAME_NAME = 'Thoda Zyada';
// The look every phone gets (a folder in client/look). Any other can be tried with ?look=<folder>.
export const DEFAULT_LOOK = 'gulmohar';

export const DIAL_MAX = 1000;          // the dial runs 0..1000 (shown to people as 0 to 100.0)
export const TARGET_MIN = 50;          // the hidden target is never closer than this to an end
export const TARGET_MAX = 950;
// How far the needle may be from the target for each score: [distance, points]
export const BANDS = [[40, 4], [100, 3], [160, 2]];
export const BET_POINTS = 1;
export const DEAD_CENTRE = 8;           // a needle this close to the target is dead centre: no extra points, the screens make a fuss
export const WIN_SCORE = 10;           // two teams: first to this
export const TOGETHER_CARDS = 7;       // 2-3 players: this many cards, then a rating

export const HOLD_MS = 600;            // press-and-hold to lock a guess or a bet
export const HOLD_CANCEL_MOVE = 10;    // a marker moving this far (1.0 on the dial) cancels a hold
export const END_HOLD_MS = 3000;       // press-and-hold to end the game
export const AWAY_GRACE_MS = 10000;    // a phone away this long stops holding the room up
export const BET_WAIT_MS = 20000;      // after this the guessing team may reveal without a bet
export const REVEAL_LEAD_MS = 250;     // the reveal is scheduled this far ahead so every screen starts together
export const REVEAL_MIN_MS = 2500;     // nobody can move on from a reveal sooner than this

export const MAX_PLAYERS = 12;
export const NAME_MAX = 14;
export const TEAM_NAME_MAX = 20;
export const MOVE_SEND_MS = 33;        // a dragging phone sends, and the laptop passes on, at most one batch of positions per this many ms
// Five URL-safe digits carry three 10-bit fields: position, sample clock and speed.
export const MOVE_DIGITS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
export const MOVE_CLOCK_MOD = 1024;  // milliseconds before the sample clock wraps
export const MOVE_SPEED_UNIT = 0.016; // dial units per millisecond
