"""Guarda en Prefect las dos conexiones que usa el pipeline.

Se ejecuta una vez, y de nuevo solo si cambia alguna conexión.
"""

import os

from prefect.blocks.system import Secret

if __name__ == '__main__':
    Secret(value=os.environ['SUPABASE_DB_URL']).save('trackflow-supabase-db', overwrite=True)
    Secret(value=os.environ['DATABASE_URL']).save('trackflow-orders-db', overwrite=True)
    print('Blocks guardados')
