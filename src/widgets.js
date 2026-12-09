// -----------------------------------------------------------------------------
// Dashboard widget: the state of the Nikobus gateway at a glance, plus a
// button to read every module again.
//
// Each entry of WIDGETS is keyed by the manifest widget `key`:
//   - get(gladys, { nikobus, config }): the declarative content;
//   - action(gladys, { actionKey, nikobus, config }): a tapped button.
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { parseModules } from './config.js';
import { refreshAll } from './devices/index.js';

const logger = createLogger({ name: 'widgets' });

export const STATUS_WIDGET = 'nikobus_status';
const ACTIONS = { REFRESH: 'refresh' };

const text = (en, fr, de, es) => ({ en, fr, de, es });

export const WIDGETS = {
  [STATUS_WIDGET]: {
    async get(gladys, { nikobus, config }) {
      const connected = Boolean(nikobus?.connected);
      const { modules } = parseModules(config.modules);
      const last = nikobus?.lastButton;
      return {
        // Connection changes are pushed with refreshWidgets: the TTL is a net.
        ttl_seconds: 300,
        components: [
          {
            type: 'status',
            items: [
              {
                label: text('Gateway', 'Passerelle', 'Gateway', 'Pasarela'),
                icon: 'wifi',
                value: connected
                  ? text('Connected', 'Connectée', 'Verbunden', 'Conectada')
                  : text('Disconnected', 'Déconnectée', 'Getrennt', 'Desconectada'),
                color: connected ? WIDGET_COLORS.SUCCESS : WIDGET_COLORS.DANGER,
              },
              {
                label: text('Modules', 'Modules', 'Module', 'Módulos'),
                icon: 'cpu',
                value: String(modules.length),
                color: WIDGET_COLORS.NEUTRAL,
              },
              {
                label: text('Last button', 'Dernier bouton', 'Letzte Taste', 'Último botón'),
                icon: 'toggle-right',
                value: last ? last.address : text('None yet', 'Aucun', 'Keine', 'Ninguno'),
                color: WIDGET_COLORS.NEUTRAL,
              },
            ],
          },
          {
            type: 'button',
            label: text(
              'Refresh states',
              'Rafraîchir les états',
              'Zustände aktualisieren',
              'Actualizar estados',
            ),
            icon: 'refresh-cw',
            style: 'secondary',
            action: { key: ACTIONS.REFRESH },
          },
        ],
      };
    },

    async action(gladys, { actionKey, nikobus, config }) {
      logger.info(`onWidgetAction <- ${STATUS_WIDGET}.${actionKey}`);
      if (actionKey !== ACTIONS.REFRESH) {
        throw new Error(`Unknown widget action: ${actionKey}`);
      }
      const read = await refreshAll(gladys, nikobus, config);
      return text(
        `${read} module(s) read.`,
        `${read} module(s) lu(s).`,
        `${read} Modul(e) gelesen.`,
        `${read} módulo(s) leído(s).`,
      );
    },
  },
};

/** Ask the core to re-pull every widget now (connection or config changed). */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
