// -----------------------------------------------------------------------------
// Entry point of the Nikobus integration for Gladys.
//
// SDK wiring only: the handlers are registered BEFORE connect(); the logic
// lives in src/. The Gladys supervisor provides GLADYS_HOST_API_URL,
// GLADYS_INTEGRATION_TOKEN and GLADYS_INTEGRATION_SELECTOR, read by the SDK.
// -----------------------------------------------------------------------------

import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { ACTIONS } from './src/actions.js';
import { startBridge } from './src/bridge.js';
import { normalizeConfig } from './src/config.js';
import {
  buildDiscoveredDevices,
  findModule,
  refreshModule,
  setValue,
} from './src/devices/index.js';
import { SCENE_ACTIONS } from './src/scenes.js';
import { WIDGETS, refreshWidgets } from './src/widgets.js';

const gladys = new GladysIntegration();

let config = normalizeConfig();
// The client of the PC-Link gateway; null while no host is configured.
let nikobus = null;

async function restartBridge() {
  nikobus?.stop();
  nikobus = null;
  nikobus = await startBridge(gladys, config);
}

// --- Discovery: the modules declared in the configuration -------------------
gladys.onScanRequest(async () => {
  await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, config));
});

// --- Command: the user drives an output --------------------------------------
gladys.onSetValue(async (device, feature, value) => {
  logger.info(`onSetValue <- ${feature.external_id} = ${value}`);
  if (!nikobus) throw new Error('Nikobus gateway not configured');
  await setValue(gladys, nikobus, config, device, feature, value);
});

// --- Polling: read a module again (changes made by hand on the module) ------
gladys.onPoll(async (device) => {
  const module = findModule(gladys, config, device);
  if (module && nikobus?.connected) {
    await refreshModule(gladys, nikobus, module);
  }
});

// --- Manifest actions, scene actions, widgets --------------------------------
for (const [key, handler] of Object.entries(ACTIONS)) {
  gladys.onAction(key, (fields) => handler(gladys, { fields, nikobus, config }));
}
for (const [key, handler] of Object.entries(SCENE_ACTIONS)) {
  gladys.onSceneAction(key, (fields) => handler(gladys, { fields, nikobus, config }));
}
for (const [key, widget] of Object.entries(WIDGETS)) {
  gladys.onWidgetGet(key, () => widget.get(gladys, { nikobus, config }));
  gladys.onWidgetAction(key, (actionKey, params) =>
    widget.action(gladys, { actionKey, params, nikobus, config }),
  );
}

// --- Configuration updated by the user ---------------------------------------
gladys.onConfigUpdated(async (newConfig) => {
  config = normalizeConfig(newConfig);
  await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, config));
  await restartBridge();
  refreshWidgets(gladys);
});

// --- Connection lifecycle ----------------------------------------------------
gladys.on('connected', async () => {
  try {
    config = normalizeConfig(await gladys.getConfig());
    await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, config));
    await restartBridge();
  } catch (err) {
    logger.error('Post-connection initialization failed', err);
    await gladys
      .setConnectionStatus(false, {
        en: 'Initialization failed, check the integration logs.',
        fr: "L'initialisation a échoué, consultez les logs de l'intégration.",
        de: 'Die Initialisierung ist fehlgeschlagen, siehe Logs der Integration.',
        es: 'La inicialización falló, consulte los registros de la integración.',
      })
      .catch(() => {});
  }
});

gladys.handleShutdown((signal) => {
  logger.info(`Received ${signal} -> graceful shutdown`);
  nikobus?.stop();
});

logger.info('Starting the Nikobus integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
