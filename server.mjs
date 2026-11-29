import { createServer } from 'node:http';
import { createReadStream, promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { networkInterfaces } from 'node:os';
import { inflateRawSync, inflateSync } from 'node:zlib';

const root = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(root, 'public');
const dataDir = process.env.ODY_DATA_DIR || path.join(root, 'data');
const dbFile = path.join(dataDir, 'business-records.json');
const legacyDbFile = path.join(dataDir, 'business.json');
const port = Number(process.env.PORT || 4173);
const host = process.env.ODY_HOST || (process.argv.includes('--lan') ? '0.0.0.0' : '127.0.0.1');
const collections = ['customers', 'jobs', 'quotes', 'payments', 'classes', 'homework', 'events'];

async function readDb() {
  await fs.mkdir(dataDir, { recursive: true });
  try {
    const db = JSON.parse(await fs.readFile(dbFile, 'utf8'));
    for (const name of collections) if (!Array.isArray(db[name])) db[name] = [];
    return db;
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    let db;
    try { db = JSON.parse(await fs.readFile(legacyDbFile, 'utf8')); }
    catch (legacyError) { if (legacyError.code !== 'ENOENT') throw legacyError; db = {}; }
    for (const name of collections) if (!Array.isArray(db[name])) db[name] = [];
    await writeDb(db);
    return db;
  }
}

async function writeDb(db) {
  await fs.mkdir(dataDir, { recursive: true });
  const temporary = `${dbFile}.${process.pid}.${randomUUID()}.tmp`;
  await fs.writeFile(temporary, JSON.stringify(db, null, 2), { encoding: 'utf8', mode: 0o600 });
  for (let attempt = 0; ; attempt++) {
    try { await fs.rename(temporary, dbFile); break; }
    catch (error) {
      if (!['EPERM', 'EBUSY'].includes(error.code) || attempt >= 4) { await fs.rm(temporary, { force: true }); throw error; }
      await new Promise(resolve => setTimeout(resolve, 20 * (attempt + 1)));
    }
  }
}

function icalEscape(value) { return String(value ?? '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;'); }
function calendarEntry(record, collection) {
  if (collection === 'jobs' && (!record.date || !record.time)) return null;
  if (['classes', 'homework', 'events'].includes(collection) && !record.date) return null;
  const day = String(record.date).replaceAll('-', '');
  const startTime = collection === 'jobs' ? record.time : record.startTime;
  const allDay = collection === 'homework' || !startTime;
  const start = allDay ? `DTSTART;VALUE=DATE:${day}` : `DTSTART;TZID=Australia/Brisbane:${day}T${startTime.replace(':', '')}00`;
  const endTime = collection === 'jobs' ? (record.endTime || `${String((Number(startTime.slice(0, 2)) + 1) % 24).padStart(2, '0')}:${startTime.slice(3, 5)}`) : record.endTime;
  const end = allDay ? `DTEND;VALUE=DATE:${new Date(new Date(`${record.date}T00:00:00Z`).getTime() + 86400000).toISOString().slice(0, 10).replaceAll('-', '')}` : endTime ? `DTEND;TZID=Australia/Brisbane:${day}T${endTime.replace(':', '')}00` : '';
  const summary = collection === 'jobs' ? `Wash job: ${record.title}` : collection === 'classes' ? `Class: ${record.title}` : collection === 'homework' ? `Homework: ${record.title}` : record.title;
  const uid = `${record.id}@aitown.local`;
  const lines = ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//AITOWN//Townsville Command//EN','BEGIN:VEVENT',`UID:${uid}`,`DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')}`,start,end,`SUMMARY:${icalEscape(summary)}`,`DESCRIPTION:${icalEscape(record.notes || '')}`,`END:VEVENT`,'END:VCALENDAR'].filter(Boolean);
  return { uid, ics: lines.join('\r\n') };
}
async function syncCalendarRecord(record, collection) {
  const baseUrl = process.env.ICLOUD_CALENDAR_URL;
  const username = process.env.ICLOUD_USERNAME;
  const password = process.env.ICLOUD_APP_PASSWORD;
  const event = calendarEntry(record, collection);
  if (!event) return { status: 'not_scheduled' };
  if (!baseUrl || !username || !password) return { status: 'not_configured' };
  const parsed = new URL(baseUrl);
  if (parsed.protocol !== 'https:' || !(parsed.hostname === 'caldav.icloud.com' || /^p\d+-caldav\.icloud\.com$/.test(parsed.hostname))) throw new Error('iCloud CalDAV URL must use an iCloud HTTPS calendar host.');
  const target = new URL(`${encodeURIComponent(event.uid)}.ics`, baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`);
  const auth = Buffer.from(`${username}:${password}`).toString('base64');
  const response = await fetch(target, { method: 'PUT', headers: { authorization: `Basic ${auth}`, 'content-type': 'text/calendar; charset=utf-8' }, body: event.ics, signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error(`iCloud Calendar returned HTTP ${response.status}.`);
  return { status: 'synced', uid: event.uid };
}

function send(res, status, body) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
}

async function bodyJson(req, maxBytes = 1_000_000) {
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > maxBytes) throw new Error('Request body is too large.');
  }
  return raw ? JSON.parse(raw) : {};
}

function decodePdfLiteral(value) {
  return value.replace(/\\([nrtbf()\\])/g, (_, c) => ({ n:'\n',r:'\r',t:'\t',b:'\b',f:'\f','(':'(',')':')','\\':'\\' })[c] || c)
    .replace(/\\([0-7]{1,3})/g, (_, oct) => String.fromCharCode(parseInt(oct, 8)));
}
function pdfText(bytes) {
  const raw = bytes.toString('latin1');
  const sources = [raw];
  for (const match of raw.matchAll(/\/FlateDecode[\s\S]{0,100}?stream\r?\n([\s\S]*?)\r?\nendstream/g)) {
    try { sources.push(inflateSync(Buffer.from(match[1], 'latin1')).toString('latin1')); } catch {}
  }
  const found = [];
  for (const source of sources) {
    for (const match of source.matchAll(/\(((?:\\.|[^\\)])*)\)\s*Tj/g)) found.push(decodePdfLiteral(match[1]));
    for (const array of source.matchAll(/\[((?:\\.|[^\]])*)\]\s*TJ/g)) {
      for (const text of array[1].matchAll(/\(((?:\\.|[^\\)])*)\)/g)) found.push(decodePdfLiteral(text[1]));
    }
  }
  return found.join(' ').replace(/\s+/g, ' ').trim();
}
function docxText(bytes) {
  const eocd = Buffer.from([0x50,0x4b,0x05,0x06]);
  const end = bytes.lastIndexOf(eocd);
  if (end < 0) throw new Error('This DOCX file is not a readable ZIP document.');
  const count = bytes.readUInt16LE(end + 10), directoryOffset = bytes.readUInt32LE(end + 16);
  let offset = directoryOffset, xml = '';
  for (let i = 0; i < count; i++) {
    if (bytes.readUInt32LE(offset) !== 0x02014b50) break;
    const method = bytes.readUInt16LE(offset + 10), compressedSize = bytes.readUInt32LE(offset + 20);
    const nameLength = bytes.readUInt16LE(offset + 28), extraLength = bytes.readUInt16LE(offset + 30), commentLength = bytes.readUInt16LE(offset + 32);
    const localOffset = bytes.readUInt32LE(offset + 42), name = bytes.subarray(offset + 46, offset + 46 + nameLength).toString('utf8');
    if (name === 'word/document.xml') {
      const localName = bytes.readUInt16LE(localOffset + 26), localExtra = bytes.readUInt16LE(localOffset + 28);
      const begin = localOffset + 30 + localName + localExtra, compressed = bytes.subarray(begin, begin + compressedSize);
      xml = (method === 8 ? inflateRawSync(compressed) : compressed).toString('utf8'); break;
    }
    offset += 46 + nameLength + extraLength + commentLength;
  }
  if (!xml) throw new Error('No document text was found in this DOCX file.');
  return xml.replace(/<\/w:p>/g, '\n').replace(/<w:tab\/>/g, '\t').replace(/<[^>]+>/g, '')
    .replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&apos;/g,"'").trim();
}
function extractMaterialText(input) {
  const name = String(input.fileName || '').toLowerCase();
  const bytes = Buffer.from(String(input.data || ''), 'base64');
  if (bytes.length > 10_000_000) throw new Error('Files must be smaller than 10 MB.');
  if (/\.(txt|md|csv|ics)$/i.test(name)) return bytes.toString('utf8').trim();
  if (/\.docx$/i.test(name)) return docxText(bytes);
  if (/\.pdf$/i.test(name)) {
    const text = pdfText(bytes);
    if (!text) throw new Error('No selectable text was found in this PDF. Try a text PDF or paste the relevant dates into a text file.');
    return text;
  }
  throw new Error('Supported files are TXT, Markdown, CSV, ICS, text PDFs, and DOCX.');
}

const clean = value => String(value ?? '').trim();
const money = value => Number(value);
function validate(collection, input, db, existing = {}) {
  const now = new Date().toISOString();
  const record = { ...existing, ...input, id: existing.id || randomUUID(), updatedAt: now };
  if (collection === 'customers') {
    record.name = clean(record.name);
    if (!record.name) throw new Error('Customer name is required.');
    for (const key of ['phone', 'email', 'address', 'notes']) record[key] = clean(record[key]);
  } else if (collection === 'jobs') {
    if (!db.customers.some(c => c.id === record.customerId)) throw new Error('Choose an existing customer.');
    record.title = clean(record.title);
    if (!record.title) throw new Error('Job description is required.');
    record.status = record.status || 'scheduled';
    if (!['scheduled', 'in_progress', 'completed', 'cancelled'].includes(record.status)) throw new Error('Invalid job status.');
    record.price = money(record.price || 0);
    if (!Number.isFinite(record.price) || record.price < 0) throw new Error('Job price must be a non-negative amount.');
    record.date = clean(record.date);
    record.time = clean(record.time);
    record.address = clean(record.address);
    record.notes = clean(record.notes);
    record.quoteId = record.quoteId || null;
  } else if (collection === 'quotes') {
    if (!db.customers.some(c => c.id === record.customerId)) throw new Error('Choose an existing customer.');
    record.title = clean(record.title);
    if (!record.title) throw new Error('Quote description is required.');
    record.lineItems = Array.isArray(record.lineItems) ? record.lineItems.map(item => ({
      description: clean(item.description), quantity: money(item.quantity || 1), unitPrice: money(item.unitPrice || 0)
    })) : [];
    if (!record.lineItems.length || record.lineItems.some(i => !i.description || i.quantity <= 0 || i.unitPrice < 0 || !Number.isFinite(i.quantity + i.unitPrice))) throw new Error('Add a valid quote line item.');
    record.discount = money(record.discount || 0);
    record.gstRate = money(record.gstRate ?? 0.1);
    if (record.discount < 0 || !Number.isFinite(record.discount) || record.gstRate < 0 || record.gstRate > 1) throw new Error('Discount or GST rate is invalid.');
    const subtotal = record.lineItems.reduce((sum, i) => sum + i.quantity * i.unitPrice, 0);
    if (record.discount > subtotal) throw new Error('Discount cannot exceed the quote subtotal.');
    record.subtotal = Number(subtotal.toFixed(2));
    record.discount = Number(record.discount.toFixed(2));
    record.gst = Number((Math.max(0, subtotal - record.discount) * record.gstRate).toFixed(2));
    record.total = Number((Math.max(0, subtotal - record.discount) + record.gst).toFixed(2));
    record.status = record.status || 'draft';
    if (!['draft', 'sent', 'accepted', 'rejected'].includes(record.status)) throw new Error('Invalid quote status.');
    record.expiryDate = clean(record.expiryDate);
    record.convertedJobId = record.convertedJobId || null;
  } else if (collection === 'payments') {
    const job = db.jobs.find(j => j.id === record.jobId);
    if (!job) throw new Error('Choose an existing job.');
    record.amount = money(record.amount);
    if (!Number.isFinite(record.amount) || record.amount <= 0) throw new Error('Payment amount must be greater than zero.');
    const paid = db.payments.filter(p => p.jobId === job.id && p.id !== existing.id).reduce((s, p) => s + p.amount, 0);
    if (paid + record.amount > job.price + 0.005) throw new Error('Payment exceeds the job’s outstanding balance.');
    record.date = clean(record.date) || now.slice(0, 10);
    record.method = clean(record.method) || 'Other';
    record.notes = clean(record.notes);
  } else if (collection === 'classes' || collection === 'homework' || collection === 'events') {
    record.title = clean(record.title);
    if (!record.title) throw new Error('A title is required.');
    record.date = clean(record.date);
    record.startTime = clean(record.startTime);
    record.endTime = clean(record.endTime);
    record.notes = clean(record.notes);
    record.status = record.status || (collection === 'homework' ? 'pending' : 'scheduled');
    if (collection === 'homework' && !['pending', 'in_progress', 'completed'].includes(record.status)) throw new Error('Invalid homework status.');
    record.subject = clean(record.subject);
  }
  if (!existing.id) record.createdAt = now;
  return record;
}

async function api(req, res, url) {
  const parts = url.pathname.split('/').filter(Boolean);
  if (parts[0] !== 'api') return false;
  if (parts[1] === 'materials' && parts[2] === 'extract' && req.method === 'POST') {
    const input = await bodyJson(req, 16_000_000);
    const extracted = extractMaterialText(input);
    return send(res, 200, { fileName: String(input.fileName || ''), text: extracted }), true;
  }
  const db = await readDb();
  if (parts[1] === 'integration' && req.method === 'GET') return send(res, 200, { icloudConfigured: Boolean(process.env.ICLOUD_CALENDAR_URL && process.env.ICLOUD_USERNAME && process.env.ICLOUD_APP_PASSWORD) }), true;
  if (parts.length === 1 && req.method === 'GET') return send(res, 200, { ...db, integrations: { icloud: Boolean(process.env.ICLOUD_CALENDAR_URL && process.env.ICLOUD_USERNAME && process.env.ICLOUD_APP_PASSWORD) } }), true;
  const collection = parts[1];
  if (!collections.includes(collection)) return send(res, 404, { error: 'Not found.' }), true;
  const id = parts[2];
  const action = parts[3];

  if (collection === 'quotes' && id && action === 'convert' && req.method === 'POST') {
    const quote = db.quotes.find(item => item.id === id);
    if (!quote) return send(res, 404, { error: 'Quote not found.' }), true;
    if (quote.convertedJobId) return send(res, 409, { error: 'This quote has already been converted.' }), true;
    if (quote.status !== 'accepted') return send(res, 409, { error: 'Accept the quote before converting it to a job.' }), true;
    const customer = db.customers.find(item => item.id === quote.customerId);
    const job = {
      id: randomUUID(), customerId: quote.customerId, title: quote.title, status: 'scheduled',
      date: '', time: '', address: customer?.address || '', price: quote.total, notes: '',
      quoteId: quote.id, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString()
    };
    quote.convertedJobId = job.id;
    quote.updatedAt = new Date().toISOString();
    db.jobs.push(job);
    await writeDb(db);
    return send(res, 201, job), true;
  }

  if (!id && req.method === 'GET') return send(res, 200, db[collection]), true;
  if (!id && req.method === 'POST') {
    const input = await bodyJson(req);
    const record = validate(collection, input, db);
    db[collection].push(record);
    await writeDb(db);
    if (['jobs', 'classes', 'homework', 'events'].includes(collection)) {
      try { record.calendarSync = await syncCalendarRecord(record, collection); }
      catch (error) { record.calendarSync = { status: 'error', message: error.message }; }
      await writeDb(db);
    }
    return send(res, 201, record), true;
  }
  if (id && req.method === 'PUT') {
    const index = db[collection].findIndex(item => item.id === id);
    if (index < 0) return send(res, 404, { error: 'Record not found.' }), true;
    const record = validate(collection, await bodyJson(req), db, db[collection][index]);
    db[collection][index] = record;
    await writeDb(db);
    if (['jobs', 'classes', 'homework', 'events'].includes(collection)) {
      try { record.calendarSync = await syncCalendarRecord(record, collection); }
      catch (error) { record.calendarSync = { status: 'error', message: error.message }; }
      db[collection][index] = record;
      await writeDb(db);
    }
    return send(res, 200, record), true;
  }
  if (id && req.method === 'DELETE') {
    const index = db[collection].findIndex(item => item.id === id);
    if (index < 0) return send(res, 404, { error: 'Record not found.' }), true;
    const linked = collection === 'customers'
      ? db.jobs.some(j => j.customerId === id) || db.quotes.some(q => q.customerId === id)
      : collection === 'jobs' && (db.payments.some(p => p.jobId === id) || db.quotes.some(q => q.convertedJobId === id));
    if (linked) return send(res, 409, { error: 'This record has linked business history and cannot be deleted.' }), true;
    db[collection].splice(index, 1);
    await writeDb(db);
    return send(res, 204, null), true;
  }
  return send(res, 405, { error: 'Method not allowed.' }), true;
}

export const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    if (await api(req, res, url)) return;
    let requested = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname);
    requested = path.normalize(requested).replace(/^([.][.][/\\])+/, '');
    const file = path.join(publicDir, requested);
    if (!file.startsWith(publicDir + path.sep)) return send(res, 403, { error: 'Forbidden.' });
    const ext = path.extname(file);
    const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml' };
    try { await fs.access(file); } catch { return send(res, 404, { error: 'Not found.' }); }
    res.writeHead(200, { 'content-type': types[ext] || 'application/octet-stream' });
    createReadStream(file).pipe(res);
  } catch (error) {
    const status = error instanceof SyntaxError ? 400 : 422;
    send(res, status, { error: error.message || 'Request failed.' });
  }
});

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  server.listen(port, host, () => {
    const addresses = host === '0.0.0.0'
      ? Object.values(networkInterfaces()).flat().filter(info => info?.family === 'IPv4' && !info.internal).map(info => `http://${info.address}:${port}`)
      : [`http://${host}:${port}`];
    console.log(`ODY is ready:\n${addresses.map(address => `  ${address}`).join('\n')}`);
  });
}
