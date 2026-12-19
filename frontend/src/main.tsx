import { createRoot } from 'react-dom/client';
import { FirebaseConvexProvider } from './convex/FirebaseConvexProvider';
import App from './App.tsx';

import './index.css';

createRoot(document.getElementById('root')!).render(
  <FirebaseConvexProvider>
    <App />
  </FirebaseConvexProvider>,
);
