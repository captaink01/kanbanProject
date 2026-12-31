ALTER TABLE tasks
  ADD COLUMN description text NOT NULL DEFAULT '',
  ADD COLUMN priority text NOT NULL DEFAULT 'medium' CHECK (priority IN ('low','medium','high')),
  ADD COLUMN due_date date;
ALTER TABLE lists ADD COLUMN is_done boolean NOT NULL DEFAULT false;
UPDATE lists SET is_done=true WHERE lower(trim(title)) IN ('done','completed','complete');

-- Repair gaps and ties from existing boards without dropping cards.
WITH ranked AS (
  SELECT id, row_number() OVER (PARTITION BY project_id ORDER BY position,id) - 1 AS n FROM lists
)
UPDATE lists SET position = ranked.n FROM ranked WHERE lists.id = ranked.id;
WITH ranked AS (
  SELECT id, row_number() OVER (PARTITION BY list_id ORDER BY position,created_at,id) - 1 AS n FROM tasks
)
UPDATE tasks SET position = ranked.n FROM ranked WHERE tasks.id = ranked.id;

-- A shift may temporarily collide with its neighbour. Check the final order at commit.
ALTER TABLE lists ADD CHECK (position >= 0),
  ADD CONSTRAINT list_order UNIQUE (project_id, position) DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE tasks ADD CHECK (position >= 0),
  ADD CONSTRAINT task_order UNIQUE (list_id, position) DEFERRABLE INITIALLY DEFERRED;
CREATE INDEX project_owner ON projects(user_id, created_at DESC);
CREATE INDEX token_owner ON refresh_tokens(user_id);
CREATE INDEX token_expiry ON refresh_tokens(expires_at);
CREATE INDEX users_email_lower ON users(lower(email));
