import type { FirebaseOptions } from 'firebase/app';

/**
 * Public Firebase Web SDK configuration for project `caper-web-study` (asia-south1).
 * Note: Firebase web API keys identify the project and are safe to embed in static GitHub Pages
 * builds; access control is enforced by Firebase Auth + Firestore Security Rules (`firestore.rules`).
 */
export const FIREBASE_CONFIG: FirebaseOptions = {
  projectId: 'caper-web-study',
  appId: '1:298069890656:web:becdbc345a4e9a78aed505',
  storageBucket: 'caper-web-study.firebasestorage.app',
  apiKey: 'AIzaSyBgoef5dlFDXcZXYrlkJd8mNIlGGytsVHY',
  authDomain: 'caper-web-study.firebaseapp.com',
  messagingSenderId: '298069890656',
};

export const RESEARCHER_EMAIL = 'komalnarashimharao@gmail.com';
export const FORMAL_CLOUD_ENABLED = false; // Locked in both client and firestore.rules pending IRB approval
