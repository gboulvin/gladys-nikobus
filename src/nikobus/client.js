// -----------------------------------------------------------------------------
// TCP client of the Nikobus PC-Link, reached through a serial-to-TCP gateway
// on the home network (local only: no cloud).
//
// It owns the socket, the line framing, the reconnection and a request queue
// (the bus answers one request at a time), and keeps the last known state of
// every module it has read. Events:
//   'connected', 'disconnected', 'button' ({ address }), 'state' (address, bytes)
// -----------------------------------------------------------------------------

import net from 'node:net';
import { EventEmitter } from 'node:events';
import { CHANNELS_PER_GROUP, encodeGetState, encodeSetState, parseFrame } from './protocol.js';

const RECONNECT_DELAY_MS = 5000;
const REQUEST_TIMEOUT_MS = 3000;
// Cap on a partial line kept while waiting for its end.
const MAX_BUFFER = 4096;

export class NikobusClient extends EventEmitter {
  /**
   * @param {{ host: string, port: number, connect?: Function,
   *   reconnectDelayMs?: number, requestTimeoutMs?: number }} options
   *   `connect({ host, port })` returns a socket (net.connect by default;
   *   tests inject a fake one: no network).
   */
  constructor({
    host,
    port,
    connect = net.connect,
    reconnectDelayMs = RECONNECT_DELAY_MS,
    requestTimeoutMs = REQUEST_TIMEOUT_MS,
  }) {
    super();
    this.host = host;
    this.port = port;
    this.connectSocket = connect;
    this.reconnectDelayMs = reconnectDelayMs;
    this.requestTimeoutMs = requestTimeoutMs;
    this.socket = null;
    this.connected = false;
    this.stopped = true;
    this.buffer = '';
    this.reconnectTimer = null;
    this.pending = null; // { address, resolve, reject, timer }
    this.queue = Promise.resolve();
    this.states = new Map();
    this.lastButton = null;
  }

  start() {
    this.stopped = false;
    this.#open();
  }

  stop() {
    this.stopped = true;
    clearTimeout(this.reconnectTimer);
    this.reconnectTimer = null;
    const socket = this.socket;
    this.socket = null;
    this.connected = false;
    this.#failPending(new Error('Nikobus client stopped'));
    if (socket) {
      socket.removeAllListeners();
      socket.on('error', () => {});
      socket.destroy();
    }
  }

  #open() {
    const socket = this.connectSocket({ host: this.host, port: this.port });
    this.socket = socket;
    this.buffer = '';
    socket.on('connect', () => {
      this.connected = true;
      this.emit('connected');
    });
    socket.on('data', (chunk) => this.#onData(chunk.toString('latin1')));
    // 'error' is always followed by 'close': one reconnection path.
    socket.on('error', () => {});
    socket.on('close', () => {
      if (this.socket !== socket) return;
      this.socket = null;
      const wasConnected = this.connected;
      this.connected = false;
      this.#failPending(new Error('Nikobus gateway disconnected'));
      if (wasConnected) this.emit('disconnected');
      if (!this.stopped) {
        this.reconnectTimer = setTimeout(() => this.#open(), this.reconnectDelayMs);
        this.reconnectTimer.unref?.();
      }
    });
  }

  #failPending(error) {
    if (!this.pending) return;
    const { reject, timer } = this.pending;
    clearTimeout(timer);
    this.pending = null;
    reject(error);
  }

  #onData(text) {
    this.buffer += text;
    const lines = this.buffer.split(/[\r\n]+/);
    this.buffer = lines.pop().slice(-MAX_BUFFER);
    for (const line of lines) {
      const frame = line ? parseFrame(line) : null;
      if (!frame) continue;
      if (frame.type === 'button') {
        this.lastButton = { address: frame.address, at: new Date() };
        this.emit('button', { address: frame.address });
        continue;
      }
      this.states.set(frame.address, frame.bytes);
      this.emit('state', frame.address, frame.bytes);
      if (this.pending?.address === frame.address) {
        const { resolve, timer } = this.pending;
        clearTimeout(timer);
        this.pending = null;
        resolve(frame.bytes);
      }
    }
  }

  // One request at a time: the answer carries no request id.
  #request(frame, address) {
    const run = () =>
      new Promise((resolve, reject) => {
        if (!this.connected) {
          reject(new Error('Nikobus gateway not connected'));
          return;
        }
        const timer = setTimeout(() => {
          this.pending = null;
          reject(new Error(`No answer from module ${address}`));
        }, this.requestTimeoutMs);
        this.pending = { address, resolve, reject, timer };
        this.socket.write(frame, 'latin1');
      });
    const result = this.queue.then(run, run);
    this.queue = result.catch(() => {});
    return result;
  }

  /** Read a module and resolve its six output bytes. */
  refresh(address) {
    return this.#request(encodeGetState(address), address);
  }

  /** Set one output (1..6) of a module to a byte, keeping the others as they are. */
  async setChannel(address, channel, value) {
    if (!Number.isInteger(channel) || channel < 1 || channel > CHANNELS_PER_GROUP) {
      throw new Error(`Invalid channel ${channel}`);
    }
    const current = this.states.get(address) ?? (await this.refresh(address));
    const next = [...current];
    next[channel - 1] = value;
    // The module answers a write with its new state: that answer is the feedback.
    return this.#request(encodeSetState(address, next), address);
  }
}
