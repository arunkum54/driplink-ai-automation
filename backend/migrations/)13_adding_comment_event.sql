ALTER TABLE public.comment_events DROP CONSTRAINT comment_events_comment_type_check;
ALTER TABLE public.comment_events ADD CONSTRAINT comment_events_comment_type_check 
  CHECK (comment_type IN ('keyword','purchase_intent','spam','positive','question','neutral','pending'));