# Retour d'expérience

> Brouillon à personnaliser : complétez les sections marquées ✏️ avec votre propre vécu (durées réelles,
> blocages rencontrés, ce que vous referiez autrement). Le jury évalue aussi votre capacité à prendre du recul.

## Déroulé

| Jours | Prévu                              | Réalisé ✏️ |
| ----- | ---------------------------------- | ---------- |
| 1–2   | Monorepo, modélisation Mongoose    |            |
| 3–5   | API produits/panier, Stripe        |            |
| 6–7   | Frontend, tests                    |            |
| 8     | Docker, CI/CD, déploiement         |            |
| 9–10  | Bonus, finalisation, soutenance    |            |

## Difficultés techniques et solutions

**Signature du webhook Stripe toujours invalide.** `express.json()` analysait le corps avant le handler.
Or la signature porte sur les octets bruts. Solution : déclarer la route du webhook avec `express.raw()`
*avant* le middleware JSON global.

**Webhook livré plusieurs fois.** Stripe réessaie tant qu'il ne reçoit pas de 2xx, et peut livrer un
événement en double. Une mise à jour naïve aurait décrémenté le stock deux fois. Solution : une transition
conditionnelle (`findOneAndUpdate` sur `status: 'pending'`) et un drapeau `stockDecremented`, tous deux
couverts par un test d'idempotence.

**Page de confirmation affichée avant l'arrivée du webhook.** Après `confirmPayment`, l'utilisateur arrive
sur la confirmation alors que la commande est encore `pending`. Solution : polling côté client, et
synchronisation côté serveur qui interroge Stripe si la commande est encore en attente.

**Panier sans session.** Le frontend (Vercel) et l'API (Render) sont sur deux domaines différents : les
cookies de session cross-site sont fragiles (SameSite, navigation privée). Solution : un jeton opaque envoyé
dans un en-tête et exposé via CORS (`exposedHeaders`).

**`import.meta.env` sous Jest.** Jest (CommonJS) ne comprend pas `import.meta`. Solution : centraliser la
lecture des variables dans `config/env.ts`, et remplacer ce module dans les tests via `moduleNameMapper`.

**Tests bloqués sous Windows.** Un premier lancement interrompu de `mongodb-memory-server` a laissé un verrou
sur le téléchargement du binaire MongoDB : les tests suivants attendaient sans fin. Diagnostic avec
`MONGOMS_DEBUG=1`, puis contournement avec `MONGOMS_SYSTEM_BINARY`.

✏️ *Ajoutez ici vos propres blocages (configuration Atlas, CORS en production, variables Vercel…).*

## Ce que j'ai appris ✏️

-
-
-

## Ce que je ferais différemment ✏️

- Réserver le stock pendant le paiement (aujourd'hui, deux clients peuvent payer le dernier article en même
  temps ; le stock est alors plafonné à 0, mais la commande reste à traiter manuellement).
- Ajouter des tests end-to-end (Playwright) sur le parcours complet avec Stripe en mode test.
-

## Bilan ✏️
