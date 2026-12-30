-- Tablas del pipeline de desempeño de negocio (ejecutar una vez en el SQL Editor de Supabase).
create schema if not exists reporting;

-- KPIs: una fila por almacén, cliente y semana (week_start = lunes, UTC).
create table reporting.weekly_warehouse_client_performance (
  id uuid primary key default gen_random_uuid(),
  warehouse text not null,
  client_id text not null,
  week_start date not null,
  inbound_units_count integer not null default 0,
  outbound_orders_count integer not null default 0,
  stockout_events_count integer not null default 0,
  discrepancy_events_count integer not null default 0,
  discrepancy_rate numeric not null default 0,
  computed_at timestamptz not null default now(),
  unique (warehouse, client_id, week_start)
);

-- Log de ejecución: una fila por corrida.
create table reporting.pipeline_runs (
  run_id uuid primary key default gen_random_uuid(),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  status text not null check (status in ('running', 'completed', 'failed')),
  records_processed integer not null default 0,
  events_missing integer,
  error_message text,
  changes jsonb not null default '[]'
);

-- Solo puede haber una corrida en marcha a la vez.
create unique index one_running_pipeline
  on reporting.pipeline_runs (status)
  where status = 'running';

-- Sin policies: la clave pública no accede; el pipeline entra como `postgres`.
alter table reporting.weekly_warehouse_client_performance enable row level security;
alter table reporting.pipeline_runs enable row level security;
