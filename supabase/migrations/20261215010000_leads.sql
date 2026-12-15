-- Leads from the public marketing site's "Contact us" / "Get TillOrbit"
-- form. Not a store, not a user — just an inquiry BBP staff follow up
-- on by hand (no automated signup/payment flow yet; Umar deferred the
-- domain and payment-method decisions, see DECISIONS.md 14 Dec).
create table leads (
  id uuid primary key default gen_random_uuid(),
  business_name text not null,
  contact_name text not null,
  email text not null,
  phone text,
  message text,
  created_at timestamptz not null default now()
);

alter table leads enable row level security;

-- No one can read/write this via the anon/authenticated client at
-- all — the public form submits through a server route using the
-- service-role key, and only a bbp_admin ever needs to read it back
-- (also via a server-side, service-role-backed page), so there is no
-- RLS policy here by design, same pattern as other service-role-only
-- tables in this project.
