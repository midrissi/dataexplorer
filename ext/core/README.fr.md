# Core

Éditeurs visuels pour la sécurité et le routage HTTP du projet :

- **roles.json** — rôles, privilèges et permissions ORDA
- **HTTPHandlers.json** — gestionnaires de requêtes HTTP ordonnés

Dépend du **serveur de langage 4D** (`4d.lsp`) pour le catalogue projet (`database/catalog`), comme l’extension VS Code 4D. Le catalogue est chargé et mis en cache au démarrage (et à l’ouverture d’un projet). Les éditeurs affichent les erreurs et un bouton **Recharger le catalogue** ; vous pouvez encore saisir manuellement noms de ressources / classes / méthodes si le catalogue est indisponible.
