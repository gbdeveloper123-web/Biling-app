import { initializeApp } from 'firebase/app';
import { getAnalytics, isSupported as isAnalyticsSupported, Analytics } from 'firebase/analytics';
import { getAuth } from 'firebase/auth';
import { getFirestore, doc, getDocFromServer } from 'firebase/firestore';
import { getDatabase } from 'firebase/database';
import appletFirebaseConfig from '../firebase-applet-config.json';

// User's Realtime Database & Analytics Firebase configuration (biliing-app)
export const firebaseConfig = {
  apiKey: 'AIzaSyAyo8w6A6aOkaz9OrcHzymM38RGQT3c8ts',
  authDomain: 'biliing-app.firebaseapp.com',
  databaseURL: 'https://biliing-app-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: 'biliing-app',
  storageBucket: 'biliing-app.firebasestorage.app',
  messagingSenderId: '188376103449',
  appId: '1:188376103449:web:f56ec80bc35161bef8c888',
  measurementId: 'G-5SSJVRH9R2',
};

// 1. Primary Firebase App for provisioned Cloud Firestore & Auth
export const app = initializeApp(appletFirebaseConfig);
export const db = getFirestore(app, appletFirebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

// 2. Dedicated Firebase App for User's Realtime Database (biliing-app) & Analytics
export const billingRtdbApp = initializeApp(firebaseConfig, 'biliing-app-client');
export const rtdb = getDatabase(billingRtdbApp);

export let analytics: Analytics | null = null;
if (typeof window !== 'undefined') {
  try {
    isAnalyticsSupported()
      .then((supported) => {
        if (supported) {
          analytics = getAnalytics(billingRtdbApp);
        }
      })
      .catch(() => {});
  } catch {}
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Firestore connection check notice:', error.message);
    }
  }
}
testConnection();
