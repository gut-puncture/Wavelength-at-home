// The line to the laptop. Reconnects by itself; driven by events, so a quiet waiting screen runs no timers.
export function connect({ hello, onMessage, onStatus }) {
  let ws = null, tries = 0, retryTimer = null, checkTimer = null, pingN = 0, closed = false, heard = 0;
  const url = (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws';

  function open() {
    clearTimeout(retryTimer); retryTimer = null;
    if (closed) return;
    if (ws) { ws.onopen = ws.onclose = ws.onmessage = ws.onerror = null; try { ws.close(); } catch { /* gone */ } }
    onStatus(tries ? 'lost' : 'connecting');
    const sock = ws = new WebSocket(url);
    sock.onopen = () => {
      tries = 0;
      sock.send(JSON.stringify(hello()));
      if (document.visibilityState === 'hidden') sock.send('{"t":"vis","on":false}');
      onStatus('open');
    };
    sock.onmessage = (e) => { heard = Date.now(); clearTimeout(checkTimer); checkTimer = null; onMessage(e.data); };
    sock.onclose = sock.onerror = () => {
      if (sock !== ws || retryTimer) return;
      onStatus('lost');
      retryTimer = setTimeout(open, Math.min(2000, 300 * 2 ** tries++));
    };
  }
  const isOpen = () => ws && ws.readyState === 1;
  // After the phone wakes or the Wi-Fi returns: is the line really alive? If not, reconnect at once.
  function check() {
    if (!isOpen()) { tries = 0; return open(); }
    ws.send(JSON.stringify({ t: 'ping', n: ++pingN }));
    clearTimeout(checkTimer);
    checkTimer = setTimeout(() => { tries = 0; open(); }, 1500);
  }
  document.addEventListener('visibilitychange', () => {
    const on = document.visibilityState !== 'hidden';
    if (isOpen()) ws.send(JSON.stringify({ t: 'vis', on }));
    if (on) check();
  });
  addEventListener('online', check);
  // A line can die without a word while the screen stays on. A touch on a screen that has heard nothing
  // for a while asks first, so nobody keeps pressing a picture of the past. No timer runs on a quiet screen.
  addEventListener('pointerdown', () => { if (Date.now() - heard > 5000 && !checkTimer && !retryTimer) check(); }, true);
  addEventListener('pageshow', (e) => { if (e.persisted) check(); });
  open();
  return {
    send(text) { if (isOpen()) { ws.send(text); return true; } return false; },
    kill() { if (ws) ws.close(); },          // drop the line (used by the checks to act out a Wi-Fi blip)
    stop() { closed = true; clearTimeout(retryTimer); if (ws) ws.close(); },
  };
}
