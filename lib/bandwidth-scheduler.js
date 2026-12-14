'use strict';

const { Transform } = require('node:stream');

/**
 * Global priority bandwidth scheduler.
 *
 * Enforces a hard outbound ceiling across all active ClawDrop downloads so
 * concurrent transfers never starve co-hosted services on the same server.
 *
 * - Owner streams ('owner') are served first and can use up to the full
 *   global bandwidth cap.
 * - Public share streams ('share') are capped individually AND automatically
 *   yield global bandwidth whenever owner streams are waiting/active.
 */
class BandwidthScheduler {
  constructor({ globalBytesPerSecond, shareBytesPerSecond }) {
    this.globalBps = Math.max(1024, Math.floor(globalBytesPerSecond));
    this.shareBps = Math.max(1024, Math.min(this.globalBps, Math.floor(shareBytesPerSecond)));
    // Keep burst proportional to global rate (<= 150ms, bounded to [1 KB, 64 KB])
    // so both low-rate tests and multi-MB/s production streams pace smoothly.
    this.maxBurst = Math.max(1024, Math.min(64 * 1024, Math.floor(this.globalBps * 0.15)));
    this.tokens = this.maxBurst;
    this.lastRefillMs = Date.now();
    this.ownerQueue = [];
    this.shareQueue = [];
    this.activeOwnerStreams = 0;
    this.activeShareStreams = 0;
    this.timer = null;
  }

  _refill(now = Date.now()) {
    const elapsed = Math.max(0, now - this.lastRefillMs);
    if (elapsed > 0) {
      this.tokens = Math.min(this.maxBurst, this.tokens + (elapsed / 1000) * this.globalBps);
      this.lastRefillMs = now;
    }
  }

  _schedulePump(delayMs) {
    if (this.timer) return;
    const wait = Math.max(5, Math.ceil(delayMs));
    this.timer = setTimeout(() => {
      this.timer = null;
      this._pump();
    }, wait);
  }

  _pump() {
    const now = Date.now();
    this._refill(now);

    // 1. Always drain owner waiters first.
    while (this.ownerQueue.length > 0) {
      const entry = this.ownerQueue[0];
      if (entry.cancelled) {
        this.ownerQueue.shift();
        continue;
      }
      if (this.tokens >= entry.cost) {
        this.tokens -= entry.cost;
        this.ownerQueue.shift();
        entry.resolve();
      } else {
        const needed = entry.cost - this.tokens;
        this._schedulePump((needed / this.globalBps) * 1000);
        return;
      }
    }

    // 2. Serve share waiters only when no owner waiter is pending.
    let earliestShareWait = Infinity;
    for (let i = 0; i < this.shareQueue.length; ) {
      const entry = this.shareQueue[i];
      if (entry.cancelled) {
        this.shareQueue.splice(i, 1);
        continue;
      }
      const streamWait = entry.earliestAt - now;
      if (streamWait > 0) {
        earliestShareWait = Math.min(earliestShareWait, streamWait);
        i += 1;
        continue;
      }
      const yieldOverhead = this.activeOwnerStreams > 0 ? Math.min(this.maxBurst * 0.5, 16 * 1024) : 0;
      const canProceed = this.tokens - entry.cost >= yieldOverhead
        || (this.activeOwnerStreams > 0 && now - entry.enqueuedAt >= 400 && this.tokens >= entry.cost);
      if (canProceed) {
        this.tokens -= entry.cost;
        this.shareQueue.splice(i, 1);
        entry.resolve();
      } else {
        const deficit = entry.cost + yieldOverhead - this.tokens;
        earliestShareWait = Math.min(earliestShareWait, Math.max(10, (deficit / this.globalBps) * 1000));
        break;
      }
    }

    if (this.shareQueue.length > 0 && Number.isFinite(earliestShareWait)) {
      this._schedulePump(earliestShareWait);
    }
  }

  createStream({ priority = 'share', maxChunkBytes = 16 * 1024 } = {}) {
    const isOwner = priority === 'owner';
    const scheduler = this;
    const streamBps = isOwner ? this.globalBps : this.shareBps;
    // Slice size adapts to stream rate so pacing never stalls waiting for huge chunks.
    const sliceBytes = Math.max(
      1024,
      Math.min(maxChunkBytes, this.maxBurst, Math.max(1024, Math.floor(streamBps * 0.25)))
    );
    let streamNextAt = Date.now();
    let pendingEntry = null;
    let closed = false;

    if (isOwner) this.activeOwnerStreams += 1;
    else this.activeShareStreams += 1;

    const releaseStream = () => {
      if (closed) return;
      closed = true;
      if (pendingEntry) {
        pendingEntry.cancelled = true;
        pendingEntry = null;
      }
      if (isOwner) scheduler.activeOwnerStreams = Math.max(0, scheduler.activeOwnerStreams - 1);
      else scheduler.activeShareStreams = Math.max(0, scheduler.activeShareStreams - 1);
      scheduler._pump();
    };

    const acquireChunk = (byteLength) => new Promise((resolve, reject) => {
      if (closed) {
        reject(new Error('Stream closed'));
        return;
      }
      const now = Date.now();
      const cost = Math.min(byteLength, scheduler.maxBurst);
      const earliestAt = isOwner ? now : Math.max(now, streamNextAt);
      if (!isOwner) {
        streamNextAt = earliestAt + (byteLength / streamBps) * 1000;
      }
      const entry = {
        cost,
        earliestAt,
        enqueuedAt: now,
        cancelled: false,
        resolve: () => {
          pendingEntry = null;
          resolve();
        }
      };
      pendingEntry = entry;
      if (isOwner) scheduler.ownerQueue.push(entry);
      else scheduler.shareQueue.push(entry);
      scheduler._pump();
    });

    const stream = new Transform({
      async transform(chunk, _encoding, callback) {
        try {
          for (let offset = 0; offset < chunk.length; offset += sliceBytes) {
            const slice = chunk.subarray(offset, offset + sliceBytes);
            await acquireChunk(slice.length);
            if (closed) break;
            this.push(slice);
          }
          callback();
        } catch (err) {
          if (closed) callback();
          else callback(err);
        }
      },
      destroy(err, callback) {
        releaseStream();
        callback(err);
      },
      flush(callback) {
        releaseStream();
        callback();
      }
    });

    return stream;
  }

  stats() {
    return {
      globalBps: this.globalBps,
      shareBps: this.shareBps,
      activeOwnerStreams: this.activeOwnerStreams,
      activeShareStreams: this.activeShareStreams
    };
  }
}

module.exports = { BandwidthScheduler };
