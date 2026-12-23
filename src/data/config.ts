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

export const firebaseConfig: FirebaseConfig | null = {
  apiKey: 'AIzaSyCvterdD5tlHjR7ZJ33aklrvgsgK4cj8NY',
  authDomain: 'nextload-b3815.firebaseapp.com',
  projectId: 'nextload-b3815',
  storageBucket: 'nextload-b3815.firebasestorage.app',
  messagingSenderId: '937575973802',
  appId: '1:937575973802:web:2ca66467fe88341875a1d3',
}
