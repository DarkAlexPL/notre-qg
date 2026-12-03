# Notre QG

Le QG de Léna & Alex : la to-do partagée, le mot du jour et des raccourcis vers toutes nos applis et nos espaces Claude.

- Connexion par e-mail (lien magique Supabase), réservée à Alex et Léna.
- Tâches et mot du jour synchronisés en direct (Supabase Realtime).
- Choix « Je suis Alex / Léna » : n'affiche que ses applis et celles à deux.
- Installable sur téléphone (écran d'accueil).

## Fichiers

- `index.html` : tout le site (HTML, CSS, JS).
- `config.js` : adresse et clé publique Supabase (même projet que la collection Pokémon).
- `supabase.sql` : tables `qg_tasks` et `qg_note`, règles d'accès (seuls les deux e-mails), reprise des tâches.
- `manifest.webmanifest`, `sw.js`, icônes : appli installable.

## Mise en ligne

1. Supabase → SQL Editor → coller `supabase.sql` → Run.
2. Supabase → Authentication → URL Configuration → ajouter `https://darkalexpl.github.io/notre-qg/` aux Redirect URLs.
3. GitHub → Settings → Pages → *Deploy from a branch* → `main`, `/ (root)`.

Le site : `https://darkalexpl.github.io/notre-qg/`
