import { initializeApp } from 'firebase/app';
import { getAnalytics, isSupported as isAnalyticsSupported, Analytics } from 'firebase/analytics';
import { getAuth } from 'firebase/auth';
import { getFirestore, doc, getDocFromServer } from 'firebase/firestore';
import { getDatabase } from 'firebase/database';

// Your web app's Firebase configuration (Connected to biliing-app)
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

// Initialize Firebase App
export const app = initializeApp(firebaseConfig);

// Initialize Firebase Analytics safely in browser environments
export let analytics: Analytics | null = null;
if (typeof window !== 'undefined') {
  try {
    isAnalyticsSupported()
      .then((supported) => {
        if (supported) {
          analytics = getAnalytics(app);
        }
      })
      .catch(() => {
        // Ignore analytics init warnings in restricted iframe contexts
      });
  } catch {
    // Ignore
  }
}

// Initialize Realtime Database (https://biliing-app-default-rtdb.asia-southeast1.firebasedatabase.app)
export const rtdb = getDatabase(app);

// Initialize Cloud Firestore
export const db = getFirestore(app);

// Initialize Firebase Authentication
export const auth = getAuth(app);

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
testConnection();
