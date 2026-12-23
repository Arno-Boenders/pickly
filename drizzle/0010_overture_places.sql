-- Trigram index support for place search (Neon and the postgres image ship it).
CREATE EXTENSION IF NOT EXISTS pg_trgm;--> statement-breakpoint
CREATE TABLE "places" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"category" text,
	"chip" text,
	"street" text,
	"postcode" text,
	"city" text,
	"country" text NOT NULL,
	"lat" double precision NOT NULL,
	"lng" double precision NOT NULL,
	"confidence" real NOT NULL,
	"search" text NOT NULL
);
--> statement-breakpoint
CREATE INDEX "places_search_idx" ON "places" USING gin ("search" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "places_lat_lng_idx" ON "places" USING btree ("lat","lng");