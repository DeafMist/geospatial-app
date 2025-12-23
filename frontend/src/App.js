import React, { useState, useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMapEvents } from 'react-leaflet';
import { Button, Modal, Form, Table, Alert, Container, Row, Col, Navbar, Spinner } from 'react-bootstrap';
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

function LocationMarker({ onLocationSelect }) {
  useMapEvents({
    click(e) {
      onLocationSelect(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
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
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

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
      setError('Ошибка загрузки данных. Проверьте подключение к серверу.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingPoi) {
        await axios.put(`${API_URL}/pois/${editingPoi.id}`, formData);
        setSuccess('Точка успешно обновлена');
      } else {
        await axios.post(`${API_URL}/pois`, formData);
        setSuccess('Точка успешно добавлена');
      }
      setShowModal(false);
      resetForm();
      fetchPois();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      console.error('Error saving POI:', err);
      setError('Ошибка сохранения данных');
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
        setSuccess('Точка успешно удалена');
        fetchPois();
        setTimeout(() => setSuccess(''), 3000);
      } catch (err) {
        console.error('Error deleting POI:', err);
        setError('Ошибка удаления');
      }
    }
  };

  const handleLocationSelect = (lat, lng) => {
    setFormData({
      ...formData,
      latitude: lat,
      longitude: lng,
    });
    setShowModal(true);
    setEditingPoi(null);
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
          <Navbar.Brand href="#">🌍 Геопространственный портал</Navbar.Brand>
          <div className="d-flex">
            <Button variant="success" onClick={() => setShowModal(true)}>
              Добавить точку
            </Button>
          </div>
        </Container>
      </Navbar>

      <Container fluid className="mt-3">
        {error && <Alert variant="danger" onClose={() => setError('')} dismissible>{error}</Alert>}
        {success && <Alert variant="success" onClose={() => setSuccess('')} dismissible>{success}</Alert>}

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
                >
                  <TileLayer
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                  />
                  <LocationMarker onLocationSelect={handleLocationSelect} />
                  {pois.map((poi) => (
                    <Marker
                      key={poi.id}
                      position={[poi.latitude, poi.longitude]}
                    >
                      <Popup>
                        <h6>{poi.name}</h6>
                        <p>{poi.description}</p>
                        <p><strong>Категория:</strong> {poi.category}</p>
                        <p><strong>Адрес:</strong> {poi.address}</p>
                        <div className="d-flex justify-content-between">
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
                        </div>
                      </Popup>
                    </Marker>
                  ))}
                </MapContainer>
              )}
            </div>
          </Col>
          <Col md={4}>
            <div className="poi-list">
              <h4>Точки интереса ({pois.length})</h4>
              {loading ? (
                <div className="text-center py-5">
                  <Spinner animation="border" variant="primary" />
                  <p className="mt-2">Загрузка данных...</p>
                </div>
              ) : (
                <>
                  <Table striped bordered hover responsive className="mt-3">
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
                            <span className={`badge bg-${poi.category ? 'primary' : 'secondary'}`}>
                              {poi.category || 'Без категории'}
                            </span>
                          </td>
                          <td>
                            <Button
                              variant="outline-primary"
                              size="sm"
                              onClick={() => handleEdit(poi)}
                              className="me-2"
                            >
                              ✏️
                            </Button>
                            <Button
                              variant="outline-danger"
                              size="sm"
                              onClick={() => handleDelete(poi.id)}
                            >
                              🗑️
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                  {pois.length === 0 && (
                    <div className="text-center py-4">
                      <p className="text-muted">Нет данных. Добавьте первую точку!</p>
                      <Button variant="primary" onClick={() => setShowModal(true)}>
                        Добавить точку
                      </Button>
                    </div>
                  )}
                </>
              )}
            </div>
            <div className="stats mt-4 p-3 bg-light rounded">
              <h5>Статистика</h5>
              <p><strong>Всего точек:</strong> {pois.length}</p>
              <p><strong>Категории:</strong> {[...new Set(pois.map(p => p.category).filter(Boolean))].join(', ') || 'Нет'}</p>
            </div>
          </Col>
        </Row>
      </Container>

      <Modal show={showModal} onHide={() => { setShowModal(false); resetForm(); }}>
        <Modal.Header closeButton>
          <Modal.Title>
            {editingPoi ? 'Редактировать точку' : 'Добавить новую точку'}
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
                placeholder="Введите название"
              />
            </Form.Group>

            <Form.Group className="mb-3">
              <Form.Label>Описание</Form.Label>
              <Form.Control
                as="textarea"
                rows={2}
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Введите описание"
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
                placeholder="Введите адрес"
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
                Кликните на карте, чтобы выбрать местоположение
              </p>
              <div className="coordinates-display">
                Координаты: {formData.latitude.toFixed(6)}, {formData.longitude.toFixed(6)}
              </div>
            </div>

            <div className="d-grid gap-2">
              <Button variant="primary" type="submit">
                {editingPoi ? 'Сохранить изменения' : 'Создать точку'}
              </Button>
            </div>
          </Form>
        </Modal.Body>
      </Modal>

      <footer className="mt-5 py-3 bg-dark text-white text-center">
        <Container>
          <p className="mb-0">Геопространственное веб-приложение &copy; 2024</p>
          <p className="small mb-0">PostGIS + React + FastAPI</p>
          <p className="small mb-0">API: {API_URL}</p>
        </Container>
      </footer>
    </div>
  );
}

export default App;
