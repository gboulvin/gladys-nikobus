// -----------------------------------------------------------------------------
// Nikobus modules as Gladys devices.
//
// One device per module declared in the config (`modules`), one group of
// features per output:
//   - switch : a binary switch                      (byte 0x00 / 0xFF)
//   - dimmer : a light, binary + brightness 0..100  (byte 0..255)
//   - shutter: a shutter state, 1 open / 0 stop / -1 close (byte 1 / 0 / 2)
//
// The external id of a device is built from the module ADDRESS, never from its
// name: renaming a module in the config must not orphan its history.
// -----------------------------------------------------------------------------

import {
  createLogger,
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';
import { parseModules } from '../config.js';

const logger = createLogger({ name: 'devices' });

const DEVICE_TYPE = 'module';

// Byte <-> Gladys value of a shutter output.
const SHUTTER_BYTE = { STOP: 0, OPEN: 1, CLOSE: 2 };
const SHUTTER_VALUE = { OPEN: 1, STOP: 0, CLOSE: -1 };

const base = { read_only: false, has_feedback: true, keep_history: true };

/** The external ids of a module: `{ device, features: [{ channel, kind, id }] }`. */
function describeModule(gladys, module) {
  const ids = gladys.externalIds(DEVICE_TYPE, module.address);
  const features = [];
  for (let channel = 1; channel <= module.channels; channel += 1) {
    const kinds = { switch: ['on-off'], dimmer: ['on-off', 'brightness'], shutter: ['state'] };
    for (const kind of kinds[module.kind]) {
      features.push({ channel, kind, id: ids.feature(`ch${channel}-${kind}`) });
    }
  }
  return { device: ids.device, features };
}

function buildFeature(module, { channel, kind, id }) {
  const name = `${module.name} ${channel}`;
  if (module.kind === 'switch') {
    return {
      ...base,
      name,
      external_id: id,
      category: DEVICE_FEATURE_CATEGORIES.SWITCH,
      type: DEVICE_FEATURE_TYPES.SWITCH.BINARY,
      min: 0,
      max: 1,
    };
  }
  if (module.kind === 'dimmer') {
    const binary = kind === 'on-off';
    return {
      ...base,
      name: binary ? name : `${name} brightness`,
      external_id: id,
      category: DEVICE_FEATURE_CATEGORIES.LIGHT,
      type: binary ? DEVICE_FEATURE_TYPES.LIGHT.BINARY : DEVICE_FEATURE_TYPES.LIGHT.BRIGHTNESS,
      min: 0,
      max: binary ? 1 : 100,
      ...(binary ? {} : { unit: DEVICE_FEATURE_UNITS.PERCENT }),
    };
  }
  return {
    ...base,
    name,
    external_id: id,
    category: DEVICE_FEATURE_CATEGORIES.SHUTTER,
    type: DEVICE_FEATURE_TYPES.SHUTTER.STATE,
    min: -1,
    max: 1,
  };
}

/** The discovery payload of one module. */
export function buildDevice(gladys, module) {
  const { device, features } = describeModule(gladys, module);
  return {
    name: module.name,
    external_id: device,
    // The bus only pushes button presses: a read once a minute catches the
    // changes made by hand on the module itself.
    poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
    features: features.map((feature) => buildFeature(module, feature)),
  };
}

/** The discovery payload of every configured module. */
export function buildDiscoveredDevices(gladys, config) {
  const { modules, errors } = parseModules(config.modules);
  for (const error of errors) logger.warn(`Ignored module entry: ${error}`);
  return modules.map((module) => buildDevice(gladys, module));
}

/** The configured module behind a Gladys device, or undefined. */
export function findModule(gladys, config, device) {
  return parseModules(config.modules).modules.find(
    (module) => describeModule(gladys, module).device === device.external_id,
  );
}

// ---- byte <-> value ---------------------------------------------------------

const toPercent = (byte) => Math.round((byte * 100) / 255);
const toByte = (percent) => Math.round((Math.min(100, Math.max(0, percent)) * 255) / 100);

function shutterValue(byte) {
  if (byte === SHUTTER_BYTE.OPEN) return SHUTTER_VALUE.OPEN;
  if (byte === SHUTTER_BYTE.CLOSE) return SHUTTER_VALUE.CLOSE;
  return SHUTTER_VALUE.STOP;
}

/** Publish the states of a module from its six output bytes. */
export async function publishModuleState(gladys, module, bytes) {
  const { features } = describeModule(gladys, module);
  for (const { channel, kind, id } of features) {
    const byte = bytes[channel - 1];
    let state;
    if (module.kind === 'shutter') state = shutterValue(byte);
    else if (kind === 'brightness') state = toPercent(byte);
    else state = byte > 0 ? 1 : 0;
    await gladys.publishState(id, state);
  }
}

/** Read one module and publish its states. */
export async function refreshModule(gladys, nikobus, module) {
  await publishModuleState(gladys, module, await nikobus.refresh(module.address));
}

/** Read every configured module and publish its states. Resolves the count read. */
export async function refreshAll(gladys, nikobus, config) {
  const { modules } = parseModules(config.modules);
  let read = 0;
  for (const module of modules) {
    try {
      await refreshModule(gladys, nikobus, module);
      read += 1;
    } catch (err) {
      // One silent module must not hide the others.
      logger.warn(`Cannot read module ${module.address}: ${err.message}`);
    }
  }
  return read;
}

/**
 * Apply a Gladys command (onSetValue) to the bus, then publish the state the
 * module confirms (has_feedback).
 */
export async function setValue(gladys, nikobus, config, device, feature, value) {
  const module = findModule(gladys, config, device);
  if (!module) throw new Error(`Unknown module ${device.external_id}`);
  const target = describeModule(gladys, module).features.find(
    (entry) => entry.id === feature.external_id,
  );
  if (!target) throw new Error(`Unknown feature ${feature.external_id}`);

  let byte;
  if (module.kind === 'shutter') {
    byte = value > 0 ? SHUTTER_BYTE.OPEN : value < 0 ? SHUTTER_BYTE.CLOSE : SHUTTER_BYTE.STOP;
  } else if (target.kind === 'brightness') {
    byte = toByte(Number(value));
  } else {
    byte = value ? 0xff : 0;
  }
  logger.info(`Module ${module.address} output ${target.channel} <- ${byte}`);
  await publishModuleState(
    gladys,
    module,
    await nikobus.setChannel(module.address, target.channel, byte),
  );
}

/**
 * Drive an output from a scene command: on / off for a switch or a dimmer,
 * open / close / stop for a shutter. Resolves false when the command does not
 * fit the module kind.
 */
export async function runCommand(gladys, nikobus, config, { device, channel, command }) {
  const module = findModule(gladys, config, { external_id: device });
  if (!module || !(channel >= 1 && channel <= module.channels)) return false;
  const { address } = module;
  const byBytes = {
    switch: { on: 0xff, off: 0 },
    dimmer: { on: 0xff, off: 0 },
    shutter: { open: SHUTTER_BYTE.OPEN, close: SHUTTER_BYTE.CLOSE, stop: SHUTTER_BYTE.STOP },
  };
  const byte = byBytes[module.kind][command];
  if (byte === undefined) return false;
  await publishModuleState(gladys, module, await nikobus.setChannel(address, channel, byte));
  return true;
}
