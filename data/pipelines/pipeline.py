from datetime import date, datetime, timezone, timedelta
from functools import lru_cache
import hashlib
from uuid import UUID
import pandas as pd
from prefect import task, flow
from prefect.blocks.system import Secret
from models import TelemetryEventRow, WeeklyPerformanceRow, PipelineRunRow, InboundOrder, OutboundOrder, InventoryCount
from sqlalchemy import create_engine, select, update, func
from sqlalchemy.dialects.postgresql import insert
from data.process.weekly_performance import clean_events_weekly_performance, count_kpis_weekly_performance, calculate_discrepancy_rate_weekly_performance 

# Lee la conexión del block la primera vez que se usa, no al importar: así la API arranca
# aunque falte el block. lru_cache reutiliza el mismo engine en las siguientes llamadas.
@lru_cache
def get_engine(block_name):
    return create_engine(Secret.load(block_name).get(), pool_pre_ping=True)

EVENT_TYPES = [
    'inbound_order_created',
    'outbound_order_created',
    'stock_threshold_triggered',
    'inventory_discrepancy_detected'
]

def events_cache_key(context, parameters: dict):
    df = parameters['inventory_events']
    ids = df['id'].astype(str)
    text = ",".join(sorted(ids))
    return hashlib.sha256(text.encode()).hexdigest()


# 3 reintentos: dan margen a Supabase para recuperarse de un corte de red, que suele durar
# segundos. Si sigue caída tras 30 s, es un fallo real y conviene que la corrida falle.
@task(retries=3, retry_delay_seconds=10)
def extract_inventory_events(start: datetime, end: datetime) -> pd.DataFrame:
    query = select(TelemetryEventRow.id,
                TelemetryEventRow.timestamp, 
                TelemetryEventRow.event_type, 
                TelemetryEventRow.tags).where(
                    TelemetryEventRow.event_type.in_(EVENT_TYPES),
                    TelemetryEventRow.timestamp >= start,
                    TelemetryEventRow.timestamp < end,
                )
    with get_engine('trackflow-supabase-db').connect() as conn:
        return pd.read_sql(query, conn)

# La clave de caché son los id de los eventos: con los mismos eventos se reutiliza el resultado
# y no se repite el cálculo; si llega uno nuevo, cambia la clave y se recalcula. Vale 1 hora.
@task(cache_key_fn=events_cache_key, cache_expiration=timedelta(hours=1))
def transform_weekly_performance(inventory_events):
    clean = clean_events_weekly_performance(inventory_events)
    count = count_kpis_weekly_performance(clean)
    calculate =calculate_discrepancy_rate_weekly_performance(count)
    return calculate


# 3 reintentos: repetir la carga es seguro porque el upsert reemplaza, no duplica. Se espera
# más que al leer (20 s) para dar tiempo a la base a deshacer la transacción fallida.
@task(retries=3, retry_delay_seconds=20)
def load_weekly_performance(transformed_events, run_id):

    if transformed_events.empty:
        return

    df = transformed_events.copy()
    df['computed_at'] = datetime.now(timezone.utc)
    rows = df.to_dict(orient='records')

    statement = (
        insert(WeeklyPerformanceRow)
        .values(rows)
    )

    statement = (
        statement.on_conflict_do_update(
            index_elements=['warehouse', 'client_id', 'week_start'],
            set_= {
                'computed_at':statement.excluded.computed_at,
                'discrepancy_rate':statement.excluded.discrepancy_rate,
                'discrepancy_events_count':statement.excluded.discrepancy_events_count,
                'stockout_events_count':statement.excluded.stockout_events_count,
                'outbound_orders_count':statement.excluded.outbound_orders_count,
                'inbound_units_count':statement.excluded.inbound_units_count
            }
        )
    )
    with get_engine('trackflow-supabase-db').begin() as conn:
        old_rows = conn.execute(select(WeeklyPerformanceRow)).mappings().all()
        changes = find_changes(old_rows, rows)
        conn.execute(statement)
        conn.execute(
            update(PipelineRunRow)
            .where(PipelineRunRow.run_id == run_id)
            .values(changes=changes)
        )

def get_period(week_start = None):
    today = datetime.now(timezone.utc)
    weekday = today.weekday()
    current_monday = (today - timedelta(days=weekday)).replace(hour=0, minute=0, second=0, microsecond=0)

    if week_start is None:
        end = current_monday
        start = end - timedelta(days=14)
    else: 
        monday = week_start - timedelta(days=week_start.weekday())
        start = datetime(monday.year, monday.month, monday.day, tzinfo=timezone.utc)
        end = start + timedelta(days=7)
        if end > current_monday:
            raise ValueError("Esa semana todavía no ha terminado")
    return start, end

def start_run():
    TTL = timedelta(minutes=15)
    expire_statement = (
        update(PipelineRunRow).where(PipelineRunRow.status == "running", (PipelineRunRow.started_at <= datetime.now(timezone.utc) - TTL))
        .values(status="failed", finished_at= datetime.now(timezone.utc), error_message="Run captado como fallo, por tiempo de ejecucción mayor a 15'")
    )

    statement = (
        insert(PipelineRunRow)
        .values(status="running", started_at= datetime.now(timezone.utc))
        .returning(PipelineRunRow.run_id)
    )

    with get_engine('trackflow-supabase-db').begin() as conn:
        conn.execute(expire_statement)
        result = conn.execute(statement).scalar_one()
    return result

def finish_run(run_id, status, records_processed, error_message = None, events_missing = None):
    statement = update(PipelineRunRow).where(PipelineRunRow.run_id == run_id).values(
        status=status,
        records_processed=records_processed,
        error_message=error_message,
        finished_at= datetime.now(timezone.utc),
        events_missing = events_missing
    )

    with get_engine('trackflow-supabase-db').begin() as conn:
        conn.execute(statement)

# 3 reintentos por si falla la conexión al Postgres local. Es un paso opcional: si aun así
# falla, el flow continúa y events_missing queda vacío.
@task(retries=3, retry_delay_seconds=10)
def count_missing_events(start, end, events):
    start_date = start.replace(tzinfo=None)
    end_date = end.replace(tzinfo=None)

    inbound_order_created = select(func.count()).select_from(InboundOrder).where(
        InboundOrder.created_at >= start_date, 
        InboundOrder.created_at < end_date
    )
    outbound_orders_created = select(func.count()).select_from(OutboundOrder).where(
        OutboundOrder.created_at >= start_date, 
        OutboundOrder.created_at < end_date
    )
    inventory_discrepancy_detected = select(func.count()).select_from(InventoryCount).where(
        InventoryCount.created_at >= start_date, 
        InventoryCount.created_at < end_date, 
        InventoryCount.counted_quantity != InventoryCount.expected_quantity
    )

    with get_engine('trackflow-orders-db').connect() as conn:
        inbound = conn.execute(inbound_order_created).scalar_one()
        outbound = conn.execute(outbound_orders_created).scalar_one()
        discrepancy = conn.execute(inventory_discrepancy_detected).scalar_one()

    count = (events['event_type'] != 'stock_threshold_triggered').sum()
    total = (inbound + outbound + discrepancy) - count
    return int(total)

@flow(name="extract_inventory_events_flow")
def extract_inventory_events_flow(start, end): 
    return extract_inventory_events(start,end)

@flow(name="transform_weekly_performance_flow")
def transform_weekly_performance_flow(raw): 
    return transform_weekly_performance(raw)

@flow(name="load_weekly_performance_flow")
def load_weekly_performance_flow(transformed_events, run_id): 
    return load_weekly_performance(transformed_events, run_id)

@flow(name="count_missing_events_flow")
def count_missing_events_flow(start, end, events): 
    return count_missing_events(start, end, events)



@flow(name='weekly_warehouse_client_performance_flow')
def weekly_warehouse_client_performance_flow(week_start: date | None = None, run_id: UUID | None = None):
    start, end = get_period(week_start)

    if run_id is None:
        run_id = start_run()

    records_processed = 0
    try:
        raw = extract_inventory_events_flow(start, end)
        records_processed = len(raw)
        state = count_missing_events_flow(start, end, raw, return_state=True)
        processed = transform_weekly_performance_flow(raw)
        load_weekly_performance_flow(processed, run_id)

        if state.is_completed():
            events_missing = state.result()
        else: 
            events_missing = None

        finish_run(run_id, "completed", records_processed, events_missing=events_missing)
    except Exception as error:
        finish_run(run_id, "failed", records_processed, str(error))
        raise
        

def get_latest_run():
    query = select(PipelineRunRow).order_by(PipelineRunRow.started_at.desc()).limit(1)
    with get_engine('trackflow-supabase-db').connect() as conn:
        return conn.execute(query).mappings().first()

def get_weekly_performance(week_start = None):
    if week_start is None:
        max_week_start = select(func.max(WeeklyPerformanceRow.week_start)).scalar_subquery()
        query = select(WeeklyPerformanceRow).where(WeeklyPerformanceRow.week_start == max_week_start)
    else:  query = select(WeeklyPerformanceRow).where(WeeklyPerformanceRow.week_start == week_start)

    with get_engine('trackflow-supabase-db').connect() as conn:
        rows = conn.execute(query).mappings().all()

    if not rows:
        return None

    return {
        "week_start": rows[0]["week_start"],
        "entries": [
            {
                "warehouse": row["warehouse"],
                "client_id": row["client_id"],
                "inbound_units_count": row["inbound_units_count"],
                "outbound_orders_count": row["outbound_orders_count"],
                "stockout_events_count": row["stockout_events_count"],
                "discrepancy_events_count": row["discrepancy_events_count"],
                "discrepancy_rate": float(row["discrepancy_rate"]),
            }
            for row in rows
        ],
    }

def trigger_manual_run(week_start: date | None = None):
    get_period(week_start)
    return start_run()

def find_changes(old_rows:dict, new_rows:dict):
    old_by_key = {}
    changes = []
    KPI_FIELDS = [
        "inbound_units_count",
        "outbound_orders_count",
        "stockout_events_count",
        "discrepancy_events_count",
        "discrepancy_rate",
    ]
    
    for row in old_rows:
        key = (row['warehouse'], row['client_id'], row['week_start'])
        old_by_key[key] = row

    for row in new_rows:
        key = (row['warehouse'], row['client_id'], row['week_start'])
        old_row = old_by_key.get(key)
        if old_row == None:
            continue
        for field in KPI_FIELDS:
            before = round(float(old_row[field]), 4)
            after = round(float(row[field]), 4)
            if before != after:
                changes.append({
                    'field': field, 
                    'warehouse': row['warehouse'],
                    'client_id': row['client_id'],
                    'week_start': str(row['week_start']),
                    'before': before,
                    'after': after,
                })

    return changes


if __name__ == '__main__':
    weekly_warehouse_client_performance_flow()

    # Pendiente de desplegar:  ejecucción automática los Lun a las 05:00 UTC,
    # Necesita el server de prefect prendido

    # weekly_warehouse_client_performance_flow.serve(name="weekly-monday", cron="0 5 * * 1")