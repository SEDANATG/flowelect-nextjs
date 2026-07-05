# Tests de sécurité end-to-end

Ce répertoire contient des scripts de vérification automatisée pour les corrections de l’audit sécurité.

## 1. Tests WSS (`sedana-wss/test-security.mjs`)

Ces tests sont autonomes : ils démarrent temporairement le serveur WSS avec des secrets de test.

### Prérequis

- Node.js 20+
- Dépendances installées dans `sedana-wss/` (`npm ci`)

### Exécution

```bash
cd sedana-wss
node test-security.mjs
```

### Contrôles validés

- `/publish` rejeté sans authentification
- `/publish` rejeté avec mauvaise signature HMAC
- `/publish` accepté avec HMAC + timestamp valides
- Connexion WebSocket rejetée avec mauvaise origine
- Connexion WebSocket acceptée avec origine autorisée + token en query string
- Connexion WebSocket acceptée avec origine autorisée + `Sec-WebSocket-Protocol`
- Mauvais token rejeté
- En-tête `CF-Connecting-IP` pris en compte
- Rate-limit sur les upgrades WebSocket
- Plafonnement du nombre de clients par channel

## 2. Tests WordPress / PHP (`tests/security/php-endpoints-test.php`)

Ces tests doivent être exécutés **dans un environnement WordPress** (conteneur ou installation locale) car ils utilisent `wp-load.php`.

### Prérequis

- WordPress opérationnel avec les plugins `sedana-rest-api` et `sedana-tables` activés
- MinIO configuré si vous voulez tester le téléchargement réel de documents

### Exécution dans le conteneur Docker

Après avoir déployé/rebuildé l’image avec les derniers changements :

```bash
# Copier le script dans le conteneur (si nécessaire)
docker cp tests/security/php-endpoints-test.php flowelect-wordpress-1:/var/www/html/tests-security.php

# Lancer le test
docker exec flowelect-wordpress-1 php /var/www/html/tests-security.php
```

Ou, si le répertoire du projet est monté dans le conteneur :

```bash
docker exec flowelect-wordpress-1 php /var/www/html/tests/security/php-endpoints-test.php
```

### Contrôles validés

- Webhook UltraMsg rejeté sans token
- Webhook UltraMsg rejeté avec seul l’`instanceId`
- Webhook UltraMsg accepté avec token valide
- Webhook UltraMsg rejeté avec token invalide
- URLs MinIO media contiennent `expires` et `token`
- Le token change avec le TTL
- Validation des clés MinIO (rejet des traversées de chemin)
- `/documents/view` renvoie 404 pour une clé non répertoriée
- `/documents/download/{id}` renvoie 404 pour un ID inconnu

## 3. Intégration CI

Vous pouvez ajouter ces commandes à un workflow GitHub Actions :

```yaml
- name: WSS security tests
  run: |
    cd sedana-wss
    npm ci
    node test-security.mjs

- name: PHP security tests
  run: |
    docker cp tests/security/php-endpoints-test.php flowelect-wordpress-1:/tmp/security-test.php
    docker exec flowelect-wordpress-1 php /tmp/security-test.php
```

## Notes

- Les scripts ne modifient pas la base de données de manière permanente ; le test webhook écrit temporairement des options (`hcte_ultramsg_webhook_token`, `message_settings_ultramsg_instance_id`) que vous pouvez réinitialiser si besoin.
- Le test WSS démarre un serveur sur le port `13044` (configurable dans le script). Assurez-vous que ce port est libre.
