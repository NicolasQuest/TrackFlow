"""Tests unitarios de las tasks que calculan los KPIs semanales por almacén y cliente.

Usan eventos en memoria: no necesitan base de datos ni servidor de Prefect.
"""

from datetime import date

import pandas as pd
import pytest

from data.process.weekly_performance import (
    calculate_discrepancy_rate_weekly_performance,
    clean_events_weekly_performance,
    count_kpis_weekly_performance,
)

raw_events = pd.DataFrame([
    # correcto
    {"id": "e1", "event_type": "inbound_order_created", "timestamp": "2026-12-22T10:00:00Z",
     "tags": {"warehouse": "los_angeles", "client_id": 1, "quantity": 300}},
    # el mismo evento, repetido
    {"id": "e1", "event_type": "inbound_order_created", "timestamp": "2026-12-22T10:00:00Z",
     "tags": {"warehouse": "los_angeles", "client_id": 1, "quantity": 300}},
    # correcto, el domingo a última hora
    {"id": "e2", "event_type": "outbound_order_created", "timestamp": "2026-12-27T23:59:00Z",
     "tags": {"warehouse": "zaragoza", "client_id": 2, "quantity": 5}},
    # cliente vacío
    {"id": "e3", "event_type": "outbound_order_created", "timestamp": "2026-12-23T09:00:00Z",
     "tags": {"warehouse": "zaragoza", "client_id": None}},
    # cliente que no es un número
    {"id": "e4", "event_type": "inbound_order_created", "timestamp": "2026-12-23T09:00:00Z",
     "tags": {"warehouse": "zaragoza", "client_id": "abc", "quantity": 10}},
    # sin almacén
    {"id": "e5", "event_type": "stock_threshold_triggered", "timestamp": "2026-12-23T09:00:00Z",
     "tags": {"client_id": 1}},
])

MONDAY = date(2026, 12, 21)

clean_events = pd.DataFrame(
    [
        ("inbound_order_created", 300, "zaragoza", 1, MONDAY),
        ("inbound_order_created", 20, "zaragoza", 1, MONDAY),
        ("outbound_order_created", 5, "zaragoza", 1, MONDAY),
        ("outbound_order_created", 5, "zaragoza", 1, MONDAY),
        ("outbound_order_created", 5, "zaragoza", 1, MONDAY),
        ("stock_threshold_triggered", None, "zaragoza", 1, MONDAY),
        ("inventory_discrepancy_detected", None, "zaragoza", 1, MONDAY),
        ("inventory_discrepancy_detected", None, "zaragoza", 1, MONDAY),
    ],
    columns=["event_type", "quantity", "warehouse", "client_id", "week_start"],
)

def test_clean_removes_duplicated_events():
    clean = clean_events_weekly_performance.fn(raw_events)
    assert clean["id"].tolist().count("e1") == 1

def test_clean_discards_events_without_client():
    clean = clean_events_weekly_performance.fn(raw_events)
    assert "e3" not in clean["id"].tolist()

def test_clean_discards_non_numeric_client():
    clean = clean_events_weekly_performance.fn(raw_events)
    assert "e4" not in clean["id"].tolist()

def test_clean_discards_events_without_warehouse():
    clean = clean_events_weekly_performance.fn(raw_events)
    assert "e5" not in clean["id"].tolist()

def test_clean_keeps_client_id_as_integer():
    clean = clean_events_weekly_performance.fn(raw_events)
    assert clean["client_id"].dtype == "int64"

def test_clean_assigns_sunday_to_its_monday():
    clean = clean_events_weekly_performance.fn(raw_events)
    assert clean[clean["id"] == "e2"]["week_start"].tolist() == [date(2026, 12, 21)]

def test_discrepancy_rate_divides_by_outbound_orders():
    kpis = pd.DataFrame([{"outbound_orders_count": 3, "discrepancy_events_count": 2}])
    result = calculate_discrepancy_rate_weekly_performance.fn(kpis)
    assert result['discrepancy_rate'].iloc[0] == pytest.approx(2/3)

def test_discrepancy_rate_is_zero_without_orders():
    kpis = pd.DataFrame([{"outbound_orders_count": 0, "discrepancy_events_count": 1}])
    result = calculate_discrepancy_rate_weekly_performance.fn(kpis)
    assert result['discrepancy_rate'].iloc[0] == 0

def test_count_groups_events_into_weekly_kpis():
    group = count_kpis_weekly_performance.fn(clean_events)
    assert len(group) == 1
    assert group['inbound_units_count'].iloc[0] == 320
    assert group['outbound_orders_count'].iloc[0] == 3
    assert group['stockout_events_count'].iloc[0] == 1
    assert group['discrepancy_events_count'].iloc[0] == 2