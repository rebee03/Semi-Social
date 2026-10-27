import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import './pages.css';
import App from './App.jsx';
import { applyTheme, getInitialTheme } from './theme';

// Aplicar el tema antes de pintar para que no parpadee
applyTheme(getInitialTheme());

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
