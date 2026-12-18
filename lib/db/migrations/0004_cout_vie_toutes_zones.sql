ALTER TABLE "cout_vie" ALTER COLUMN "indice" SET DATA TYPE numeric(24, 6);--> statement-breakpoint
-- Correction : les séries « Vancouver » et « Canada (ensemble) » avaient été inversées (vecteurs v41690973 = Canada, v41692930 = Vancouver)
UPDATE "cout_vie" AS t SET "indice" = s."indice", "vecteur" = s."vecteur"
FROM "cout_vie" AS s
WHERE t."mois" = s."mois" AND (
  (t."zone" = 'CANADA (VANCOUVER)' AND s."zone" = 'CANADA' AND t."vecteur" = 'v41690973' AND s."vecteur" = 'v41692930')
  OR (t."zone" = 'CANADA' AND s."zone" = 'CANADA (VANCOUVER)' AND t."vecteur" = 'v41692930' AND s."vecteur" = 'v41690973'));
