-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Notes table
CREATE TABLE notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  user_note TEXT NOT NULL DEFAULT '',
  llm_summary TEXT,
  is_done BOOLEAN DEFAULT FALSE,
  person_of_interest TEXT,
  last_processed_at TIMESTAMPTZ,
  modified_at TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Tasks table
CREATE TABLE tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  note_id UUID REFERENCES notes(id) ON DELETE CASCADE NOT NULL,
  description TEXT NOT NULL,
  person_of_interest TEXT,
  deadline TIMESTAMPTZ,
  priority INTEGER CHECK (priority >= 0 AND priority <= 10),
  description_overwrite TEXT,
  person_of_interest_overwrite TEXT,
  deadline_overwrite TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX idx_notes_user_id ON notes(user_id);
CREATE INDEX idx_notes_modified_at ON notes(modified_at DESC);
CREATE INDEX idx_notes_processing ON notes(last_processed_at, modified_at)
  WHERE last_processed_at IS NULL OR last_processed_at < modified_at;
CREATE INDEX idx_tasks_note_id ON tasks(note_id);

-- Function to auto-update modified_at
CREATE OR REPLACE FUNCTION update_modified_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.modified_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger for notes modified_at
CREATE TRIGGER notes_modified_at
  BEFORE UPDATE ON notes
  FOR EACH ROW
  EXECUTE FUNCTION update_modified_at();

-- RLS Policies
ALTER TABLE notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;

-- Notes: users can only access their own notes
CREATE POLICY "Users can view own notes"
  ON notes FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own notes"
  ON notes FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own notes"
  ON notes FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own notes"
  ON notes FOR DELETE
  USING (auth.uid() = user_id);

-- Tasks: users can access tasks for their own notes
CREATE POLICY "Users can view tasks of own notes"
  ON tasks FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM notes
      WHERE notes.id = tasks.note_id
      AND notes.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert tasks for own notes"
  ON tasks FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM notes
      WHERE notes.id = tasks.note_id
      AND notes.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update tasks of own notes"
  ON tasks FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM notes
      WHERE notes.id = tasks.note_id
      AND notes.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete tasks of own notes"
  ON tasks FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM notes
      WHERE notes.id = tasks.note_id
      AND notes.user_id = auth.uid()
    )
  );

-- Service role policy for edge functions
CREATE POLICY "Service role can access all notes"
  ON notes FOR ALL
  USING (auth.jwt() ->> 'role' = 'service_role');

CREATE POLICY "Service role can access all tasks"
  ON tasks FOR ALL
  USING (auth.jwt() ->> 'role' = 'service_role');
