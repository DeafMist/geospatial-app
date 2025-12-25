import React, { useState, useEffect, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMapEvents, useMap } from 'react-leaflet';
import { Button, Modal, Form, Table, Alert, Container, Row, Col, Navbar, Spinner, Card, Badge } from 'react-bootstrap';
import { Icon } from 'leaflet';
import axios from 'axios';
import 'bootstrap/dist/css/bootstrap.min.css';
import 'leaflet/dist/leaflet.css';
import './App.css';

// Фикс для иконок Leaflet
delete Icon.Default.prototype._getIconUrl;
Icon.Default.mergeOptions({
  iconRetinaUrl: require('leaflet/dist/images/marker-icon-2x.png'),
  iconUrl: require('leaflet/dist/images/marker-icon.png'),
  shadowUrl: require('leaflet/dist/images/marker-shadow.png'),
});

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:8000/api';

// Кастомные иконки для маршрутов
const startIcon = new Icon({
  iconUrl: 'data:image/svg+xml;base64,' + btoa(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="green" width="32" height="32">
      <path d="M0 0h24v24H0z" fill="none"/>
      <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/>
    </svg>
  `),
  iconSize: [32, 32],
  iconAnchor: [16, 32],
  popupAnchor: [0, -32]
});

const endIcon = new Icon({
  iconUrl: 'data:image/svg+xml;base64,' + btoa(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="red" width="32" height="32">
      <path d="M0 0h24v24H0z" fill="none"/>
      <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/>
    </svg>
  `),
  iconSize: [32, 32],
  iconAnchor: [16, 32],
  popupAnchor: [0, -32]
});

// Компонент для отслеживания кликов на карте
function MapClickHandler({ onLocationSelect, onRoutePointSelect, isRouteMode }) {
  useMapEvents({
    click(e) {
      if (isRouteMode && onRoutePointSelect) {
        onRoutePointSelect(e.latlng.lat, e.latlng.lng);
      } else if (!isRouteMode && onLocationSelect) {
        onLocationSelect(e.latlng.lat, e.latlng.lng);
      }
    },
  });
  return null;
}

// Компонент для центрирования карты
function MapCenter({ positions }) {
  const map = useMap();

  useEffect(() => {
    if (positions && positions.length > 0) {
      map.fitBounds(positions, { padding: [50, 50] });
    }
  }, [positions, map]);

  return null;
}

// Компонент для информации о маршруте
function RouteInfo({ route, onClear }) {
  if (!route) return null;

  const formatDistance = (meters) => {
    if (meters < 1000) return `${Math.round(meters)} м`;
    return `${(meters / 1000).toFixed(1)} км`;
  };

  const formatDuration = (seconds) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);

    if (hours > 0) {
      return `${hours} ч ${minutes} мин`;
    }
    return `${minutes} мин`;
  };

  return (
    <Card className="route-info-card shadow">
      <Card.Header className="d-flex justify-content-between align-items-center bg-primary text-white">
        <strong>Маршрут на машине</strong>
        <Button variant="light" size="sm" onClick={onClear} className="border">
          ✕
        </Button>
      </Card.Header>
      <Card.Body>
        <div className="d-flex justify-content-between mb-3">
          <div>
            <div className="text-muted small">Расстояние</div>
            <div className="h5 mb-0">{formatDistance(route.distance)}</div>
          </div>
          <div className="text-end">
            <div className="text-muted small">Время</div>
            <div className="h5 mb-0">{formatDuration(route.duration)}</div>
          </div>
        </div>

        {route.start_poi && route.end_poi && (
          <div>
            <div className="d-flex mb-2">
              <div className="me-2">
                <Badge bg="success">A</Badge>
              </div>
              <div>
                <div className="fw-bold">{route.start_poi.name}</div>
                <small className="text-muted">{route.start_poi.category}</small>
              </div>
            </div>
            <div className="d-flex">
              <div className="me-2">
                <Badge bg="danger">B</Badge>
              </div>
              <div>
                <div className="fw-bold">{route.end_poi.name}</div>
                <small className="text-muted">{route.end_poi.category}</small>
              </div>
            </div>
          </div>
        )}
      </Card.Body>
    </Card>
  );
}

function App() {
  const [pois, setPois] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingPoi, setEditingPoi] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    category: '',
    address: '',
    latitude: 55.7558,
    longitude: 37.6175,
  });

  // Состояние для маршрутов
  const [routeMode, setRouteMode] = useState(false);
  const [routePoints, setRoutePoints] = useState([]);
  const [currentRoute, setCurrentRoute] = useState(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [showRouteModal, setShowRouteModal] = useState(null);

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const mapRef = useRef();

  useEffect(() => {
    fetchPois();
  }, []);

  const fetchPois = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${API_URL}/pois`);
      setPois(response.data);
      setError('');
    } catch (err) {
      console.error('Error fetching POIs:', err);
      setError('Ошибка загрузки точек интереса.');
    } finally {
      setLoading(false);
    }
  };

  // Расчет маршрута между двумя точками
  const calculateRoute = async (start, end) => {
    try {
      setRouteLoading(true);
      setError('');

      const response = await axios.get(`${API_URL}/route`, {
        params: {
          start_lat: start.lat,
          start_lng: start.lng,
          end_lat: end.lat,
          end_lng: end.lng
        }
      });

      setCurrentRoute(response.data);
      setSuccess('Маршрут построен');

    } catch (err) {
      console.error('Error calculating route:', err);
      setError('Ошибка построения маршрута: ' + (err.response?.data?.detail || err.message));
    } finally {
      setRouteLoading(false);
    }
  };

  // Обработчик клика на карте
  const handleMapClick = (lat, lng) => {
    if (routeMode) {
      // Режим маршрута: добавляем точку маршрута
      handleRoutePointSelect(lat, lng);
    } else {
      // Обычный режим: добавляем новую POI
      setFormData({
        ...formData,
        latitude: lat,
        longitude: lng,
      });
      setShowModal(true);
      setEditingPoi(null);
    }
  };

  // Добавление точки маршрута
  const handleRoutePointSelect = (lat, lng) => {
    const newPoint = { lat, lng };
    let updatedPoints;

    if (routePoints.length < 2) {
      updatedPoints = [...routePoints, newPoint];
    } else {
      // Если уже есть 2 точки, заменяем последнюю
      updatedPoints = [routePoints[0], newPoint];
    }

    setRoutePoints(updatedPoints);
    setError('');

    // Если есть 2 точки, строим маршрут
    if (updatedPoints.length === 2) {
      calculateRoute(updatedPoints[0], updatedPoints[1]);
    }
  };

  // Построить маршрут между двумя POI
  const buildRouteBetweenPois = async (startPoi, endPoi) => {
    try {
      setRouteLoading(true);
      setError('');

      const response = await axios.get(`${API_URL}/route/pois`, {
        params: {
          start_id: startPoi.id,
          end_id: endPoi.id
        }
      });

      setCurrentRoute(response.data);
      setRouteMode(true);
      setRoutePoints([
        { lat: startPoi.latitude, lng: startPoi.longitude },
        { lat: endPoi.latitude, lng: endPoi.longitude }
      ]);

      setSuccess(`Маршрут от "${startPoi.name}" до "${endPoi.name}"`);

    } catch (err) {
      console.error('Error building route between POIs:', err);
      setError('Ошибка построения маршрута');
    } finally {
      setRouteLoading(false);
    }
  };

  // Обработчик выбора цели маршрута из модального окна
  const handleRouteTargetSelect = (targetPoi) => {
    if (showRouteModal) {
      buildRouteBetweenPois(showRouteModal, targetPoi);
      setShowRouteModal(null);
    }
  };

  // Очистка маршрута
  const clearRoute = () => {
    setCurrentRoute(null);
    setRoutePoints([]);
    setRouteMode(false);
    setSuccess('Маршрут очищен');
  };

  // Обработчики для POI
  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingPoi) {
        await axios.put(`${API_URL}/pois/${editingPoi.id}`, formData);
        setSuccess('Точка обновлена');
      } else {
        await axios.post(`${API_URL}/pois`, formData);
        setSuccess('Точка добавлена');
      }
      setShowModal(false);
      resetForm();
      fetchPois();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      console.error('Error saving POI:', err);
      setError('Ошибка сохранения');
    }
  };

  const handleEdit = (poi) => {
    setEditingPoi(poi);
    setFormData({
      name: poi.name,
      description: poi.description || '',
      category: poi.category || '',
      address: poi.address || '',
      latitude: poi.latitude,
      longitude: poi.longitude,
    });
    setShowModal(true);
  };

  const handleDelete = async (id) => {
    if (window.confirm('Удалить точку интереса?')) {
      try {
        await axios.delete(`${API_URL}/pois/${id}`);
        setSuccess('Точка удалена');
        fetchPois();
        setTimeout(() => setSuccess(''), 3000);
      } catch (err) {
        console.error('Error deleting POI:', err);
        setError('Ошибка удаления');
      }
    }
  };

  const resetForm = () => {
    setFormData({
      name: '',
      description: '',
      category: '',
      address: '',
      latitude: 55.7558,
      longitude: 37.6175,
    });
    setEditingPoi(null);
    setError('');
  };

  const categories = ['Музей', 'Парк', 'Кафе', 'Ресторан', 'Площадь', 'Памятник', 'Театр', 'Библиотека', 'Другое'];

  return (
    <div className="App">
      <Navbar bg="dark" variant="dark" expand="lg">
        <Container>
          <Navbar.Brand href="#">
            <span className="me-2">🌍</span>
            Геопространственный портал
          </Navbar.Brand>
          <div className="d-flex">
            <Button
              variant={routeMode ? "primary" : "outline-light"}
              onClick={() => {
                if (routeMode) {
                  clearRoute();
                } else {
                  setRouteMode(true);
                  setSuccess('Режим построения маршрута: выберите две точки на карте');
                }
              }}
              className="me-2"
            >
              {routeMode ? '🚗 Маршрут' : '🚗 Построить маршрут'}
            </Button>
            <Button variant="success" onClick={() => setShowModal(true)}>
              + Добавить точку
            </Button>
          </div>
        </Container>
      </Navbar>

      <Container fluid className="mt-3">
        {error && <Alert variant="danger" onClose={() => setError('')} dismissible>{error}</Alert>}
        {success && <Alert variant="success" onClose={() => setSuccess('')} dismissible>{success}</Alert>}

        {/* Индикатор режима маршрута */}
        {routeMode && (
          <Alert variant="info" className="py-2">
            <div className="d-flex justify-content-between align-items-center">
              <div>
                <strong>Режим построения маршрута на машине</strong> - кликните на карте для выбора точек
                {routePoints.length > 0 && (
                  <span className="ms-2">
                    (Выбрано: {routePoints.length}/2)
                  </span>
                )}
              </div>
              {routePoints.length > 0 && (
                <Button variant="outline-danger" size="sm" onClick={clearRoute}>
                  Очистить
                </Button>
              )}
            </div>
          </Alert>
        )}

        <Row>
          <Col md={8}>
            <div className="map-container">
              {loading ? (
                <div className="d-flex justify-content-center align-items-center h-100">
                  <Spinner animation="border" variant="primary" />
                  <span className="ms-3">Загрузка карты...</span>
                </div>
              ) : (
                <MapContainer
                  center={[55.7558, 37.6175]}
                  zoom={13}
                  style={{ height: '600px', width: '100%' }}
                  ref={mapRef}
                >
                  <TileLayer
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                  />

                  {/* Обработчик кликов */}
                  <MapClickHandler
                    onLocationSelect={handleMapClick}
                    onRoutePointSelect={handleRoutePointSelect}
                    isRouteMode={routeMode}
                  />

                  {/* Автоматическое центрирование на маршруте */}
                  {currentRoute && currentRoute.geometry && (
                    <MapCenter
                      positions={currentRoute.geometry.coordinates.map(coord => [coord[1], coord[0]])}
                    />
                  )}

                  {/* Отображение маршрута */}
                  {currentRoute && currentRoute.geometry && (
                    <Polyline
                      pathOptions={{
                        color: '#007bff',
                        weight: 5,
                        opacity: 0.7
                      }}
                      positions={currentRoute.geometry.coordinates.map(coord => [coord[1], coord[0]])}
                    />
                  )}

                  {/* Маркеры для точек маршрута */}
                  {routePoints.map((point, index) => (
                    <Marker
                      key={`route-point-${index}`}
                      position={[point.lat, point.lng]}
                      icon={index === 0 ? startIcon : endIcon}
                    >
                      <Popup>
                        <strong>{index === 0 ? 'Точка А (начало)' : 'Точка Б (конец)'}</strong>
                      </Popup>
                    </Marker>
                  ))}

                  {/* Маркеры для POI */}
                  {pois.map((poi) => (
                    <Marker
                      key={poi.id}
                      position={[poi.latitude, poi.longitude]}
                    >
                      <Popup>
                        <h6>{poi.name}</h6>
                        <p><small>{poi.description}</small></p>
                        <p><strong>Категория:</strong> {poi.category}</p>
                        <p><strong>Адрес:</strong> {poi.address}</p>
                        <div className="d-grid gap-2">
                          <Button
                            variant="warning"
                            size="sm"
                            onClick={() => handleEdit(poi)}
                          >
                            Редактировать
                          </Button>
                          <Button
                            variant="danger"
                            size="sm"
                            onClick={() => handleDelete(poi.id)}
                          >
                            Удалить
                          </Button>
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => setShowRouteModal(poi)}
                          >
                            Построить маршрут отсюда
                          </Button>
                          {routeMode && routePoints.length === 1 && (
                            <Button
                              variant="success"
                              size="sm"
                              onClick={() => {
                                handleRoutePointSelect(poi.latitude, poi.longitude);
                              }}
                            >
                              Сюда (в режиме маршрута)
                            </Button>
                          )}
                        </div>
                      </Popup>
                    </Marker>
                  ))}
                </MapContainer>
              )}

              {/* Информация о маршруте */}
              {currentRoute && (
                <div className="route-info-overlay">
                  <RouteInfo
                    route={currentRoute}
                    onClear={clearRoute}
                  />
                </div>
              )}
            </div>
          </Col>

          <Col md={4}>
            <div className="poi-list-container">
              <h5 className="mb-3">Точки интереса ({pois.length})</h5>

              {loading ? (
                <div className="text-center py-5">
                  <Spinner animation="border" variant="primary" />
                  <p className="mt-2">Загрузка...</p>
                </div>
              ) : (
                <>
                  <div className="mb-3">
                    <small className="text-muted">Кликните на карте для добавления точки</small>
                  </div>

                  <Table striped bordered hover responsive size="sm" className="mb-4">
                    <thead>
                      <tr>
                        <th>Название</th>
                        <th>Категория</th>
                        <th>Действия</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pois.map((poi) => (
                        <tr key={poi.id}>
                          <td>{poi.name}</td>
                          <td>
                            <Badge bg="secondary">{poi.category || '—'}</Badge>
                          </td>
                          <td>
                            <div className="d-flex">
                              <Button
                                variant="outline-primary"
                                size="sm"
                                onClick={() => handleEdit(poi)}
                                className="me-1"
                                title="Редактировать"
                              >
                                ✏️
                              </Button>
                              <Button
                                variant="outline-danger"
                                size="sm"
                                onClick={() => handleDelete(poi.id)}
                                title="Удалить"
                                className="me-1"
                              >
                                🗑️
                              </Button>
                              <Button
                                variant="outline-success"
                                size="sm"
                                onClick={() => setShowRouteModal(poi)}
                                title="Построить маршрут отсюда"
                              >
                                🚗
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>

                  {pois.length === 0 && (
                    <div className="text-center py-4">
                      <p className="text-muted">Нет точек. Кликните на карте чтобы добавить первую!</p>
                    </div>
                  )}

                  {/* Статистика */}
                  <div className="stats p-3 bg-light rounded">
                    <h6>Статистика</h6>
                    <p className="mb-2"><strong>Всего точек:</strong> {pois.length}</p>
                    <p className="mb-2"><strong>Категории:</strong></p>
                    <div className="d-flex flex-wrap gap-1 mb-3">
                      {[...new Set(pois.map(p => p.category).filter(Boolean))].map(category => (
                        <Badge key={category} bg="info" className="me-1 mb-1">
                          {category}
                        </Badge>
                      ))}
                    </div>

                    {currentRoute && (
                      <>
                        <hr />
                        <h6>Текущий маршрут</h6>
                        <p className="mb-1">
                          <span className="text-success">●</span> {currentRoute.start_poi?.name || 'Точка А'}
                        </p>
                        <p className="mb-1">
                          <span className="text-danger">●</span> {currentRoute.end_poi?.name || 'Точка Б'}
                        </p>
                        <p className="mb-1">
                          <small>{(currentRoute.distance / 1000).toFixed(1)} км • {Math.round(currentRoute.duration / 60)} мин</small>
                        </p>
                      </>
                    )}
                  </div>
                </>
              )}
            </div>
          </Col>
        </Row>
      </Container>

      {/* Модальное окно для выбора цели маршрута */}
      {showRouteModal && (
        <Modal show={showRouteModal !== null} onHide={() => setShowRouteModal(null)} size="lg">
          <Modal.Header closeButton>
            <Modal.Title>Построить маршрут от "{showRouteModal.name}"</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            <p className="mb-3">Выберите конечную точку:</p>
            <div className="row">
              {pois
                .filter(poi => poi.id !== showRouteModal.id)
                .map(poi => (
                  <div key={poi.id} className="col-md-6 mb-3">
                    <Card
                      className="h-100 cursor-pointer"
                      onClick={() => handleRouteTargetSelect(poi)}
                      style={{ cursor: 'pointer' }}
                    >
                      <Card.Body>
                        <div className="d-flex justify-content-between align-items-start">
                          <div>
                            <h6 className="mb-1">{poi.name}</h6>
                            <Badge bg="info" className="mb-2">{poi.category || 'Без категории'}</Badge>
                            <p className="text-muted small mb-1">
                              {poi.description || 'Нет описания'}
                            </p>
                            <p className="text-muted small mb-0">
                              {poi.address || 'Адрес не указан'}
                            </p>
                          </div>
                          <Button variant="outline-primary" size="sm">
                            →
                          </Button>
                        </div>
                      </Card.Body>
                    </Card>
                  </div>
                ))}
            </div>
            {pois.filter(poi => poi.id !== showRouteModal.id).length === 0 && (
              <div className="text-center py-4">
                <p className="text-muted">Нет других точек для построения маршрута</p>
                <Button variant="primary" onClick={() => setShowRouteModal(null)}>
                  Закрыть
                </Button>
              </div>
            )}
          </Modal.Body>
        </Modal>
      )}

      {/* Модальное окно для добавления/редактирования POI */}
      <Modal show={showModal} onHide={() => { setShowModal(false); resetForm(); }}>
        <Modal.Header closeButton>
          <Modal.Title>
            {editingPoi ? 'Редактировать точку' : 'Добавить точку'}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form onSubmit={handleSubmit}>
            <Form.Group className="mb-3">
              <Form.Label>Название *</Form.Label>
              <Form.Control
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                required
                placeholder="Название точки"
              />
            </Form.Group>

            <Form.Group className="mb-3">
              <Form.Label>Описание</Form.Label>
              <Form.Control
                as="textarea"
                rows={2}
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Описание (необязательно)"
              />
            </Form.Group>

            <Form.Group className="mb-3">
              <Form.Label>Категория</Form.Label>
              <Form.Select
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
              >
                <option value="">Выберите категорию</option>
                {categories.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </Form.Select>
            </Form.Group>

            <Form.Group className="mb-3">
              <Form.Label>Адрес</Form.Label>
              <Form.Control
                type="text"
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                placeholder="Адрес (необязательно)"
              />
            </Form.Group>

            <Row>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>Широта *</Form.Label>
                  <Form.Control
                    type="number"
                    step="any"
                    value={formData.latitude}
                    onChange={(e) => setFormData({ ...formData, latitude: parseFloat(e.target.value) })}
                    required
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>Долгота *</Form.Label>
                  <Form.Control
                    type="number"
                    step="any"
                    value={formData.longitude}
                    onChange={(e) => setFormData({ ...formData, longitude: parseFloat(e.target.value) })}
                    required
                  />
                </Form.Group>
              </Col>
            </Row>

            <div className="text-center mb-3">
              <p className="text-muted small">
                Или кликните на карте для выбора координат
              </p>
              <div className="coordinates-display">
                {formData.latitude.toFixed(6)}, {formData.longitude.toFixed(6)}
              </div>
            </div>

            <div className="d-grid">
              <Button variant="primary" type="submit" size="lg">
                {editingPoi ? 'Сохранить' : 'Добавить'}
              </Button>
            </div>
          </Form>
        </Modal.Body>
      </Modal>

      <footer className="mt-5 py-3 bg-dark text-white text-center">
        <Container>
          <p className="mb-0">Геопространственное веб-приложение &copy; 2025</p>
          <p className="small mb-0">PostGIS + React + FastAPI</p>
        </Container>
      </footer>
    </div>
  );
}

export default App;
