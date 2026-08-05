import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './app.css';
import { ThemeProvider } from './app/theme/ThemeProvider.tsx';
import { MotionProvider } from './motion/MotionProvider.tsx';
import { ToastProvider } from './ui/Toast.tsx';
import { App } from './App.tsx';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Root element #root not found');
}

createRoot(rootElement).render(
  <StrictMode>
    <ThemeProvider>
      <MotionProvider>
        <ToastProvider>
          <App />
        </ToastProvider>
      </MotionProvider>
    </ThemeProvider>
  </StrictMode>,
);
