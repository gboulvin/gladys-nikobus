// -----------------------------------------------------------------------------
// Integration configuration, filled in by the user in Gladys from the
// `config_schema` of the manifest. This module provides defaults and
// normalizes the received object, so the rest of the code never meets
// `undefined`.
// -----------------------------------------------------------------------------

import { CHANNELS_PER_GROUP, isModuleAddress } from './nikobus/protocol.js';

// Defaults: they MUST stay consistent with the `default` values declared in the
// `config_schema` of the manifest.
export const DEFAULT_CONFIG = {
  host: '',
  port: 9999,
  modules: '',
};

// Module kinds and how many outputs a module of this kind has by default.
export const MODULE_KINDS = { switch: 6, dimmer: 2, shutter: 3 };

/**
 * Parse the `modules` text: one module per line (or separated by `;`),
 * `ADDRESS:kind:Name[:channels]`, e.g. `A1B2:switch:Living room:4`.
 * @returns {{ modules: Array<{ address: string, kind: string, name: string, channels: number }>,
 *   errors: string[] }} invalid entries are reported, never silently dropped
 */
export function parseModules(text) {
  const modules = [];
  const errors = [];
  const seen = new Set();
  for (const raw of String(text ?? '').split(/[\n;]+/)) {
    const entry = raw.trim();
    if (!entry) continue;
    const [addressPart, kindPart, name, channelsPart] = entry.split(':').map((s) => s.trim());
    const address = (addressPart ?? '').toUpperCase();
    const kind = (kindPart ?? '').toLowerCase();
    const channels = channelsPart === undefined ? MODULE_KINDS[kind] : Number(channelsPart);
    if (!isModuleAddress(address)) {
      errors.push(`${entry}: invalid address`);
    } else if (!(kind in MODULE_KINDS)) {
      errors.push(`${entry}: unknown kind`);
    } else if (!Number.isInteger(channels) || channels < 1 || channels > CHANNELS_PER_GROUP) {
      errors.push(`${entry}: channels must be 1 to ${CHANNELS_PER_GROUP}`);
    } else if (seen.has(address)) {
      errors.push(`${entry}: duplicate address`);
    } else {
      seen.add(address);
      modules.push({ address, kind, name: name || `Nikobus ${address}`, channels });
    }
  }
  return { modules, errors };
}

/**
 * Merge the user config with the defaults.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  const port = Number(raw.port ?? DEFAULT_CONFIG.port);
  return {
    host: String(raw.host ?? DEFAULT_CONFIG.host).trim(),
    port: Number.isInteger(port) && port > 0 && port < 65536 ? port : DEFAULT_CONFIG.port,
    modules: String(raw.modules ?? DEFAULT_CONFIG.modules),
  };
}
