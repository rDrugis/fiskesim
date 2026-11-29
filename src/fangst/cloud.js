// Fangstlogg: konto og synk mot Supabase (brukernavn + passord), lagret lokalt først.
// URL og «publishable»-nøkkelen er laget for å ligge åpent i nettsiden; tilgangsreglene i databasen
// (supabase/schema.sql) sørger for at hver bruker bare ser sitt eget.
export const SUPA = { url: 'https://kzyqoyzbeefzxurvaigr.supabase.co', key: 'sb_publishable_XzJRIfoWVFw_9_l0otpf5A_dR9n_-1E' };

const LS_SESSION = 'fiskesim.konto', LS_LOG = 'fiskesim.fangst';
// Supabase vil ha en e-postadresse: brukernavnet gjøres om til en intern adresse som aldri får e-post
export const userEmail = (u) => `${u}@brukere.fiskesim.app`;
export const cleanUser = (u) => String(u || '').trim().toLowerCase();
export const validUser = (u) => /^[a-z0-9_.-]{2,24}$/.test(u);
// banneord og skjellsord i brukernavn (norsk og engelsk). Tall som ligner bokstaver og skilletegn regnes med,
// så «f4en» og «f.a.e.n» også stoppes. Samme liste ligger som regel i databasen (supabase/schema.sql)
export const BAD = ['faen', 'fanden', 'helvete', 'jaevel', 'jaevl', 'javel', 'javl', 'satan', 'dritt', 'fitte', 'fitta', 'kuk', 'pikk', 'hore', 'horunge', 'rasshol', 'raevhol', 'neger', 'nigg', 'fuck', 'fck', 'shit', 'bitch', 'cunt', 'dick', 'cock', 'pussy', 'whore', 'slut', 'faggot', 'voldt', 'rape', 'retard', 'nazi', 'hitler', 'mongo', 'porn', 'sex'];
export const badUser = (u) => { const n = String(u).toLowerCase().replace(/[0]/g, 'o').replace(/[1!|]/g, 'i').replace(/3/g, 'e').replace(/4|@/g, 'a').replace(/5|\$/g, 's').replace(/7/g, 't').replace(/[^a-z]/g, ''); return BAD.some((w) => n.includes(w)); };

const ls = { get: (k, d) => { try { return JSON.parse(localStorage.getItem(k) || 'null') ?? d; } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* privat modus */ } } };

const rpc = (s, fn, body) => call('/rest/v1/rpc/' + fn, { method: 'POST', token: s.access_token, body });
export async function call(path, { method = 'GET', body, token, prefer } = {}) {
  const h = { apikey: SUPA.key, 'Content-Type': 'application/json' };
  if (token) h.Authorization = 'Bearer ' + token;
  if (prefer) h.Prefer = prefer;
  const r = await fetch(SUPA.url + path, { method, headers: h, body: body ? JSON.stringify(body) : undefined });
  const txt = await r.text(); let j = null; try { j = txt ? JSON.parse(txt) : null; } catch (e) { j = txt; }
  if (!r.ok) { const e = new Error((j && (j.msg || j.message || j.error_description || j.error)) || ('HTTP ' + r.status)); e.status = r.status; e.body = j; throw e; }
  return j;
}

const norErr = (e) => {
  const m = String(e && e.message || e);
  if (/invalid login|invalid_grant|Invalid login credentials/i.test(m)) return 'Feil brukernavn eller passord';
  if (/already registered|already exists|User already/i.test(m)) return 'Brukernavnet er tatt';
  if (/password.*(6|short|least)/i.test(m)) return 'Passordet må ha minst 6 tegn';
  if (/profiles_username_ok|Database error saving new user/i.test(m)) return 'Velg et annet brukernavn';
  if (/email.*not confirmed/i.test(m)) return 'Kontoen er ikke bekreftet (e-postbekreftelse er slått på i Supabase)';
  if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return 'Ingen nettforbindelse – fangsten er lagret på enheten og sendes senere';
  return m;
};

export class Cloud {
  constructor() { this.s = ls.get(LS_SESSION, null); this.log = ls.get(LS_LOG, []); if (!Array.isArray(this.log)) this.log = []; else this.log = this.log.filter((c) => c && typeof c === 'object' && c.client_id);
    if (this.s && (typeof this.s !== 'object' || !this.s.access_token)) this.s = null; this.listeners = new Set(); this.syncing = false; }
  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  emit() { for (const f of this.listeners) f(); }
  get user() { return this.s && this.s.username; }
  save() { ls.set(LS_LOG, this.log); this.emit(); }

  async session() {
    if (!this.s) return null;
    if (Date.now() / 1000 < this.s.expires_at - 60) return this.s;
    try { this.setSession(await call('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: this.s.refresh_token } }), this.s.username); }
    catch (e) { if (e.status === 400 || e.status === 401) { this.s = null; ls.set(LS_SESSION, null); this.emit(); } throw e; }
    return this.s;
  }
  setSession(j, username) {
    this.s = { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: j.expires_at || Math.floor(Date.now() / 1000) + (j.expires_in || 3600), username, uid: j.user && j.user.id };
    ls.set(LS_SESSION, this.s); this.emit();
  }
  async login(u, pw) {
    u = cleanUser(u); if (!validUser(u)) throw new Error('Brukernavn: 2–24 tegn, bare a–z, 0–9, punktum, bindestrek og understrek');
    try { this.setSession(await call('/auth/v1/token?grant_type=password', { method: 'POST', body: { email: userEmail(u), password: pw } }), u); }
    catch (e) { throw new Error(norErr(e)); }
    await this.sync().catch(() => {});
  }
  async register(u, pw) {
    u = cleanUser(u); if (!validUser(u)) throw new Error('Brukernavn: 2–24 tegn, bare a–z, 0–9, punktum, bindestrek og understrek');
    if (badUser(u)) throw new Error('Velg et annet brukernavn');
    if (String(pw).length < 6) throw new Error('Passordet må ha minst 6 tegn');
    let j; try { j = await call('/auth/v1/signup', { method: 'POST', body: { email: userEmail(u), password: pw, data: { username: u } } }); }
    catch (e) { throw new Error(norErr(e)); }
    if (!j.access_token) throw new Error('Kontoen ble laget, men e-postbekreftelse er slått på i Supabase – slå den av, så virker innlogging');
    this.setSession(j, u); await this.sync().catch(() => {});
  }
  logout() { this.s = null; ls.set(LS_SESSION, null); this.emit(); }

  // ---- fangstene ----
  add(c) { c.client_id = c.client_id || (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random()); c.dirty = true; this.log.unshift(c); this.sort(); this.save(); this.sync().catch(() => {}); return c; }
  update(id, patch) { const c = this.log.find((x) => x.client_id === id); if (!c) return; Object.assign(c, patch, { dirty: true }); if ('env' in patch && (c.gitt || c.andres_navn) && this.user) c.giPending = true; this.sort(); this.save(); this.sync().catch(() => {}); }
  remove(id) { const c = this.log.find((x) => x.client_id === id); if (!c) return; c.deleted = true; c.dirty = true; this.save(); this.sync().catch(() => {}); }
  sort() { this.log.sort((a, b) => (b.caught_at > a.caught_at ? 1 : -1)); }
  list() { return this.log.filter((c) => !c.deleted); }

  // send det som ikke er sendt, og hent det som ligger på kontoen (annen enhet)
  // admin: profiles.is_admin for innlogget bruker
  async isAdmin() { const s = await this.session(); if (!s) return false; const r = await call(`/rest/v1/profiles?select=is_admin&id=eq.${s.uid}`, { token: s.access_token }); return !!(r && r[0] && r[0].is_admin); }
  // admin: alle andre brukeres fangster, med brukernavn (RLS slipper bare admin gjennom)
  async everyone() {
    const s = await this.session(); if (!s) return [];
    const [rows, profs] = await Promise.all([call(`/rest/v1/catches?select=*&user_id=neq.${s.uid}&order=caught_at.desc&limit=10000`, { token: s.access_token }), call('/rest/v1/profiles?select=id,username', { token: s.access_token })]);
    const nm = new Map((profs || []).map((p) => [p.id, p.username]));
    return (rows || []).map((r) => Object.assign(fromRow(r), { user: nm.get(r.user_id) || 'ukjent' }));
  }
  // «Andres fisk» med brukernavn: en kopi logges på kontoen deres (teller for dem). Endres eller fjernes navnet, flyttes/fjernes kopien.
  async give(s) {
    for (const c of this.log.filter((x) => x.giPending && !x.deleted)) {
      const navn = c.andres && c.andres_navn && c.andres_navn !== this.user ? c.andres_navn : null;
      try {
        if (navn) { await rpc(s, 'gi_fangst', { mottaker: navn, rad: toRow(c) }); c.gitt = navn; c.giFeil = null; }
        else if (c.gitt) { await rpc(s, 'fjern_gitt', { cid: c.client_id }); c.gitt = null; c.giFeil = null; }
        c.giPending = false;
      } catch (e) {
        if (/fant_ikke_bruker/.test(e.message)) { c.giFeil = `fant ingen bruker «${navn}»`; c.giPending = false; }
        else if (/for_mange/.test(e.message)) { c.giFeil = 'du har logget 75 fangster på andre siste døgn – prøver igjen senere'; }
        else if (/gi_fangst|fjern_gitt|function|404/i.test(e.message) || e.status === 404) { c.giFeil = 'ikke satt opp i databasen ennå'; }
        else throw e;
      }
    }
  }
  async userExists(u) { const s = await this.session(); if (!s) return null; try { return !!(await rpc(s, 'finnes_bruker', { navn: cleanUser(u) })); } catch (e) { return null; } }
  async sync() {
    if (!this.s || this.syncing) return; this.syncing = true; this.emit();
    try {
      const s = await this.session(); if (!s) return;
      const del = this.log.filter((c) => c.dirty && c.deleted), up = this.log.filter((c) => c.dirty && !c.deleted);
      for (const c of del) { if (c.gitt) { try { await rpc(s, 'fjern_gitt', { cid: c.client_id }); } catch (e) { /* prøves ikke igjen */ } }
        await call(`/rest/v1/catches?client_id=eq.${encodeURIComponent(c.client_id)}`, { method: 'DELETE', token: s.access_token }); }
      if (up.length) {
        const post = (rows) => call('/rest/v1/catches?on_conflict=user_id,client_id', { method: 'POST', token: s.access_token, prefer: 'resolution=merge-duplicates,return=minimal', body: rows });
        // andres_navn er en ny kolonne; finnes den ikke i databasen ennå, sendes fangsten uten (navnet blir liggende lokalt)
        try { await post(up.map(toRow)); } catch (e) { if (!/andres_navn|logget_av/.test(e.message)) throw e; await post(up.map((c) => { const r = toRow(c); delete r.andres_navn; delete r.logget_av; return r; })); }
      }
      await this.give(s);
      this.log = this.log.filter((c) => !(c.dirty && c.deleted)); for (const c of up) c.dirty = false;
      const rows = await call(`/rest/v1/catches?select=*&user_id=eq.${s.uid}&order=caught_at.desc&limit=5000`, { token: s.access_token });
      const have = new Map(this.log.map((c) => [c.client_id, c]));
      for (const r of rows) { const c = fromRow(r), o = have.get(c.client_id); if (!o) this.log.push(c); else if (!o.dirty) Object.assign(o, c); }
      this.sort(); ls.set(LS_LOG, this.log); this.lastSync = Date.now(); this.err = null;
    } catch (e) { this.err = norErr(e); throw e; } finally { this.syncing = false; this.emit(); }
  }
  // toppliste mellom alle med konto: bare tall per bruker (ingen posisjoner), fra databasefunksjonen public.toppliste
  async topp(fra, til) {
    const s = await this.session(); if (!s) return null;
    return call('/rest/v1/rpc/toppliste', { method: 'POST', token: s.access_token, body: { fra: fra.toISOString(), til: til.toISOString() } });
  }
  get pending() { return this.log.filter((c) => c.dirty).length; }
}

const COLS = ['client_id', 'caught_at', 'species', 'count', 'weight_kg', 'length_cm', 'released', 'no_catch', 'effort_min', 'lon', 'lat', 'depth_m', 'gear', 'bait', 'note', 'andres', 'andres_navn', 'logget_av', 'env'];
function toRow(c) { const r = {}; for (const k of COLS) r[k] = c[k] === '' || c[k] === undefined ? null : c[k]; r.algo = c.algo || null; /* alle rader må ha samme felter når de sendes samlet */ r.count = c.no_catch ? 0 : (c.count || 1); r.released = !!c.released; r.no_catch = !!c.no_catch; r.andres = !!c.andres; r.updated_at = new Date().toISOString(); return r; }
function fromRow(r) { const c = {}; for (const k of COLS) if (k in r) c[k] = r[k]; if (r.algo) c.algo = r.algo; c.weight_kg = r.weight_kg == null ? null : +r.weight_kg; c.length_cm = r.length_cm == null ? null : +r.length_cm; c.depth_m = r.depth_m == null ? null : +r.depth_m; c.dirty = false; return c; }
