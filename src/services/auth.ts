import {
    createUserWithEmailAndPassword, signInWithEmailAndPassword, signInWithPopup, GoogleAuthProvider,
    signOut, onAuthStateChanged, sendPasswordResetEmail, updateProfile,
} from 'firebase/auth';
import type { User } from 'firebase/auth';
import { doc, setDoc, getDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from './firebase';

const provider = new GoogleAuthProvider();
provider.setCustomParameters({ prompt: 'select_account' });

export async function register(email: string, password: string, name: string): Promise<User> {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    const clean = name.trim().slice(0, 24) || email.split('@')[0];
    await updateProfile(cred.user, { displayName: clean });
    await writeProfile(cred.user.uid, clean, email);
    return cred.user;
}

export async function login(email: string, password: string): Promise<User> {
    const cred = await signInWithEmailAndPassword(auth, email, password);
    return cred.user;
}

export async function loginGoogle(): Promise<User> {
    const cred = await signInWithPopup(auth, provider);
    const name = cred.user.displayName ?? cred.user.email?.split('@')[0] ?? 'Игрок';
    await writeProfile(cred.user.uid, name, cred.user.email ?? '');
    return cred.user;
}

export async function logout(): Promise<void> {
    await signOut(auth);
}

export async function resetPassword(email: string): Promise<void> {
    await sendPasswordResetEmail(auth, email);
}

export function watchAuth(cb: (u: User | null) => void): () => void {
    return onAuthStateChanged(auth, cb);
}

export async function writeProfile(uid: string, name: string, email: string): Promise<void> {
    await setDoc(doc(db, 'saves', uid + '_profile'), {
        userId: uid, slot: 'profile', name, email, updatedAt: serverTimestamp(),
    }, { merge: true });
}

export async function readProfile(uid: string): Promise<string | null> {
    const snap = await getDoc(doc(db, 'saves', uid + '_profile'));
    if (!snap.exists()) return null;
    const n = snap.data().name;
    return typeof n === 'string' && n.trim() ? n : null;
}

export async function renamePlayer(uid: string, name: string): Promise<void> {
    const clean = name.trim().slice(0, 24);
    if (!clean) return;
    if (auth.currentUser) await updateProfile(auth.currentUser, { displayName: clean });
    await writeProfile(uid, clean, auth.currentUser?.email ?? '');
}