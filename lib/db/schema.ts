import { sql } from "drizzle-orm";
import { index, integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const user = sqliteTable("user", {
  id: text("id").primaryKey().notNull(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: integer("emailVerified").notNull(),
  image: text("image"),
  createdAt: text("createdAt").notNull(),
  updatedAt: text("updatedAt").notNull(),
  role: text("role"),
  banned: integer("banned"),
  banReason: text("banReason"),
  banExpires: text("banExpires"),
});

export const session = sqliteTable(
  "session",
  {
    id: text("id").primaryKey().notNull(),
    expiresAt: text("expiresAt").notNull(),
    token: text("token").notNull().unique(),
    createdAt: text("createdAt").notNull(),
    updatedAt: text("updatedAt").notNull(),
    ipAddress: text("ipAddress"),
    userAgent: text("userAgent"),
    userId: text("userId")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    impersonatedBy: text("impersonatedBy"),
  },
  (table) => [index("session_userId_idx").on(table.userId)],
);

export const account = sqliteTable(
  "account",
  {
    id: text("id").primaryKey().notNull(),
    accountId: text("accountId").notNull(),
    providerId: text("providerId").notNull(),
    userId: text("userId")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("accessToken"),
    refreshToken: text("refreshToken"),
    idToken: text("idToken"),
    accessTokenExpiresAt: text("accessTokenExpiresAt"),
    refreshTokenExpiresAt: text("refreshTokenExpiresAt"),
    scope: text("scope"),
    password: text("password"),
    createdAt: text("createdAt").notNull(),
    updatedAt: text("updatedAt").notNull(),
  },
  (table) => [index("account_userId_idx").on(table.userId)],
);

export const verification = sqliteTable(
  "verification",
  {
    id: text("id").primaryKey().notNull(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: text("expiresAt").notNull(),
    createdAt: text("createdAt").notNull(),
    updatedAt: text("updatedAt").notNull(),
  },
  (table) => [index("verification_identifier_idx").on(table.identifier)],
);

export const rateLimit = sqliteTable("rateLimit", {
  id: text("id").primaryKey().notNull(),
  key: text("key").notNull().unique(),
  count: integer("count").notNull(),
  lastRequest: integer("lastRequest").notNull(),
});

export const groups = sqliteTable("groups", {
  id: text("id").primaryKey().notNull(),
  name: text("name").notNull(),
  created_at: integer("created_at")
    .notNull()
    .default(sql`(unixepoch())`),
});

export const groupKeywords = sqliteTable(
  "group_keywords",
  {
    group_id: text("group_id")
      .notNull()
      .references(() => groups.id, { onDelete: "cascade" }),
    keyword: text("keyword").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.group_id, table.keyword] }),
    index("idx_group_keywords_keyword").on(table.keyword),
  ],
);

export const groupTeachers = sqliteTable(
  "group_teachers",
  {
    group_id: text("group_id")
      .notNull()
      .references(() => groups.id, { onDelete: "cascade" }),
    teacher_user_id: text("teacher_user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [primaryKey({ columns: [table.group_id, table.teacher_user_id] })],
);

export const groupStudents = sqliteTable(
  "group_students",
  {
    group_id: text("group_id")
      .notNull()
      .references(() => groups.id, { onDelete: "cascade" }),
    student_user_id: text("student_user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [
    primaryKey({ columns: [table.group_id, table.student_user_id] }),
    index("idx_group_students_student").on(table.student_user_id),
  ],
);

export const categories = sqliteTable("categories", {
  id: text("id").primaryKey().notNull(),
  name: text("name").notNull().unique(),
  created_at: integer("created_at")
    .notNull()
    .default(sql`(unixepoch())`),
});

export const studentCategories = sqliteTable(
  "student_categories",
  {
    student_user_id: text("student_user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    category_id: text("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "cascade" }),
    assigned_by_user_id: text("assigned_by_user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [
    primaryKey({ columns: [table.student_user_id, table.category_id] }),
    index("idx_student_categories_student").on(table.student_user_id),
  ],
);

export const superAdmin = sqliteTable("super_admin", {
  id: integer("id").primaryKey().notNull(),
  user_id: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
});

export const userMustChangePassword = sqliteTable("user_must_change_password", {
  user_id: text("user_id")
    .primaryKey()
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
});

export const appRateLimit = sqliteTable("app_rate_limit", {
  key: text("key").primaryKey().notNull(),
  count: integer("count").notNull(),
  window_start: integer("window_start").notNull(),
});

export const practiceAttempts = sqliteTable(
  "practice_attempts",
  {
    id: text("id").primaryKey().notNull(),
    user_id: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    game_id: text("game_id").notNull(),
    lesson_id: text("lesson_id").notNull(),
    direction: text("direction").notNull(),
    started_at: integer("started_at").notNull(),
    finished_at: integer("finished_at").notNull(),
    correct_count: integer("correct_count").notNull(),
    total_count: integer("total_count").notNull(),
    passed: integer("passed").notNull(),
  },
  (table) => [
    index("idx_practice_attempts_user_finished").on(table.user_id, table.finished_at),
    index("idx_practice_attempts_user_lesson_game_direction").on(
      table.user_id,
      table.lesson_id,
      table.game_id,
      table.direction,
    ),
  ],
);

export const practiceAttemptWords = sqliteTable(
  "practice_attempt_words",
  {
    attempt_id: text("attempt_id")
      .notNull()
      .references(() => practiceAttempts.id, { onDelete: "cascade" }),
    word_id: text("word_id").notNull(),
    correct: integer("correct").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.attempt_id, table.word_id] }),
    index("idx_practice_attempt_words_word").on(table.word_id),
  ],
);
