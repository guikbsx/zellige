# Vérifier le socle

Ce guide sert une fois le socle écrit.

## Prérequis

- `git`, `uv` et Node 24. `uv` installe Python 3.14 s'il manque.
- Docker, seulement pour lancer hassfest sur place.

## Installer et démarrer

```bash
script/setup
```

```bash
script/build
```

```bash
script/develop
```

`script/develop` démarre Home Assistant sur `http://127.0.0.1:8123`, avec Zellige disponible et les faux appareils de la démo de Home Assistant. Il n'écoute que sur cet ordinateur. Ses données vont dans le `config/` de la copie principale du dépôt, que git ignore, et servent à toutes les copies de travail (`git worktree`). Au premier démarrage, Home Assistant fait créer un compte local : des identifiants inventés suffisent. Il montre le Zellige de la copie d'où il est lancé.

**Attendu** : moins de 15 minutes entre une copie neuve et le panneau vide (SC-008).

## Lancer les contrôles

```bash
script/check
```

**Attendu** : chaque contrôle annonce son verdict. Les détails sont dans [contracts/checks.md](./contracts/checks.md).

## Parcours à regarder dans Home Assistant

### 1. Ajouter et ouvrir (parcours 1)

1. Ajouter Zellige depuis la page des intégrations. **Attendu** : une seule étape, aucun champ, aucune entité ni aucun appareil de Zellige (ceux de la démo sont déjà là).
2. Ouvrir « Zellige » dans la barre latérale. **Attendu** : le panneau en moins de 2 secondes, sans redémarrage.
3. Passer le profil en français, en anglais, puis en allemand. **Attendu** : français, anglais, anglais.
4. Passer Home Assistant en sombre, puis en clair, avec un système réglé à l'inverse. **Attendu** : le panneau suit Home Assistant, contraste d'au moins 4,5 pour 1.
5. Tenter un second ajout. **Attendu** : un refus clair.
6. Dans les outils du navigateur, onglet réseau. **Attendu** : aucune requête hors de Home Assistant.
7. Se connecter avec un compte sans droits d'administrateur. **Attendu** : pas d'entrée « Zellige ».
8. Réduire la fenêtre à 480 px. **Attendu** : un bouton ouvre la barre latérale.

### 2. Retirer et recharger (parcours 3)

1. Recharger dix fois, désactiver, réactiver, supprimer, rajouter. **Attendu** : l'entrée de la barre latérale suit aussitôt, rien de Zellige dans les journaux.
2. Supprimer, puis chercher `zellige` dans le `.storage` de ce dossier `config/`. **Attendu** : aucune donnée de Zellige.
3. Décharger pendant que le panneau est ouvert sur un second appareil ou une seconde fenêtre. **Attendu** : aucune erreur technique brute ; rouvrir l'onglet après le rechargement suffit.

### 3. Interface absente

Arrêter Home Assistant, vider `custom_components/zellige/static/`, redémarrer. **Attendu** : un message traduit dans la page des intégrations, aucune entrée dans la barre latérale. Reconstruire et redémarrer : tout revient.

### 4. Reconstruire (parcours 4)

Changer quelque chose dans le code du panneau, sous `frontend/`, lancer `script/build`, recharger la page. **Attendu** : le changement est visible sans vider le cache. Un texte de `translations/` fait exception : Home Assistant garde les textes en mémoire, il faut le redémarrer.

### 5. Savoir ce qui tourne (parcours 5)

1. Comparer la version du panneau et celle de la page des intégrations. **Attendu** : identiques.
2. Redimensionner la fenêtre, tourner une tablette. **Attendu** : les deux mesures suivent.
3. Télécharger le diagnostic. **Attendu** : le contenu de [contracts/panel.md](./contracts/panel.md), rien de personnel dans la partie de Zellige.

## Les contrôles attrapent bien les défauts (parcours 2)

Sur des branches jetables, casser une seule chose à la fois : le manifeste, un texte français, la mise en forme, un test, la couverture, la construction, le poids. **Attendu** : le contrôle concerné échoue et nomme le problème, et GitHub refuse la fusion, une fois `main` protégée.

## L'essai sur un vrai panneau mural

Dès qu'il y en a un : ouvrir l'onglet avec un compte administrateur, relever le navigateur, la taille et ce qui s'affiche autour. Trois décisions d'`AGENTS.md` en dépendent : « Affichage mural », « Module ou iframe » et « Navigateurs visés ».
