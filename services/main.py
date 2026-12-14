from fastapi import FastAPI
from db import Base, engine
import models

app = FastAPI()
Base.metadata.create_all(bind=engine)

@app.get("/health")
async def health_check():
    return {"status": "ok"}