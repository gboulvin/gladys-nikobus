# Nikobus

Pilotez votre installation Niko **Nikobus** (lumières, variateurs et volets) depuis Gladys, en local : ni cloud, ni compte.

## Prérequis

- Une interface Nikobus **PC-Link** reliée à une **passerelle série vers TCP** de votre réseau (toute passerelle qui expose le port série du PC-Link en socket TCP). Notez son adresse IP et son port TCP.
- L'adresse hexadécimale à 4 chiffres de chaque module à piloter (imprimée sur le module ou affichée par le logiciel Niko).

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis le catalogue des intégrations externes.
2. Cherchez **Nikobus** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur : l'intégration apparaît dans la liste.

## Configuration

Dans l'onglet **Configuration** :

- **Adresse de la passerelle** et **Port de la passerelle** : où écoute la passerelle (port 9999 par défaut).
- **Modules** : un module par ligne (ou séparés par `;`), écrit `ADRESSE:type:Nom[:sorties]`. Le type est `switch` (relais), `dimmer` ou `shutter`. Les sorties vont de 1 à 6 (par défaut : 6 pour un switch, 2 pour un variateur, 3 pour un volet). Exemple : `A1B2:switch:Salon:4;C3D4:shutter:Volets`.

Enregistrez, puis utilisez **Tester la connexion**. Une entrée invalide est ignorée, et la raison est écrite dans les logs.

## Utilisation

Chaque module apparaît comme appareil dans l'onglet Découverte : un interrupteur par sortie, une lumière avec luminosité par sortie de variateur, un état de volet par sortie de volet (1 ouvert, 0 arrêt, -1 fermé). Les états sont lus à la connexion de la passerelle, après chaque appui sur un bouton, et une fois par minute.

## Scènes et tableaux de bord

- **Déclencheur « Bouton Nikobus appuyé »** : se déclenche à chaque appui sur un bouton mural vu sur le bus ; filtre sur l'adresse du bouton (6 chiffres hexa) ; l'adresse est une variable de la scène.
- **Déclencheur « Connexion à la passerelle Nikobus modifiée »** : se déclenche quand la connexion à la passerelle est établie ou perdue.
- **Action « Rafraîchir les états Nikobus »** : relit chaque module ; renvoie le nombre de modules lus.
- **Action « Piloter une sortie Nikobus »** : allumer / éteindre (interrupteur, variateur) ou ouvrir / fermer / arrêter (volet) une sortie d'un module choisi ; renvoie si la commande a été appliquée.
- **Widget « État Nikobus »** : connexion à la passerelle, nombre de modules, dernier bouton appuyé, et un bouton de rafraîchissement.

## Limites

- La couche protocole PC-Link s'appuie sur la documentation communautaire et n'est pas validée sur toutes les installations : signalez tout module qui ne répond pas.
- Seules les 6 premières sorties d'un module sont disponibles.
- Les boutons sont vus via le bus : un bouton doit être programmé côté PC-Link pour être signalé.

## Aide

Une question ou un problème ? Demandez sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez une issue sur le [dépôt GitHub](https://github.com/gboulvin/gladys-nikobus/issues).
