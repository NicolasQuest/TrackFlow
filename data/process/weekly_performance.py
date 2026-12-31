
import pandas as pd
from prefect import task

@task()
def clean_events_weekly_performance(dataframe):
    df = dataframe.drop_duplicates(subset='id')
    tags = df['tags']
    df['warehouse'] = tags.str.get('warehouse')
    df['client_id'] = tags.str.get('client_id')
    df['quantity'] = tags.str.get('quantity')


    df['client_id'] = pd.to_numeric(df['client_id'], errors='coerce')
    df['quantity'] = pd.to_numeric(df['quantity'], errors='coerce')

    df.dropna(subset=['client_id', 'warehouse'], inplace=True)

    df['client_id']  = df['client_id'].astype(int)
    df['timestamp'] = pd.to_datetime(df['timestamp'], utc=True)
    
    weekday = df['timestamp'].dt.weekday
    df['week_start'] = (df['timestamp'] - pd.to_timedelta(weekday, unit="D")).dt.date
    
    return df

@task()
def count_kpis_weekly_performance(dataframe):
    df = dataframe.copy()
    df['inbound_units_count'] = (df['event_type'] == 'inbound_order_created').astype(int) * df['quantity']
    df['outbound_orders_count'] = (df['event_type'] == 'outbound_order_created').astype(int) 
    df['stockout_events_count'] = (df['event_type'] == 'stock_threshold_triggered').astype(int)
    df['discrepancy_events_count'] = (df['event_type'] == 'inventory_discrepancy_detected').astype(int)
    groups = df.groupby(['warehouse', 'client_id', 'week_start'], as_index=False)
    kpis = groups[['inbound_units_count', 'outbound_orders_count', 'stockout_events_count', 'discrepancy_events_count']]
    result = kpis.sum()
    result['client_id'] = result['client_id'].astype(str)

    return result

@task()
def calculate_discrepancy_rate_weekly_performance(dataframe):
    result = dataframe.copy()
    result['discrepancy_rate'] = (result['discrepancy_events_count'] / result['outbound_orders_count'].replace(0, float("nan"))).fillna(0)

    return result