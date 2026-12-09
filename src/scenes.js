// -----------------------------------------------------------------------------
// Scene triggers (something HAPPENED on the bus) and scene actions (a scene
// asks the integration to DO something), declared in the manifest
// `scene_triggers` / `scene_actions`.
//
// Rules that matter:
//   - trigger `data` only carries keys declared in the trigger `fields` or
//     `variables`: the core silently drops any other;
//   - an action resolves an object of its declared `outputs` (scalars only);
//   - a scene action never fires a scene event: a scene bound to that event
//     would loop through the integration.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { refreshAll, runCommand } from './devices/index.js';

const logger = createLogger({ name: 'scenes' });

export const BUTTON_PRESSED_TRIGGER = 'button_pressed';
export const CONNECTION_CHANGED_TRIGGER = 'connection_changed';
export const SCENE_TRIGGER_KEYS = [BUTTON_PRESSED_TRIGGER, CONNECTION_CHANGED_TRIGGER];

/** A wall button was pressed: `address` is the 6-digit address of the button. */
export function fireButtonPressed(gladys, address) {
  return gladys.publishSceneEvent(BUTTON_PRESSED_TRIGGER, { address });
}

/** The gateway connection came up or went down: `state` is the new state. */
export function fireConnectionChanged(gladys, connected) {
  return gladys.publishSceneEvent(CONNECTION_CHANGED_TRIGGER, {
    state: connected ? 'connected' : 'disconnected',
  });
}

export const SCENE_ACTIONS = {
  // Read every module again and publish the states.
  async refresh_states(gladys, { nikobus, config }) {
    logger.info('Scene action refresh_states');
    return { modules: await refreshAll(gladys, nikobus, config) };
  },

  // Drive one output of a module. Not a failure when the command does not fit
  // the module: the scene author gates on the `done` output.
  async set_output(gladys, { fields, nikobus, config }) {
    logger.info(`Scene action set_output <- ${fields.device} #${fields.channel} ${fields.command}`);
    const done = await runCommand(gladys, nikobus, config, {
      device: fields.device,
      channel: Number(fields.channel),
      command: fields.command,
    });
    return { done };
  },
};
