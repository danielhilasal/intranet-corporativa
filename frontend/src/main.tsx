import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { App } from './App';
import { AuthProvider } from './context/AuthContext';
import { ModulosProvider } from './context/ModulosContext';
import { SocketProvider } from './context/SocketContext';
import { TemaProvider } from './context/TemaContext';
import './index.css';

const raiz = document.getElementById('root');
if (!raiz) throw new Error('No se encontró el elemento #root');

createRoot(raiz).render(
  <StrictMode>
    <TemaProvider>
      <AuthProvider>
        <SocketProvider>
          <ModulosProvider>
            <BrowserRouter>
              <App />
            </BrowserRouter>
          </ModulosProvider>
        </SocketProvider>
      </AuthProvider>
    </TemaProvider>
  </StrictMode>,
);
