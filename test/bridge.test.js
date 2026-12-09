import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { startBridge } from '../src/bridge.js';
import { ACTIONS } from '../src/actions.js';
import { normalizeConfig } from '../src/config.js';
import { NikobusClient } from '../src/nikobus/client.js';
import { buildDiscoveredDevices } from '../src/devices/index.js';
import { createGateway } from './fakeGateway.js';

const config = normalizeConfig({ host: 'gw', modules: 'A1B2:switch:Living room:2' });
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function bridgeSetup() {
  const gladys = createFakeGladys();
  const gateway = createGateway({ A1B2: [255, 0, 0, 0, 0, 0] });
  const createClient = (opts) =>
    new NikobusClient({ ...opts, connect: () => gateway.connect(), reconnectDelayMs: 10 });
  return { gladys, gateway, createClient };
}

test('without a host the bridge reports the status and starts nothing', async () => {
  const gladys = createFakeGladys();
  assert.equal(await startBridge(gladys, normalizeConfig()), null);
  assert.equal(gladys.fake.connectionStatus.connected, false);
});

test('on connection: status, trigger, states and widget nudge', async () => {
  const { gladys, createClient } = bridgeSetup();
  const nikobus = await startBridge(gladys, config, { createClient });
  await wait(30);
  assert.equal(gladys.fake.connectionStatus.connected, true);
  assert.equal(gladys.fake.sceneEvents[0].data.state, 'connected');
  const [device] = buildDiscoveredDevices(gladys, config);
  assert.equal(gladys.fake.lastState(device.features[0].external_id), 1);
  assert.ok(gladys.fake.widgetRefreshes.length > 0);
  nikobus.stop();
});

test('a button press fires the trigger, then the states are read again', async () => {
  const { gladys, gateway, createClient } = bridgeSetup();
  const nikobus = await startBridge(gladys, config, { createClient });
  await wait(30);
  gateway.states.A1B2 = [0, 255, 0, 0, 0, 0];
  gateway.socket.receive('#N8A0B2C\r');
  await wait(650);
  const pressed = gladys.fake.sceneEvents.filter((e) => e.key === 'button_pressed');
  assert.deepEqual(
    pressed.map((e) => e.data),
    [{ address: '8A0B2C' }],
  );
  const [device] = buildDiscoveredDevices(gladys, config);
  assert.equal(gladys.fake.lastState(device.features[1].external_id), 1);
  nikobus.stop();
});

test('a lost connection is reported and fires the trigger', async () => {
  const { gladys, gateway, createClient } = bridgeSetup();
  const nikobus = await startBridge(gladys, config, { createClient });
  await wait(30);
  gateway.socket.emit('close');
  await wait(5);
  assert.equal(gladys.fake.connectionStatus.connected, false);
  assert.ok(gladys.fake.sceneEvents.some((e) => e.data.state === 'disconnected'));
  nikobus.stop();
});

test('test_connection explains an empty host, a down gateway and a working one', async () => {
  const gladys = createFakeGladys();
  const none = await ACTIONS.test_connection(gladys, { nikobus: null, config: normalizeConfig() });
  assert.match(none.en, /gateway address/);
  const down = await ACTIONS.test_connection(gladys, { nikobus: null, config });
  assert.match(down.en, /Cannot reach gw:9999/);
  const { createClient } = bridgeSetup();
  const nikobus = await startBridge(gladys, config, { createClient });
  await wait(30);
  const ok = await ACTIONS.test_connection(gladys, { nikobus, config });
  assert.match(ok.en, /1 of 1/);
  for (const lang of ['fr', 'de', 'es']) assert.ok(ok[lang]);
  nikobus.stop();
});
