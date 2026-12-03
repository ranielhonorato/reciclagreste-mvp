import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';
import { initTheme } from './store/theme';
import { bootstrapDatabase } from './store/databaseStore';

initTheme();

const root = document.getElementById('root')!;
root.innerHTML =
  '<div style="min-height:100vh;display:flex;align-items:center;justify-content:center;font-family:system-ui,sans-serif;opacity:.7">Abrindo banco SQLite…</div>';

bootstrapDatabase()
  .then(() => {
    createRoot(root).render(
      <StrictMode>
        <App />
      </StrictMode>
    );
  })
  .catch((err) => {
    console.error(err);
    root.textContent = 'Não foi possível abrir o banco SQLite neste navegador.';
  });
