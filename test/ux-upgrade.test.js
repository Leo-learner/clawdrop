'use strict';

const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs/promises');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');
const { Readable, Writable } = require('node:stream');
const { pipeline } = require('node:stream/promises');
const { after, before, describe, test } = require('node:test');
const { BandwidthScheduler } = require('../lib/bandwidth-scheduler');

const ROOT = path.resolve(__dirname, '..');
const UPLOAD_TOKEN = 'test-upload-token-with-at-least-32-characters';
const ADMIN_TOKEN = 'test-admin-token-with-at-least-32-characters';

function bearer(token) {
  return { Authorization: `Bearer ${token}` };
}

async function getFreePort() {
  const srv = net.createServer();
  await new Promise((resolve, reject) => {
    srv.once('error', reject);
    srv.listen(0, '127.0.0.1', resolve);
  });
  const { port } = srv.address();
  await new Promise((resolve) => srv.close(resolve));
  return port;
}

async function waitForServer(url, proc) {
  const deadline = Date.now() + 10_000;
  while (Date.now() < deadline) {
    if (proc.exitCode !== null) throw new Error('server exited early');
    try {
      if ((await fetch(`${url}/api/health`)).ok) return;
    } catch { /* retry */ }
    await new Promise((r) => setTimeout(r, 80));
  }
  throw new Error('server not healthy');
}

describe('BandwidthScheduler priority & global ceiling', () => {
  test('owner stream finishes ahead of concurrent share stream while respecting global cap', async () => {
    const scheduler = new BandwidthScheduler({
      globalBytesPerSecond: 120 * 1024,
      shareBytesPerSecond: 30 * 1024
    });

    const drain = async (priority, sizeBytes) => {
      const started = Date.now();
      const buf = Buffer.alloc(sizeBytes, 0x41);
      let total = 0;
      const sink = new Writable({
        write(chunk, _enc, cb) {
          total += chunk.length;
          cb();
        }
      });
      await pipeline(Readable.from([buf]), scheduler.createStream({ priority }), sink);
      return { elapsedMs: Date.now() - started, total };
    };

    const [shareRes, ownerRes] = await Promise.all([
      drain('share', 48 * 1024),
      drain('owner', 48 * 1024)
    ]);

    assert.equal(shareRes.total, 48 * 1024);
    assert.equal(ownerRes.total, 48 * 1024);
    assert.ok(ownerRes.elapsedMs < shareRes.elapsedMs,
      `Expected owner (${ownerRes.elapsedMs}ms) to finish faster than share (${shareRes.elapsedMs}ms)`);
  });
});

describe('ClawDrop UX upgrade APIs', { concurrency: false }, () => {
  let root;
  let baseUrl;
  let child;

  async function upload(name, content, type = 'text/plain') {
    const form = new FormData();
    form.append('file', new Blob([content], { type }), name);
    return fetch(`${baseUrl}/api/files`, { method: 'POST', headers: bearer(ADMIN_TOKEN), body: form });
  }

  before(async () => {
    root = await fs.mkdtemp(path.join(os.tmpdir(), 'clawdrop-ux-test-'));
    const port = await getFreePort();
    baseUrl = `http://127.0.0.1:${port}`;
    child = spawn(process.execPath, ['server.js'], {
      cwd: ROOT,
      env: {
        ...process.env,
        NODE_ENV: 'test',
        HOST: '127.0.0.1',
        PORT: String(port),
        ADMIN_TOKEN,
        UPLOAD_TOKEN,
        PUBLIC_BASE_URL: baseUrl,
        STORAGE_DIR: path.join(root, 'storage'),
        DATABASE_PATH: path.join(root, 'data', 'clawdrop.sqlite')
      },
      stdio: ['ignore', 'pipe', 'pipe']
    });
    await waitForServer(baseUrl, child);
  });

  after(async () => {
    if (child && child.exitCode === null) {
      await new Promise((resolve) => {
        child.once('exit', resolve);
        child.kill('SIGTERM');
      });
    }
    if (root) await fs.rm(root, { recursive: true, force: true });
  });

  test('default quotas are 100 MB file, 2 GB storage, 3 MB/s global and 512 KB/s share', async () => {
    const cfg = await (await fetch(`${baseUrl}/api/config`)).json();
    assert.equal(cfg.maxFileSizeMb, 100);
    assert.equal(cfg.maxStorageMb, 2048);
    assert.equal(cfg.globalRateLimitKb, 3072);
    assert.equal(cfg.shareRateLimitKb, 512);
  });

  test('rename, quick-share reuse, storage stats, and public share inline preview', async () => {
    const up = await upload('notes.txt', 'hello <minimal> world');
    assert.equal(up.status, 201);
    const { file } = await up.json();

    // Rename
    const renamed = await fetch(`${baseUrl}/api/files/${file.id}`, {
      method: 'PATCH',
      headers: { ...bearer(ADMIN_TOKEN), 'Content-Type': 'application/json' },
      body: JSON.stringify({ originalName: '../renamed-notes.md' })
    });
    assert.equal(renamed.status, 200);
    const renamedFile = (await renamed.json()).file;
    assert.equal(renamedFile.originalName, 'renamed-notes.md');
    assert.equal(renamedFile.mimeType, 'text/markdown');

    // Quick-share creates then reuses active default link
    const qs1 = await fetch(`${baseUrl}/api/files/${file.id}/quick-share`, {
      method: 'POST',
      headers: bearer(ADMIN_TOKEN)
    });
    assert.equal(qs1.status, 201);
    const b1 = await qs1.json();
    assert.equal(b1.reused, false);

    const qs2 = await fetch(`${baseUrl}/api/files/${file.id}/quick-share`, {
      method: 'POST',
      headers: bearer(ADMIN_TOKEN)
    });
    assert.equal(qs2.status, 200);
    const b2 = await qs2.json();
    assert.equal(b2.reused, true);
    assert.equal(b2.share.id, b1.share.id);

    // Listing exposes storage stats and activeShareCount
    const listRes = await (await fetch(`${baseUrl}/api/files`, { headers: bearer(ADMIN_TOKEN) })).json();
    assert.equal(listRes.storage.fileCount, 1);
    assert.ok(listRes.storage.usedBytes > 0);
    assert.equal(listRes.files[0].activeShareCount, 1);

    // Public share page includes escaped inline text preview and copy button
    const shareHtml = await (await fetch(`${baseUrl}${b1.share.url}`)).text();
    assert.match(shareHtml, /renamed-notes\.md/);
    assert.match(shareHtml, /hello &lt;minimal&gt; world/);
    assert.match(shareHtml, /复制内容/);

    // Public share /preview serves text/plain safely
    const previewRes = await fetch(`${baseUrl}${b1.share.url}/preview`);
    assert.equal(previewRes.status, 200);
    assert.match(previewRes.headers.get('content-type'), /^text\/plain/);
    assert.equal(previewRes.headers.get('x-clawdrop-rate-limit-kb'), '512');
    assert.equal(await previewRes.text(), 'hello <minimal> world');

    // Revoking share blocks /preview too
    await fetch(`${baseUrl}/api/shares/${b1.share.id}`, { method: 'DELETE', headers: bearer(ADMIN_TOKEN) });
    const afterRevoke = await fetch(`${baseUrl}${b1.share.url}/preview`);
    assert.equal(afterRevoke.status, 410);
  });

  test('preview-ticket opens media preview and batch-delete cleans up multiple files', async () => {
    const f1 = (await (await upload('clip.mp3', 'fake-mp3-bytes', 'audio/mpeg')).json()).file;
    const f2 = (await (await upload('two.txt', 'second')).json()).file;

    // Scoped preview ticket allows cookie-authenticated preview (for <audio>/<video>)
    const ticketRes = await fetch(`${baseUrl}/api/files/${f1.id}/preview-ticket`, {
      method: 'POST',
      headers: bearer(ADMIN_TOKEN)
    });
    assert.equal(ticketRes.status, 200);
    const cookie = (ticketRes.headers.get('set-cookie') || '').split(';')[0];
    const mediaPreview = await fetch(`${baseUrl}/api/files/${f1.id}/preview`, {
      headers: { Cookie: cookie }
    });
    assert.equal(mediaPreview.status, 200);
    assert.match(mediaPreview.headers.get('content-type'), /^audio\/mpeg/);
    assert.equal(await mediaPreview.text(), 'fake-mp3-bytes');

    // Batch delete removes both files
    const batch = await fetch(`${baseUrl}/api/files/batch-delete`, {
      method: 'POST',
      headers: { ...bearer(ADMIN_TOKEN), 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids: [f1.id, f2.id] })
    });
    assert.equal(batch.status, 200);
    assert.deepEqual(await batch.json(), { ok: true, deleted: 2, failed: 0 });

    const remaining = await (await fetch(`${baseUrl}/api/files`, { headers: bearer(ADMIN_TOKEN) })).json();
    assert.equal(remaining.files.length, 1); // only renamed-notes.md from previous test
  });

  test('batch-download-ticket streams a valid UTF-8 ZIP with deduplicated names and one-use cookie', async () => {
    const a = (await (await upload('报告.txt', '中文内容A')).json()).file;
    const b = (await (await upload('报告.txt', '中文内容B')).json()).file;

    const ticketRes = await fetch(`${baseUrl}/api/files/batch-download-ticket`, {
      method: 'POST',
      headers: { ...bearer(ADMIN_TOKEN), 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids: [a.id, b.id] })
    });
    assert.equal(ticketRes.status, 200);
    const ticketBody = await ticketRes.json();
    assert.equal(ticketBody.ok, true);
    assert.equal(ticketBody.fileCount, 2);
    assert.match(ticketBody.fileName, /^clawdrop-2-files-.*\.zip$/);
    const cookie = (ticketRes.headers.get('set-cookie') || '').split(';')[0];
    assert.match(cookie, /^clawdrop_batch_download=/);

    // Download the ZIP using the one-use cookie
    const zipRes = await fetch(`${baseUrl}${ticketBody.url}`, { headers: { Cookie: cookie } });
    assert.equal(zipRes.status, 200);
    assert.equal(zipRes.headers.get('content-type'), 'application/zip');
    const zipBuf = Buffer.from(await zipRes.arrayBuffer());
    // Local file header signature PK\x03\x04 and EOCD signature PK\x05\x06
    assert.equal(zipBuf.readUInt32LE(0), 0x04034b50);
    assert.ok(zipBuf.includes(Buffer.from('报告.txt', 'utf8')));
    assert.ok(zipBuf.includes(Buffer.from('报告 (2).txt', 'utf8')));
    assert.ok(zipBuf.includes(Buffer.from('中文内容A', 'utf8')));
    assert.ok(zipBuf.includes(Buffer.from('中文内容B', 'utf8')));
    assert.equal(zipBuf.readUInt32LE(zipBuf.length - 22), 0x06054b50);

    // Validate archive integrity with system python3 zipfile if available
    const tmpZip = path.join(root, 'batch.zip');
    await fs.writeFile(tmpZip, zipBuf);
    const { execFileSync } = require('node:child_process');
    const unpacked = execFileSync('python3', [
      '-c',
      'import json, sys, zipfile; z = zipfile.ZipFile(sys.argv[1]); assert z.testzip() is None; print(json.dumps({n: z.read(n).decode() for n in z.namelist()}))',
      tmpZip
    ], { encoding: 'utf8' });
    assert.deepEqual(JSON.parse(unpacked), {
      '报告.txt': '中文内容A',
      '报告 (2).txt': '中文内容B'
    });

    // Ticket is one-use
    const replay = await fetch(`${baseUrl}${ticketBody.url}`, { headers: { Cookie: cookie } });
    assert.equal(replay.status, 401);

    // Download counts incremented
    const list = (await (await fetch(`${baseUrl}/api/files`, { headers: bearer(ADMIN_TOKEN) })).json()).files;
    assert.equal(list.find((f) => f.id === a.id).downloadCount, 1);
    assert.equal(list.find((f) => f.id === b.id).downloadCount, 1);
  });
});
