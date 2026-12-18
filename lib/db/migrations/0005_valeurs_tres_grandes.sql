ALTER TABLE "historique" ALTER COLUMN "avant" SET DATA TYPE numeric(24, 6);--> statement-breakpoint
ALTER TABLE "historique" ALTER COLUMN "apres" SET DATA TYPE numeric(24, 6);--> statement-breakpoint
ALTER TABLE "valeurs_admin" ALTER COLUMN "valeur" SET DATA TYPE numeric(24, 6);