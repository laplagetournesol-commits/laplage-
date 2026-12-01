import { Router } from 'express';
import crypto from 'crypto';
import { supabase } from '../lib/supabase';

/**
 * Accès réservé à Bybook (essai, décembre 2026) : lire les places, bloquer,
 * annuler et suivre UNIQUEMENT les réservations créées par Bybook.
 * - Seule l'empreinte de la clé est ici, jamais la clé.
 * - Les résas portent special_requests = "ESSAI BYBOOK …", montant 0 et jamais
 *   payées : ni caisse Agora, ni Stripe, ni rappel WhatsApp (profil sans téléphone).
 * - Coupure d'urgence sans redéploiement : restaurant_settings / bybook_enabled = false.
 */
const KEY_SHA256 = '6c9bfa1f8c79e0a53068561052492a0918fd4a91cd8c4c52e50d6ed6ceaa1988';
const PROFILE_EMAIL = 'partenaire@bybook.app';
const MARK = 'ESSAI BYBOOK';
const ACTIVE = ['confirmed', 'checked_in'];
const BED_PRICE = 70; // même prix fixe que l'app (useBeachBooking)

const router = Router();

class Refus extends Error {}
const refuse = (code: string): never => { throw new Refus(code); };
async function q<T = any>(p: PromiseLike<{ data: any; error: any }>): Promise<T> {
  const { data, error } = await p;
  if (error) throw Object.assign(new Error(error.message), { code: error.code });
  return data as T;
}

router.use(async (req, res, next) => {
  const got = crypto.createHash('sha256').update(String(req.headers['x-bybook-key'] ?? '')).digest();
  if (!crypto.timingSafeEqual(got, Buffer.from(KEY_SHA256, 'hex'))) { res.status(403).json({ error: 'closed' }); return; }
  next();
});

// Un seul traitement à la fois : deux demandes Bybook ne se croisent jamais.
let chain: Promise<unknown> = Promise.resolve();
function alone<T>(f: () => Promise<T>): Promise<T> {
  const p = chain.then(f, f);
  chain = p.catch(() => undefined);
  return p;
}

const madrid = () => {
  const s = new Date().toLocaleString('sv-SE', { timeZone: 'Europe/Madrid' });
  return { date: s.slice(0, 10), min: Number(s.slice(11, 13)) * 60 + Number(s.slice(14, 16)) };
};
const mins = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const goodDate = (d: unknown): string => {
  const s = String(d ?? '');
  if (!/^20\d\d-\d\d-\d\d$/.test(s) || Number.isNaN(Date.parse(s)) || new Date(s).toISOString().slice(0, 10) !== s) return refuse('bad_date');
  const t = madrid().date;
  if (s < t) return refuse('too_late');
  if (Date.parse(s) - Date.parse(t) > 400 * 864e5) return refuse('bad_date');
  return s;
};

async function settings(): Promise<Record<string, any>> {
  const rows = await q<{ key: string; value: any }[]>(supabase.from('restaurant_settings').select('key, value'));
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}
async function open(): Promise<Record<string, any>> {
  const s = await settings();
  return s.bybook_enabled === false ? refuse('disabled') : s;
}
async function privatized(date: string) {
  const ev = await q<{ privatize_scope: string }[]>(supabase.from('events').select('privatize_scope')
    .eq('date', date).eq('is_private', true).eq('is_confirmed', true).not('privatize_scope', 'is', null));
  const has = (l: string[]) => ev.some((e) => l.includes(e.privatize_scope));
  return { day: has(['day', 'day_evening']), evening: has(['evening', 'day_evening']) };
}

/* ---------- PLAGE ---------- */
async function beach(date: string, s: Record<string, any>) {
  const [zones, beds, prices, links, addons, priv] = await Promise.all([
    q<any[]>(supabase.from('beach_zones').select('id, name, zone_type, base_price').eq('is_active', true)),
    q<any[]>(supabase.from('sunbeds').select('id, zone_id, label, svg_x, svg_y, svg_width, svg_height, is_double').eq('is_active', true)),
    q<any[]>(supabase.from('seasonal_pricing').select('pricing_category, fixed_price').lte('start_date', date).gte('end_date', date)),
    q<any[]>(supabase.from('beach_reservation_sunbeds').select('sunbed_id, status, reservation_id').eq('date', date).in('status', ['pending', ...ACTIVE])),
    q<any[]>(supabase.from('addons').select('id, name, price').eq('is_available', true)),
    privatized(date),
  ]);
  // Un client de l'app en train de payer (panier de moins de 30 min) garde ses transats.
  const taken = new Set<string>(links.filter((l) => l.status !== 'pending').map((l) => l.sunbed_id));
  const pend = links.filter((l) => l.status === 'pending');
  if (pend.length) {
    const live = await q<any[]>(supabase.from('beach_reservations').select('id')
      .in('id', [...new Set(pend.map((l) => l.reservation_id))]).eq('status', 'pending')
      .gte('created_at', new Date(Date.now() - 45 * 60000).toISOString()));
    const ids = new Set(live.map((r) => r.id));
    pend.forEach((l) => { if (ids.has(l.reservation_id)) taken.add(l.sunbed_id); });
  }
  const cat: Record<string, string> = { standard: 'transat', premium: 'transat', front_row: 'transat_front_row', vip_cabana: 'bed', chaise_longue: 'chaise_longue' };
  const zone = new Map(zones.map((z) => [z.id, z]));
  const priceOf = (z: any, double: boolean) => double ? BED_PRICE : Number(prices.find((p) => p.pricing_category === cat[z.zone_type])?.fixed_price ?? z.base_price);
  const today = madrid();
  const closed = (Array.isArray(s.beach_closed_dates) && s.beach_closed_dates.includes(date)) || priv.day || (date === today.date && today.min >= 19 * 60);
  return {
    open: !closed,
    beds: beds.filter((b) => zone.has(b.zone_id)).map((b) => ({
      id: b.id, label: b.label, zone: zone.get(b.zone_id).zone_type, double: b.is_double,
      x: Number(b.svg_x), y: Number(b.svg_y), w: Number(b.svg_width), h: Number(b.svg_height),
      price_cents: Math.round(priceOf(zone.get(b.zone_id), b.is_double) * 100), free: !closed && !taken.has(b.id),
    })),
    addons: addons.map((a) => ({ id: a.id, name: a.name, price_cents: Math.round(Number(a.price) * 100) })),
  };
}

/* ---------- RESTAURANT (mêmes règles que TimeSelector + useRestaurantBooking) ---------- */
const gen = (a: string, b: string, step: number) => {
  const o: string[] = [];
  for (let c = mins(a); c <= mins(b) && o.length < 60; c += step > 0 ? step : 30) o.push(`${String(Math.floor(c / 60)).padStart(2, '0')}:${String(c % 60).padStart(2, '0')}`);
  return o;
};
async function restaurant(date: string, s: Record<string, any>, except?: string) {
  const [closures, res, zones, priv] = await Promise.all([
    q<any[]>(supabase.from('restaurant_closures').select('slot').eq('date', date)),
    q<any[]>(supabase.from('restaurant_reservations').select('id, time, time_slot, guest_count').eq('date', date).in('status', ['pending', ...ACTIVE])),
    q<any[]>(supabase.from('restaurant_zones').select('id, name, zone_type').eq('is_active', true).order('sort_order')),
    privatized(date),
  ]);
  const list = res.filter((r) => r.id !== except);
  const cont = s.continuous_service ?? {};
  const day = (s.continuous_service_dates ?? []).find((d: any) => d.date === date);
  const dinner = (s.dinner_days ?? []).includes(new Date(date + 'T00:00:00Z').getUTCDay()) || (s.dinner_extra_dates ?? []).includes(date);
  const base: string[] = day ? gen(day.start, day.end, cont.interval ?? 30)
    : cont.enabled ? gen(cont.start, cont.end, cont.interval ?? 30)
      : [...(s.lunch_slots ?? []), ...(dinner ? s.dinner_slots ?? [] : [])];
  const now = madrid(), cut = mins(s.same_day_service_cutoff?.lunch || '12:00'), quotas = s.slot_quotas ?? {};
  const slots = base.map((time) => {
    const slot = mins(time) < 18 * 60 ? 'lunch' : 'dinner';
    const covers = list.filter((r) => r.time_slot === slot).reduce((a, r) => a + (r.guest_count ?? 0), 0);
    const max = Number(slot === 'lunch' ? s.max_covers_lunch : s.max_covers_dinner) || 0;
    let left = Math.max(0, max - covers);
    if (Number(quotas[time]) > 0) left = Math.min(left, Math.max(0, Number(quotas[time]) - list.filter((r) => r.time === time).reduce((a, r) => a + (r.guest_count ?? 0), 0)));
    const shut = closures.some((c) => c.slot === slot) || (slot === 'lunch' ? priv.day : priv.evening)
      || (date === now.date && (now.min >= mins(time) || (slot === 'lunch' && now.min >= cut)));
    return { time, slot, left: shut ? 0 : left };
  });
  return { open: slots.some((x) => x.left > 0), zones: zones.map((z) => ({ id: z.id, type: z.zone_type, name: z.name })), slots };
}

/* ---------- profil technique : ne peut pas se connecter, ne reçoit rien ---------- */
let profileId: string | null = null;
async function profile(): Promise<string> {
  if (profileId) return profileId;
  const found = await q<any[]>(supabase.from('profiles').select('id, role, phone').eq('email', PROFILE_EMAIL).limit(1));
  if (found[0]) {
    if (found[0].role !== 'client' || found[0].phone) return refuse('bad_profile');
    return (profileId = found[0].id as string);
  }
  const { data, error } = await supabase.auth.admin.createUser({ email: PROFILE_EMAIL, email_confirm: true, password: crypto.randomBytes(48).toString('base64').slice(0, 64), user_metadata: { full_name: 'Bybook (essai)' } });
  if (error || !data.user) throw new Error('profil: ' + error?.message);
  return (profileId = data.user.id);
}

const TABLE = { beach: 'beach_reservations', restaurant: 'restaurant_reservations' } as const;
type Kind = keyof typeof TABLE;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
/** La réservation Bybook porte l'identifiant choisi par Bybook : un renvoi ne crée jamais de double. */
async function mine(kind: Kind, id: string) {
  const r = await q<any[]>(supabase.from(TABLE[kind]).select('*').eq('id', id));
  if (!r[0]) return null;
  if (r[0].user_id !== await profile() || !String(r[0].special_requests ?? '').startsWith(MARK)) return refuse('unknown');
  return r[0];
}
const kindOf = (b: any): Kind => (b?.kind === 'beach' || b?.kind === 'restaurant' ? b.kind : refuse('bad_kind'));
const idOf = (b: any): string => (UUID.test(String(b?.id ?? '')) ? String(b.id) : refuse('bad_id'));
// Une annulation arrivée avant sa réservation (réseau lent) empêche celle-ci de passer ensuite.
const dead = new Set<string>();
const bedsOf = async (id: string) => (await q<any[]>(supabase.from('beach_reservation_sunbeds').select('sunbed:sunbeds(label)').eq('reservation_id', id)))
  .map((x) => x.sunbed?.label).filter(Boolean).sort() as string[];

async function bookBeach(id: string, b: any, s: Record<string, any>) {
  const date = goodDate(b.date), ids: string[] = [...new Set((Array.isArray(b.beds) ? b.beds : []).map(String))] as string[];
  if (!ids.length || ids.length > 12) refuse('bad_beds');
  const d = await beach(date, s);
  if (!d.open) refuse('closed_day');
  const chosen = ids.map((x) => d.beds.find((y) => y.id === x) ?? refuse('bad_beds'));
  if (chosen.some((x) => !x.free)) refuse('not_enough_seats');
  const adds = Object.entries((b.addons ?? {}) as Record<string, number>).filter(([, n]) => n).map(([k, n]) => {
    const a = d.addons.find((y) => y.id === k);
    if (!a || !Number.isInteger(n) || n < 1 || n > 10) return refuse('bad_addon');
    return { ...a, n };
  });
  const total = chosen.reduce((a, x) => a + x.price_cents, 0) + adds.reduce((a, x) => a + x.price_cents * x.n, 0);
  if (total !== b.expect_cents) refuse('price_changed');
  const guests = chosen.reduce((a, x) => a + (x.double ? 2 : 1), 0);
  await q(supabase.from('beach_reservations').insert({
    id, user_id: await profile(), sunbed_id: ids[0], secondary_sunbed_id: null, date, status: 'confirmed',
    total_price: 0, deposit_amount: 0, deposit_paid: false, guest_count: guests, guest_name: name(b), guest_confirmed: true,
    special_requests: `${MARK} — ${(total / 100).toFixed(2)} € (paiement fictif)${adds.map((a) => ` + ${a.n} ${a.name}`).join('')}`,
  }));
  try {
    // L'index unique (transat, date) de la base tranche si un client de l'app arrive au même instant.
    await q(supabase.from('beach_reservation_sunbeds').insert(ids.map((x) => ({ reservation_id: id, sunbed_id: x, date, status: 'confirmed' }))));
    if (adds.length) await q(supabase.from('reservation_addons').insert(adds.map((a) => ({ reservation_id: id, addon_id: a.id, quantity: a.n, unit_price: a.price_cents / 100 }))));
  } catch (e: any) {
    await q(supabase.from('reservation_addons').delete().eq('reservation_id', id));
    await q(supabase.from('beach_reservation_sunbeds').delete().eq('reservation_id', id));
    await q(supabase.from('beach_reservations').delete().eq('id', id));
    if (e.code === '23505') refuse('not_enough_seats');
    throw e;
  }
  return { status: 'confirmed', total_cents: total, labels: chosen.map((x) => x.label).sort() };
}
const name = (b: any) => `${String(b.name ?? '').replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, 60) || 'Client'} (Bybook)`;

async function bookRestaurant(id: string, b: any, s: Record<string, any>) {
  const date = goodDate(b.date), n = Number(b.guests);
  if (!Number.isInteger(n) || n < 1 || n > 20) refuse('bad_people');
  if (b.expect_cents !== 0) refuse('price_changed');
  const d = await restaurant(date, s);
  const slot = d.slots.find((x) => x.time === b.time) ?? refuse('bad_time');
  const z = d.zones.find((x) => x.id === b.zone) ?? refuse('bad_zone');
  if (slot.left < n) refuse('not_enough_seats');
  await q(supabase.from('restaurant_reservations').insert({
    id, user_id: await profile(), zone_id: z.id, table_id: null, date, time: slot.time, time_slot: slot.slot, guest_count: n,
    status: 'confirmed', deposit_amount: 0, deposit_paid: false, guest_name: name(b), guest_confirmed: true, special_requests: MARK,
  }));
  // Contre-vérification : si l'app a pris les dernières places pendant l'écriture, on se retire.
  let fits = false;
  try { fits = ((await restaurant(date, s, id)).slots.find((x) => x.time === b.time)?.left ?? 0) >= n; }
  finally { if (!fits) await q(supabase.from('restaurant_reservations').delete().eq('id', id)); }
  if (!fits) refuse('not_enough_seats');
  return { status: 'confirmed', total_cents: 0, labels: [z.name] };
}

const run = (f: (b: any) => Promise<unknown>) => async (req: any, res: any) => {
  try { res.json(await f(req.body ?? {})); }
  catch (e: any) {
    if (e instanceof Refus) { res.status(e.message === 'disabled' ? 503 : 409).json({ error: e.message }); return; }
    console.error('[bybook]', e.message);
    res.status(500).json({ error: 'server' });
  }
};

router.post('/day', run(async (b) => { const s = await open(), date = goodDate(b.date); const [x, y] = await Promise.all([beach(date, s), restaurant(date, s)]); return { date, rotation: Number(s.beach_map_rotation) || 0, beach: x, restaurant: y }; }));

/** Jours ouverts des 13 prochains mois (plage), pour proposer le premier jour utile. */
router.post('/info', run(async () => {
  const s = await open(), closed = new Set<string>(Array.isArray(s.beach_closed_dates) ? s.beach_closed_dates : []), t = Date.parse(madrid().date);
  let first: string | null = null;
  for (let i = 0; i < 400 && !first; i++) { const k = new Date(t + i * 864e5).toISOString().slice(0, 10); if (!closed.has(k)) first = k; }
  return { beach_from: first, today: madrid().date };
}));

router.post('/book', run((b) => alone(async () => {
  const kind = kindOf(b), id = idOf(b);
  if (dead.has(id)) refuse('cancelled');
  const old = await mine(kind, id);
  if (old) {
    if (!ACTIVE.includes(old.status)) refuse('cancelled');
    return { status: old.status, total_cents: b.expect_cents, labels: kind === 'beach' ? await bedsOf(id) : [] };
  }
  const s = await open();
  return kind === 'beach' ? bookBeach(id, b, s) : bookRestaurant(id, b, s);
})));

// Annuler reste possible même coupé. Inconnue = annulée : rien n'est bloqué.
router.post('/cancel', run((b) => alone(async () => {
  const kind = kindOf(b), id = idOf(b), r = await mine(kind, id);
  dead.add(id);
  if (!r) return { status: 'cancelled' };
  if (r.status === 'confirmed' || r.status === 'pending') {
    await q(supabase.from(TABLE[kind]).update({ status: 'cancelled' }).eq('id', id));
    if (kind === 'beach') await q(supabase.from('beach_reservation_sunbeds').update({ status: 'cancelled' }).eq('reservation_id', id));
    return { status: 'cancelled' };
  }
  return { status: r.status };
})));

router.post('/checkin', run((b) => alone(async () => {
  const kind = kindOf(b), id = idOf(b), r = await mine(kind, id);
  if (!r) return refuse('unknown');
  if (r.status === 'confirmed') {
    await q(supabase.from(TABLE[kind]).update({ status: 'checked_in' }).eq('id', id));
    if (kind === 'beach') await q(supabase.from('beach_reservation_sunbeds').update({ status: 'checked_in' }).eq('reservation_id', id));
    return { status: 'checked_in' };
  }
  return { status: r.status };
})));

router.post('/status', run(async (b) => {
  const me = await profile(), out: Record<string, unknown> = {};
  for (const kind of ['beach', 'restaurant'] as Kind[]) {
    const ids = (Array.isArray(b[kind]) ? b[kind] : []).map(String).filter((x: string) => UUID.test(x)).slice(0, 100);
    if (!ids.length) continue;
    const rows = await q<any[]>(supabase.from(TABLE[kind]).select('id, date, status').eq('user_id', me).in('id', ids));
    for (const r of rows) out[r.id] = { status: r.status, date: r.date, ...(kind === 'beach' ? { labels: await bedsOf(r.id) } : {}) };
  }
  return out;
}));

/** Tables de la caisse Agora (lecture seule), pour qu'un serveur ne tape jamais une table qui n'existe pas. */
let tables: { room: string; table: string }[] = [], tablesAt = 0;
router.post('/tables', run(async () => {
  if (!tables.length || Date.now() - tablesAt > 10 * 60000) {
    const r = await fetch(`${process.env.AGORA_URL ?? 'https://tournesols.eccicloud.es'}/api/export-master/?filter=SaleCenters`, { headers: { 'Api-Token': process.env.AGORA_TOKEN ?? '', Accept: 'application/json', 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(6000) });
    if (!r.ok) throw new Error('agora ' + r.status);
    const l = ((await r.json()) as any).SaleCenters.flatMap((c: any) => (c.SaleLocations ?? []).map((x: any) => ({ room: String(c.Name), table: String(x.Name) })));
    if (l.length) { tables = l; tablesAt = Date.now(); }
  }
  return { tables };
}));

/**
 * Additions des tables où un client Bybook est installé (caisse Agora, LECTURE SEULE).
 * Aucune donnée personnelle : salle, table, lignes, total, heures.
 */
const agora = async (path: string) => {
  const r = await fetch(`${process.env.AGORA_URL ?? 'https://tournesols.eccicloud.es'}${path}`, { headers: { 'Api-Token': process.env.AGORA_TOKEN ?? '', Accept: 'application/json', 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(7000) });
  if (!r.ok) throw new Error('agora ' + r.status);
  return (await r.json()) as any;
};
type Bill = { gid: string; room: string; table: string; open: boolean; first: string; closed: string | null; total_cents: number; serie: string; lines: { n: string; q: number; c: number }[] };
let bills: Bill[] = [], billsAt = 0, reading: Promise<Bill[]> | null = null;
const c100 = (x: unknown) => Math.round(Number(x ?? 0) * 100);
const toBill = (x: any, closed: string | null, serie: string): Bill => ({
  gid: String(x.GlobalId), room: String(x.SaleCenter?.Name ?? ''), table: String(x.SaleCenter?.Location ?? ''), open: !closed, closed, serie,
  first: [...(x.Lines ?? []).map((l: any) => String(l.CreationDate ?? ''))].filter(Boolean).sort()[0] ?? closed ?? '',
  total_cents: c100(x.Totals?.GrossAmount),
  lines: (x.Lines ?? []).slice(0, 80).map((l: any) => ({ n: String(l.ProductName ?? '').slice(0, 60), q: Number(l.Quantity ?? 1), c: c100(l.TotalAmount) })),
});
async function allBills(): Promise<Bill[]> {
  if (Date.now() - billsAt < 8000) return bills;
  reading ??= (async () => {
    const t = ((await agora('/api/export/tickets')).Tickets ?? []) as any[], d = madrid().date;
    // la journée de caisse peut rester ouverte au-delà de minuit : on lit aussi les veilles
    const days = new Set([0, 1, 2].map((i) => new Date(Date.parse(d) - i * 864e5).toISOString().slice(0, 10)));
    t.forEach((x) => { if (x.BusinessDay) days.add(String(x.BusinessDay).slice(0, 10)); });
    const inv = (await Promise.all([...days].map((k) => agora(`/api/export/?business-day=${k}&filter=Invoices`)))).flatMap((j) => (j.Invoices ?? []) as any[]);
    const out = t.map((x) => toBill(x, null, ''));
    for (const i of inv) for (const x of i.InvoiceItems ?? []) out.push(toBill(x, String(i.Date), String(i.Serie ?? '')));
    bills = out; billsAt = Date.now();
    return out;
  })().finally(() => { reading = null; });
  return reading;
}
router.post('/bills', run(async (b) => {
  const ask: { id: string; room: string; table: string; since: string; gids: string[] }[] = (Array.isArray(b.meals) ? b.meals : []).slice(0, 60)
    .map((m: any) => ({ id: idOf(m), room: String(m.room ?? ''), table: String(m.table ?? ''), since: String(m.since ?? ''), gids: (Array.isArray(m.gids) ? m.gids : []).map(String).slice(0, 40) }));
  if (!ask.length) return { meals: {} };
  const ok = new Set((await q<any[]>(supabase.from('restaurant_reservations').select('id').eq('user_id', await profile()).eq('status', 'checked_in').in('id', ask.map((m) => m.id)))).map((r) => r.id));
  const all = await allBills(), meals: Record<string, Bill[]> = {};
  for (const m of ask) if (ok.has(m.id) && /^20\d\d-\d\d-\d\dT\d\d:\d\d:\d\d$/.test(m.since)) {
    meals[m.id] = all.filter((x) => m.gids.includes(x.gid) || (x.room === m.room && x.table === m.table && x.first >= m.since)).slice(0, 40);
  }
  return { meals, at: new Date().toLocaleString('sv-SE', { timeZone: 'Europe/Madrid' }).replace(' ', 'T') };
}));

export default router;
