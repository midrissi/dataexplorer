# Serveur de langage 4D

Démarre et dialogue avec le serveur de langage 4D (tool4d) pour l’IntelliSense, les diagnostics et les fonctions LSP associées.

## Fonctionnalités

- Démarrage automatique du LSP à l’ouverture d’un projet (configurable)
- Réutilisation de session par projet
- Journal du canal de sortie pour le trafic LSP
- Barre d’état : découverte de tool4d et état de connexion LSP

## Prérequis

Bureau (Tauri) avec un binaire `tool4d` découvert ou configuré. Le mode navigateur utilise une session factice.

## Réglages

Lorsque cette extension est activée, **Réglages → tool4d** propose :

- Chemin vers `tool4d` / `tool4d.app` (vide = découverte automatique)
- Démarrage automatique à l’ouverture du projet
- Liste des processus du serveur de langage (arrêter / tout arrêter)

**Réglages → Sortie** contrôle toujours la verbosité des journaux LSP.
