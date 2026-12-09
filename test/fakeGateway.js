// A fake PC-Link gateway for the tests: no network. `connect` is injected in
// the NikobusClient; `gateway.answer` plays the bus, one answer per frame.
import { EventEmitter } from 'node:events';
import { encodeGetState, encodeSetState, swapAddress } from '../src/nikobus/protocol.js';

export class FakeSocket extends EventEmitter {
  constructor(gateway) {
    super();
    this.gateway = gateway;
    this.written = [];
    this.destroyed = false;
  }

  write(frame) {
    this.written.push(frame);
    this.gateway.onFrame(frame);
  }

  destroy() {
    this.destroyed = true;
  }

  receive(text) {
    this.emit('data', Buffer.from(text, 'latin1'));
  }
}

export function createGateway(modules = {}) {
  const gateway = {
    sockets: [],
    states: { ...modules }, // address -> six bytes
    silent: false,
    connect() {
      const socket = new FakeSocket(gateway);
      gateway.sockets.push(socket);
      setImmediate(() => socket.emit('connect'));
      return socket;
    },
    get socket() {
      return gateway.sockets.at(-1);
    },
    onFrame(frame) {
      if (gateway.silent) return;
      for (const address of Object.keys(gateway.states)) {
        if (frame === encodeGetState(address)) {
          gateway.reply(address);
          return;
        }
        const payload = /^\$[0-9A-F]{2}1E([0-9A-F]{4})([0-9A-F]{12})FF/.exec(frame);
        if (payload && payload[1] === swapAddress(address)) {
          gateway.states[address] = payload[2].match(/../g).map((p) => parseInt(p, 16));
          expectEncoded(frame, address, gateway.states[address]);
          gateway.reply(address);
          return;
        }
      }
    },
    reply(address) {
      const bytes = gateway.states[address].map((b) =>
        b.toString(16).toUpperCase().padStart(2, '0'),
      );
      setImmediate(() =>
        gateway.socket.receive(`$1C${swapAddress(address)}${bytes.join('')}0000\r`),
      );
    },
  };
  return gateway;
}

function expectEncoded(frame, address, bytes) {
  if (frame !== encodeSetState(address, bytes)) throw new Error(`Malformed write frame ${frame}`);
}
