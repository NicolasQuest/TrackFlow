"""Consulta y disparo del pipeline de desempeño por almacén y cliente.

Solo recibe la petición y responde: la lógica está en `data/pipelines/pipeline.py`.
"""

from datetime import date
from data.pipelines.pipeline import get_latest_run, get_weekly_performance, weekly_warehouse_client_performance_flow, trigger_manual_run
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from sqlalchemy.exc import IntegrityError

from auth import get_current_user

# Todas las rutas de este módulo piden login.
router = APIRouter(
    prefix="/reporting",
    tags=["reporting"],
    dependencies=[Depends(get_current_user)],
)

@router.get('/pipeline-runs/latest')
def latest_run():
    result = get_latest_run()
    if result is None:
        raise HTTPException(status_code=404, detail="Todavía no hay ningúna pipeline corrida")
    else: return result

@router.get('/weekly-warehouse-client-performance')
def weekly_performance(week_start: date | None = None):
    result = get_weekly_performance(week_start)
    if not result:
        raise HTTPException(status_code=404, detail="No hay datos para esa semana")
    else: return result

@router.post('/pipeline-runs', status_code=202)
def manual_run(background_tasks: BackgroundTasks, week_start: date | None = None):
    try:
        run_id = trigger_manual_run(week_start)
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error))
    except IntegrityError:
        raise HTTPException(status_code=409, detail="Ya hay una corrida en marcha")
    
    background_tasks.add_task(weekly_warehouse_client_performance_flow, week_start, run_id)
    return {"run_id": run_id}