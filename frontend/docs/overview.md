# 🎵 Kikami — TL;DR du Projet

## 📌 Vision & Concept

**Kikami** est un *Party Game* musical collaboratif et auto-hébergé, conçu pour pimenter les soirées en présentiel (et adaptable en asynchrone). Les joueurs rejoignent un salon via leur smartphone, soumettent des musiques anonymement selon des catégories définies, puis devinent qui a proposé quelle chanson tout en écoutant les extraits.

---

## 🚀 Objectifs Principaux

1. **Plaisir & Simplicité UX :** Inscription zéro-friction (QR Code / Code salon), interface fluide pour smartphone sans installation d'application.
2. **Souveraineté & Coût Zéro :** Architecture légère, 100% auto-hébergée sur VPS via Docker, sans dépendance à des services cloud payants.
3. **Pérennité des Données :** Utilisation de l'**ISRC** comme identifiant universel des morceaux et stratégie de **Cache-First** pour minimiser les requêtes API externes.

---

## 🛠️ Stack Technique

* **Frontend & Backend SSR :** [Astro](https://astro.build/) (Mode Hybride : SSG pour les vitrines, SSR Node.js pour le jeu/API).
* **Base de Données & ORM :** SQLite + [Drizzle ORM](https://orm.drizzle.team/).
* **Métadonnées Musique :** API Web Spotify (Lookup ISRC, pochettes, extraits 30s) + Cache proxy local SQLite (`track_cache`).
* **Déploiement :** Docker & Docker Compose sur VPS personnel.

---

## 🔄 Core User Flow

```
[ Écran d'accueil / Statique ] 
              │
              ├──► /create ──► Paramétrage du salon & Catégories ──► Génération Code/QR
              │
              └──► /room/[code] ──► Rejoindre le salon (Joueurs)
                                         │
                                         ▼
                               [ Phase de Soumission ]
                               - Recherche morceaux (Spotify API)
                               - Mise en cache SQLite (ISRC)
                                         │
                                         ▼
                                 [ Phase de Jeu ]
                               - Écoute extrait 30s
                               - Votes : Catégorie & Qui a soumis ?
                                         │
                                         ▼
                                 [ Podiums & Stats ]

```