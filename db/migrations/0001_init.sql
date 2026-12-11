-- SigmaFlow v1 schema.
-- `studies` is display metadata for a server-side study.
-- Do not add a column for source, a formula, parameters, or a preset map.
-- `stripe_events` stores the event id for idempotency, not the payload.

CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clerk_user_id text NOT NULL UNIQUE,
  email text,
  stripe_customer_id text UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users (id) ON DELETE CASCADE,
  stripe_customer_id text NOT NULL,
  stripe_subscription_id text NOT NULL UNIQUE,
  stripe_price_id text NOT NULL,
  plan text NOT NULL,
  status text NOT NULL,
  current_period_end timestamptz,
  past_due_since timestamptz,
  cancel_at_period_end boolean NOT NULL DEFAULT false,
  access_revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT subscriptions_plan_known CHECK (
    plan IN ('flagship_monthly', 'flagship_annual', 'unknown')
  )
);

CREATE INDEX subscriptions_user_id_idx ON subscriptions (user_id);
CREATE INDEX subscriptions_customer_id_idx ON subscriptions (stripe_customer_id);

CREATE TABLE entitlements (
  user_id uuid PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  chart boolean NOT NULL,
  alerts boolean NOT NULL,
  reason text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE studies (
  id text PRIMARY KEY,
  display_name text NOT NULL,
  surface text NOT NULL,
  status text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT studies_surface_server CHECK (surface = 'server'),
  CONSTRAINT studies_status_known CHECK (status IN ('not_ported', 'ported')),
  CONSTRAINT studies_display_name_short CHECK (char_length(display_name) BETWEEN 1 AND 40)
);

INSERT INTO studies (id, display_name, surface, status)
VALUES ('flagship', 'SigmaFlow', 'server', 'not_ported');

CREATE TABLE stripe_events (
  id text PRIMARY KEY,
  type text NOT NULL,
  status text NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz,
  CONSTRAINT stripe_events_status_known CHECK (status IN ('processing', 'processed', 'failed'))
);

CREATE INDEX stripe_events_received_at_idx ON stripe_events (received_at DESC);
