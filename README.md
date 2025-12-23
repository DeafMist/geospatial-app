# Геопространственное веб-приложение

---

## Описание проекта

Полнофункциональное веб-приложение для управления геопространственными данными с использованием PostgreSQL/PostGIS, FastAPI и React. Приложение позволяет создавать, просматривать, обновлять и удалять точки интереса на интерактивной карте.

---

## Функциональность

- Интерактивная карта с использованием OpenStreetMap и Leaflet
- Полный CRUD для точек интереса (POI - Points of Interest)
- Пространственные запросы к PostGIS БД
- Категоризация точек интереса
- Автоматическая генерация тестовых данных
- Визуализация геоданных на карте
- Поиск точек в радиусе заданного расстояния
- Мультиплатформенный доступ через веб-интерфейс

---

## Технологический стек

### Backend

- Python 3.11 - основной язык программирования
- FastAPI - современный веб-фреймворк
- SQLAlchemy - ORM для работы с базой данных
- PostgreSQL + PostGIS - геопространственная БД
- Pydantic - валидация данных
- Uvicorn - ASGI сервер

### Frontend

- React 18 - библиотека для построения UI
- React Leaflet - компоненты для карт
- Bootstrap 5 - CSS фреймворк
- Axios - HTTP клиент
- Leaflet - библиотека для интерактивных карт

### Инфраструктура

- Docker - контейнеризация
- Docker Compose - оркестрация контейнеров
- Nginx - веб-сервер и прокси

---

## Быстрый старт

### Предварительные требования

- Docker и Docker Compose должны быть установлены
- Git для клонирования репозитория

### Установка и запуск

1. Клонируйте проект:

    ```bash
    git clone <repository-url>
    cd geospatial-app
    ```
2. Создайте файл .env в корне проекта со следующим содержанием
    ```dotenv
    DATABASE_URL=postgresql://geoportal:geopassword@postgis:5432/geodb
    REACT_APP_API_URL=http://localhost:8000/api
    ```
3. Запустите приложение:
    ```bash
    docker-compose up --build
    ```
4. Приложение будет доступно по адресам:
- Фронтенд: http://localhost:3000
- Бэкенд API: http://localhost:8000
- Документация API: http://localhost:8000/docs

### Остановка приложения

```bash
docker-compose down
```

### Остановка с удалением данных

```bash
docker-compose down -v
```

---

## База данных

При первом запуске автоматически создаются:
- База данных geodb
- Таблица points_of_interest с PostGIS расширением
- Пространственный индекс для ускорения запросов
- Тестовые данные (4 точки интереса в Москве)

### SQL схема

```sql
CREATE TABLE points_of_interest (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    category VARCHAR(100),
    address VARCHAR(500),
    geom GEOMETRY(Point, 4326) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### Пространственные запросы PostGIS

Приложение использует следующие PostGIS функции:

1. Создание точки
    ```sql
    ST_SetSRID(ST_MakePoint(longitude, latitude), 4326)
    ```
2. Извлечение координат
    ```sql
    ST_X(geom) as longitude, ST_Y(geom) as latitude
    ```
3. Поиск в радиусе
    ```sql
    ST_DWithin(geom::geography, 
               ST_SetSRID(ST_MakePoint(:lng, :lat), 4326)::geography, 
           :distance)
    ```

4. Расчет расстояния
    ```sql
    ST_Distance(geom::geography, 
                ST_SetSRID(ST_MakePoint(:lng, :lat), 4326)::geography)
    ```

---

## API Endpoints

### Точки интереса (POI)

| Метод | Endpoint      |Описание|
|-------|---------------|--------|
| GET   | /api/pois     |Получить все точки интереса|
| GET   | /api/pois/{id} |Получить точку по ID|
| POST  | /api/pois     |Создать новую точку|
| PUT   |/api/pois/{id} |Обновить точку |
|DELETE|/api/pois/{id}|Удалить точку|
|GET|/api/pois/nearby?lat=X&lng=Y&distance=Z|Поиск точек в радиусе|
|GET|/api/pois/category/{category}|Фильтр по категории|

### Вспомогательные endpoints

| Метод | Endpoint        |Описание|
|-------|-----------------|--------|
| GET   | /health         |Проверка здоровья системы|
| GET   | /api/test-data  |Создание тестовых данных|
| GET   | /api/debug/pois | Отладочная информация |

### Примеры запросов API

#### Создание точки интереса

```bash
curl -X POST "http://localhost:8000/api/pois" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Новая точка",
    "description": "Описание точки",
    "category": "Музей",
    "address": "ул. Примерная, 1",
    "latitude": 55.7558,
    "longitude": 37.6175
  }'
```

#### Поиск точек в радиусе 500 метров

```bash
curl "http://localhost:8000/api/pois/nearby?lat=55.7558&lng=37.6175&distance=500"
```

#### Получение всех точек

```bash
curl "http://localhost:8000/api/pois"
```

---

## Безопасность

### Текущие настройки

- Разработческий режим: CORS разрешен для всех источников (*)
- База данных: Пароль хранится в переменных окружения
- API: Нет аутентификации (только для демонстрации)

### Рекомендации для продакшена

- Добавить аутентификацию/авторизацию
- Настроить HTTPS
- Использовать переменные окружения для секретов
- Ограничить CORS разрешенными доменами
- Настроить брандмауэр для БД

---

## Лицензия
Этот проект распространяется под лицензией MIT. Смотрите файл LICENSE для подробностей.
