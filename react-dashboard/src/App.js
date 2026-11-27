
import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import './App.css';

function App() {
  const API_URL =
    process.env.REACT_APP_API_URL || 'http://localhost:8090';

  const [services, setServices] = useState({
    product: { status: 'CHECKING', count: 0, circuit: 'UNKNOWN' },
    inventory: { status: 'CHECKING', count: 0, circuit: 'UNKNOWN' },
    recommendation: { status: 'CHECKING', count: 0, circuit: 'UNKNOWN' }
  });

  const [gatewayStatus, setGatewayStatus] = useState('CHECKING');
  const [lastUpdated, setLastUpdated] = useState('');

  // GET CIRCUIT BREAKER STATE
  const getCircuitState = async (name) => {
    const states = [
      { tag: 'open', label: 'OPEN' },
      { tag: 'half_open', label: 'HALF-OPEN' },
      { tag: 'closed', label: 'CLOSED' },
      { tag: 'forced_open', label: 'FORCED OPEN' },
      { tag: 'disabled', label: 'DISABLED' },
      { tag: 'metrics_only', label: 'METRICS ONLY' }
    ];

    try {
      for (const state of states) {
        const params = new URLSearchParams();
        params.append('tag', `name:${name}`);
        params.append('tag', `state:${state.tag}`);

        const response = await axios.get(
          `${API_URL}/actuator/metrics/resilience4j.circuitbreaker.state?${params.toString()}`
        );

        const measurement = response.data.measurements?.find(
          item => item.statistic === 'VALUE'
        );

        if (measurement && measurement.value === 1) {
          return state.label;
        }
      }

      return 'UNKNOWN';
    } catch (error) {
      console.error(`Circuit breaker error (${name}):`, error);
      return 'UNKNOWN';
    }
  };

  // FETCH SERVICE
  const fetchService = async (endpoint, circuitName) => {
    let status = 'DOWN';
    let count = 0;

    try {
      const response = await axios.get(`${API_URL}${endpoint}`);

      status = 'UP';
      count = Array.isArray(response.data)
        ? response.data.length
        : 0;
    } catch (error) {
      console.error(`Service error (${endpoint}):`, error);
    }

    const circuit = await getCircuitState(circuitName);

    return { status, count, circuit };
  };

  // FETCH ALL SERVICES
  const fetchServices = useCallback(async () => {
    const [product, inventory, recommendation] = await Promise.all([
      fetchService('/api/products', 'productCircuitBreaker'),
      fetchService('/api/inventory', 'inventoryCircuitBreaker'),
      fetchService('/api/recommendations', 'recommendationCircuitBreaker')
    ]);

    setServices({
      product,
      inventory,
      recommendation
    });

    const gatewayIsUp = [
      product.status,
      inventory.status,
      recommendation.status
    ].includes('UP');

    setGatewayStatus(gatewayIsUp ? 'UP' : 'DOWN');
    setLastUpdated(new Date().toLocaleTimeString());
  }, [API_URL]);

  // TEST PRODUCT
  const testProduct = async () => {
    try {
      const response = await axios.get(`${API_URL}/api/products`);
      alert(JSON.stringify(response.data, null, 2));
    } catch (error) {
      console.error('Product test failed:', error);
      alert('Product request failed. Check Console.');
    }
    fetchServices();
  };

  // TEST INVENTORY
  const testInventory = async () => {
    try {
      const response = await axios.get(`${API_URL}/api/inventory`);
      alert(JSON.stringify(response.data, null, 2));
    } catch (error) {
      console.error('Inventory test failed:', error);
      alert('Inventory request failed. Check Console.');
    }
    fetchServices();
  };

  // TEST RECOMMENDATION
  const testRecommendation = async () => {
    try {
      const response = await axios.get(`${API_URL}/api/recommendations`);
      alert(JSON.stringify(response.data, null, 2));
    } catch (error) {
      console.error('Recommendation test failed:', error);
      alert('Recommendation request failed. Check Console.');
    }
    fetchServices();
  };

  // AUTO REFRESH
  useEffect(() => {
    fetchServices();
    const interval = setInterval(fetchServices, 10000);
    return () => clearInterval(interval);
  }, [fetchServices]);

  // CIRCUIT BREAKER CSS
  const getCircuitClass = (state) => {
    switch (state) {
      case 'CLOSED':
        return 'circuit-closed';
      case 'OPEN':
      case 'FORCED OPEN':
        return 'circuit-open';
      case 'HALF-OPEN':
        return 'circuit-half-open';
      default:
        return 'circuit-unknown';
    }
  };

  // SERVICE CARD
  const ServiceCard = ({
    title,
    status,
    count,
    circuit,
    buttonText,
    onClick
  }) => (
    <div className="service-card">
      <h2>{title}</h2>

      <div className="service-status">
        <strong>Status: </strong>
        <span className={
          status === 'UP' ? 'status-up' :
          status === 'DOWN' ? 'status-down' :
          'status-checking'
        }>
          {status}
        </span>
      </div>

      <div className="service-count">
        Available items: <strong>{count}</strong>
      </div>

      <div className="circuit-status">
        <strong>Circuit Breaker: </strong>
        <span className={getCircuitClass(circuit)}>
          {circuit}
        </span>
      </div>

      <button onClick={onClick}>{buttonText}</button>
    </div>
  );

  return (
    <div className="App">
      <header className="App-header">
        <h1>Circuit Breaker Dashboard</h1>
        <p>Monitor and test your microservices</p>

        <div className="gateway-info">
          API Gateway: {API_URL}
        </div>

        <div className="last-updated">
          Last updated: {lastUpdated || 'Loading...'}
        </div>
      </header>

      <main className="App-main">
        <div className="gateway-card">
          <h2>API Gateway</h2>
          <p>
            Status:{' '}
            <strong className={
              gatewayStatus === 'UP' ? 'status-up' :
              gatewayStatus === 'DOWN' ? 'status-down' :
              'status-checking'
            }>
              {gatewayStatus}
            </strong>
          </p>
        </div>

        <div className="services-grid">
          <ServiceCard
            title="Product Service"
            status={services.product.status}
            count={services.product.count}
            circuit={services.product.circuit}
            buttonText="Test Product Service"
            onClick={testProduct}
          />

          <ServiceCard
            title="Inventory Service"
            status={services.inventory.status}
            count={services.inventory.count}
            circuit={services.inventory.circuit}
            buttonText="Test Inventory Service"
            onClick={testInventory}
          />

          <ServiceCard
            title="Recommendation Service"
            status={services.recommendation.status}
            count={services.recommendation.count}
            circuit={services.recommendation.circuit}
            buttonText="Test Recommendation Service"
            onClick={testRecommendation}
          />

          <div className="service-card">
            <h2>Eureka Server</h2>
            <p>Service Discovery</p>
            <div className="service-status">
              <strong>Status: </strong>
              <span className="status-up">RUNNING</span>
            </div>
            <a href="http://localhost:8761"
               target="_blank" rel="noopener noreferrer">
              View Eureka Dashboard
            </a>
          </div>

          <div className="service-card">
            <h2>Zipkin</h2>
            <p>Distributed Tracing</p>
            <div className="service-status">
              <strong>Status: </strong>
              <span className="status-up">RUNNING</span>
            </div>
            <a href="http://localhost:9411"
               target="_blank" rel="noopener noreferrer">
              View Zipkin Traces
            </a>
          </div>
        </div>

        <div className="circuit-breaker-info">
          <h2>Circuit Breaker Status</h2>
          <p>
            The circuit breaker pattern protects your services
            from cascading failures.
          </p>
          <ul>
            <li><strong>CLOSED:</strong> Normal operation.</li>
            <li><strong>OPEN:</strong> Requests are blocked.</li>
            <li><strong>HALF-OPEN:</strong> Testing service recovery.</li>
          </ul>
        </div>
      </main>
    </div>
  );
}

export default App;

