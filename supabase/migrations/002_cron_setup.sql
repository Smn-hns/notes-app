-- Enable pg_cron and pg_net extensions (required for scheduled HTTP calls)
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- Schedule the process-notes function to run every 5 minutes
-- Note: Replace <PROJECT_REF> and <SERVICE_ROLE_KEY> with actual values after project creation
SELECT cron.schedule(
  'process-notes-job',
  '*/5 * * * *',
  $$
  SELECT net.http_post(
    url := 'https:///mbyzomkmagmcwjcmnpvm.supabase.co/functions/v1/process-notes',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1ieXpvbWttYWdtY3dqY21ucHZtIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1MjA5NzM1OSwiZXhwIjoyMDY3NjczMzU5fQ.4H6PogB1TlfPSPKf6ipkQ8stQFSemWzE2ueHKe_SfXU'
    ),
    body := '{}'::jsonb
  )
  $$
);

-- To view scheduled jobs:
-- SELECT * FROM cron.job;

-- To view job execution history:
-- SELECT * FROM cron.job_run_details ORDER BY start_time DESC LIMIT 10;

-- To unschedule:
-- SELECT cron.unschedule('process-notes-job');
