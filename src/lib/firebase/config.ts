import { initializeApp, getApps, getApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth } from "firebase/auth";

// Sin estas variables, getAuth() lanza al compilar. En una vista previa de Vercel o en un clon recién bajado la app se
// abre igual, solo en ese teléfono: sirve para probar pantallas sin tocar lo que comparte una pareja. En producción,
// en cambio, que falten es un error y la compilación se detiene.
if (!process.env.NEXT_PUBLIC_FIREBASE_API_KEY && process.env.VERCEL_ENV === "production") {
  throw new Error("Faltan las variables NEXT_PUBLIC_FIREBASE_* en el entorno de producción.");
}

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || "sin-configurar",
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "sin-configurar",
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID
};

// Initialize Firebase only if it hasn't been initialized yet
const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();
const db = getFirestore(app);
const auth = getAuth(app);

export { app, db, auth };
