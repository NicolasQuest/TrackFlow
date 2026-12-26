-- Tabla de telemetría en Supabase (ejecutar una vez en SQL Editor).
-- Solo escritura: la aplicación no actualiza ni borra filas.
create table if not exists public.telemetry_events (
  id          uuid primary key default gen_random_uuid(),  -- eventId del envelope
  "timestamp" timestamptz not null,
  event_type  text not null,
  service     text not null,
  session_id  text not null,
  request_id  text not null,
  user_id     integer,
  tags        jsonb not null default '{}'::jsonb           -- properties (solo allowlist)
);

create index if not exists idx_telemetry_events_timestamp
  on public.telemetry_events ("timestamp");
create index if not exists idx_telemetry_events_event_type
  on public.telemetry_events (event_type);
create index if not exists idx_telemetry_events_tags
  on public.telemetry_events using gin (tags);

-- Sin policies: la clave pública no accede; el backend entra como `postgres`.
alter table public.telemetry_events enable row level security;
