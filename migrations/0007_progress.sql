-- Learner practice attempts and per-word results.

CREATE TABLE IF NOT EXISTS practice_attempts (
  id TEXT NOT NULL PRIMARY KEY,
  user_id TEXT NOT NULL,
  game_id TEXT NOT NULL,
  lesson_id TEXT NOT NULL,
  direction TEXT NOT NULL,
  started_at INTEGER NOT NULL,
  finished_at INTEGER NOT NULL,
  correct_count INTEGER NOT NULL,
  total_count INTEGER NOT NULL,
  passed INTEGER NOT NULL,
  FOREIGN KEY (user_id) REFERENCES user(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS practice_attempt_words (
  attempt_id TEXT NOT NULL,
  word_id TEXT NOT NULL,
  correct INTEGER NOT NULL,
  PRIMARY KEY (attempt_id, word_id),
  FOREIGN KEY (attempt_id) REFERENCES practice_attempts(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_practice_attempts_user_finished ON practice_attempts(user_id, finished_at);
CREATE INDEX IF NOT EXISTS idx_practice_attempts_user_lesson_game_direction ON practice_attempts(user_id, lesson_id, game_id, direction);
CREATE INDEX IF NOT EXISTS idx_practice_attempt_words_word ON practice_attempt_words(word_id);
