ALTER TABLE "books" ADD COLUMN "start_page" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "books" ADD COLUMN "finished_on" date;--> statement-breakpoint
ALTER TABLE "books" ADD COLUMN "cover_id" integer;