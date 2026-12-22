import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, MemoryRouter } from 'react-router-dom';
import App from '@/app/App';
import { ToastProvider } from '@/components/ui';
import '@/styles/global.css';

const container = document.getElementById('root');
if (!container) throw new Error('Elemento #root não encontrado.');

/**
 * No artifact publicado a navegação é em memória: aquele frame não carrega
 * caminho de URL nem `#/rota`, então BrowserRouter quebraria ao recarregar.
 * Localmente segue BrowserRouter, com URL real e link direto para cada tela.
 */
const Router = import.meta.env.VITE_ARTIFACT ? MemoryRouter : BrowserRouter;

createRoot(container).render(
  <StrictMode>
    <Router>
      <ToastProvider>
        <App />
      </ToastProvider>
    </Router>
  </StrictMode>,
);
