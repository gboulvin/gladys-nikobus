// -----------------------------------------------------------------------------
// Manifest actions: buttons of the Configuration screen, keyed by the action
// `key` declared in gladys-assistant-integration.json.
// -----------------------------------------------------------------------------

import { parseModules } from './config.js';
import { refreshAll } from './devices/index.js';

export const ACTIONS = {
  // Say whether the gateway answers, and how many modules respond.
  async test_connection(gladys, { nikobus, config }) {
    if (!config.host) {
      return {
        en: 'Fill in the gateway address first.',
        fr: "Renseignez d'abord l'adresse de la passerelle.",
        de: 'Tragen Sie zuerst die Adresse des Gateways ein.',
        es: 'Indique primero la dirección de la pasarela.',
      };
    }
    if (!nikobus?.connected) {
      return {
        en: `Cannot reach ${config.host}:${config.port}.`,
        fr: `Impossible de joindre ${config.host}:${config.port}.`,
        de: `${config.host}:${config.port} ist nicht erreichbar.`,
        es: `No se puede acceder a ${config.host}:${config.port}.`,
      };
    }
    const total = parseModules(config.modules).modules.length;
    const read = await refreshAll(gladys, nikobus, config);
    return {
      en: `Connected: ${read} of ${total} module(s) answered.`,
      fr: `Connecté : ${read} module(s) sur ${total} ont répondu.`,
      de: `Verbunden: ${read} von ${total} Modul(en) haben geantwortet.`,
      es: `Conectado: ${read} de ${total} módulo(s) respondieron.`,
    };
  },
};
