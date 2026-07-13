import * as admin from 'firebase-admin';

// Initialize Firebase Admin Singleton
export function getFirebaseAdmin() {
  if (admin.apps.length === 0) {
    try {
      // Parse the JSON string from your environment variable
      const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '{}');
      admin.initializeApp({
        credential: admin.credential.cert(serviceAccount),
      });
      console.log('✅ Firebase Admin initialized successfully.');
    } catch (error) {
      console.error('⚠️ Firebase Admin initialization failed. Check FIREBASE_SERVICE_ACCOUNT_JSON.', error);
    }
  }
  return admin;
}
