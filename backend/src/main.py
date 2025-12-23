from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from contextlib import asynccontextmanager
from typing import List
import json

from . import models, schemas, crud
from .database import SessionLocal, engine

# Создаем таблицы
models.Base.metadata.create_all(bind=engine)

app = FastAPI(title="Geospatial API", version="1.0.0")

# Настройка CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://frontend:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Dependency для получения сессии БД
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

# Маршруты API
@app.get("/")
async def root():
    return {"message": "Geospatial API is running"}

@app.get("/api/pois", response_model=List[schemas.PointOfInterest])
def get_pois(skip: int = 0, limit: int = 100):
    db = SessionLocal()
    try:
        pois = crud.get_pois(db, skip=skip, limit=limit)
        return pois
    finally:
        db.close()

@app.get("/api/pois/{poi_id}", response_model=schemas.PointOfInterest)
def get_poi(poi_id: int):
    db = SessionLocal()
    try:
        poi = crud.get_poi(db, poi_id)
        if poi is None:
            raise HTTPException(status_code=404, detail="POI not found")
        return poi
    finally:
        db.close()

@app.post("/api/pois", response_model=schemas.PointOfInterest)
def create_poi(poi: schemas.PointOfInterestCreate):
    db = SessionLocal()
    try:
        return crud.create_poi(db, poi)
    finally:
        db.close()

@app.put("/api/pois/{poi_id}", response_model=schemas.PointOfInterest)
def update_poi(poi_id: int, poi: schemas.PointOfInterestCreate):
    db = SessionLocal()
    try:
        updated_poi = crud.update_poi(db, poi_id, poi)
        if updated_poi is None:
            raise HTTPException(status_code=404, detail="POI not found")
        return updated_poi
    finally:
        db.close()

@app.delete("/api/pois/{poi_id}")
def delete_poi(poi_id: int):
    db = SessionLocal()
    try:
        success = crud.delete_poi(db, poi_id)
        if not success:
            raise HTTPException(status_code=404, detail="POI not found")
        return {"message": "POI deleted successfully"}
    finally:
        db.close()

@app.get("/api/pois/nearby")
def get_nearby_pois(lat: float, lng: float, distance: float = 1000):
    db = SessionLocal()
    try:
        pois = crud.get_pois_nearby(db, lat, lng, distance)
        return pois
    finally:
        db.close()

@app.get("/api/pois/category/{category}")
def get_pois_by_category(category: str):
    db = SessionLocal()
    try:
        pois = crud.get_pois_by_category(db, category)
        return pois
    finally:
        db.close()

@app.get("/health")
def health_check():
    return {"status": "healthy"}
