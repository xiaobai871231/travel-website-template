import { randomBytes } from 'node:crypto';
import { Redis } from '@upstash/redis';
import { metric } from '@vercel/functions';

const TRIP_RE = /^[A-Za-z0-9_-]{3,48}$/;
const ID_RE = /^[A-Za-z0-9_-]{6,64}$/;
const MEMBER_ID_RE = /^[A-Za-z0-9_-]{2,32}$/;
const MIN_MEMBERS = 2;
const MAX_MEMBERS = 12;
const CURRENCIES = new Set(['JPY', 'TWD']);
const MAX_ITEMS = 500;
const EMPTY_UPDATED_AT = '1970-01-01T00:00:00.000Z';
const DEFAULT_MEMBERS = [
  { id: 'm1', name: '旅伴 1' },
  { id: 'm2', name: '旅伴 2' },
  { id: 'm3', name: '旅伴 3' },
];
const VALID_ACTIONS = new Set(['add', 'update', 'delete', 'save_members']);
const VALID_SPLIT_MODES = new Set(['equal', 'exact', 'adjust']);
const JSON_HEADERS = {
  'Cache-Control': 'no-store',
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
};

let redis;

function getRedis() {
  if (!redis) {
    redis = new Redis({
      url: process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL,
      token: process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN,
    });
  }
  return redis;
}

function membersKey(trip) {
  return `travel:ledger:${trip}:members`;
}

function itemsKey(trip) {
  return `travel:ledger:${trip}:items`;
}

function json(body, status = 200) {
  return Response.json(body, { status, headers: JSON_HEADERS });
}

function record(action, outcome, startedAt) {
  const tags = { action, outcome };
  try {
    metric('expenses.request', 1, tags);
    metric('expenses.duration_ms', Math.round(performance.now() - startedAt), tags);
  } catch (error) {
    console.error(error);
  }
}

class HttpError extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
    this.code = code;
  }
}

function readTrip(request) {
  const trip = new URL(request.url, 'http://localhost').searchParams.get('trip');
  if (!trip || !TRIP_RE.test(trip)) return null;
  return trip;
}

// @upstash/redis JSON-parses get/hget/hgetall results, but a value can still arrive as a string.
function asObject(value) {
  let current = value;
  for (let depth = 0; depth < 2 && typeof current === 'string'; depth += 1) {
    try {
      current = JSON.parse(current);
    } catch {
      return null;
    }
  }
  if (!current || typeof current !== 'object' || Array.isArray(current)) return null;
  return current;
}

function defaultMembers() {
  return DEFAULT_MEMBERS.map((member) => ({ ...member }));
}

function parseMembersArray(list) {
  if (!Array.isArray(list) || list.length < MIN_MEMBERS || list.length > MAX_MEMBERS) return null;
  const seen = new Set();
  const out = [];
  for (const entry of list) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return null;
    const id = typeof entry.id === 'string' ? entry.id.trim() : '';
    const name = typeof entry.name === 'string' ? entry.name.trim() : '';
    if (!MEMBER_ID_RE.test(id) || seen.has(id)) return null;
    if (name.length < 1 || name.length > 20) return null;
    seen.add(id);
    out.push({ id, name });
  }
  return out;
}

function readMembers(raw) {
  const src = asObject(raw);
  const parsed = src ? parseMembersArray(src.list) : null;
  return parsed || defaultMembers();
}

function storedUpdatedAt(raw) {
  const src = asObject(raw);
  if (!src || typeof src.updatedAt !== 'string' || Number.isNaN(Date.parse(src.updatedAt))) return null;
  return src.updatedAt;
}

function later(a, b) {
  if (!a) return b || null;
  if (!b) return a;
  return a > b ? a : b;
}

function resolveUpdatedAt(stored, items) {
  if (stored) return stored;
  let latest = null;
  for (const item of items) {
    if (item.createdAt && (!latest || item.createdAt > latest)) latest = item.createdAt;
  }
  return latest || EMPTY_UPDATED_AT;
}

function readShares(value) {
  const src = asObject(value);
  const out = {};
  if (!src) return out;
  for (const [memberId, raw] of Object.entries(src)) {
    const amount = typeof raw === 'number' ? raw : Number(raw);
    const rounded = Math.round(amount * 100) / 100;
    if (MEMBER_ID_RE.test(memberId) && Number.isFinite(amount) && rounded > 0) {
      out[memberId] = rounded;
    }
  }
  return out;
}

function normalizeItem(id, value) {
  const src = asObject(value);
  if (!src) return null;
  const amount = typeof src.amount === 'number' ? src.amount : Number(src.amount);
  return {
    id: typeof src.id === 'string' && src.id ? src.id : id,
    title: typeof src.title === 'string' ? src.title : '',
    payerId: typeof src.payerId === 'string' ? src.payerId : '',
    amount,
    currency: src.currency,
    splitMode: VALID_SPLIT_MODES.has(src.splitMode) ? src.splitMode : 'equal',
    shares: readShares(src.shares),
    createdAt: typeof src.createdAt === 'string' ? src.createdAt : '',
  };
}

function compareItems(a, b) {
  if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? 1 : -1;
  if (a.id !== b.id) return a.id < b.id ? 1 : -1;
  return 0;
}

function parseRawItems(rawItems) {
  const items = [];
  if (rawItems && typeof rawItems === 'object') {
    for (const [id, value] of Object.entries(rawItems)) {
      const item = normalizeItem(id, value);
      if (item) items.push(item);
    }
  }
  items.sort(compareItems);
  return items;
}

async function loadLedger(trip) {
  const client = getRedis();
  const [rawMembers, rawItems] = await Promise.all([
    client.get(membersKey(trip)),
    client.hgetall(itemsKey(trip)),
  ]);
  const items = parseRawItems(rawItems);
  return {
    trip,
    members: readMembers(rawMembers),
    items,
    updatedAt: resolveUpdatedAt(storedUpdatedAt(rawMembers), items),
  };
}

async function writeMembers(trip, members, updatedAt) {
  await getRedis().set(membersKey(trip), {
    list: members.map((member) => ({ id: member.id, name: member.name })),
    updatedAt,
  });
}

function makeId() {
  return `exp_${Date.now()}_${randomBytes(3).toString('hex')}`;
}

function validateShares(input, members, amount) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new HttpError(400, 'invalid_shares');
  }
  const memberIds = new Set(members.map((member) => member.id));
  const shares = {};
  for (const [memberId, value] of Object.entries(input)) {
    if (!MEMBER_ID_RE.test(memberId) || !memberIds.has(memberId)) {
      throw new HttpError(400, 'invalid_shares');
    }
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
      throw new HttpError(400, 'invalid_shares');
    }
    const rounded = Math.round(value * 100) / 100;
    if (rounded > 0) shares[memberId] = rounded;
  }
  const ids = Object.keys(shares);
  if (ids.length < 1) throw new HttpError(400, 'invalid_shares');
  const sum = ids.reduce((total, memberId) => total + shares[memberId], 0);
  if (Math.abs(sum - amount) > 0.02) throw new HttpError(400, 'shares_mismatch');
  return shares;
}

function validateItemFields(body, members) {
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  if (title.length < 1 || title.length > 80) throw new HttpError(400, 'invalid_title');
  if (typeof body.payerId !== 'string' || !MEMBER_ID_RE.test(body.payerId)) {
    throw new HttpError(400, 'invalid_payer');
  }
  if (!members.some((member) => member.id === body.payerId)) {
    throw new HttpError(400, 'invalid_payer');
  }
  if (typeof body.amount !== 'number' || !Number.isFinite(body.amount) || body.amount <= 0 || body.amount > 10000000) {
    throw new HttpError(400, 'invalid_amount');
  }
  if (!CURRENCIES.has(body.currency)) throw new HttpError(400, 'invalid_currency');
  if (!VALID_SPLIT_MODES.has(body.splitMode)) throw new HttpError(400, 'invalid_split_mode');
  return {
    title,
    payerId: body.payerId,
    amount: body.amount,
    currency: body.currency,
    splitMode: body.splitMode,
    shares: validateShares(body.shares, members, body.amount),
  };
}

function readCreatedAt(value) {
  if (value == null || value === '') return new Date().toISOString();
  if (typeof value !== 'string' || Number.isNaN(Date.parse(value))) {
    throw new HttpError(400, 'invalid_created_at');
  }
  return new Date(value).toISOString();
}

function validateNewItemId(body) {
  const id = body.id;
  if (id == null || id === '') return makeId();
  if (typeof id !== 'string' || !ID_RE.test(id)) throw new HttpError(400, 'invalid_id');
  return id;
}

function validateMembers(input) {
  const parsed = parseMembersArray(input);
  if (!parsed) throw new HttpError(400, 'invalid_members');
  return parsed;
}

async function addExpense(trip, body) {
  const id = validateNewItemId(body);
  const client = getRedis();
  const existing = await client.hget(itemsKey(trip), id);
  if (existing != null) return loadLedger(trip);

  const rawMembers = await client.get(membersKey(trip));
  const members = readMembers(rawMembers);
  const fields = validateItemFields(body, members);
  const item = { id, ...fields, createdAt: readCreatedAt(body.createdAt) };

  const count = await client.hlen(itemsKey(trip));
  if (count >= MAX_ITEMS) throw new HttpError(400, 'ledger_full');

  const updatedAt = later(storedUpdatedAt(rawMembers), new Date().toISOString());
  await client.hset(itemsKey(trip), { [item.id]: item });
  await writeMembers(trip, members, updatedAt);
  return loadLedger(trip);
}

async function updateExpense(trip, body) {
  if (typeof body.id !== 'string' || !ID_RE.test(body.id)) throw new HttpError(400, 'invalid_id');
  const client = getRedis();
  const [existing, rawMembers] = await Promise.all([
    client.hget(itemsKey(trip), body.id),
    client.get(membersKey(trip)),
  ]);
  if (existing == null) throw new HttpError(404, 'item_not_found');

  const members = readMembers(rawMembers);
  const fields = validateItemFields(body, members);
  const createdAt = normalizeItem(body.id, existing)?.createdAt;
  const item = { id: body.id, ...fields, createdAt: createdAt || new Date().toISOString() };

  const updatedAt = later(storedUpdatedAt(rawMembers), new Date().toISOString());
  await client.hset(itemsKey(trip), { [item.id]: item });
  await writeMembers(trip, members, updatedAt);
  return loadLedger(trip);
}

async function deleteExpense(trip, body) {
  if (typeof body.id !== 'string' || !ID_RE.test(body.id)) throw new HttpError(400, 'invalid_id');
  const client = getRedis();
  const removed = Number(await client.hdel(itemsKey(trip), body.id));
  if (removed > 0) {
    const raw = await client.get(membersKey(trip));
    const updatedAt = later(storedUpdatedAt(raw), new Date().toISOString());
    await writeMembers(trip, readMembers(raw), updatedAt);
  }
  return loadLedger(trip);
}

async function saveMembers(trip, body) {
  const nextMembers = validateMembers(body.members);
  const nextIds = new Set(nextMembers.map((member) => member.id));
  const client = getRedis();
  const [rawMembers, rawItems] = await Promise.all([
    client.get(membersKey(trip)),
    client.hgetall(itemsKey(trip)),
  ]);
  const items = parseRawItems(rawItems);
  for (const item of items) {
    if (item.payerId && !nextIds.has(item.payerId)) {
      throw new HttpError(400, 'member_in_use');
    }
    if (Object.keys(item.shares).some((memberId) => !nextIds.has(memberId))) {
      throw new HttpError(400, 'member_in_use');
    }
  }
  const updatedAt = later(storedUpdatedAt(rawMembers), new Date().toISOString());
  await writeMembers(trip, nextMembers, updatedAt);
  return loadLedger(trip);
}

async function dispatch(trip, body) {
  if (body.action === 'add') return addExpense(trip, body);
  if (body.action === 'update') return updateExpense(trip, body);
  if (body.action === 'delete') return deleteExpense(trip, body);
  if (body.action === 'save_members') return saveMembers(trip, body);
  throw new HttpError(400, 'invalid_action');
}

async function readJson(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    throw new HttpError(400, 'invalid_json');
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, 'invalid_body');
  }
  return body;
}

export async function GET(request) {
  const startedAt = performance.now();
  let outcome = 'error';
  try {
    const trip = readTrip(request);
    if (!trip) {
      outcome = 'invalid';
      return json({ error: 'invalid_trip' }, 400);
    }
    const ledger = await loadLedger(trip);
    outcome = 'success';
    return json(ledger);
  } catch (error) {
    console.error(error);
    outcome = 'error';
    return json({ error: 'internal_error' }, 500);
  } finally {
    record('get', outcome, startedAt);
  }
}

export async function POST(request) {
  const startedAt = performance.now();
  let action = 'unknown';
  let outcome = 'error';
  try {
    const trip = readTrip(request);
    if (!trip) {
      outcome = 'invalid';
      return json({ error: 'invalid_trip' }, 400);
    }
    const body = await readJson(request);
    if (VALID_ACTIONS.has(body.action)) {
      action = body.action;
    }
    const ledger = await dispatch(trip, body);
    outcome = 'success';
    return json(ledger);
  } catch (error) {
    if (error instanceof HttpError) {
      outcome = 'invalid';
      return json({ error: error.code }, error.status);
    }
    console.error(error);
    outcome = 'error';
    return json({ error: 'internal_error' }, 500);
  } finally {
    record(action, outcome, startedAt);
  }
}
