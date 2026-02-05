-- Enable pg_cron and pg_net extensions (required for scheduled HTTP calls)
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- Schedule the process-notes function to run every 5 minutes
-- Only calls the edge function if there are notes that need processing
SELECT cron.schedule(
  'process-notes-job',
  '*/5 * * * *',
  $$
  DO $$
  BEGIN
    -- Only invoke edge function if there are notes to process
    IF EXISTS (
      SELECT 1 FROM notes
      WHERE user_note != ''
        AND (last_processed_at IS NULL OR last_processed_at < modified_at)
      LIMIT 1
    ) THEN
      PERFORM net.http_post(
        url := 'https://mbyzomkmagmcwjcmnpvm.supabase.co/functions/v1/process-notes',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'Authorization', 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1ieXpvbWttYWdtY3dqY21ucHZtIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1MjA5NzM1OSwiZXhwIjoyMDY3NjczMzU5fQ.4H6PogB1TlfPSPKf6ipkQ8stQFSemWzE2ueHKe_SfXU'
        ),
        body := '{}'::jsonb
      );
    END IF;
  END $$;
  $$
);

-- To view scheduled jobs:
-- SELECT * FROM cron.job;

-- To view job execution history:
-- SELECT * FROM cron.job_run_details ORDER BY start_time DESC LIMIT 10;

-- To unschedule:
-- SELECT cron.unschedule('process-notes-job');
