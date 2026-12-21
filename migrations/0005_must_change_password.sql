-- Users created with a server-generated password must change it before using the app.
CREATE TABLE user_must_change_password (
  user_id TEXT NOT NULL PRIMARY KEY REFERENCES user(id) ON DELETE CASCADE
);