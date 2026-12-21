-- MonkeyMyWords application tables (groups, keywords, assignments)

CREATE TABLE IF NOT EXISTS groups (
  id TEXT NOT NULL PRIMARY KEY,
  name TEXT NOT NULL,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE TABLE IF NOT EXISTS group_keywords (
  group_id TEXT NOT NULL,
  keyword TEXT NOT NULL,
  PRIMARY KEY (group_id, keyword),
  FOREIGN KEY (group_id) REFERENCES groups(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS group_teachers (
  group_id TEXT NOT NULL,
  teacher_user_id TEXT NOT NULL,
  PRIMARY KEY (group_id, teacher_user_id),
  FOREIGN KEY (group_id) REFERENCES groups(id) ON DELETE CASCADE,
  FOREIGN KEY (teacher_user_id) REFERENCES user(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS group_students (
  group_id TEXT NOT NULL,
  student_user_id TEXT NOT NULL,
  PRIMARY KEY (group_id, student_user_id),
  FOREIGN KEY (group_id) REFERENCES groups(id) ON DELETE CASCADE,
  FOREIGN KEY (student_user_id) REFERENCES user(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS categories (
  id TEXT NOT NULL PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE TABLE IF NOT EXISTS student_categories (
  student_user_id TEXT NOT NULL,
  category_id TEXT NOT NULL,
  assigned_by_user_id TEXT NOT NULL,
  PRIMARY KEY (student_user_id, category_id),
  FOREIGN KEY (student_user_id) REFERENCES user(id) ON DELETE CASCADE,
  FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE,
  FOREIGN KEY (assigned_by_user_id) REFERENCES user(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_group_keywords_keyword ON group_keywords(keyword);
CREATE INDEX IF NOT EXISTS idx_group_students_student ON group_students(student_user_id);
CREATE INDEX IF NOT EXISTS idx_student_categories_student ON student_categories(student_user_id);