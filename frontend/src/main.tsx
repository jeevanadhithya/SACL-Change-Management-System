import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ui/ErrorBoundary.tsx';
import './index.css';
import sakthiHeroPartsImg from './assets/images/sakthi-hero-parts.webp';

// Warm the browser image cache on initial app load so the dashboard banner renders immediately.
if (typeof window !== 'undefined') {
  const preloadImg = new window.Image();
  preloadImg.src = sakthiHeroPartsImg;
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary fallbackTitle="Sakthi Auto MCMS encountered an unexpected error">
    <App />
  </ErrorBoundary>,
);

