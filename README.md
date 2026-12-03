# Pléiade Market — Pléiade Tech

Marketplace responsive avec catalogue public, authentification client, espaces boutiquier / administration et registre comptable hors ligne.

## Publier sur GitHub Pages

1. Crée un dépôt GitHub et téléverse le contenu de ce dossier (le dossier `pleiade-marketplace`), sur la branche `main`.
2. Dans **Settings → Pages**, choisis **GitHub Actions** comme source de publication. Le workflow `.github/workflows/pages.yml` déploie automatiquement le site à chaque mise à jour de `main`.
3. Le workflow publie uniquement les fichiers du site et `assets/` ; il ne publie pas les migrations ou fonctions Supabase. Le `.gitignore` exclut aussi les fichiers temporaires Supabase et le cahier des charges PDF.
4. Après le premier déploiement, règle **Authentication → URL Configuration** dans Supabase avec l’URL GitHub Pages comme **Site URL** et ajoute `https://<utilisateur>.github.io/<depot>/**` dans les URL de redirection autorisées.
5. `supabase-config.js` contient la clé publique nécessaire au navigateur. Elle peut être dans le dépôt ; n’y ajoute jamais de clé `service_role`, de clé secrète ou de mot de passe. Vérifie que le dépôt est public ou privé selon ce que tu souhaites partager.

Pour téléverser depuis un nouveau dossier avec Git, crée d’abord un dépôt GitHub vide, puis exécute depuis ce dossier :

```powershell
git init -b main
git add .
git commit -m "Initial Pléiade Market"
git remote add origin https://github.com/<utilisateur>/<depot>.git
git push -u origin main
```

## Démarrer l’interface

Ouvrir le dossier dans VS Code et lancer `index.html` avec Live Server. L’application utilise des modules chargés par HTTPS et le service worker/PWA fonctionne sur `localhost` ou HTTPS, pas en ouvrant directement le fichier `file://`.

## Initialiser Supabase

1. Dans le tableau de bord Supabase, ouvrir **SQL Editor** et exécuter une fois `supabase/migrations/20261202210000_initial_schema.sql`.
2. Exécuter ensuite `supabase/migrations/20261202223000_dashboard_storage_currency.sql`. Cette migration ajoute le stockage des médias, les devises CDF/USD, l’e-mail du profil et les droits de modification des comptes réservés à l’administration. Elle retire aussi les catégories de démonstration encore vides.
3. Exécuter une fois `supabase/migrations/20261203002600_public_partner_carousel.sql`. Cette fonction publique ne retourne que le nom et la photo du responsable des boutiques actives, pour le carrousel de la page d’accueil.
4. Vérifier que la clé `publishable` du projet et son URL sont dans `supabase-config.js`. Une publishable key est destinée au navigateur ; ne jamais y mettre une `service_role`, une secret key ou un mot de passe.
5. Dans **Authentication → URL Configuration**, définir l’URL du site et les URL de redirection qui correspondent au déploiement. Pour connecter directement un nouveau client sans confirmation e-mail, ouvrir **Authentication → Providers → Email** et désactiver **Confirm email**. Ce réglage est côté Supabase et ne peut pas être modifié depuis le navigateur ; sans lui, l’inscription reste en attente de confirmation.
6. Le formulaire public crée toujours un compte client. Pour créer le premier administrateur, inscris d’abord ce compte avec `auth.html`, puis exécute cette promotion dans SQL Editor :

   ```sql
   update public.profiles p
   set role = 'admin'
   from auth.users u
   where p.id = u.id
     and lower(u.email) = lower('ADRESSE_ADMINISTRATEUR');
   returning p.id, p.role, p.active;
   ```

   Vérifie que la requête renvoie une ligne avec `role = admin`, puis déconnecte-toi et reconnecte-toi. Les clients arrivent sur la boutique ; les comptes `admin` et `merchant` arrivent au tableau de bord.
7. Déployer la fonction `admin-create-merchant` depuis le dossier du projet (celui qui contient `supabase\config.toml`). Sous Windows, utiliser `npx supabase login`, puis `npx supabase functions deploy admin-create-merchant --remote=mmgxhtnginxavwvxykjb`. Les variables `SUPABASE_URL`, `SUPABASE_ANON_KEY` et `SUPABASE_SERVICE_ROLE_KEY` sont fournies par Supabase aux Edge Functions hébergées : ne pas essayer de les ajouter dans **Edge Functions → Secrets** (le préfixe `SUPABASE_` est réservé), et ne jamais placer la clé secrète dans le code client. L’action **Créer un compte boutique** du tableau de bord dépend du déploiement.
8. Depuis **Boutiques** dans l’administration, créer le compte et l’espace du partenaire en une seule étape. Imprimer ou enregistrer la fiche de connexion temporaire en PDF et la remettre au propriétaire ; le compte est confirmé automatiquement et sa boutique reste en attente d’activation.
9. Vérifier les règles RLS avant d’y charger de vraies données. Les coordonnées privées de chaque boutique sont séparées de son profil public ; les tables métier appliquent les politiques d’accès par rôle et par boutique.

Le paiement d’abonnement n’est pas automatisé : après réception du paiement de 10 000 CDF au +243 995 391 926, l’administrateur peut prolonger l’accès dans le tableau de bord.

## Fonctions incluses

- Création de comptes clients, connexion et accord aux conditions provisoires.
- Catalogue Supabase avec catégories actives, photos/vidéos publiées, prix explicitement affichés en CDF ou USD, disponibilité, boutique et filtrage côté navigateur.
- Carrousel automatique des boutiques actives, alimenté par Supabase avec le nom et l’avatar public du responsable.
- Panier persistant sur l’appareil et transmission d’une demande par boutique et par devise, avec coordonnées, livraison/retrait, référence, statut, contrôle de stock et protection contre les envois répétés. Les montants CDF et USD restent distincts, sans conversion implicite.
- Espaces d’administration et de boutique protégés par rôle/RLS ; création de comptes boutique, profil avec avatar, gestion des boutiques, comptes, produits, catégories, commandes, inscriptions newsletter et journal d’activité.
- Registre boutique séparé en achats, ventes terminées, dépenses et autres mouvements ; quantités et totaux CDF/USD affichés séparément dans les tableaux et rapports. Les périodes sans mouvements affichent `0 CDF · 0 USD`.
- Registre d’achats, dépenses, entrées, amortissements et réductions avec calcul des totaux, CRUD et file d’attente IndexedDB synchronisée au retour du réseau.
- PWA installable sur mobile et ordinateur, avec icônes PNG adaptées, bouton d’installation natif quand le navigateur le permet et instructions d’installation manuelle sinon.
- Coquille de navigation hors connexion. Les écritures comptables hors ligne restent sur l’appareil jusqu’à leur synchronisation.

L’installation nécessite une adresse HTTPS (GitHub Pages en fournit une) ou `localhost`. Sur iPhone/iPad, le bouton indique comment installer depuis Safari avec **Partager → Sur l’écran d’accueil**.

## À préparer avant la production

- Les documents [conditions d’utilisation](./conditions.html) et [confidentialité](./confidentialite.html) sont des brouillons, à faire valider et compléter.
- La clé fournie est une clé publique : le schéma doit être appliqué manuellement dans SQL Editor. Une clé privilégiée ne doit jamais être fournie dans le navigateur.
- La livraison de courriels/newsletters, les notifications push, les annonces WhatsApp/réseaux sociaux et les paiements automatisés nécessitent des fournisseurs, identifiants et autorisations qui ne sont pas fournis.
- Les photos et vidéos utilisent le bucket Supabase `market-media`. La durée vidéo (60 secondes maximum) est contrôlée dans le navigateur ; une validation serveur dédiée reste à ajouter. Les factures, fiches boutique et rapports utilisent la fonction d’impression du navigateur pour enregistrer en PDF. Le registre propose aussi un export CSV avec devise.
- Le catalogue public déjà chargé reste consultable hors ligne sur cet appareil. La transmission des commandes, l’inscription à la newsletter et les modifications de profils nécessitent Internet. Seul le registre boutique supporte les écritures hors ligne et leur synchronisation ultérieure.
- Choisir les règles métier finales (retours, livraison, fiscalité, preuve de paiement, conservation des données) et tester la migration/RLS dans un projet Supabase de préproduction avant d’ouvrir les comptes.
#   p l e i a d e - m a r k e t  
 #   p l e i a d e - m a r k e t  
 