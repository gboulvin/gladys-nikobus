// -----------------------------------------------------------------------------
// Glue between the Nikobus client and Gladys: connection status, scene
// triggers, state refresh after a button press.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { NikobusClient } from './nikobus/client.js';
import { refreshAll } from './devices/index.js';
import { fireButtonPressed, fireConnectionChanged } from './scenes.js';
import { refreshWidgets } from './widgets.js';

const logger = createLogger({ name: 'bridge' });

// A press changes module outputs a moment later: wait before reading them.
const SETTLE_DELAY_MS = 500;

const MESSAGES = {
  unconfigured: {
    en: 'Fill in the gateway address in the configuration.',
    fr: "Renseignez l'adresse de la passerelle dans la configuration.",
    de: 'Tragen Sie die Gateway-Adresse in der Konfiguration ein.',
    es: 'Indique la dirección de la pasarela en la configuración.',
  },
  disconnected: {
    en: 'The Nikobus gateway is unreachable, retrying.',
    fr: 'La passerelle Nikobus est injoignable, nouvelle tentative en cours.',
    de: 'Das Nikobus-Gateway ist nicht erreichbar, neuer Versuch läuft.',
    es: 'La pasarela Nikobus no responde, reintentando.',
  },
};

// Never let a failed side effect become an unhandled rejection.
const safely = (label, promise) =>
  Promise.resolve(promise).catch((err) => logger.warn(`${label} failed: ${err.message}`));

/**
 * Connect to the gateway of the config and wire its events to Gladys.
 * @returns {Promise<NikobusClient | null>} null while no host is configured
 */
export async function startBridge(
  gladys,
  config,
  { createClient = (opts) => new NikobusClient(opts) } = {},
) {
  if (!config.host) {
    await gladys.setConnectionStatus(false, MESSAGES.unconfigured);
    return null;
  }
  const nikobus = createClient({ host: config.host, port: config.port });
  // Hold the timer so a press burst triggers one read, not one per press.
  let settleTimer = null;

  nikobus.on('connected', async () => {
    logger.info(`Connected to ${config.host}:${config.port}`);
    await safely('connection status', gladys.setConnectionStatus(true));
    await safely('connection trigger', fireConnectionChanged(gladys, true));
    await safely('refresh', refreshAll(gladys, nikobus, config));
    refreshWidgets(gladys);
  });
  nikobus.on('disconnected', async () => {
    logger.warn('Gateway connection lost');
    await safely('connection status', gladys.setConnectionStatus(false, MESSAGES.disconnected));
    await safely('connection trigger', fireConnectionChanged(gladys, false));
    refreshWidgets(gladys);
  });
  nikobus.on('button', ({ address }) => {
    safely('button trigger', fireButtonPressed(gladys, address));
    clearTimeout(settleTimer);
    settleTimer = setTimeout(() => {
      safely(
        'refresh',
        refreshAll(gladys, nikobus, config).then(() => refreshWidgets(gladys)),
      );
    }, SETTLE_DELAY_MS);
    settleTimer.unref?.();
  });
  const stop = nikobus.stop.bind(nikobus);
  nikobus.stop = () => {
    clearTimeout(settleTimer);
    stop();
  };
  nikobus.start();
  return nikobus;
}
