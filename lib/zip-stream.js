'use strict';

const fs = require('node:fs');
const { Readable } = require('node:stream');

const CRC32_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i += 1) {
  let c = i;
  for (let k = 0; k < 8; k += 1) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  CRC32_TABLE[i] = c >>> 0;
}

function updateCrc32(crc, chunk) {
  let c = crc ^ 0xffffffff;
  for (let i = 0; i < chunk.length; i += 1) {
    c = CRC32_TABLE[(c ^ chunk[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function toDosDateTime(dateInput) {
  const d = dateInput instanceof Date && !Number.isNaN(dateInput.getTime())
    ? dateInput
    : new Date();
  const year = Math.max(1980, Math.min(2107, d.getFullYear()));
  const dosTime = ((d.getHours() & 0x1f) << 11)
    | ((d.getMinutes() & 0x3f) << 5)
    | ((d.getSeconds() >> 1) & 0x1f);
  const dosDate = (((year - 1980) & 0x7f) << 9)
    | (((d.getMonth() + 1) & 0x0f) << 5)
    | (d.getDate() & 0x1f);
  return { dosTime, dosDate };
}

function sanitizeZipEntryName(rawName) {
  const cleaned = String(rawName || 'file')
    .replace(/\\/g, '/')
    .split('/')
    .pop()
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .trim();
  return cleaned || 'file';
}

function deduplicateEntryNames(entries) {
  const seen = new Map();
  return entries.map((entry) => {
    const baseName = sanitizeZipEntryName(entry.name);
    const key = baseName.toLowerCase();
    const count = seen.get(key) || 0;
    seen.set(key, count + 1);
    if (count === 0) return { ...entry, zipName: baseName };
    const dot = baseName.lastIndexOf('.');
    const uniqueName = dot > 0
      ? `${baseName.slice(0, dot)} (${count + 1})${baseName.slice(dot)}`
      : `${baseName} (${count + 1})`;
    return { ...entry, zipName: uniqueName };
  });
}

// Streams a standard UTF-8 ZIP archive (STORE method 0 with data descriptors)
// so large files never buffer in memory and unzip natively on macOS/iOS/Windows/Linux.
function createZipStream(rawEntries) {
  const entries = deduplicateEntryNames(rawEntries);
  const FLAGS = 0x0808; // bit 3: data descriptor, bit 11: UTF-8 filename

  async function* generate() {
    let offset = 0;
    const centralRecords = [];

    for (const entry of entries) {
      const nameBuf = Buffer.from(entry.zipName, 'utf8');
      const { dosTime, dosDate } = toDosDateTime(entry.mtime);
      const localOffset = offset;

      const localHeader = Buffer.alloc(30);
      localHeader.writeUInt32LE(0x04034b50, 0); // local file header signature
      localHeader.writeUInt16LE(20, 4); // version needed to extract (2.0)
      localHeader.writeUInt16LE(FLAGS, 6);
      localHeader.writeUInt16LE(0, 8); // compression method: 0 (store)
      localHeader.writeUInt16LE(dosTime, 10);
      localHeader.writeUInt16LE(dosDate, 12);
      localHeader.writeUInt32LE(0, 14); // crc32 in data descriptor
      localHeader.writeUInt32LE(0, 18); // compressed size in data descriptor
      localHeader.writeUInt32LE(0, 22); // uncompressed size in data descriptor
      localHeader.writeUInt16LE(nameBuf.length, 26);
      localHeader.writeUInt16LE(0, 28); // extra field length

      yield localHeader;
      yield nameBuf;
      offset += localHeader.length + nameBuf.length;

      let crc = 0;
      let size = 0;
      const readStream = fs.createReadStream(entry.filePath);
      try {
        for await (const chunk of readStream) {
          crc = updateCrc32(crc, chunk);
          size += chunk.length;
          offset += chunk.length;
          yield chunk;
        }
      } finally {
        readStream.destroy();
      }

      const dataDesc = Buffer.alloc(16);
      dataDesc.writeUInt32LE(0x08074b50, 0); // data descriptor signature
      dataDesc.writeUInt32LE(crc >>> 0, 4);
      dataDesc.writeUInt32LE(size >>> 0, 8);
      dataDesc.writeUInt32LE(size >>> 0, 12);
      yield dataDesc;
      offset += dataDesc.length;

      centralRecords.push({
        nameBuf,
        dosTime,
        dosDate,
        crc: crc >>> 0,
        size: size >>> 0,
        localOffset: localOffset >>> 0
      });
    }

    const centralDirOffset = offset;
    let centralDirSize = 0;

    for (const rec of centralRecords) {
      const cdHeader = Buffer.alloc(46);
      cdHeader.writeUInt32LE(0x02014b50, 0); // central directory signature
      cdHeader.writeUInt16LE(20, 4); // version made by
      cdHeader.writeUInt16LE(20, 6); // version needed
      cdHeader.writeUInt16LE(FLAGS, 8);
      cdHeader.writeUInt16LE(0, 10); // store
      cdHeader.writeUInt16LE(rec.dosTime, 12);
      cdHeader.writeUInt16LE(rec.dosDate, 14);
      cdHeader.writeUInt32LE(rec.crc, 16);
      cdHeader.writeUInt32LE(rec.size, 20);
      cdHeader.writeUInt32LE(rec.size, 24);
      cdHeader.writeUInt16LE(rec.nameBuf.length, 28);
      cdHeader.writeUInt16LE(0, 30); // extra length
      cdHeader.writeUInt16LE(0, 32); // comment length
      cdHeader.writeUInt16LE(0, 34); // disk number start
      cdHeader.writeUInt16LE(0, 36); // internal file attrs
      cdHeader.writeUInt32LE(0, 38); // external file attrs
      cdHeader.writeUInt32LE(rec.localOffset, 42);

      yield cdHeader;
      yield rec.nameBuf;
      centralDirSize += cdHeader.length + rec.nameBuf.length;
    }

    const eocd = Buffer.alloc(22);
    eocd.writeUInt32LE(0x06054b50, 0); // EOCD signature
    eocd.writeUInt16LE(0, 4); // disk number
    eocd.writeUInt16LE(0, 6); // start disk
    eocd.writeUInt16LE(centralRecords.length, 8);
    eocd.writeUInt16LE(centralRecords.length, 10);
    eocd.writeUInt32LE(centralDirSize >>> 0, 12);
    eocd.writeUInt32LE(centralDirOffset >>> 0, 16);
    eocd.writeUInt16LE(0, 20); // comment length
    yield eocd;
  }

  return Readable.from(generate());
}

module.exports = { createZipStream, deduplicateEntryNames };
