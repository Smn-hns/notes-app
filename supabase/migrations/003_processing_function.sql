-- Function to get notes that need processing
CREATE OR REPLACE FUNCTION get_notes_to_process(batch_limit INTEGER DEFAULT 10)
RETURNS SETOF notes
LANGUAGE sql
SECURITY DEFINER
AS $$
  SELECT *
  FROM notes
  WHERE user_note != ''
    AND (last_processed_at IS NULL OR last_processed_at < modified_at)
  ORDER BY modified_at ASC
  LIMIT batch_limit;
$$;
