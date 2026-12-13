-- Diagnostic helper for debugging pg_net-based cron jobs (push_stock,
-- nightly backup): pg_net calls are async, so the only way to see
-- what actually happened to a net.http_post is to read its response
-- row after the fact. service_role only.
create or replace function inspect_net_responses(p_limit int default 5)
returns table (id bigint, status_code int, content text, error_msg text, created timestamptz)
language sql
security definer
set search_path = public, extensions
stable
as $$
  select id, status_code, left(content, 500), error_msg, created
  from net._http_response
  order by id desc
  limit p_limit;
$$;

revoke execute on function inspect_net_responses(int) from public, anon, authenticated;
grant execute on function inspect_net_responses(int) to service_role;
