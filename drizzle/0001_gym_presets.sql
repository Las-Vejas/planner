ALTER TABLE "exercises" ALTER COLUMN "muscle_group" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "workout_sessions" ALTER COLUMN "started_at" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "workout_sessions" ALTER COLUMN "started_at" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "exercises" ADD COLUMN "equipment" text;--> statement-breakpoint
ALTER TABLE "workout_template_exercises" ADD COLUMN "target_weight_kg" numeric(6, 2);--> statement-breakpoint
ALTER TABLE "workout_templates" ADD COLUMN "in_rotation" boolean DEFAULT true NOT NULL;