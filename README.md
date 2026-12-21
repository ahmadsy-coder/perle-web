# Perle Web

Application web Angular (standalone) pour l'API **perle-mobile-api**.

## Fonctionnalités
- Connexion et inscription (téléphone + mot de passe), renouvellement automatique du jeton
- Profil, révocation des sessions et gestion des tokens push
- Recherche, création, modification et réactivation d'organisations
- Tableau de bord (espace gestion ou espace personnel selon le rôle)
- Paramètres et statistiques d’organisation, notifications/rappels et portefeuille
- Membres : recherche, filtre, pagination, ajout, modification, changement de rôle/statut et suppression
- Cotisations : plans, affectation aux membres, génération, suivi, encaissement, annulation et paiement Wave
- Dettes : création, suivi, remboursements et paiements Wave
- Dépenses : création, approbation, rejet, paiement et annulation
- Transactions : historique, recherche, statistiques et contrôle de cohérence
- Abonnements : plans disponibles, consommation, changement de plan et état
- Événements : création, publication, modification, réponses et annulation
- Notifications : consultation, lecture, suppression et envoi manuel

## Démarrage
```bash
npm install
# 1. Démarre l'API perle-mobile-api (par défaut sur http://localhost:3000)
# 2. L'adresse locale est definie dans src/environments/environment.ts
npm start          # http://localhost:4200
npm run build:development
```

Pour un build de production, renseigner l'URL complete du backend Render dans
`NG_APP_API_URL`, puis executer :

```bash
# Exemple: https://perle-api.onrender.com/api
NG_APP_API_URL=https://perle-api.example/api npm run build
```

Sur Windows PowerShell :

```powershell
$env:NG_APP_API_URL = "https://perle-api.example/api"
npm run build
```

`npm run build` génère un fichier d'environnement temporaire à partir de cette
variable avant d'appeler Angular CLI. Angular CLI applique le remplacement de
fichier déclaré dans `angular.json` pour la configuration `production`.
Angular CLI n'injecte pas automatiquement les variables d'environnement dans
le code exécuté dans le navigateur.

Sur Vercel, définir `NG_APP_API_URL` dans **Project Settings > Environment
Variables** (par exemple dans les environnements Production et Preview selon le
besoin), avec l'URL complète du backend Render suivie de `/api`. Utiliser
`npm run build` comme **Build Command**. La variable sera disponible au script
pendant le build; aucun déploiement n'est effectué par cette configuration.

## Droits dans l'interface
| Action | Rôles |
|---|---|
| Voir son tableau de bord, ses cotisations, les membres | tous les membres |
| Ajouter des membres, créer des plans, encaisser | ADMIN, FINANCIAL_MANAGER (trésorier) |
| Modifier le rôle ou le statut d'un membre | ADMIN |

L'API reste l'autorité : une action refusée affiche son message d'erreur.

## Structure
```
src/app/
  core/       API, authentification (jeton + refresh), guards, modèles
  features/   auth/profil, organisations, organisation (tableau de bord, membres, cotisations, finances, activités, paramètres)
```
