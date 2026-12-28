import { createRoot } from 'react-dom/client';
import { FirebaseConvexProvider } from './convex/FirebaseConvexProvider';
import App from './App';
import { MobileAuthPage } from './components/auth/MobileAuthPage';
import { eventEnabled } from './components/events/EventExperience';
import { EventStudio, PublicGuide } from './components/events/EventStudio';
import { SharedExperiencePage, InvitationPage } from './components/events/SharedExperience';
import { MomentPage } from './components/events/MomentPage';
import { WrappedPage, PublicWrappedPage } from './components/events/TocketWrapped';

import './index.css';

createRoot(document.getElementById('root')!).render(
  <FirebaseConvexProvider>
    {eventEnabled && window.location.pathname.startsWith('/wrapped/shared/') ? <PublicWrappedPage token={window.location.pathname.split('/')[3]} /> :
      eventEnabled && window.location.pathname === '/wrapped' ? <WrappedPage /> :
      eventEnabled && window.location.pathname.startsWith('/experience/') ? <SharedExperiencePage id={window.location.pathname.split('/')[2]} /> :
      eventEnabled && window.location.pathname.startsWith('/i/') ? <InvitationPage code={window.location.pathname.split('/')[2]} /> :
      eventEnabled && window.location.pathname === '/event-studio' ? <EventStudio /> :
      eventEnabled && window.location.pathname.startsWith('/event-guide/') ? <PublicGuide id={window.location.pathname.split('/')[2]} /> :
      eventEnabled && window.location.pathname.startsWith('/event-moment/') ? <MomentPage eventId={window.location.pathname.split('/')[2]} postId={window.location.pathname.split('/')[3]} /> :
      window.location.pathname === '/mobile-auth' ? <MobileAuthPage /> : <App />}
  </FirebaseConvexProvider>,
);
