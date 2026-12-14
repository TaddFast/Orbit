/* Orbit backend: gives the app the same shared database, user and room
   interfaces it had on Claude, but backed by Supabase. If no config is
   present, window.claude is left undefined and Orbit runs in offline preview. */
(function () {
  'use strict';
  const cfg = window.ORBIT_CONFIG || {};
  if (!cfg.url || !cfg.anonKey || !window.supabase) {
    console.info('Orbit: no backend configured, running in offline preview.');
    return;
  }
  window.ORBIT_WAIT = 60 * 60 * 1000; // allow time to sign in before the app gives up waiting

  const sb = window.supabase.createClient(cfg.url, cfg.anonKey, {
    auth: { persistSession: true, autoRefreshToken: true },
    realtime: { params: { eventsPerSecond: 20 } },
  });
  window.orbitSB = sb;
  const T = 'docs';

  /* ---------- sign in ---------- */
  function loginScreen() {
    return new Promise((resolve) => {
      const el = document.createElement('div');
      el.style.cssText = 'position:fixed;inset:0;z-index:200;display:grid;place-items:center;background:#0d0e14;color:#eceef6;font:15px Figtree,system-ui,sans-serif;padding:16px';
      el.innerHTML =
        '<form style="width:min(360px,100%);display:flex;flex-direction:column;gap:12px">' +
        '<h1 style="margin:0;font:700 28px \'Space Grotesk\',Figtree,sans-serif">Orbit</h1>' +
        '<p id="ob-sub" style="margin:0;color:#8b90a8">Sign in to join your friends.</p>' +
        '<input id="ob-email" type="email" autocomplete="email" placeholder="Email" required style="padding:11px 12px;border-radius:8px;border:1px solid #ffffff22;background:#242738;color:inherit;font:inherit">' +
        '<input id="ob-pass" type="password" autocomplete="current-password" placeholder="Password (6+ characters)" minlength="6" required style="padding:11px 12px;border-radius:8px;border:1px solid #ffffff22;background:#242738;color:inherit;font:inherit">' +
        '<button id="ob-go" type="submit" style="padding:11px;border-radius:8px;background:#5b8cff;color:#fff;font:600 15px inherit;border:0;cursor:pointer">Sign in</button>' +
        '<button id="ob-toggle" type="button" style="background:none;border:0;color:#8b90a8;cursor:pointer;font:inherit">New here? Create an account</button>' +
        '<p id="ob-msg" role="alert" style="margin:0;color:#f2a0a5;min-height:20px;font-size:13px"></p>' +
        '</form>';
      document.body.append(el);
      const $ = (s) => el.querySelector(s);
      let creating = false;
      const msg = (t) => { $('#ob-msg').textContent = t; };
      $('#ob-toggle').onclick = () => {
        creating = !creating;
        $('#ob-go').textContent = creating ? 'Create account' : 'Sign in';
        $('#ob-toggle').textContent = creating ? 'Already have an account? Sign in' : 'New here? Create an account';
        $('#ob-pass').autocomplete = creating ? 'new-password' : 'current-password';
        msg('');
      };
      $('form').onsubmit = async (e) => {
        e.preventDefault();
        const email = $('#ob-email').value.trim(), password = $('#ob-pass').value;
        $('#ob-go').disabled = true; msg('');
        try {
          const r = creating ? await sb.auth.signUp({ email, password }) : await sb.auth.signInWithPassword({ email, password });
          if (r.error) throw r.error;
          const user = r.data.session?.user;
          if (user) { el.remove(); return resolve(user); }
          msg('Account created. Confirm it from the email we sent, then sign in.');
        } catch (err) {
          msg(/invalid login/i.test(err.message) ? 'Wrong email or password.' : err.message || 'Something went wrong.');
        }
        $('#ob-go').disabled = false;
      };
      $('#ob-email').focus();
    });
  }
  let userP;
  const ensureUser = () => userP || (userP = (async () => {
    const { data } = await sb.auth.getSession();
    return data?.session?.user || loginScreen();
  })());

  /* ---------- database ---------- */
  const esc = (s) => s.replace(/[\\%_]/g, (m) => '\\' + m);
  const fail = (e) => {
    const x = new Error(e?.message || 'error');
    x.code = /doc_missing/.test(e?.message || '') ? 'invalid_argument' : 'unavailable';
    return x;
  };
  const copy = (o) => JSON.parse(JSON.stringify(o));
  const snap = (path, data) => ({
    id: path.split('/').pop(),
    exists: data != null,
    data: () => (data == null ? undefined : copy(data)),
    metadata: { fromCache: false },
  });

  const subs = new Set();
  const applyLocal = (path, data) => { for (const s of subs) if (s.wants(path)) s.apply(path, data); };

  function docSub(path, fn, onErr) {
    const s = {
      wants: (p) => p === path,
      apply: (p, d) => fn(snap(path, d)),
      refetch: async () => {
        const { data, error } = await sb.from(T).select('data').eq('path', path).maybeSingle();
        if (error) return onErr && onErr(fail(error));
        fn(snap(path, data ? data.data : null));
      },
    };
    subs.add(s); s.refetch();
    return () => subs.delete(s);
  }
  function colSub(col, fn, onErr) {
    const depth = col.split('/').length + 1, prefix = col + '/', map = new Map();
    const emit = () => fn({ docs: [...map.keys()].sort().map((p) => snap(p, map.get(p))), metadata: { fromCache: false } });
    const s = {
      wants: (p) => p.startsWith(prefix) && p.split('/').length === depth,
      apply: (p, d) => { d == null ? map.delete(p) : map.set(p, d); emit(); },
      refetch: async () => {
        const { data, error } = await sb.from(T).select('path,data').like('path', esc(prefix) + '%').limit(5000);
        if (error) return onErr && onErr(fail(error));
        map.clear();
        for (const r of data) if (r.path.split('/').length === depth) map.set(r.path, r.data);
        emit();
      },
    };
    subs.add(s); s.refetch();
    return () => subs.delete(s);
  }

  const db = {
    doc: (path) => ({
      get: async () => {
        const { data, error } = await sb.from(T).select('data').eq('path', path).maybeSingle();
        if (error) throw fail(error);
        return snap(path, data ? data.data : null);
      },
      set: async (v) => {
        const { error } = await sb.from(T).upsert({ path, data: v, updated_at: new Date().toISOString() });
        if (error) throw fail(error);
        applyLocal(path, v);
      },
      update: async (v) => {
        const { data, error } = await sb.rpc('update_doc', { p: path, v });
        if (error) throw fail(error);
        applyLocal(path, data);
      },
      delete: async () => {
        const { error } = await sb.from(T).delete().eq('path', path);
        if (error) throw fail(error);
        applyLocal(path, null);
      },
      onSnapshot: (fn, onErr) => docSub(path, fn, onErr),
    }),
    collection: (col) => ({
      onSnapshot: (fn, onErr) => colSub(col, fn, onErr),
      get: async () => {
        const depth = col.split('/').length + 1;
        const { data, error } = await sb.from(T).select('path,data').like('path', esc(col + '/') + '%').limit(5000);
        if (error) throw fail(error);
        return { docs: data.filter((r) => r.path.split('/').length === depth).sort((a, b) => (a.path < b.path ? -1 : 1)).map((r) => snap(r.path, r.data)), metadata: { fromCache: false } };
      },
    }),
  };

  // Live changes from other people. After a (re)connect, reload everything we are watching.
  const feed = sb.channel('orbit-docs')
    .on('postgres_changes', { event: '*', schema: 'public', table: T }, (evt) => {
      const path = evt.new?.path || evt.old?.path;
      if (path) applyLocal(path, evt.eventType === 'DELETE' ? null : evt.new.data);
    })
    .subscribe((status) => { if (status === 'SUBSCRIBED') for (const s of subs) s.refetch(); });

  /* ---------- online status, typing and lounge effects ---------- */
  let roomObj;
  function makeRoom(uid) {
    const ch = sb.channel('orbit-room', { config: { presence: { key: uid }, broadcast: { self: true } } });
    let peerCb = null, fxCb = null, last = null, ready = false;
    const emitPeers = () => {
      if (!peerCb) return;
      const st = ch.presenceState(), peers = [];
      for (const k in st) for (const m of st[k]) peers.push({ by: k, presence: m });
      peerCb({ peers });
    };
    ch.on('presence', { event: 'sync' }, emitPeers);
    ch.on('broadcast', { event: 'fx' }, ({ payload }) => fxCb && fxCb({ data: payload.data, by: payload.by }));
    ch.subscribe((st) => { if (st === 'SUBSCRIBED') { ready = true; if (last) ch.track(last); } });
    return {
      presence: async (p) => { last = p; if (ready) await ch.track(p); },
      onPeers: (fn) => { peerCb = fn; emitPeers(); },
      on: (ev, fn) => { if (ev === 'fx') fxCb = fn; },
      emit: async (ev, data) => { await ch.send({ type: 'broadcast', event: ev, payload: { data, by: uid } }); },
    };
  }

  /* ---------- the interface the app asks for ---------- */
  window.claude = {
    use: async (name) => {
      if (name === 'db') return db;
      if (name === 'user') {
        const u = await ensureUser();
        return {
          id: async () => u.id, isOwner: async () => false, can: async () => true, profiles: async () => ({}),
          email: async () => u.email || '',
          signOut: async () => { await sb.auth.signOut(); location.reload(); },
          changePassword: async (pw) => { const { error } = await sb.auth.updateUser({ password: pw }); if (error) throw error; },
        };
      }
      if (name === 'room') { const u = await ensureUser(); return roomObj || (roomObj = makeRoom(u.id)); }
      throw new Error('unsupported');
    },
  };

  /* ---------- in-app update bar ---------- */
  if (window.orbitDesktop) {
    window.orbitDesktop.onUpdateReady((version) => {
      const bar = document.createElement('div');
      bar.style.cssText = 'position:fixed;left:50%;bottom:76px;translate:-50% 0;z-index:90;display:flex;gap:12px;align-items:center;background:#10111a;color:#eceef6;border:1px solid #ffffff22;border-radius:12px;padding:10px 12px 10px 16px;box-shadow:0 12px 40px #0009;font:14px Figtree,system-ui,sans-serif';
      const t = document.createElement('span'); t.textContent = 'Orbit ' + version + ' is ready.';
      const go = document.createElement('button'); go.textContent = 'Restart to update';
      go.style.cssText = 'background:#5b8cff;color:#fff;border:0;border-radius:8px;padding:7px 12px;font:600 13px inherit;cursor:pointer';
      go.onclick = () => window.orbitDesktop.installUpdate();
      const later = document.createElement('button'); later.textContent = 'Later';
      later.style.cssText = 'background:none;border:0;color:#8b90a8;cursor:pointer;font:inherit';
      later.onclick = () => bar.remove();
      bar.append(t, go, later); document.body.append(bar);
    });
  }
})();
