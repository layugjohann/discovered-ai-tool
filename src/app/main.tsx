import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import PrototypeApp from './prototype/PrototypeApp';
import './index.css';

// PROTOTYPE (branch prototype/ui-variants only): ?variant= mounts the UI variants in dev.
const prototype = import.meta.env.DEV && new URLSearchParams(location.search).has('variant');

createRoot(document.getElementById('root')!).render(
  <StrictMode>{prototype ? <PrototypeApp /> : <App />}</StrictMode>,
);
