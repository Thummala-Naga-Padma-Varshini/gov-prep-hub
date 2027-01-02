/* arena-bridge.js — shared state + real room connection for Gov Prep Hub & Friend Arena
   - Same-browser tabs: BroadcastChannel + localStorage message log
   - Cross-device: PeerJS WebRTC DataChannel (6-character room code)
*/
(function (global) {
  'use strict';

  var CHANNEL_NAME = 'friends_arena_sync_v2';
  var STORAGE_KEY  = 'friends_arena_bridge_state_v2';
  var MSG_PREFIX   = STORAGE_KEY + '_msg_';
  var PEER_PREFIX  = 'farena-v2-';

  var bc = ('BroadcastChannel' in window) ? new BroadcastChannel(CHANNEL_NAME) : null;

  var clientId = (function () {
    if (!global.__arenaClientId) {
      global.__arenaClientId = 'c_' + Math.random().toString(36).slice(2, 9);
    }
    return global.__arenaClientId;
  })();

  var role = null;        // 'host' | 'guest' | null
  var roomCode = null;
  var subject = 'Reasoning';
  var myName = 'Maya Lin';
  var players = [];
  var connected = false;

  var peer = null;
  var dataConn = null;

  var changeListeners = [];
  var messageListeners = [];

  function now() { return Date.now(); }
  function safeParse(str, fallback) { try { return JSON.parse(str); } catch (_) { return fallback; } }

  function makeCode() {
    var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    var out = '';
    for (var i = 0; i < 6; i++) out += chars.charAt(Math.floor(Math.random() * chars.length));
    return out;
  }

  function normalizeCode(code) {
    return String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  }

  /* -------- shared snapshot -------- */

  function readState() {
    return safeParse(localStorage.getItem(STORAGE_KEY) || '{}', {}) || {};
  }

  function writeState(patch) {
    var prev = readState();
    var next = Object.assign({}, prev, patch, { updatedAt: now() });
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch (_) {}
    broadcastLocal({ type: 'state_update', state: next });
    return next;
  }

  function clearState() {
    try { localStorage.removeItem(STORAGE_KEY); } catch (_) {}
    broadcastLocal({ type: 'state_update', state: {} });
  }

  function onChange(cb) { if (typeof cb === 'function') changeListeners.push(cb); }
  function onMessage(cb) { if (typeof cb === 'function') messageListeners.push(cb); }
  function notifyChange(s) { changeListeners.forEach(function (fn) { try { fn(s); } catch (_) {} }); }
  function notifyMessage(m) { messageListeners.forEach(function (fn) { try { fn(m); } catch (_) {} }); }

  /* -------- local broadcast (same browser) -------- */

  function broadcastLocal(payload) {
    var packet = Object.assign({ from: clientId, ts: now() }, payload);

    if (bc) { try { bc.postMessage(packet); } catch (_) {} }

    if (packet.type !== 'state_update') {
      try { localStorage.setItem(MSG_PREFIX + clientId + '_' + now(), JSON.stringify(packet)); } catch (_) {}
    }

    if (packet.type === 'state_update') {
      notifyChange(packet.state);
    }
  }

  if (bc) {
    bc.onmessage = function (event) { if (event.data) handleIncoming(event.data); };
  }

  window.addEventListener('storage', function (event) {
    if (!event.key || !event.newValue) return;
    if (event.key === STORAGE_KEY) {
      notifyChange(safeParse(event.newValue, {}));
      return;
    }
    if (event.key.indexOf(MSG_PREFIX) === 0) {
      var msg = safeParse(event.newValue, null);
      if (msg) handleIncoming(msg);
    }
  });

  /* -------- snapshot helpers -------- */

  function buildSnapshot(statusText) {
    return {
      role: role,
      roomCode: roomCode,
      subject: subject,
      connected: connected,
      players: players.slice(),
      status: statusText || (connected ? 'Connected' : 'Waiting for friend'),
      updatedAt: now()
    };
  }

  function emitState(statusText) {
    var snap = buildSnapshot(statusText);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(snap)); } catch (_) {}
    broadcastLocal({ type: 'state_update', state: snap });
  }

  function addPlayer(name, id) {
    if (!id) id = 'p_' + Math.random().toString(36).slice(2, 7);
    if (!players.some(function (p) { return p.id === id; })) {
      players.push({ id: id, name: name || 'Friend' });
      return true;
    }
    return false;
  }

  /* -------- PeerJS (cross-device) -------- */

  function ensurePeer(id, onOpen, onError) {
    if (typeof global.Peer !== 'function') { onError && onError(new Error('PeerJS not loaded')); return; }
    if (peer && !peer.destroyed) {
      if (peer.open) onOpen && onOpen();
      else peer.on('open', function () { onOpen && onOpen(); });
      return;
    }
    peer = id ? new global.Peer(id) : new global.Peer();
    peer.on('open', function () { onOpen && onOpen(); });
    peer.on('error', function (err) { onError && onError(err); });
  }

  function wireDataConn(conn) {
    dataConn = conn;
    conn.on('open', function () {
      if (role === 'guest') {
        conn.send({ type: 'JOIN_REQ', code: roomCode, guestId: clientId, guestName: myName });
      }
    });
    conn.on('data', function (data) { handleIncoming(data); });
    conn.on('close', function () {
      if (role === 'host') { connected = false; emitState('Peer disconnected'); }
    });
  }

  /* -------- incoming -------- */

  function handleIncoming(msg) {
    if (!msg || msg.from === clientId) return;

    if (msg.type === 'state_update') {
      notifyChange(msg.state || {});
      return;
    }

    if (msg.type === 'JOIN_REQ' && role === 'host' && normalizeCode(msg.code) === roomCode) {
      var guestId = msg.guestId || msg.from || ('g_' + Math.random().toString(36).slice(2, 7));
      addPlayer(msg.guestName || 'Friend', guestId);
      connected = true;

      var stateMsg = {
        type: 'ROOM_STATE',
        code: roomCode,
        subject: subject,
        hostName: myName,
        players: players.slice(),
        to: guestId
      };
      if (dataConn && dataConn.open) { try { dataConn.send(stateMsg); } catch (_) {} }
      broadcastLocal(stateMsg);

      emitState('Friend connected · ' + players.length + ' players');
      return;
    }

    if (msg.type === 'ROOM_STATE' && role === 'guest' && normalizeCode(msg.code) === roomCode) {
      subject = msg.subject || subject;
      players = [];
      addPlayer(msg.hostName || 'Host', 'host');
      (msg.players || []).forEach(function (p) { addPlayer(p.name, p.id); });
      addPlayer(myName, clientId);
      connected = true;
      emitState('Connected to Arena · Room ' + roomCode);
      return;
    }

    if (msg.type === 'ROOM_CLOSED' && normalizeCode(msg.code) === roomCode) {
      connected = false;
      emitState('Room closed');
      notifyMessage(msg);
      return;
    }

    if (msg.type === 'QUIZ_STARTED' && normalizeCode(msg.code) === roomCode) {
      notifyMessage(msg);
      return;
    }

    if (msg.type === 'PING' && normalizeCode(msg.code) === roomCode) {
      notifyMessage(msg);
    }
  }

  /* -------- public room API -------- */

  function hostRoom(opts) {
    opts = opts || {};
    role = 'host';
    roomCode = normalizeCode(opts.code || makeCode());
    subject = opts.subject || 'Reasoning';
    myName = opts.name || 'Maya Lin';
    players = [{ id: clientId, name: myName }];
    connected = false;

    writeState(buildSnapshot('Waiting for friend · Room ' + roomCode));
    return roomCode;
  }

  function startHostPeer(onReady, onError) {
    if (role !== 'host' || !roomCode) return;
    ensurePeer(PEER_PREFIX + roomCode, function () {
      onReady && onReady(roomCode);
    }, function (err) { onError && onError(err); });

    if (peer) {
      peer.on('connection', function (conn) { wireDataConn(conn); });
    }
  }

  function joinRoom(opts) {
    opts = opts || {};
    role = 'guest';
    roomCode = normalizeCode(opts.code);
    subject = opts.subject || 'Reasoning';
    myName = opts.name || 'Friend';
    players = [{ id: 'host', name: 'Host' }];
    connected = false;

    writeState(buildSnapshot('Connecting to room ' + roomCode + '…'));

    broadcastLocal({ type: 'JOIN_REQ', code: roomCode, guestId: clientId, guestName: myName });

    ensurePeer(null, function () {
      var targetId = PEER_PREFIX + roomCode;
      var conn = peer.connect(targetId, { reliable: true });
      wireDataConn(conn);
    }, function () {});

    var tries = 0;
    var timer = setInterval(function () {
      tries++;
      if (connected || tries > 8) { clearInterval(timer); return; }
      broadcastLocal({ type: 'JOIN_REQ', code: roomCode, guestId: clientId, guestName: myName });
    }, 700);

    return roomCode;
  }

  function startQuiz(extra) {
    if (!roomCode) return;
    var msg = Object.assign({ type: 'QUIZ_STARTED', code: roomCode, subject: subject, ts: now() }, extra || {});
    if (dataConn && dataConn.open) { try { dataConn.send(msg); } catch (_) {} }
    broadcastLocal(msg);
    notifyMessage(msg);
  }

  function leaveRoom() {
    if (roomCode) {
      var msg = { type: 'ROOM_CLOSED', code: roomCode };
      if (dataConn && dataConn.open) { try { dataConn.send(msg); } catch (_) {} }
      broadcastLocal(msg);
    }
    if (dataConn) { try { dataConn.close(); } catch (_) {} dataConn = null; }
    if (peer) { try { peer.destroy(); } catch (_) {} peer = null; }

    role = null; roomCode = null; players = []; connected = false;
    clearState();
    emitState('Ready');
  }

  function openArena(options) {
    options = options || {};
    var params = new URLSearchParams();
    if (options.subject)  params.set('subject', options.subject);
    if (options.joinCode) params.set('join', normalizeCode(options.joinCode));
    if (options.create)   params.set('create', '1');
    var q = params.toString();
    window.location.href = 'friend-arena.html' + (q ? '?' + q : '');
  }

  global.ArenaBridge = {
    /* state */
    readState: readState,
    writeState: writeState,
    clearState: clearState,
    onChange: onChange,
    onMessage: onMessage,
    /* navigation */
    openArena: openArena,
    /* room connection */
    hostRoom: hostRoom,
    startHostPeer: startHostPeer,
    joinRoom: joinRoom,
    startQuiz: startQuiz,
    leaveRoom: leaveRoom,
    /* helpers */
    makeCode: makeCode,
    getClientId: function () { return clientId; },
    STORAGE_KEY: STORAGE_KEY,
    CHANNEL_NAME: CHANNEL_NAME
  };
})(window);