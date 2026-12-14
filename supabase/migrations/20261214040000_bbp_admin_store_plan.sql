-- BBP Admin wants an internal label to track which service tier each
-- store is on (not billing — just a note BBP staff set themselves).
alter table stores
  add column plan text not null default 'standard' check (plan in ('standard', 'growth', 'enterprise'));
