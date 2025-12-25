import aiohttp
import asyncio
from typing import Dict
import logging
from sqlalchemy import text

logger = logging.getLogger(__name__)


class RoutingService:
    """
    Сервис маршрутизации для автомобилей через публичный OSRM сервер
    """

    def __init__(self):
        self.public_osrm_url = "https://router.project-osrm.org"
        self.timeout = 10  # секунд

    async def calculate_route(
            self,
            start_lat: float,
            start_lng: float,
            end_lat: float,
            end_lng: float
    ) -> Dict:
        """
        Рассчитать маршрут на машине через публичный OSRM сервер
        """
        try:
            return await self._calculate_with_public_osrm(
                start_lat, start_lng, end_lat, end_lng
            )
        except Exception as e:
            logger.error(f"Error calculating route with OSRM: {e}")
            raise Exception(f"Не удалось построить маршрут: {str(e)}")

    async def _calculate_with_public_osrm(
            self,
            start_lat: float,
            start_lng: float,
            end_lat: float,
            end_lng: float
    ) -> Dict:
        """
        Запрос к публичному OSRM серверу
        """
        # Формируем URL для запроса маршрута
        url = f"{self.public_osrm_url}/route/v1/driving/{start_lng},{start_lat};{end_lng},{end_lat}"

        params = {
            "overview": "full",
            "geometries": "geojson",
            "steps": "false"
        }

        try:
            async with aiohttp.ClientSession() as session:
                async with session.get(url, params=params, timeout=self.timeout) as response:
                    if response.status == 200:
                        data = await response.json()

                        if data.get("code") == "Ok" and data.get("routes"):
                            route = data["routes"][0]
                            waypoints = data.get("waypoints", [])

                            return {
                                "status": "success",
                                "distance": route["distance"],  # в метрах
                                "duration": route["duration"],  # в секундах
                                "geometry": route["geometry"],
                                "waypoints": waypoints,
                                "profile": "driving"
                            }
                        else:
                            error_msg = data.get("message", "Неизвестная ошибка OSRM")
                            raise Exception(f"OSRM ошибка: {error_msg}")
                    else:
                        raise Exception(f"Ошибка HTTP: {response.status}")

        except asyncio.TimeoutError:
            logger.error("Таймаут при запросе к OSRM")
            raise Exception("Таймаут при подключении к серверу маршрутизации")
        except Exception as e:
            logger.error(f"Ошибка при запросе к OSRM: {e}")
            raise

    async def calculate_route_between_pois(
            self,
            start_poi_id: int,
            end_poi_id: int,
            db
    ) -> Dict:
        """
        Рассчитать маршрут между двумя POI
        """
        # Получаем информацию о POI из базы данных
        query = text("""
            SELECT id, name, category, address, 
                   ST_X(geom) as lng, ST_Y(geom) as lat 
            FROM points_of_interest 
            WHERE id IN (:id1, :id2)
        """)

        result = db.execute(query, {"id1": start_poi_id, "id2": end_poi_id}).fetchall()

        if len(result) != 2:
            return {"status": "error", "message": "Точки интереса не найдены"}

        # Находим начальную и конечную точки
        start_poi = None
        end_poi = None

        for poi in result:
            if poi.id == start_poi_id:
                start_poi = poi
            elif poi.id == end_poi_id:
                end_poi = poi

        if not start_poi or not end_poi:
            return {"status": "error", "message": "Точки интереса не найдены"}

        # Рассчитываем маршрут между точками
        route = await self.calculate_route(
            start_poi.lat, start_poi.lng,
            end_poi.lat, end_poi.lng
        )

        # Добавляем информацию о POI в результат
        route["start_poi"] = {
            "id": start_poi.id,
            "name": start_poi.name,
            "category": start_poi.category,
            "address": start_poi.address
        }

        route["end_poi"] = {
            "id": end_poi.id,
            "name": end_poi.name,
            "category": end_poi.category,
            "address": end_poi.address
        }

        route["start_poi_id"] = start_poi_id
        route["end_poi_id"] = end_poi_id

        return route


# Создаем экземпляр сервиса
routing_service = RoutingService()
