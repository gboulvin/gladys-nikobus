import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NikobusClient } from '../src/nikobus/client.js';
import { createGateway } from './fakeGateway.js';

const settle = () => new Promise((resolve) => setImmediate(resolve));

function connected(gateway, options = {}) {
  const client = new NikobusClient({
    host: 'gw',
    port: 9999,
    connect: () => gateway.connect(),
    ...options,
  });
  const ready = new Promise((resolve) => client.once('connected', resolve));
  client.start();
  return ready.then(() => client);
}

test('refresh reads a module and keeps its state', async () => {
  const gateway = createGateway({ A1B2: [255, 0, 0, 0, 0, 0] });
  const client = await connected(gateway);
  assert.deepEqual(await client.refresh('A1B2'), [255, 0, 0, 0, 0, 0]);
  assert.deepEqual(client.states.get('A1B2'), [255, 0, 0, 0, 0, 0]);
  client.stop();
});

test('setChannel changes one output and keeps the others', async () => {
  const gateway = createGateway({ A1B2: [255, 0, 0, 0, 0, 0] });
  const client = await connected(gateway);
  assert.deepEqual(await client.setChannel('A1B2', 3, 255), [255, 0, 255, 0, 0, 0]);
  assert.deepEqual(gateway.states.A1B2, [255, 0, 255, 0, 0, 0]);
  await assert.rejects(client.setChannel('A1B2', 7, 1), /Invalid channel/);
  client.stop();
});

test('a frame split across two chunks is reassembled, a button press is emitted', async () => {
  const gateway = createGateway();
  const client = await connected(gateway);
  const pressed = [];
  client.on('button', (event) => pressed.push(event.address));
  gateway.socket.receive('#N8A0');
  gateway.socket.receive('B2C\r#N000001\r');
  assert.deepEqual(pressed, ['8A0B2C', '000001']);
  assert.equal(client.lastButton.address, '000001');
  client.stop();
});

test('a silent module times out instead of hanging', async () => {
  const gateway = createGateway({ A1B2: [0, 0, 0, 0, 0, 0] });
  gateway.silent = true;
  const client = await connected(gateway, { requestTimeoutMs: 20 });
  await assert.rejects(client.refresh('A1B2'), /No answer from module A1B2/);
  client.stop();
});

test('a request while disconnected is refused', async () => {
  const client = new NikobusClient({
    host: 'gw',
    port: 1,
    connect: () => createGateway().connect(),
  });
  await assert.rejects(client.refresh('A1B2'), /not connected/);
});

test('a lost connection fails the pending request, emits disconnected and reconnects', async () => {
  const gateway = createGateway({ A1B2: [0, 0, 0, 0, 0, 0] });
  gateway.silent = true;
  const client = await connected(gateway, { reconnectDelayMs: 10 });
  const events = [];
  client.on('disconnected', () => events.push('disconnected'));
  client.on('connected', () => events.push('connected'));
  const pending = client.refresh('A1B2');
  await settle();
  gateway.socket.emit('close');
  await assert.rejects(pending, /disconnected/);
  await new Promise((resolve) => setTimeout(resolve, 40));
  assert.deepEqual(events, ['disconnected', 'connected']);
  assert.equal(gateway.sockets.length, 2);
  client.stop();
});

test('stop closes the socket and does not reconnect', async () => {
  const gateway = createGateway();
  const client = await connected(gateway, { reconnectDelayMs: 5 });
  const socket = gateway.socket;
  client.stop();
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.ok(socket.destroyed);
  assert.equal(gateway.sockets.length, 1);
  assert.equal(client.connected, false);
});
