import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getStorage } from 'firebase/storage';
import { getAnalytics } from 'firebase/analytics';

const firebaseConfig = {
  apiKey: 'AIzaSyAvGQA7ASX2Mss60EFN40f33yQ0pvt_yOY',
  authDomain: 'usetocket.firebaseapp.com',
  projectId: 'usetocket',
  storageBucket: 'usetocket.firebasestorage.app',
  messagingSenderId: '633765866024',
  appId: '1:633765866024:web:464b1ed8eb1479ec86631d',
  measurementId: 'G-YVHPMK70LD',
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const storage = getStorage(app);
export const analytics = getAnalytics(app);

export default app;
