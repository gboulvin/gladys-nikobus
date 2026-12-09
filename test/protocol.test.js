import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  crc16,
  encodeGetState,
  encodeSetState,
  isModuleAddress,
  parseFrame,
  swapAddress,
} from '../src/nikobus/protocol.js';

test('crc16 is CRC-16/CCITT-FALSE (check value of the standard)', () => {
  // "123456789" -> 0x29B1, the published check value of this algorithm.
  assert.equal(crc16('313233343536373839'), '29B1');
});

test('addresses are validated and byte-swapped', () => {
  assert.ok(isModuleAddress('A1B2'));
  assert.ok(!isModuleAddress('A1B'));
  assert.ok(!isModuleAddress('ZZZZ'));
  assert.equal(swapAddress('A1B2'), 'B2A1');
});

test('read and write frames end with a carriage return and carry the swapped address', () => {
  const get = encodeGetState('A1B2');
  assert.match(get, /^\$[0-9A-F]{2}12B2A101[0-9A-F]{4}\r$/);
  const set = encodeSetState('A1B2', [255, 0, 0, 0, 0, 1]);
  assert.match(set, /^\$[0-9A-F]{2}1EB2A1FF0000000001FF[0-9A-F]{4}\r$/);
  assert.throws(() => encodeSetState('A1B2', [1, 2]), /6 bytes/);
});

test('parseFrame reads button presses and module states, ignores the rest', () => {
  assert.deepEqual(parseFrame('#N8A0B2C\r'), { type: 'button', address: '8A0B2C' });
  assert.deepEqual(parseFrame('$1CB2A1FF00000000010000'), {
    type: 'state',
    address: 'A1B2',
    bytes: [255, 0, 0, 0, 0, 1],
  });
  assert.equal(parseFrame('$0E??'), null);
  assert.equal(parseFrame(''), null);
});
