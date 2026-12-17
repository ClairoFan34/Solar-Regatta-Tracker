// Step 1: paste your own Firebase web app config here (see SETUP.md, step 3).
// These values are not secret: they only identify your Firebase project.
export const firebaseConfig = {
  apiKey: "PASTE_HERE",
  authDomain: "PASTE_HERE",
  projectId: "PASTE_HERE",
  storageBucket: "PASTE_HERE",
  messagingSenderId: "PASTE_HERE",
  appId: "PASTE_HERE"
};

// Step 2 (optional): only allow school accounts, for example "delta.edu".
// Leave it as "" to let anyone with a Google account sign in.
// If you set this, set the same domain in firestore.rules too.
export const ALLOWED_DOMAIN = "";
