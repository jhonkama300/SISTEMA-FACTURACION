import { initializeApp, getApps, type FirebaseApp } from "firebase/app"
import { getFirestore, type Firestore } from "firebase/firestore"
import { getAuth, type Auth } from "firebase/auth"

const firebaseConfig = {
  apiKey: "AIzaSyDDaYbpGhTnHiu0M18RrJg6MM_iDS0o6_0",
  authDomain: "aseocolombia-76789.firebaseapp.com",
  projectId: "aseocolombia-76789",
  storageBucket: "aseocolombia-76789.firebasestorage.app",
  messagingSenderId: "327807153948",
  appId: "1:327807153948:web:dcc2c1501c34dedf886cd9"
}

// Lazy initialization to avoid SSR issues
let app: FirebaseApp | undefined
let db: Firestore | undefined
let auth: Auth | undefined

function initializeFirebase() {
  if (typeof window === "undefined") {
    return
  }
  
  if (!app) {
    if (!getApps().length) {
      app = initializeApp(firebaseConfig)
    } else {
      app = getApps()[0]
    }
  }
  
  if (!db && app) {
    db = getFirestore(app)
  }
  
  if (!auth && app) {
    auth = getAuth(app)
  }
}

// Initialize on module load if in browser
if (typeof window !== "undefined") {
  initializeFirebase()
}

// Helper function to ensure db is initialized
export function getDb(): Firestore {
  if (!db) {
    initializeFirebase()
  }
  if (!db) {
    throw new Error("Firestore not initialized")
  }
  return db
}

export { app, db, auth }
