-- Включаем расширения
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS postgis_topology;

-- Таблица для точек интереса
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

-- Создаем пространственный индекс
CREATE INDEX idx_points_of_interest_geom ON points_of_interest USING GIST(geom);

-- Функция для автоматического обновления updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Триггер для обновления времени
CREATE TRIGGER update_points_of_interest_updated_at
    BEFORE UPDATE ON points_of_interest
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Вставляем тестовые данные
INSERT INTO points_of_interest (name, description, category, address, geom) VALUES
    ('Главная площадь', 'Центральная площадь города', 'Площадь', 'Центр города',
     ST_SetSRID(ST_MakePoint(37.6175, 55.7558), 4326)),
    ('Исторический музей', 'Музей истории города', 'Музей', 'ул. Историческая, 1',
     ST_SetSRID(ST_MakePoint(37.6185, 55.7568), 4326)),
    ('Центральный парк', 'Парк для отдыха и прогулок', 'Парк', 'ул. Парковая, 15',
     ST_SetSRID(ST_MakePoint(37.6195, 55.7578), 4326)),
    ('Кафе "Уют"', 'Кофейня с домашней выпечкой', 'Кафе', 'ул. Кофейная, 3',
     ST_SetSRID(ST_MakePoint(37.6165, 55.7548), 4326));
