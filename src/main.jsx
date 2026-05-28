import React, { useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import './index.css';
import { initDB } from './db/database';
import useCartStore from './stores/useCartStore';

const Root = () => {
  const [dbReady, setDbReady] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    async function setup() {
      try {
        await initDB();
        // Initialize daily running total from the database settings table
        useCartStore.getState().initDailyTotal();
        setDbReady(true);
      } catch (err) {
        console.error('Failed to initialize POS:', err);
        setError(err.message);
      }
    }
    setup();
  }, []);

  if (error) {
    return (
      <div className="loading-screen" style={{ color: 'red' }}>
        <h2>System Error</h2>
        <p>{error}</p>
      </div>
    );
  }

  if (!dbReady) {
    return (
      <div className="loading-screen">
        <div className="loading-spinner"></div>
        <p className="loading-text">Initializing Database...</p>
      </div>
    );
  }

  return <App />;
};

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Root />
  </React.StrictMode>,
);
