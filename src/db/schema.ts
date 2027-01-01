import {
  boolean,
  date,
  index,
  integer,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  serial,
  smallint,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

/* ---------- Enums ---------- */

export const dayTypeEnum = pgEnum("day_type", ["study", "light", "rest"]);

/** What a block (or template block) is. A "subject" block also carries a subject id. */
export const activityKindEnum = pgEnum("activity_kind", [
  "subject",
  "piano",
  "gym",
  "reading",
  "flashcards",
  "walk",
  "break",
]);

export const pieceStatusEnum = pgEnum("piece_status", ["learning", "polishing", "done"]);
export const bookStatusEnum = pgEnum("book_status", ["to_read", "reading", "finished"]);
export const drinkKindEnum = pgEnum("drink_kind", ["monster", "red_bull"]);

/* ---------- Study ---------- */

export const subjects = pgTable("subjects", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  color: text("color").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const exams = pgTable(
  "exams",
  {
    id: serial("id").primaryKey(),
    subjectId: integer("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    date: date("date", { mode: "string" }).notNull(),
    label: text("label"),
  },
  (t) => [index("exams_date_idx").on(t.date)],
);

export const topics = pgTable(
  "topics",
  {
    id: serial("id").primaryKey(),
    subjectId: integer("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    text: text("text").notNull(),
    confidence: smallint("confidence").notNull().default(1),
  },
  (t) => [index("topics_subject_idx").on(t.subjectId)],
);

/* ---------- Gym ---------- */

export const exercises = pgTable("exercises", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  /** "Machine", "Cable (Single)"… The same name on other equipment is another exercise. */
  equipment: text("equipment"),
  /** Imported exercises have none. */
  muscleGroup: text("muscle_group"),
});

export const workoutTemplates = pgTable("workout_templates", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  /** Whether it takes its turn when the app suggests the next workout. */
  inRotation: boolean("in_rotation").notNull().default(true),
});

export const workoutTemplateExercises = pgTable(
  "workout_template_exercises",
  {
    id: serial("id").primaryKey(),
    templateId: integer("template_id")
      .notNull()
      .references(() => workoutTemplates.id, { onDelete: "cascade" }),
    exerciseId: integer("exercise_id")
      .notNull()
      .references(() => exercises.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    targetSets: smallint("target_sets").notNull(),
    targetReps: smallint("target_reps").notNull(),
    /** 0 = bodyweight, null = not filled in yet. */
    targetWeightKg: numeric("target_weight_kg", { precision: 6, scale: 2, mode: "number" }),
  },
  (t) => [index("wte_template_idx").on(t.templateId)],
);

/* ---------- Planner ---------- */

export const days = pgTable("days", {
  date: date("date", { mode: "string" }).primaryKey(),
  type: dayTypeEnum("type").notNull().default("study"),
});

export const blocks = pgTable(
  "blocks",
  {
    id: serial("id").primaryKey(),
    date: date("date", { mode: "string" })
      .notNull()
      .references(() => days.date, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    /** Local wall-clock time "HH:MM" (Europe/Luxembourg). */
    startTime: text("start_time").notNull(),
    kind: activityKindEnum("kind").notNull(),
    subjectId: integer("subject_id").references(() => subjects.id, { onDelete: "set null" }),
    topicId: integer("topic_id").references(() => topics.id, { onDelete: "set null" }),
    workoutTemplateId: integer("workout_template_id").references(() => workoutTemplates.id, {
      onDelete: "set null",
    }),
    durationMin: integer("duration_min").notNull(),
    done: boolean("done").notNull().default(false),
    note: text("note"),
  },
  (t) => [index("blocks_date_idx").on(t.date, t.position)],
);

/**
 * Plan templates, one row per block of a day type.
 * - kind "subject" uses subjectSlot 1 (first subject of the day) or 2 (second).
 * - weekdays (ISO 1=Mon … 7=Sun) limits the block to those weekdays; null = every day.
 */
export const templateBlocks = pgTable(
  "template_blocks",
  {
    id: serial("id").primaryKey(),
    dayType: dayTypeEnum("day_type").notNull(),
    position: integer("position").notNull(),
    startTime: text("start_time").notNull(),
    kind: activityKindEnum("kind").notNull(),
    subjectSlot: smallint("subject_slot"),
    durationMin: integer("duration_min").notNull(),
    weekdays: smallint("weekdays").array(),
  },
  (t) => [index("template_blocks_type_idx").on(t.dayType, t.position)],
);

/* ---------- Gym sessions ---------- */

export const workoutSessions = pgTable(
  "workout_sessions",
  {
    id: serial("id").primaryKey(),
    date: date("date", { mode: "string" }).notNull(),
    templateId: integer("template_id").references(() => workoutTemplates.id, {
      onDelete: "set null",
    }),
    blockId: integer("block_id").references(() => blocks.id, { onDelete: "set null" }),
    /** Null when only the date is known. */
    startedAt: timestamp("started_at", { withTimezone: true }),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
  },
  (t) => [index("workout_sessions_date_idx").on(t.date)],
);

export const workoutSets = pgTable(
  "workout_sets",
  {
    id: serial("id").primaryKey(),
    sessionId: integer("session_id")
      .notNull()
      .references(() => workoutSessions.id, { onDelete: "cascade" }),
    exerciseId: integer("exercise_id")
      .notNull()
      .references(() => exercises.id, { onDelete: "cascade" }),
    setNumber: smallint("set_number").notNull(),
    /** 0 = bodyweight. */
    weightKg: numeric("weight_kg", { precision: 6, scale: 2, mode: "number" }).notNull(),
    reps: smallint("reps").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("workout_sets_session_idx").on(t.sessionId), index("workout_sets_exercise_idx").on(t.exerciseId)],
);

/* ---------- Piano ---------- */

export const pieces = pgTable("pieces", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  composer: text("composer"),
  status: pieceStatusEnum("status").notNull().default("learning"),
});

export const practiceLogs = pgTable(
  "practice_logs",
  {
    id: serial("id").primaryKey(),
    date: date("date", { mode: "string" }).notNull(),
    minutes: integer("minutes").notNull(),
    note: text("note"),
    blockId: integer("block_id").references(() => blocks.id, { onDelete: "set null" }),
  },
  (t) => [index("practice_logs_date_idx").on(t.date), uniqueIndex("practice_logs_block_uq").on(t.blockId)],
);

export const practiceLogPieces = pgTable(
  "practice_log_pieces",
  {
    logId: integer("log_id")
      .notNull()
      .references(() => practiceLogs.id, { onDelete: "cascade" }),
    pieceId: integer("piece_id")
      .notNull()
      .references(() => pieces.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.logId, t.pieceId] })],
);

/* ---------- Reading ---------- */

export const books = pgTable("books", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  author: text("author"),
  totalPages: integer("total_pages").notNull(),
  status: bookStatusEnum("status").notNull().default("to_read"),
  /** The page it was on when it was added. Pages read since then are in `reading_logs`. */
  startPage: integer("start_page").notNull().default(0),
  finishedOn: date("finished_on", { mode: "string" }),
  /** Open Library's number for the cover. Without one, the app draws a cover. */
  coverId: integer("cover_id"),
});

export const readingLogs = pgTable(
  "reading_logs",
  {
    id: serial("id").primaryKey(),
    bookId: integer("book_id")
      .notNull()
      .references(() => books.id, { onDelete: "cascade" }),
    date: date("date", { mode: "string" }).notNull(),
    pages: integer("pages").notNull(),
  },
  (t) => [index("reading_logs_date_idx").on(t.date)],
);

/* ---------- Habits ---------- */

export const habits = pgTable("habits", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  /** Finishing a block of this kind ticks the habit. Null = only ticked by hand. */
  kind: activityKindEnum("kind"),
  /** ISO weekdays (1=Mon … 7=Sun) it is due on; null = every day. */
  weekdays: smallint("weekdays").array(),
  sortOrder: integer("sort_order").notNull().default(0),
});

/** One row per day a habit was ticked by hand. */
export const habitLogs = pgTable(
  "habit_logs",
  {
    habitId: integer("habit_id")
      .notNull()
      .references(() => habits.id, { onDelete: "cascade" }),
    date: date("date", { mode: "string" }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.habitId, t.date] })],
);

/* ---------- Energy drinks ---------- */

/** One row per can. */
export const drinks = pgTable(
  "drinks",
  {
    id: serial("id").primaryKey(),
    kind: drinkKindEnum("kind").notNull(),
    date: date("date", { mode: "string" }).notNull(),
    /** Local wall-clock time "HH:MM" (Europe/Luxembourg). */
    time: text("time").notNull(),
  },
  (t) => [index("drinks_date_idx").on(t.date)],
);

/* ---------- Types ---------- */

export type DayType = (typeof dayTypeEnum.enumValues)[number];
export type ActivityKind = (typeof activityKindEnum.enumValues)[number];
export type Subject = typeof subjects.$inferSelect;
export type Exam = typeof exams.$inferSelect;
export type Block = typeof blocks.$inferSelect;
export type Drink = typeof drinks.$inferSelect;
export type DrinkKind = (typeof drinkKindEnum.enumValues)[number];
export type Habit = typeof habits.$inferSelect;
export type TemplateBlock = typeof templateBlocks.$inferSelect;
