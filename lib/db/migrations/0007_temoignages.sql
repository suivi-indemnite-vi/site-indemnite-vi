CREATE TABLE "temoignages" (
	"id" serial PRIMARY KEY NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	"type" text NOT NULL,
	"zone" text NOT NULL,
	"pays" text NOT NULL,
	"debut" text NOT NULL,
	"fin" text,
	"quartier" text,
	"devise" text NOT NULL,
	"reponses" jsonb NOT NULL,
	"montants" jsonb NOT NULL,
	"eur" jsonb NOT NULL,
	"texte" text,
	"statut" text DEFAULT 'aucun' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "temoignages_limites" (
	"id" serial PRIMARY KEY NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	"cle" text NOT NULL
);
--> statement-breakpoint
CREATE INDEX "temoignages_zone" ON "temoignages" USING btree ("zone");--> statement-breakpoint
CREATE INDEX "temoignages_at" ON "temoignages" USING btree ("at");--> statement-breakpoint
CREATE INDEX "temoignages_limites_cle" ON "temoignages_limites" USING btree ("cle");