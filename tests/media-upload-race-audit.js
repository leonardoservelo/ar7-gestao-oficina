// Guards pending media uploads against collection by an unrelated state save.
// Uses the actual cleanup function and an in-memory SQL substitute. No network or database.
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const assert = require('node:assert/strict');
const source = fs.readFileSync(path.join(__dirname, '..', 'server.js'), 'utf8');
const collect = source.slice(source.indexOf('function collectMediaIds('), source.indexOf('async function getDataEpoch('));
const purge = source.slice(source.indexOf('async function purgeUnreferencedMedia('), source.indexOf('\nconst pool ='));
const context = {};
vm.createContext(context);
vm.runInContext(collect + '\n' + purge, context);
const existing = '11111111-1111-4111-8111-111111111111';
const pending = '22222222-2222-4222-8222-222222222222';
const orphan = '33333333-3333-4333-8333-333333333333';
const rows = new Set([existing, pending, orphan]);
const old = new Set([existing, orphan]);
const client = { query: async (sql, params) => {
  if (!sql.startsWith('DELETE FROM ar7_media')) throw new Error('Unexpected SQL');
  assert.match(sql,/created_at < NOW\(\) - INTERVAL '24 hours'/,'Cleanup must allow pending uploads a grace period');
  const retained = new Set(params?.[0] || []);
  for (const id of rows) if (old.has(id) && !retained.has(id)) rows.delete(id);
} };
(async () => {
  // Upload has finished, but its reference has not yet been saved to the OS.
  await context.purgeUnreferencedMedia(client, { orders: [{ photos: [{ mediaId: existing }] }] });
  console.log('Existing referenced media preserved:', rows.has(existing));
  console.log('New upload pending state-save preserved:', rows.has(pending));
  assert.ok(rows.has(existing));
  assert.ok(rows.has(pending));
  assert.equal(rows.has(orphan),false,'Old orphan media should still be cleaned');
  await context.purgeUnreferencedMedia(client, {orders:[]});
  assert.ok(rows.has(pending),'An empty state must also preserve fresh uploads');
  assert.equal(rows.has(existing),false,'Old unreferenced media remains eligible for cleanup');
  console.log('PASS: referenced photos and pending uploads survive; only old unreferenced media is collected.');
})().catch(error=>{console.error(error);process.exitCode=1;});
