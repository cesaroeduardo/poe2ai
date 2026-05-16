create table if not exists public.api_rate_limits (
  key text primary key,
  count integer not null default 0,
  reset_at timestamptz not null,
  updated_at timestamptz not null default now()
);

create index if not exists api_rate_limits_reset_at_idx on public.api_rate_limits(reset_at);

create or replace function public.consume_rate_limit(
  p_key text,
  p_limit integer,
  p_window_seconds integer
)
returns table(ok boolean, remaining integer, reset_at timestamptz)
language plpgsql
security definer
set search_path = public
as $$
declare
  current_record public.api_rate_limits%rowtype;
  next_reset timestamptz := now() + make_interval(secs => p_window_seconds);
begin
  perform pg_advisory_xact_lock(hashtext(p_key));

  select *
  into current_record
  from public.api_rate_limits
  where key = p_key
  for update;

  if not found or current_record.reset_at <= now() then
    insert into public.api_rate_limits(key, count, reset_at, updated_at)
    values (p_key, 1, next_reset, now())
    on conflict (key) do update
      set count = 1,
          reset_at = excluded.reset_at,
          updated_at = now();

    ok := true;
    remaining := greatest(p_limit - 1, 0);
    reset_at := next_reset;
    return next;
    return;
  end if;

  if current_record.count >= p_limit then
    ok := false;
    remaining := 0;
    reset_at := current_record.reset_at;
    return next;
    return;
  end if;

  update public.api_rate_limits
  set count = count + 1,
      updated_at = now()
  where key = p_key
  returning public.api_rate_limits.reset_at
  into reset_at;

  ok := true;
  remaining := greatest(p_limit - current_record.count - 1, 0);
  return next;
end;
$$;

alter table public.api_rate_limits enable row level security;

comment on table public.api_rate_limits is
  'Server-side rate-limit buckets for Vercel/serverless deployments. Direct authenticated-client policies are intentionally omitted; API routes use the service role.';
