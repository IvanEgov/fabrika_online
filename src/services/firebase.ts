import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyBFOpQ1Idvs7-nUo8gqucyqJGu5NROKtxY",
  authDomain: "fabrika-online.firebaseapp.com",
  projectId: "fabrika-online",
  storageBucket: "fabrika-online.firebasestorage.app",
  messagingSenderId: "937275011799",
  appId: "1:937275011799:web:43b402a9829cb7348f7692",
  measurementId: "G-TDGW2PC45R"
};

// Инициализируем Firebase
const app = initializeApp(firebaseConfig);

// Экспортируем сервисы для использования в приложении
export const db = getFirestore(app);
export const auth = getAuth(app);
export default app;