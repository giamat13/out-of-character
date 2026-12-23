// Optional accounts: Firebase sign-in, and a copy of each player in Firestore.
// Firebase is downloaded only when someone opens the players panel or is already signed in.
const CDN = 'https://www.gstatic.com/firebasejs/13.5.1/';
// These values identify the project and are public. firestore.rules is what protects the data.
const CONFIG = { projectId: 'out-of-character-giamat13', appId: '1:743047016692:web:d5dc3cb4d4fde6c0342ea1', apiKey: 'AIzaSyDBtGEZRMLeaLD7kfi-xZ73NuaKk1mBnWg', authDomain: 'out-of-character-giamat13.firebaseapp.com' };

let A, F, auth, db, loading;
export function load(onUser) {
  return loading ??= (async () => {
    let app; [app, A, F] = await Promise.all(['app', 'auth', 'firestore-lite'].map(n => import(`${CDN}firebase-${n}.js`)));
    const it = app.initializeApp(CONFIG); auth = A.getAuth(it); db = F.getFirestore(it);
    A.onAuthStateChanged(auth, onUser); await auth.authStateReady();
  })().catch(e => { loading = null; throw e; });
}

export const google = async () => A.signInWithPopup(auth, new A.GoogleAuthProvider());
export const signIn = (mail, pass) => A.signInWithEmailAndPassword(auth, mail, pass);
export const signUp = (mail, pass) => A.createUserWithEmailAndPassword(auth, mail, pass);
export const reset = mail => A.sendPasswordResetEmail(auth, mail);
export const signOut = () => A.signOut(auth);

const spot = (uid, id) => F.doc(db, 'users', uid, 'players', id);
export const pull = async uid => (await F.getDocs(F.collection(db, 'users', uid, 'players'))).docs.map(d => ({ id: d.id, ...d.data() }));
export const push = (uid, p, data) => F.setDoc(spot(uid, p.id), { name: p.name, at: p.at, data });
export const remove = (uid, p) => F.deleteDoc(spot(uid, p.id));

const SAY = {
  'auth/invalid-credential': 'Wrong email or password.', 'auth/wrong-password': 'Wrong email or password.', 'auth/user-not-found': 'Wrong email or password.', 'auth/email-already-in-use': 'That email already has an account. Try signing in.',
  'auth/weak-password': 'Use a password of at least 6 characters.', 'auth/invalid-email': 'That email doesn’t look right.', 'auth/missing-password': 'Type a password.', 'auth/missing-email': 'Type your email first.',
  'auth/popup-blocked': 'The browser blocked the Google window. Allow pop-ups and try again.', 'auth/popup-closed-by-user': '', 'auth/cancelled-popup-request': '',
  'auth/too-many-requests': 'Too many tries. Wait a little and try again.', 'auth/network-request-failed': 'No connection. Try again.',
};
export const explain = e => SAY[e?.code] ?? 'That didn’t work. Check your connection and try again.';
