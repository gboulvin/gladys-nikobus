import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { NikobusClient } from '../src/nikobus/client.js';
import {
  buildDiscoveredDevices,
  findModule,
  refreshAll,
  runCommand,
  setValue,
} from '../src/devices/index.js';
import { normalizeConfig } from '../src/config.js';
import { createGateway } from './fakeGateway.js';

const MODULES = 'A1B2:switch:Living room:2;C3D4:dimmer:Dimmers:1;E5F6:shutter:Shutters:2';
const config = normalizeConfig({ host: 'gw', modules: MODULES });

async function setup() {
  const gladys = createFakeGladys();
  const gateway = createGateway({
    A1B2: [255, 0, 0, 0, 0, 0],
    C3D4: [128, 0, 0, 0, 0, 0],
    E5F6: [1, 2, 0, 0, 0, 0],
  });
  const nikobus = new NikobusClient({ host: 'gw', port: 1, connect: () => gateway.connect() });
  const ready = new Promise((resolve) => nikobus.once('connected', resolve));
  nikobus.start();
  await ready;
  return { gladys, gateway, nikobus };
}

const deviceOf = (gladys, index) => buildDiscoveredDevices(gladys, config)[index];

test('one device per module, ids built from the address and not from the name', () => {
  const gladys = createFakeGladys();
  const devices = buildDiscoveredDevices(gladys, config);
  assert.equal(devices.length, 3);
  const renamed = buildDiscoveredDevices(
    gladys,
    normalizeConfig({ modules: 'A1B2:switch:Another name:2' }),
  );
  assert.equal(renamed[0].external_id, devices[0].external_id);
  assert.equal(devices[0].features.length, 2); // switch: one feature per output
  assert.equal(devices[1].features.length, 2); // dimmer: binary + brightness
  assert.equal(devices[2].features.length, 2); // shutter: one state per output
});

test('Gladys accepts the discovery payload', async () => {
  const gladys = createFakeGladys();
  await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, config));
  assert.equal(gladys.fake.discoveredDevices.length, 3);
});

test('every feature carries the columns Gladys needs to create it', () => {
  const gladys = createFakeGladys();
  for (const device of buildDiscoveredDevices(gladys, config)) {
    for (const feature of device.features) {
      const where = `${device.name} / ${feature.name}`;
      assert.ok(feature.name, `${where}: name`);
      assert.ok(Number.isFinite(feature.min) && Number.isFinite(feature.max), `${where}: range`);
      assert.ok(feature.min <= feature.max, `${where}: min <= max`);
      assert.equal(typeof feature.read_only, 'boolean', `${where}: read_only`);
      assert.equal(typeof feature.has_feedback, 'boolean', `${where}: has_feedback`);
    }
  }
});

test('refreshAll publishes the states of every module', async () => {
  const { gladys, nikobus } = await setup();
  assert.equal(await refreshAll(gladys, nikobus, config), 3);
  const [living, dimmer, shutter] = buildDiscoveredDevices(gladys, config);
  assert.equal(gladys.fake.lastState(living.features[0].external_id), 1);
  assert.equal(gladys.fake.lastState(living.features[1].external_id), 0);
  assert.equal(gladys.fake.lastState(dimmer.features[0].external_id), 1);
  assert.equal(gladys.fake.lastState(dimmer.features[1].external_id), 50);
  assert.equal(gladys.fake.lastState(shutter.features[0].external_id), 1); // open
  assert.equal(gladys.fake.lastState(shutter.features[1].external_id), -1); // close
  nikobus.stop();
});

test('refreshAll skips a silent module and still reads the others', async () => {
  const { gladys, gateway, nikobus } = await setup();
  nikobus.requestTimeoutMs = 20;
  delete gateway.states.C3D4;
  assert.equal(await refreshAll(gladys, nikobus, config), 2);
  nikobus.stop();
});

test('setValue switches an output on and publishes the confirmed state', async () => {
  const { gladys, gateway, nikobus } = await setup();
  const device = deviceOf(gladys, 0);
  await setValue(gladys, nikobus, config, device, device.features[1], 1);
  assert.deepEqual(gateway.states.A1B2, [255, 255, 0, 0, 0, 0]);
  assert.equal(gladys.fake.lastState(device.features[1].external_id), 1);
  nikobus.stop();
});

test('setValue sets a dimmer brightness in percent', async () => {
  const { gladys, gateway, nikobus } = await setup();
  const device = deviceOf(gladys, 1);
  await setValue(gladys, nikobus, config, device, device.features[1], 100);
  assert.deepEqual(gateway.states.C3D4[0], 255);
  assert.equal(gladys.fake.lastState(device.features[1].external_id), 100);
  nikobus.stop();
});

test('setValue moves a shutter: 1 opens, -1 closes, 0 stops', async () => {
  const { gladys, gateway, nikobus } = await setup();
  const device = deviceOf(gladys, 2);
  const [first] = device.features;
  await setValue(gladys, nikobus, config, device, first, -1);
  assert.equal(gateway.states.E5F6[0], 2);
  await setValue(gladys, nikobus, config, device, first, 0);
  assert.equal(gateway.states.E5F6[0], 0);
  await setValue(gladys, nikobus, config, device, first, 1);
  assert.equal(gateway.states.E5F6[0], 1);
  nikobus.stop();
});

test('setValue refuses an unknown module or feature', async () => {
  const { gladys, nikobus } = await setup();
  const device = deviceOf(gladys, 0);
  await assert.rejects(
    setValue(gladys, nikobus, config, { external_id: 'nope' }, device.features[0], 1),
    /Unknown module/,
  );
  await assert.rejects(
    setValue(gladys, nikobus, config, device, { external_id: 'nope' }, 1),
    /Unknown feature/,
  );
  nikobus.stop();
});

test('runCommand fits the command to the module kind', async () => {
  const { gladys, gateway, nikobus } = await setup();
  const [living, , shutter] = buildDiscoveredDevices(gladys, config);
  assert.equal(
    await runCommand(gladys, nikobus, config, {
      device: living.external_id,
      channel: 1,
      command: 'off',
    }),
    true,
  );
  assert.equal(gateway.states.A1B2[0], 0);
  // A shutter command on a switch, an output past the module: not applied.
  assert.equal(
    await runCommand(gladys, nikobus, config, {
      device: living.external_id,
      channel: 1,
      command: 'open',
    }),
    false,
  );
  assert.equal(
    await runCommand(gladys, nikobus, config, {
      device: living.external_id,
      channel: 5,
      command: 'on',
    }),
    false,
  );
  assert.equal(
    await runCommand(gladys, nikobus, config, {
      device: shutter.external_id,
      channel: 2,
      command: 'stop',
    }),
    true,
  );
  assert.equal(gateway.states.E5F6[1], 0);
  nikobus.stop();
});

test('findModule resolves the module of a device', () => {
  const gladys = createFakeGladys();
  const device = deviceOf(gladys, 1);
  assert.equal(findModule(gladys, config, device).address, 'C3D4');
  assert.equal(findModule(gladys, config, { external_id: 'x' }), undefined);
});
