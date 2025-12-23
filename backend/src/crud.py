from sqlalchemy.orm import Session
from sqlalchemy import text
from . import models, schemas


def row_to_dict(row):
    """Преобразует SQLAlchemy Row в словарь"""
    if hasattr(row, '_asdict'):
        return row._asdict()
    elif hasattr(row, '_fields'):
        return {field: getattr(row, field) for field in row._fields}
    else:
        return dict(row)


def get_pois(db: Session, skip: int = 0, limit: int = 100):
    # Получаем POI с координатами
    result = db.execute(text("""
        SELECT id, name, description, category, address,
               created_at, updated_at,
               ST_X(geom) as longitude, ST_Y(geom) as latitude
        FROM points_of_interest
        ORDER BY id
        LIMIT :limit OFFSET :skip
    """), {"limit": limit, "skip": skip})

    pois = []
    for row in result:
        poi_dict = row_to_dict(row)
        # Преобразуем Decimal в float если нужно
        if 'latitude' in poi_dict:
            poi_dict['latitude'] = float(poi_dict['latitude'])
        if 'longitude' in poi_dict:
            poi_dict['longitude'] = float(poi_dict['longitude'])
        pois.append(poi_dict)
    return pois


def get_poi(db: Session, poi_id: int):
    result = db.execute(text("""
        SELECT id, name, description, category, address,
               created_at, updated_at,
               ST_X(geom) as longitude, ST_Y(geom) as latitude
        FROM points_of_interest
        WHERE id = :id
    """), {"id": poi_id})

    row = result.first()
    if row:
        poi_dict = row_to_dict(row)
        # Преобразуем Decimal в float если нужно
        if 'latitude' in poi_dict:
            poi_dict['latitude'] = float(poi_dict['latitude'])
        if 'longitude' in poi_dict:
            poi_dict['longitude'] = float(poi_dict['longitude'])
        return poi_dict
    return None


def create_poi(db: Session, poi: schemas.PointOfInterestCreate):
    # Создаем геометрию через SQL
    result = db.execute(text("""
        INSERT INTO points_of_interest (name, description, category, address, geom)
        VALUES (:name, :description, :category, :address,
                ST_SetSRID(ST_MakePoint(:longitude, :latitude), 4326))
        RETURNING id
    """), {
        "name": poi.name,
        "description": poi.description,
        "category": poi.category,
        "address": poi.address,
        "longitude": poi.longitude,
        "latitude": poi.latitude
    })

    new_id = result.scalar()
    db.commit()

    # Получаем созданную запись
    return get_poi(db, new_id)


def update_poi(db: Session, poi_id: int, poi: schemas.PointOfInterestCreate):
    # Обновляем через SQL
    result = db.execute(text("""
        UPDATE points_of_interest
        SET name = :name,
            description = :description,
            category = :category,
            address = :address,
            geom = ST_SetSRID(ST_MakePoint(:longitude, :latitude), 4326),
            updated_at = CURRENT_TIMESTAMP
        WHERE id = :id
        RETURNING id
    """), {
        "id": poi_id,
        "name": poi.name,
        "description": poi.description,
        "category": poi.category,
        "address": poi.address,
        "longitude": poi.longitude,
        "latitude": poi.latitude
    })

    if result.rowcount == 0:
        return None

    db.commit()

    # Получаем обновленную запись
    return get_poi(db, poi_id)


def delete_poi(db: Session, poi_id: int):
    result = db.execute(
        text("DELETE FROM points_of_interest WHERE id = :id"),
        {"id": poi_id}
    )
    db.commit()
    return result.rowcount > 0


def get_pois_nearby(db: Session, lat: float, lng: float, distance: float = 1000):
    # Поиск точек в радиусе distance метров
    query = text("""
        SELECT id, name, description, category, address,
               ST_X(geom) as longitude, ST_Y(geom) as latitude,
               ST_Distance(geom::geography, 
                          ST_SetSRID(ST_MakePoint(:lng, :lat), 4326)::geography) as distance_m
        FROM points_of_interest
        WHERE ST_DWithin(geom::geography, 
                        ST_SetSRID(ST_MakePoint(:lng, :lat), 4326)::geography, 
                        :distance)
        ORDER BY distance_m
    """)

    result = db.execute(query, {
        "lat": lat,
        "lng": lng,
        "distance": distance
    })

    pois = []
    for row in result:
        poi_dict = row_to_dict(row)
        # Преобразуем Decimal в float если нужно
        if 'latitude' in poi_dict:
            poi_dict['latitude'] = float(poi_dict['latitude'])
        if 'longitude' in poi_dict:
            poi_dict['longitude'] = float(poi_dict['longitude'])
        if 'distance_m' in poi_dict:
            poi_dict['distance_m'] = float(poi_dict['distance_m'])
        pois.append(poi_dict)
    return pois


def get_pois_by_category(db: Session, category: str):
    result = db.execute(text("""
        SELECT id, name, description, category, address,
               ST_X(geom) as longitude, ST_Y(geom) as latitude,
               created_at, updated_at
        FROM points_of_interest
        WHERE category = :category
        ORDER BY name
    """), {"category": category})

    pois = []
    for row in result:
        poi_dict = row_to_dict(row)
        # Преобразуем Decimal в float если нужно
        if 'latitude' in poi_dict:
            poi_dict['latitude'] = float(poi_dict['latitude'])
        if 'longitude' in poi_dict:
            poi_dict['longitude'] = float(poi_dict['longitude'])
        pois.append(poi_dict)
    return pois
