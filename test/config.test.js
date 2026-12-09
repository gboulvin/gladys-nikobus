import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfig, DEFAULT_CONFIG, parseModules } from '../src/config.js';

test('normalizeConfig returns the defaults when called with no argument', () => {
  assert.deepEqual(normalizeConfig(), DEFAULT_CONFIG);
});

test('normalizeConfig trims the host and coerces the port', () => {
  const config = normalizeConfig({ host: ' 192.168.1.50 ', port: '4001' });
  assert.equal(config.host, '192.168.1.50');
  assert.equal(config.port, 4001);
});

test('normalizeConfig falls back to the default port when it is invalid', () => {
  assert.equal(normalizeConfig({ port: 'abc' }).port, DEFAULT_CONFIG.port);
  assert.equal(normalizeConfig({ port: 70000 }).port, DEFAULT_CONFIG.port);
});

test('parseModules reads lines and ";" separated entries', () => {
  const { modules, errors } = parseModules(
    'a1b2:switch:Living room:4;C3D4:shutter:Shutters\nE5F6:dimmer',
  );
  assert.deepEqual(errors, []);
  assert.deepEqual(modules, [
    { address: 'A1B2', kind: 'switch', name: 'Living room', channels: 4 },
    { address: 'C3D4', kind: 'shutter', name: 'Shutters', channels: 3 },
    { address: 'E5F6', kind: 'dimmer', name: 'Nikobus E5F6', channels: 2 },
  ]);
});

test('parseModules reports every invalid entry instead of dropping it silently', () => {
  const { modules, errors } = parseModules(
    'XYZ:switch:a;A1B2:lamp:b;A1B2:switch:c:9;A1B2:switch:d;A1B2:dimmer:e',
  );
  assert.equal(modules.length, 1);
  assert.equal(errors.length, 4);
  assert.match(errors[0], /invalid address/);
  assert.match(errors[1], /unknown kind/);
  assert.match(errors[2], /channels/);
  assert.match(errors[3], /duplicate/);
});
