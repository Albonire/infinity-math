import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/shantell-sans/latin-600.css';
import '@fontsource/shantell-sans/latin-700.css';
import '@fontsource/shantell-sans/latin-ext-600.css';
import '@fontsource/shantell-sans/latin-ext-700.css';
import '@fontsource/patrick-hand/latin-400.css';
import App from './App';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
