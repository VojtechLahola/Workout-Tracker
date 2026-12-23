/**
 * Firebase web app config. These values are public by design: they name the project and give no access.
 * Access is controlled by firestore.rules. While this is null, the site keeps its data in the browser only.
 */
export interface FirebaseConfig {
  apiKey: string
  authDomain: string
  projectId: string
  appId: string
  storageBucket?: string
  messagingSenderId?: string
}

export const firebaseConfig: FirebaseConfig | null = null
