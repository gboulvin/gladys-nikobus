# Nikobus

Steuern Sie Ihre Niko-**Nikobus**-Installation (Licht, Dimmer und Rollläden) lokal über Gladys: ohne Cloud, ohne Konto.

## Voraussetzungen

- Ein Nikobus-**PC-Link**-Interface an einem **Seriell-zu-TCP-Gateway** in Ihrem Heimnetz (jedes Gateway, das den seriellen Port des PC-Links als TCP-Socket bereitstellt). Notieren Sie IP-Adresse und TCP-Port.
- Die vierstellige hexadezimale Adresse jedes Moduls, das gesteuert werden soll (auf dem Modul aufgedruckt oder in der Niko-Software sichtbar).

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suchen Sie **Nikobus** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist: Die Integration erscheint in der Liste.

## Konfiguration

Im Tab **Konfiguration**:

- **Gateway-Adresse** und **Gateway-Port**: wo das Gateway lauscht (Standardport 9999).
- **Module**: ein Modul pro Zeile (oder getrennt durch `;`), geschrieben als `ADRESSE:Typ:Name[:Ausgänge]`. Typ ist `switch` (Relais), `dimmer` oder `shutter`. Ausgänge: 1 bis 6 (Standard: 6 für switch, 2 für dimmer, 3 für shutter). Beispiel: `A1B2:switch:Wohnzimmer:4;C3D4:shutter:Rollläden`.

Speichern Sie und nutzen Sie dann **Verbindung testen**. Ein ungültiger Eintrag wird ignoriert, der Grund steht im Log.

## Nutzung

Jedes Modul erscheint als Gerät im Tab Erkennung: ein Schalter pro Ausgang, ein Licht mit Helligkeit pro Dimmer-Ausgang, ein Rollladenzustand pro Rollladen-Ausgang (1 offen, 0 Stopp, -1 geschlossen). Die Zustände werden beim Verbinden des Gateways, nach jedem Tastendruck und einmal pro Minute gelesen.

## Szenen und Dashboards

- **Auslöser „Nikobus-Taste gedrückt“**: wird bei jedem am Bus gesehenen Wandtastendruck ausgelöst; Filter nach Tastenadresse (6 Hex-Ziffern); die Adresse ist eine Szenenvariable.
- **Auslöser „Verbindung zum Nikobus-Gateway geändert“**: wird ausgelöst, wenn die Verbindung zum Gateway aufgebaut oder getrennt wird.
- **Aktion „Nikobus-Zustände aktualisieren“**: liest jedes Modul erneut; liefert die Anzahl gelesener Module.
- **Aktion „Nikobus-Ausgang steuern“**: ein/aus (Schalter, Dimmer) oder öffnen/schließen/stoppen (Rollladen) für einen Ausgang eines gewählten Moduls; liefert, ob der Befehl ausgeführt wurde.
- **Widget „Nikobus-Status“**: Gateway-Verbindung, Modulanzahl, zuletzt gedrückte Taste und eine Schaltfläche zum Aktualisieren.

## Einschränkungen

- Die PC-Link-Protokollschicht beruht auf Community-Dokumentation und ist nicht auf jeder Installation validiert: Melden Sie jedes Modul, das nicht antwortet.
- Nur die ersten 6 Ausgänge eines Moduls sind verfügbar.
- Tasten werden über den Bus erkannt: Eine Taste muss auf der PC-Link-Seite programmiert sein, um gemeldet zu werden.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-nikobus/issues).
