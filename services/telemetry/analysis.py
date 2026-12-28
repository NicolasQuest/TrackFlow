from datetime import datetime
import pandas as pd
from sqlalchemy import select
from db import telemetry_engine
from models import TelemetryEventRow

ERROR_EVENTS = {
    "login_failed",
    "order_rejected",
    "direct_stock_edit_rejected",
    "frontend_error_captured",
}

def load_events(query) -> pd.DataFrame:
    """Ejecuta una consulta en Supabase y devuelve el resultado como DataFrame."""
    with telemetry_engine.connect() as conn:
        return pd.read_sql(query, conn)


def events_per_day(start_date: datetime, end_date: datetime) -> list[dict]:
    """Cuenta los eventos de cada día dentro del periodo."""
    query = select(TelemetryEventRow.timestamp).where(
        TelemetryEventRow.timestamp >= start_date,
        TelemetryEventRow.timestamp < end_date,
    )
    df = load_events(query)

    if df.empty:
        return []

    df['timestamp'] = pd.to_datetime(df['timestamp'], utc=True)
    df['date'] = df['timestamp'].dt.date.astype(str)

    result = df.groupby('date').size().reset_index(name='count')
    return result.to_dict(orient='records')

def error_rate_by_type(start_date: datetime, end_date: datetime) -> list[dict]:
    """Calcula por día y tipo la proporción de errores sobre el total de eventos."""
    query = select(TelemetryEventRow.timestamp, TelemetryEventRow.event_type).where(
        TelemetryEventRow.timestamp >= start_date,
        TelemetryEventRow.timestamp < end_date,
    )

    df = load_events(query)

    if df.empty:
        return []

    df['timestamp'] = pd.to_datetime(df['timestamp'], utc=True)
    df['date'] = df['timestamp'].dt.date.astype(str)
    errors = (
        df[df['event_type'].isin(ERROR_EVENTS)]
        .groupby(['date', 'event_type'])
        .size()
        .reset_index(name='errors')
    )

    total = df.groupby('date').size()
    errors['total'] = errors['date'].map(total)
    errors['error_rate'] = (errors['errors'] / errors['total']).round(4)
    return errors.to_dict(orient='records')

def auth_failure_rate(start_date: datetime, end_date: datetime) -> list[dict]:
    """Calcula por día la proporción de inicios de sesión fallidos."""
    query = select(TelemetryEventRow.timestamp, TelemetryEventRow.event_type).where(
            TelemetryEventRow.timestamp >= start_date,
            TelemetryEventRow.timestamp < end_date,
            TelemetryEventRow.event_type.in_(["login_failed", "login_succeeded",])
        )

    df = load_events(query)
    
    if df.empty:
        return []

    df['timestamp'] = pd.to_datetime(df['timestamp'], utc=True)
    df['date'] = df['timestamp'].dt.date.astype(str)

    df['failed'] = df['event_type']== 'login_failed'

    result = df.groupby('date').agg(
        failed=('failed','sum'),
        attempts=('failed','size'),
    ).reset_index()

    result['failure_rate'] = (result['failed'] / result['attempts']).round(4)
    return result.to_dict(orient='records')

def page_load_by_metric(start_date: datetime, end_date: datetime) -> list[dict]:
    """Media diaria de cada métrica de carga de página."""
    query = select(TelemetryEventRow.timestamp, TelemetryEventRow.tags).where(
        TelemetryEventRow.timestamp >= start_date,
        TelemetryEventRow.timestamp < end_date,
        TelemetryEventRow.event_type == "page_load_recorded",
    )
    df = load_events(query)

    if df.empty:
        return []
    df['timestamp'] = pd.to_datetime(df['timestamp'], utc=True)
    df['date'] = df['timestamp'].dt.date.astype(str)
    df['metric'] = df['tags'].str.get('metric')
    df['value'] = pd.to_numeric(df['tags'].str.get('value'), errors='coerce')
    df = df.dropna(subset=['metric', 'value']) # Saca las limpias vacías que pueda haber como NaN que coerce deja pasar

    result = df.groupby(['date', 'metric']).agg(
        avg_value=('value', 'mean'),
        samples=('value', 'size'),
    ).reset_index()

    result['avg_value'] = result['avg_value'].round(4)
    return result.to_dict(orient='records')