-- Seeded site super admin (single row; id always 1). Written by admin seed scripts.

CREATE TABLE IF NOT EXISTS super_admin (
  id INTEGER NOT NULL PRIMARY KEY CHECK (id = 1),
  user_id TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE
);