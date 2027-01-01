CREATE TYPE "public"."drink_kind" AS ENUM('monster', 'red_bull');--> statement-breakpoint
CREATE TABLE "drinks" (
	"id" serial PRIMARY KEY NOT NULL,
	"kind" "drink_kind" NOT NULL,
	"date" date NOT NULL,
	"time" text NOT NULL
);
--> statement-breakpoint
CREATE INDEX "drinks_date_idx" ON "drinks" USING btree ("date");