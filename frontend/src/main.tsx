import { createRoot } from 'react-dom/client';
import { ConvexProvider } from 'convex/react';
import App from './App.tsx';
import { convex } from './convex/client';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <ConvexProvider client={convex}>
    <App />
  </ConvexProvider>,
);
