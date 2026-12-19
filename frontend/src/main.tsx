import { createRoot } from 'react-dom/client';
import { FirebaseConvexProvider } from './convex/FirebaseConvexProvider';
import App from './App.tsx';
import { MobileAuthPage } from './components/auth/MobileAuthPage';

import './index.css';

createRoot(document.getElementById('root')!).render(
  <FirebaseConvexProvider>
    {window.location.pathname === '/mobile-auth' ? <MobileAuthPage /> : <App />}
  </FirebaseConvexProvider>,
);
