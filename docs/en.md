# Nikobus

Control your Niko **Nikobus** installation (lights, dimmers and shutters) from Gladys, locally: no cloud, no account.

## Prerequisites

- A Nikobus **PC-Link** interface connected to a **serial-to-TCP gateway** on your home network (any gateway that exposes the PC-Link serial port as a TCP socket). Note its IP address and TCP port.
- The 4-digit hexadecimal address of each module you want to control (printed on the module or shown by the Niko software).

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **Nikobus** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

In the **Configuration** tab:

- **Gateway address** and **Gateway port**: where the gateway listens (default port 9999).
- **Modules**: one module per line (or separated by `;`), written `ADDRESS:kind:Name[:outputs]`. Kind is `switch` (relay), `dimmer` or `shutter`. Outputs is 1 to 6 (defaults: 6 for a switch, 2 for a dimmer, 3 for a shutter). Example: `A1B2:switch:Living room:4;C3D4:shutter:Shutters`.

Save, then use **Test the connection**. A module with an invalid entry is ignored, and the reason is logged.

## Usage

Each module appears as a device in the Discovery tab: a switch per output, a light with brightness per dimmer output, a shutter state per shutter output (1 open, 0 stop, -1 close). States are read when the gateway connects, after every button press, and once a minute.

## Scenes and dashboards

- **Trigger "Nikobus button pressed"**: fires on every wall button press seen on the bus; filter on the button address (6 hex digits); the address is a scene variable.
- **Trigger "Nikobus gateway connection changed"**: fires when the gateway connection comes up or goes down.
- **Action "Refresh Nikobus states"**: reads every module again; returns the number of modules read.
- **Action "Drive a Nikobus output"**: on / off (switch, dimmer) or open / close / stop (shutter) on a chosen module output; returns whether the command was applied.
- **Widget "Nikobus status"**: gateway connection, module count, last button pressed, and a refresh button.

## Limitations

- The PC-Link protocol layer is based on community documentation and has not been validated on every installation: report any module that does not answer.
- Only the first 6 outputs of a module are available.
- Buttons are seen through the bus: a button must be programmed on the PC-Link side to be reported.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-nikobus/issues).
