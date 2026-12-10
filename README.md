# Perle Web

Application web Angular (standalone) pour l'API **perle-mobile-api**.

## Fonctionnalités (version 1)
- Connexion et inscription (téléphone + mot de passe), renouvellement automatique du jeton
- Liste et création d'organisations (Dahira, association, tontine, groupement)
- Tableau de bord (espace gestion ou espace personnel selon le rôle)
- Membres : recherche, filtre, pagination, ajout (inscrit ou provisoire), changement de rôle et de statut
- Cotisations : liste, encaissement total ou partiel, plans de cotisation, génération des cotisations

## Démarrage
```bash
npm install
# 1. Démarre l'API perle-mobile-api (par défaut sur http://localhost:3000)
npm start          # http://localhost:4200
npm run build      # build de production dans dist/, API attendue sur /api
```

En développement, `src/app/core/env.ts` pointe vers `http://localhost:3000/api`.
Le build de production utilise `src/app/core/env.production.ts` et attend un
reverse proxy qui redirige `/api` vers l'API.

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
  features/   auth, orgs, org (tableau de bord, membres, cotisations)
```

## Prochaines étapes possibles
Dettes, dépenses, événements, notifications, transactions, paiement Wave, abonnements.
