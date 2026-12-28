-- Clears the first example workouts, which no page could show or change yet.
-- The seed script runs right after the migrations and adds the new ones, because "exercises" is empty.
-- Nothing is removed once a workout has been logged.
DELETE FROM "workout_templates" WHERE NOT EXISTS (SELECT 1 FROM "workout_sessions");--> statement-breakpoint
DELETE FROM "exercises" WHERE NOT EXISTS (SELECT 1 FROM "workout_sessions");
