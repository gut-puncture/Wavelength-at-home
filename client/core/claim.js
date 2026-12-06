// "Rahul is already in this game. Is that you?" Asked on the join screen when the name typed
// belongs to a seat whose phone is away, so a seat is never taken by accident.
// Drawn into the look's join form through its hooks (docs/PROJECT.md), with the look's own button classes.
import { SEAT_ASK } from './status.js';

let open = null; // the question on show: { yes, no, go, input }
let watching = false;

function close() {
  if (!open) return;
  open.yes.remove(); open.no.remove();
  open.go.hidden = false;
  open.input.removeEventListener('input', close);
  open = null;
}

export function askIfSeat(app, name, onRefused) {
  const input = document.querySelector('[data-join-name]'), go = document.querySelector('[data-join-go]'), err = document.querySelector('[data-join-error]');
  if (!input || !go || !err) return onRefused && onRefused('name_taken'); // a look without the join hooks: refuse plainly
  close();
  const button = (cls, text, hook) => { const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.textContent = text; b.setAttribute(hook, ''); return b; };
  const yes = button('btn', SEAT_ASK.yes, 'data-join-claim'), no = button('link', SEAT_ASK.no, 'data-join-other');
  open = { yes, no, go, input };
  err.textContent = SEAT_ASK.question(name);
  go.hidden = true;
  err.after(yes, no);
  app.hush(); // "Yes" appears where Join was: a double tap on Join must not land on it
  const tapOk = () => app.tapsOpenIn() === 0;
  yes.addEventListener('click', () => { if (!tapOk()) return; close(); err.textContent = ''; app.join(name, onRefused, true); });
  no.addEventListener('click', () => { if (!tapOk()) return; close(); input.value = ''; err.textContent = SEAT_ASK.other; input.focus(); });
  input.addEventListener('input', close); // typing another name drops the question
  if (!watching) { watching = true; app.on('view', (v) => { if (v.you) close(); }); } // seated: the question is done
}
