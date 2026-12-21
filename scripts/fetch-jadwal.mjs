// Mengambil jadwal reservasi minggu ini (Senin–Minggu, WIB) dari ApexRecord
// dan menyimpan rekapnya ke data/jadwal.json — TANPA nama, telepon, NIK,
// atau catatan pasien. Email & password dibaca dari GitHub Secrets.
import { readFile, writeFile } from 'node:fs/promises';

const API = process.env.APEX_API_URL || 'https://api.apexrecord.my.id';
const { APEX_EMAIL, APEX_PASSWORD } = process.env;
if (!APEX_EMAIL || !APEX_PASSWORD) {
  throw new Error('Secret APEX_EMAIL dan APEX_PASSWORD belum diisi');
}

const DAY = 86_400_000;
const ymd = (ms) => new Date(ms).toISOString().slice(0, 10);
const todayWib = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());
const today = Date.parse(todayWib + 'T00:00:00Z');
const monday = today - ((new Date(today).getUTCDay() + 6) % 7) * DAY;
const dates = Array.from({ length: 7 }, (_, i) => ymd(monday + i * DAY));
const [dateFrom, dateTo] = [dates[0], dates[6]];

async function call(path, init = {}) {
  const res = await fetch(API + path, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init.headers },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.success === false) {
    // Jangan cetak body utuh: bisa berisi data pasien.
    throw new Error(`HTTP ${res.status} untuk ${path.split('?')[0]}: ${body?.error?.message ?? body?.message ?? ''}`);
  }
  return body.data !== undefined ? body.data : body;
}

const login = await call('/auth/login', {
  method: 'POST',
  body: JSON.stringify({ email: APEX_EMAIL, password: APEX_PASSWORD }),
});
const token = login?.accessToken;
if (!token) throw new Error('Login berhasil tapi accessToken tidak ada');
const auth = { Authorization: `Bearer ${token}` };

const rows = [];
for (let page = 1; page <= 20; page++) {
  const q = new URLSearchParams({ page, limit: 100, dateFrom, dateTo });
  const d = await call(`/reservations?${q}`, { headers: auth });
  const list = Array.isArray(d?.data) ? d.data : [];
  rows.push(...list);
  if (list.length < 100 || page >= (d?.meta?.totalPages ?? 1)) break;
}
await call('/auth/logout', { method: 'POST', headers: auth }).catch(() => {});

const STATUS = { pending: 'pending', confirmed: 'confirmed', completed: 'done' };
const days = dates.map((date) => ({ date, pending: 0, confirmed: 0, done: 0, items: [] }));
for (const r of rows) {
  const day = days.find((d) => d.date === String(r.reservationDate).slice(0, 10));
  const status = STATUS[r.status];
  if (!day || !status) continue; // di luar minggu ini, atau dibatalkan
  day[status]++;
  day.items.push({
    time: r.jamSlot ? String(r.jamSlot).slice(0, 5) : '',
    status,
    doctor: r.practitioner?.name ? String(r.practitioner.name).slice(0, 40) : '',
  });
}
for (const d of days) d.items.sort((a, b) => (a.time || '99').localeCompare(b.time || '99'));

const out = { weekStart: dateFrom, total: days.reduce((n, d) => n + d.items.length, 0), days };
const file = new URL('../data/jadwal.json', import.meta.url);
const old = await readFile(file, 'utf8').catch(() => '');
const same = old && JSON.stringify({ ...JSON.parse(old), at: undefined }) === JSON.stringify({ ...out, at: undefined });
if (same) {
  console.log('Jadwal tidak berubah');
} else {
  await writeFile(file, JSON.stringify({ at: new Date().toISOString(), ...out }, null, 2) + '\n');
  console.log(`Jadwal diperbarui: ${out.total} reservasi, ${dateFrom} s/d ${dateTo}`);
}
