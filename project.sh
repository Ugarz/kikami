#!/bin/bash

# ==============================================================================
# Configuration pour ton dépôt Ugarz/kikami
# ==============================================================================
REPO="Ugarz/kikami"
PROJECT_NUM=4

# Vérification de l'authentification CLI
if ! gh auth status &>/dev/null; then
  echo "❌ Tu n'es pas connecté à GitHub CLI. Exécute 'gh auth login' d'abord."
  exit 1
fi

echo "🚀 Préparation du dépôt $REPO et création des tickets dans le Project #$PROJECT_NUM..."
echo "----------------------------------------------------------------------"

# 1. Création automatique des labels manquants dans le dépôt
LABELS=("devops:0052CC" "database:5319E7" "backend:1D76DB" "frontend:0E8A16" "enhancement:a2eeef")

echo "🏷️ Vérification / Création des labels..."
for ITEM in "${LABELS[@]}"; do
  LABEL_NAME="${ITEM%%:*}"
  LABEL_COLOR="${ITEM#*:}"
  
  # gh label create ignore silencieusement si le label existe déjà avec --force
  gh label create "$LABEL_NAME" --color "$LABEL_COLOR" --repo "$REPO" --force &>/dev/null
done
echo "✅ Labels prêts !"
echo ""

# 2. Fonction pour créer une issue et l'ajouter au Projet GitHub
create_ticket() {
  local title="$1"
  local label="$2"
  local body="$3"

  echo "➕ Création : $title"
  
  ISSUE_URL=$(gh issue create \
    --repo "$REPO" \
    --title "$title" \
    --label "$label" \
    --body "$body")

  if [ $? -eq 0 ] && [ -n "$ISSUE_URL" ]; then
    echo "  └─ Issue créée : $ISSUE_URL"
    
    # Ajout au GitHub Project
    gh project item-add "$PROJECT_NUM" \
      --owner "${REPO%%/*}" \
      --url "$ISSUE_URL" > /dev/null
      
    echo "  └─ ✅ Ajoutée au Projet #$PROJECT_NUM"
  else
    echo "  └─ ❌ Erreur lors de la création de l'issue"
  fi
  echo ""
}

# ==============================================================================
# BACKLOG : SPRINT 1 (Fondations & Moteur Musical)
# ==============================================================================

create_ticket \
  "[Sprint 1] [DevOps] Setup projet Astro SSR & Docker" \
  "enhancement,devops" \
  "### Description
Initialiser le socle technique du projet avec Astro en mode Server-Side Rendering (SSR).

### Tâches
- [ ] Initialiser le projet Astro (\`@astrojs/node\`).
- [ ] Configurer TypeScript en mode strict.
- [ ] Configurer Linter / Formatter.
- [ ] Créer le \`Dockerfile\` et le \`docker-compose.yml\` de production."

create_ticket \
  "[Sprint 1] [DB] Schéma SQLite & Drizzle ORM" \
  "enhancement,database" \
  "### Description
Mettre en place la base de données SQLite et définir les schémas d'entités avec Drizzle ORM.

### Tâches
- [ ] Configurer SQLite + Drizzle ORM / Kysely.
- [ ] Créer la table \`lobbies\` (id, code, status, current_track_id, created_at).
- [ ] Créer la table \`players\` (id, lobby_id, name, is_host, score).
- [ ] Créer la table \`categories\` (id, lobby_id, label).
- [ ] Créer la table \`tracks\` (id, lobby_id, submitted_by, category_id, isrc, title, artist, cover_url, preview_url).
- [ ] Créer la table \`votes\` (id, track_id, voter_id, guessed_player_id, guessed_category_id)."

create_ticket \
  "[Sprint 1] [API] Service ISRC & Recherche iTunes API" \
  "enhancement,backend" \
  "### Description
Créer un service backend d'agrégation neutre pour chercher des morceaux et extraire l'ISRC sans dépendre d'une plateforme spécifique.

### Tâches
- [ ] Créer l'endpoint \`/api/search-track\`.
- [ ] Interroger l'API publique iTunes / Apple Music.
- [ ] Extraire et formater : \`isrc\`, \`title\`, \`artist\`, \`cover_url\` et \`preview_url\` (30s audio).
- [ ] Gérer les erreurs et cas de résilience si aucun extrait n'est trouvé."

create_ticket \
  "[Sprint 1] [Feature] Gestion des Lobbies & Soumission anonyme" \
  "enhancement,frontend" \
  "### Description
Permettre à l'hôte de créer un salon et aux joueurs de le rejoindre pour soumettre anonymement leurs morceaux.

### Tâches
- [ ] Interface hôte : Création de salon + Génération du code unique à 4-6 caractères / QR Code.
- [ ] Interface hôte : Saisie des catégories personnalisées.
- [ ] Interface joueur : Rejoint via le code / QR code.
- [ ] Interface joueur : Recherche ISRC et soumission du morceau + catégorie associée (masquée aux autres)."

# ==============================================================================
# BACKLOG : SPRINT 2 (Gameplay, Votes & Scoring)
# ==============================================================================

create_ticket \
  "[Sprint 2] [Gameplay] Lecteur Hôte & Flux de jeu (SSE)" \
  "enhancement,frontend" \
  "### Description
Animer la partie sur l'écran principal de l'hôte et notifier les mobiles des joueurs via Server-Sent Events (SSE).

### Tâches
- [ ] Mise en place du flux Server-Sent Events (SSE) pour diffuser les changements d'état du jeu.
- [ ] Intégration du lecteur audio HTML5 sur l'écran hôte pour jouer l'extrait 30s du morceau tiré au sort.
- [ ] Verrouillage automatique de la phase de soumission et passage en phase de vote."

create_ticket \
  "[Sprint 2] [Gameplay] Interface Mobile de Vote" \
  "enhancement,frontend" \
  "### Description
Permettre à chaque participant de voter en direct depuis son smartphone pendant ou après l'écoute.

### Tâches
- [ ] Formulaire mobile : Choix du joueur suspecté d'avoir soumis le morceau.
- [ ] Formulaire mobile : Choix de la catégorie estimée.
- [ ] Masquer le joueur connecté de sa propre liste de suspects (ou l'afficher en mode observateur).
- [ ] Validation et enregistrement du vote en base SQL."

create_ticket \
  "[Sprint 2] [Engine] Moteur de Scoring & Calcul des points" \
  "enhancement,backend" \
  "### Description
Calculer automatiquement les points attribués à la fin de chaque tour selon les pronostics.

### Tâches
- [ ] Attribution +10 pts si le joueur à deviner est correct.
- [ ] Attribution +10 pts si la catégorie est correcte.
- [ ] Attribution +5 pts bonus à l'auteur si personne n'a trouvé son identité/sa catégorie (bonus de tromperie).
- [ ] Mise à jour des scores dans la table \`players\`."

create_ticket \
  "[Sprint 2] [UI] Révélation & Podium Final" \
  "enhancement,frontend" \
  "### Description
Afficher le récapitulatif des réponses après chaque morceau et le classement final de la soirée.

### Tâches
- [ ] Écran de révélation du tour : Affichage de l'auteur réel, de la catégorie d'origine et des votes soumis.
- [ ] Mise à jour en direct du tableau des scores.
- [ ] Écran de fin de partie : Affichage du podium et du classement complet."

echo "----------------------------------------------------------------------"
echo "🎉 Terminé ! Tous les tickets du backlog ont été créés et ajoutés au projet #$PROJECT_NUM."