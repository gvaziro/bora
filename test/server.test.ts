import { afterAll, beforeAll, expect, test } from 'vitest';
import { spawn, type ChildProcess } from 'node:child_process';
import { request, type IncomingHttpHeaders } from 'node:http';
import { mkdtempSync, rmSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { emptyState } from '../shared/merge.js';

let proc: ChildProcess, base = '', dir = '';
beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), 'bora-'));
  mkdirSync(join(dir, 'dist')); writeFileSync(join(dir, 'dist/index.html'), '<p>bora</p>'); writeFileSync(join(dir, 'secret.txt'), 'secret');
  proc = spawn(process.execPath, ['server/index.mjs'], { env: { ...process.env, PORT: '0', BORA_DATA: join(dir, 'data'), BORA_DIST: join(dir, 'dist'), BORA_INVITE: 'convite' } });
  base = await new Promise((ok, no) => { proc.stdout!.on('data', (d) => { const m = /http:\/\/[\d.:]+/.exec(String(d)); if (m) ok(m[0]); }); proc.on('exit', no); });
});
afterAll(async () => { const gone = new Promise((r) => proc.on('exit', r)); proc.kill(); await gone; rmSync(dir, { recursive: true, force: true }); });

const post = (p: string, b: unknown, cookie = '', h = {}) => fetch(`${base}/api/${p}`, { method: 'POST', headers: { 'content-type': 'application/json', cookie, ...h }, body: JSON.stringify(b) });
const getHeaders = (p: string, headers: Record<string, string> = {}) => new Promise<IncomingHttpHeaders>((resolve, reject) => {
  const req = request(`${base}${p}`, { headers }, (res) => { res.resume(); res.on('end', () => resolve(res.headers)); });
  req.on('error', reject); req.end();
});
const jar = (r: Response) => r.headers.get('set-cookie')!.split(';')[0];

test('регистрация, вход и слияние с двух устройств', async () => {
  expect((await post('register', { name: 'Ана', password: 'longenough', invite: 'нет' })).status).toBe(403);
  expect((await post('register', { name: 'Ана', password: 'short', invite: 'convite' })).status).toBe(400);
  const r = await post('register', { name: 'Ана', password: 'longenough', invite: 'Convite' });
  expect(r.status).toBe(200);
  expect(r.headers.get('set-cookie')).toMatch(/HttpOnly; SameSite=Strict/);
  expect((await post('register', { name: 'АНА', password: 'longenough', invite: 'convite' })).status).toBe(409);
  expect((await post('login', { name: 'ана', password: 'wrong' })).status).toBe(401);
  const l = await post('login', { name: 'ана', password: 'longenough' });
  expect(l.status).toBe(200);
  const s1 = { ...emptyState(), skipped: { u01: 1 }, own: { 'm:1': { pt: 'a chave', ru: 'ключ', t: 1 } } }, s2 = { ...emptyState(), skipped: { u02: 2 }, own: { 'm:1': { pt: '', ru: '', t: 2, del: true }, 'm:2': { pt: 'o talho', ru: 'мясная лавка', t: 1 } } };
  await post('sync', { state: s1 }, jar(r));
  const m = await (await post('sync', { state: s2 }, jar(l))).json();
  expect(m.state.own['m:1'].del).toBe(true); expect(m.state.own['m:2'].pt).toBe('o talho');
  expect(m.state.skipped).toEqual({ u01: 1, u02: 2 });
  const o = await post('register', { name: 'Rui', password: 'longenough', invite: 'convite' });
  expect((await (await post('sync', { state: emptyState() }, jar(o))).json()).state.skipped).toEqual({}); // чужого не видно
  await post('logout', {}, jar(r));
  expect((await post('sync', { state: s1 }, jar(r))).status).toBe(401);
});
test('без входа и с мусором отказ', async () => {
  expect((await post('sync', { state: emptyState() })).status).toBe(401);
  expect((await post('sync', { state: emptyState() }, 'bora=xxx')).status).toBe(401);
  expect((await fetch(`${base}/api/login`, { method: 'POST', body: 'name=1' })).status).toBe(415);
});
test('перебор пароля ограничен', async () => {
  const codes: number[] = [];
  for (let i = 0; i < 12; i++) codes.push((await post('login', { name: 'жертва', password: String(i) })).status);
  expect(codes.slice(0, 10)).toEqual(Array(10).fill(401));
  expect(codes[11]).toBe(429);
});
test('файлы вне сборки недоступны', async () => {
  for (const p of ['/..%2fsecret.txt', '/%2e%2e/secret.txt', '/..%5csecret.txt', '/../data/config.json']) { const r = await fetch(base + p); expect(await r.text(), p).not.toContain('secret'); expect(r.status, p).toBe(404); }
  expect(await (await fetch(`${base}/practice`)).text()).toContain('bora');
  expect((await fetch(`${base}/a/none.mp3`)).status).toBe(404);
});
test('не отправляет запрещённое клиентом сжатие', async () => {
  const h = await getHeaders('/', { 'accept-encoding': 'br;q=0, gzip;q=1' });
  expect(h['content-encoding']).toBe('gzip');
});
