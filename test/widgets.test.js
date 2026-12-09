import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { NikobusClient } from '../src/nikobus/client.js';
import { STATUS_WIDGET, WIDGETS, refreshWidgets } from '../src/widgets.js';
import { normalizeConfig } from '../src/config.js';
import { createGateway } from './fakeGateway.js';

const config = normalizeConfig({ host: 'gw', modules: 'A1B2:switch:Living room:2' });
const widget = WIDGETS[STATUS_WIDGET];

async function connectedClient() {
  const gateway = createGateway({ A1B2: [0, 0, 0, 0, 0, 0] });
  const nikobus = new NikobusClient({ host: 'gw', port: 1, connect: () => gateway.connect() });
  const ready = new Promise((resolve) => nikobus.once('connected', resolve));
  nikobus.start();
  await ready;
  return { gateway, nikobus };
}

const statusItems = (content) => content.components.find((c) => c.type === 'status').items;

test('the content is valid when the gateway is connected, with the last button', async () => {
  const { gateway, nikobus } = await connectedClient();
  gateway.socket.receive('#N8A0B2C\r');
  const content = await widget.get(createFakeGladys(), { nikobus, config });
  assert.deepEqual(validateWidgetContent(content), []);
  const [connection, modules, button] = statusItems(content);
  assert.equal(connection.color, 'success');
  assert.equal(modules.value, '1');
  assert.equal(button.value, '8A0B2C');
  nikobus.stop();
});

test('the content is valid without a client, and shows the gateway as down', async () => {
  const content = await widget.get(createFakeGladys(), { nikobus: null, config });
  assert.deepEqual(validateWidgetContent(content), []);
  assert.equal(statusItems(content)[0].color, 'danger');
});

test('the refresh button reads the modules and answers a short toast', async () => {
  const { nikobus } = await connectedClient();
  const gladys = createFakeGladys();
  const content = await widget.get(gladys, { nikobus, config });
  const button = content.components.find((c) => c.type === 'button');
  const message = await widget.action(gladys, { actionKey: button.action.key, nikobus, config });
  assert.ok(message.en && message.en.length <= 200);
  assert.equal(gladys.fake.states.length, 2, 'one state per output');
  nikobus.stop();
});

test('an unknown widget action fails, so the user sees the error', async () => {
  await assert.rejects(
    widget.action(createFakeGladys(), { actionKey: 'unknown', nikobus: null, config }),
    /Unknown widget action/,
  );
});

test('refreshWidgets nudges every widget', () => {
  const gladys = createFakeGladys();
  refreshWidgets(gladys);
  assert.deepEqual(gladys.fake.widgetRefreshes, Object.keys(WIDGETS));
});
