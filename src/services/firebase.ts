import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore, doc, getDocFromServer } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, (firebaseConfig as any).firestoreDatabaseId);
export const auth = getAuth(app);

// Startup connectivity check
export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (e: any) {
    if (e?.code === 'permission-denied' || e?.message?.includes('Missing or insufficient permissions')) {
      return true; // Connected successfully, rules denied unauth test doc read
    }
    console.warn('Firestore connection check notice:', e);
    return false;
  }
}
