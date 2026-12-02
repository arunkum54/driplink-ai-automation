ALTER TABLE public.dm_queue DROP CONSTRAINT dm_queue_status_check;
ALTER TABLE public.dm_queue ADD CONSTRAINT dm_queue_status_check 
  CHECK (status IN ('sent', 'queued', 'failed', 'processing'));