import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { NikobusClient } from '../src/nikobus/client.js';
import { buildDiscoveredDevices } from '../src/devices/index.js';
import {
  BUTTON_PRESSED_TRIGGER,
  CONNECTION_CHANGED_TRIGGER,
  SCENE_ACTIONS,
  fireButtonPressed,
  fireConnectionChanged,
} from '../src/scenes.js';
import { normalizeConfig } from '../src/config.js';
import { createGateway } from './fakeGateway.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const config = normalizeConfig({ host: 'gw', modules: 'A1B2:switch:Living room:2' });
const declaration = (list, key) => manifest[list].find((entry) => entry.key === key);
const keysOf = (list) => (list ?? []).map((entry) => entry.key);

test('trigger data only carries keys the trigger declares', async () => {
  const gladys = createFakeGladys();
  await fireButtonPressed(gladys, '8A0B2C');
  await fireConnectionChanged(gladys, false);
  const [pressed, changed] = gladys.fake.sceneEvents;
  assert.equal(pressed.key, BUTTON_PRESSED_TRIGGER);
  assert.equal(changed.key, CONNECTION_CHANGED_TRIGGER);
  for (const event of [pressed, changed]) {
    const trigger = declaration('scene_triggers', event.key);
    const declared = [...keysOf(trigger.fields), ...keysOf(trigger.variables)];
    for (const key of Object.keys(event.data)) {
      assert.ok(declared.includes(key), `data.${key} would be dropped by the core`);
    }
  }
  assert.deepEqual(pressed.data, { address: '8A0B2C' });
  const options = declaration('scene_triggers', CONNECTION_CHANGED_TRIGGER).fields[0].options;
  assert.ok(options.some((option) => option.value === changed.data.state));
});

async function setup() {
  const gladys = createFakeGladys();
  const gateway = createGateway({ A1B2: [255, 0, 0, 0, 0, 0] });
  const nikobus = new NikobusClient({ host: 'gw', port: 1, connect: () => gateway.connect() });
  const ready = new Promise((resolve) => nikobus.once('connected', resolve));
  nikobus.start();
  await ready;
  return { gladys, gateway, nikobus };
}

test('refresh_states reads the modules and returns declared outputs', async () => {
  const { gladys, nikobus } = await setup();
  const outputs = await SCENE_ACTIONS.refresh_states(gladys, { nikobus, config });
  assert.deepEqual(outputs, { modules: 1 });
  assert.equal(gladys.fake.sceneEvents.length, 0, 'an action never fires a scene event');
  const declared = keysOf(declaration('scene_actions', 'refresh_states').outputs);
  for (const key of Object.keys(outputs)) assert.ok(declared.includes(key));
  nikobus.stop();
});

test('set_output drives an output, and reports a command that does not fit', async () => {
  const { gladys, gateway, nikobus } = await setup();
  const [device] = buildDiscoveredDevices(gladys, config);
  const run = (command, channel = 2) =>
    SCENE_ACTIONS.set_output(gladys, {
      fields: { device: device.external_id, channel, command },
      nikobus,
      config,
    });
  assert.deepEqual(await run('on'), { done: true });
  assert.equal(gateway.states.A1B2[1], 255);
  assert.deepEqual(await run('close'), { done: false });
  assert.deepEqual(await run('on', 6), { done: false });
  nikobus.stop();
});
