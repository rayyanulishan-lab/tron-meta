CREATE TABLE public.smtp_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  host text NOT NULL,
  port integer NOT NULL DEFAULT 465,
  username text NOT NULL,
  password text NOT NULL,
  sender_name text NOT NULL DEFAULT 'TRON Meta',
  from_email text,
  enabled boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT ALL ON public.smtp_settings TO service_role;

ALTER TABLE public.smtp_settings ENABLE ROW LEVEL SECURITY;
