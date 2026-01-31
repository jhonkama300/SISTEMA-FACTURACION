"use client"

import { initializeApp, getApps, getApp, type FirebaseApp } from "firebase/app"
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

let app: FirebaseApp
let db: Firestore
let auth: Auth

// Initialize Firebase only on client side
if (typeof window !== "undefined") {
  app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig)
  db = getFirestore(app)
  auth = getAuth(app)
}

export { app, db, auth }
