# QualiTrack

Deux applications Electron (Windows, portables) de suivi du taux de qualité par site et VSM, qui partagent un dossier réseau de fichiers JSON :

- **QualiTrack Manager** (`QualiTrackManager_v0.11`) : tableau de bord, historique des saisies, référentiel sites / VSM / causes, plans d'action.
- **QualiTrack Collaborateur** (`QualiTrackCollaborateur_v0.9`) : saisie quotidienne du taux de qualité et réponses aux plans d'action du site.

## Lancer / compiler

Dans le dossier d'une application (Node.js LTS requis) :

```
npm install
npm start                              # lancer en développement
npx electron-builder --win --x64       # générer l'exécutable portable Windows (dans dist/)
```

Sous Windows, `tester.cmd` et `compiler.cmd` font la même chose.

© 2026 BugInfo Studio
