# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.2.1] - 2026-12-24

### Security

- Runtime dependency `ws` updated to 8.23.4 (GHSA-37g9-w4hg-h9qr: memory exhaustion through unbounded automatic pong replies).

## [1.2.0] - 2026-12-09

## [1.1.0] - 2026-12-09

### Added

- First version of the Nikobus integration: local control of the Niko bus through a PC-Link serial-to-TCP gateway, with switch, dimmer and shutter modules declared in the configuration.
- Scene triggers `button_pressed` and `connection_changed`, scene actions `refresh_states` and `set_output`, and the `nikobus_status` dashboard widget.
- Connection test action, and texts in English, French, German and Spanish.

### Changed

- The PC-Link protocol layer (`src/nikobus/protocol.js`) is based on community documentation and only tested against simulated frames: validate it on a real installation.

### Removed

- The demo devices, the Open-Meteo weather example and their scene, widget and documentation entries from the template.

[Unreleased]: https://github.com/gboulvin/gladys-nikobus/compare/v1.2.1...HEAD
[1.2.1]: https://github.com/gboulvin/gladys-nikobus/compare/v1.2.0...v1.2.1
[1.2.0]: https://github.com/gboulvin/gladys-nikobus/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/gboulvin/gladys-nikobus/releases/tag/v1.1.0
