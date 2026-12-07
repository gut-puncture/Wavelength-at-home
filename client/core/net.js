// Keep the last working line during a wake handshake. Only the new laptop greeting switches lines.
export function connect({ line, hello, onMessage, onStatus }) {
  let live = null, pending = null, status = 'connecting', stopped = false;
  let retry, deadline, cover, probe, interval, down = 0, tries = 0, heard = 0, replacing = 0;
  function state(s) {
    if (status !== s) { status = s; onStatus(s); }
  }
  function drop(sock) {
    if (!sock) return;
    sock.onopen = sock.onclose = sock.onerror = sock.onmessage = null;
    sock.close();
  }
  function offline(since = Date.now()) {
    if (down) return;
    down = since;
    state('connecting');
    cover = setTimeout(() => state('lost'), Math.max(0, down + 1000 - Date.now()));
  }
  function cancelProbe() { clearTimeout(probe); probe = null; }
  function send(text) {
    if (live?.readyState !== WebSocket.OPEN) return false;
    live.send(text);
    return true;
  }
  // A line opened while the screen is off says so as it opens, so a sleeping phone is never counted as here.
  function open(sock = new WebSocket(line.url + (document.hidden ? '&h=1' : '')), started = Date.now()) {
    clearTimeout(retry);
    cancelProbe();
    pending = sock;
    function failed(expired = false) {
      if (sock === live) {
        drop(live); live = null;
        offline();
        if (!pending) retryNow();
        return;
      }
      if (sock !== pending) return;
      clearTimeout(deadline);
      drop(pending); pending = null;
      // A failed replacement and a silent old line give us no usable connection.
      const silentSince = Math.max(replacing, heard);
      if (live && Date.now() - silentSince >= 1000) {
        drop(live); live = null;
        offline(silentSince);
      }
      if (!live) offline(started);
      let delay = [0, 100, 200][tries] ?? 150;
      if (down && Date.now() - down >= 10000) delay = 1000;
      if (expired) delay = 0;
      tries++;
      retry = setTimeout(() => open(), delay);
    }
    function receive(text) {
      if (sock === pending) {
        let greeting;
        try { greeting = JSON.parse(text); } catch { /* refuse an invalid greeting */ }
        if (sock.readyState !== WebSocket.OPEN || greeting?.t !== 'hi') { failed(); return; }
        clearTimeout(deadline); clearTimeout(cover);
        drop(live); live = sock; pending = null;
        down = tries = 0;
        hello();
        state('open');
      }
      if (sock !== live) return;
      heard = Date.now();
      cancelProbe();
      onMessage(text);
    }
    sock.onmessage = (e) => receive(e.data);
    sock.onopen = () => { if (document.hidden) sock.send('{"t":"vis","on":false}'); };
    sock.onclose = sock.onerror = () => failed();
    deadline = setTimeout(() => failed(true), Math.max(0, started + 600 - Date.now()));
    if (sock.readyState > WebSocket.OPEN) failed();
  }
  function retryNow() {
    tries = 1; // This is the immediate retry. The next failure waits 100 ms.
    open();
  }
  function wake() {
    if (stopped) return;
    clearTimeout(deadline);
    drop(pending); pending = null;
    replacing = Date.now();
    retryNow();
  }
  function check(silence) {
    if (!pending && !probe && Date.now() - heard >= silence && send('{"t":"ping"}')) {
      probe = setTimeout(wake, 1500);
    }
  }
  function watch() {
    clearInterval(interval);
    if (!document.hidden) interval = setInterval(() => check(4000), 4000);
  }
  function visibility() {
    send(JSON.stringify({ t: 'vis', on: !document.hidden }));
    if (document.hidden) {
      cancelProbe();
      if (pending?.readyState === WebSocket.OPEN) pending.send('{"t":"vis","on":false}');
    } else wake();
    watch();
  }
  const pageShow = (e) => { if (e.persisted) wake(); };
  const touch = () => check(5000);
  document.addEventListener('visibilitychange', visibility);
  addEventListener('online', wake);
  addEventListener('pageshow', pageShow);
  addEventListener('pointerdown', touch, true);
  watch();
  offline(line.started);
  const first = line.sock, buffered = line.messages;
  line.sock = line.messages = null;
  open(first, line.started);
  if (first.readyState === WebSocket.OPEN && line.hidden !== document.hidden) {
    first.send(JSON.stringify({ t: 'vis', on: !document.hidden }));
  }
  // Let the app and its look subscribe before delivering the buffered first view.
  queueMicrotask(() => { for (const data of buffered) first.onmessage?.({ data }); });
  return {
    send,
    kill() {
      if (stopped) return;
      drop(live); live = null;
      offline();
      wake();
    },
    stop() {
      stopped = true;
      clearTimeout(retry); clearTimeout(deadline); clearTimeout(cover); cancelProbe(); clearInterval(interval);
      drop(live); drop(pending); live = pending = null;
      state('lost');
      document.removeEventListener('visibilitychange', visibility);
      removeEventListener('online', wake);
      removeEventListener('pageshow', pageShow);
      removeEventListener('pointerdown', touch, true);
    },
  };
}
