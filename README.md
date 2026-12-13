# QCM App

Application web de questionnaires à choix multiples avec un frontend statique et un backend Node.js / Express connecté à MongoDB.

## Fonctionnalités

- Trois modules de 40 questions chacun.
- Durée du quiz réglable de 1 à 60 minutes.
- Correction et calcul du score par le serveur.
- Enregistrement des résultats dans MongoDB.
- Les résultats ne sont pas consultables publiquement. Une future interface d'administration devra être protégée par authentification.

## Technologies

- Frontend : HTML, CSS et JavaScript.
- Backend : Node.js, Express et Mongoose.
- Base de données : MongoDB.

## Structure actuelle

```text
QCM-App/
├── index.html
├── style.css
├── script.js
├── questions_module1.json
├── questions_module2.json
├── questions_module3.json
└── server/
    ├── app.js
    ├── models/
    │   └── Result.js
    └── package.json
```

## Configuration du backend

Dans l'environnement du service backend (par exemple Render), définir les variables suivantes :

- `MONGO_URI` : URI de connexion MongoDB.
- `ANSWER_KEYS_JSON` : objet JSON contenant les 40 indices de bonnes réponses de chaque module.

Le format attendu pour `ANSWER_KEYS_JSON` est :

```json
{
  "questions_module1.json": [0, 1, 2],
  "questions_module2.json": [0, 1, 2],
  "questions_module3.json": [0, 1, 2]
}
```

L'exemple ci-dessus illustre uniquement la structure. Chaque tableau réel doit contenir exactement 40 entiers compris entre 0 et 3. Les valeurs doivent être configurées dans les variables d'environnement du serveur, jamais dans les fichiers publics du frontend ou dans le dépôt public.

Si `ANSWER_KEYS_JSON` est absent ou invalide, le backend refuse la correction avec une réponse de service indisponible (503). Cela évite d'accepter des scores non vérifiés.

## Installation locale

Depuis le dossier `server` (Node.js 18 ou supérieur) :

```bash
npm install
npm test
```

Les tests automatisés couvrent la validation des soumissions et le calcul du score. Ils n'ont pas besoin d'une connexion à MongoDB.

Configurer `MONGO_URI` et `ANSWER_KEYS_JSON`, puis démarrer :

```bash
npm start
```

Le frontend peut être servi avec un serveur HTTP statique local. L'origine CORS autorisée par défaut est l'adresse GitHub Pages du projet.

## API

### `POST /api/results`

Le navigateur envoie un identifiant UUID de tentative (`attemptId`), le nom, le module, les réponses choisies et le temps écoulé. Le client ne transmet plus de score : le backend le calcule à partir des clés stockées dans ses variables d'environnement. Le même `attemptId` est réutilisé en cas de nouvelle tentative réseau : une soumission déjà enregistrée est renvoyée au lieu de créer un doublon. Les réponses et la durée sont figées dès la première tentative d'envoi.

### Consultation des résultats

Aucune route publique de lecture des résultats n'est exposée. Une consultation devra être ajoutée ultérieurement derrière une authentification administrateur.

## Limites de sécurité à connaître

Le dépôt contient un historique Git antérieur dans lequel les indices de réponses étaient présents dans les fichiers JSON. Retirer les indices des fichiers actuels ne les efface pas des anciens commits. Cette modification protège les fichiers servis au navigateur à partir de cette version, mais ne rend pas secrètes les anciennes réponses déjà publiées dans l'historique. Pour un examen à enjeu, il faudra renouveler les questions ou les clés et garder les nouvelles clés hors du dépôt public.

## Auteur

Joseph EKANGA.E — GitHub : [@241GraphiK](https://github.com/241GraphiK)
