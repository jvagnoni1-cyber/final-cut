// Shared client networking: Socket.IO connection, server clock sync, timers.
/* global io */

export function connect({ onState, onStatus } = {}) {
  const socket = io({ transports: ['websocket', 'polling'], reconnectionDelay: 500, reconnectionDelayMax: 3000 });
  const net = { socket, offset: 0, rtt: 999, state: null };

  const sync = async () => {
    for (let i = 0; i < 4; i++) {
      const t0 = Date.now();
      const r = await new Promise((res) => socket.timeout(2000).emit('time', t0, (err, v) => res(err ? null : v)));
      if (!r) continue;
      const t1 = Date.now();
      const rtt = t1 - t0;
      if (rtt < net.rtt) { net.rtt = rtt; net.offset = r.server - (t0 + rtt / 2); }
    }
  };
  socket.on('connect', () => { net.rtt = 999; sync(); onStatus?.('online'); });
  socket.on('disconnect', () => onStatus?.('offline'));
  socket.io.on('reconnect_attempt', () => onStatus?.('reconnecting'));
  socket.on('state', (s) => {
    // If we have no clock sync yet, fall back to the payload's timestamp.
    if (net.rtt === 999) net.offset = s.serverNow - Date.now();
    net.state = s;
    onState?.(s);
  });
  net.emit = (ev, data) => new Promise((res) => socket.timeout(6000).emit(ev, data, (err, v) => res(err ? { error: 'The connection timed out. Try again.' } : v)));
  net.now = () => Date.now() + net.offset;
  /** ms left in the current phase (frozen while paused). */
  net.remaining = (s = net.state) => {
    if (!s) return 0;
    if (s.paused) return s.remainingMs || 0;
    if (s.endsAt == null) return Infinity;
    return Math.max(0, s.endsAt - net.now());
  };
  return net;
}

export function $(sel, root = document) { return root.querySelector(sel); }
export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style' && typeof v === 'object') for (const [sk, sv] of Object.entries(v)) { if (sk.startsWith('--')) el.style.setProperty(sk, sv); else el.style[sk] = sv; }
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  return el;
}
