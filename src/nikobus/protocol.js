// -----------------------------------------------------------------------------
// Nikobus PC-Link frames (ASCII over a serial-to-TCP gateway).
//
// UNVERIFIED: this layer follows the community documentation of the PC-Link
// protocol as remembered when it was written, and has only been exercised with
// simulated frames, never on a real installation. Every byte of it is isolated
// here so that a correction on real hardware touches this file only.
//
// Frames end with a carriage return. What this module knows:
//   - button press (bus -> us):  "#N" + 6 hex digits, the button address;
//   - state answer (bus -> us):  "$1C" + module address + 6 state bytes (+ crc);
//   - read state   (us -> bus):  "$" + length + "12" + module address + "01" + crc16;
//   - write state  (us -> bus):  "$" + length + "1E" + module address + 6 state
//                                bytes + "FF" + crc16.
// The module address travels with its two bytes swapped (little endian).
// -----------------------------------------------------------------------------

export const CHANNELS_PER_GROUP = 6;

const HEX_ADDRESS = /^[0-9A-F]{4}$/;

/** CRC-16/CCITT-FALSE (poly 0x1021, init 0xFFFF) over the bytes of a hex string. */
export function crc16(hex) {
  let crc = 0xffff;
  for (let i = 0; i < hex.length; i += 2) {
    crc ^= parseInt(hex.slice(i, i + 2), 16) << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

/** True for a 4-hex-digit module address ("A1B2"). */
export function isModuleAddress(address) {
  return typeof address === 'string' && HEX_ADDRESS.test(address);
}

/** "A1B2" <-> "B2A1": the bus sends the low byte first. */
export function swapAddress(address) {
  return address.slice(2, 4) + address.slice(0, 2);
}

const hexByte = (value) => value.toString(16).toUpperCase().padStart(2, '0');

function buildFrame(payload) {
  // The length counts the payload and the two crc bytes.
  const body = hexByte(payload.length / 2 + 2) + payload;
  return `$${body}${crc16(payload)}\r`;
}

/** Frame asking a module for the state of its first six outputs. */
export function encodeGetState(address) {
  return buildFrame(`12${swapAddress(address)}01`);
}

/** Frame writing the six output bytes of a module (0..255 each). */
export function encodeSetState(address, bytes) {
  if (bytes.length !== CHANNELS_PER_GROUP) {
    throw new Error(`A module state holds ${CHANNELS_PER_GROUP} bytes`);
  }
  return buildFrame(`1E${swapAddress(address)}${bytes.map(hexByte).join('')}FF`);
}

/**
 * Parse one received line.
 * @returns {{ type: 'button', address: string } |
 *   { type: 'state', address: string, bytes: number[] } | null} null when unknown
 */
export function parseFrame(line) {
  const text = line.trim().toUpperCase();
  const button = /^#N([0-9A-F]{6})$/.exec(text);
  if (button) {
    return { type: 'button', address: button[1] };
  }
  const state = /^\$1C([0-9A-F]{4})([0-9A-F]{12})/.exec(text);
  if (state) {
    const bytes = state[2].match(/../g).map((pair) => parseInt(pair, 16));
    return { type: 'state', address: swapAddress(state[1]), bytes };
  }
  return null;
}
