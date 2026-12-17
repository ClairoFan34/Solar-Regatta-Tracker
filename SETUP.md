# Solar Regatta taskboard: setup guide

This is a free website for your team. Teammates sign in with Google and get three tabs: **Taskboard**, **Teams** (see who's on each subteam and join), and **Announcements**. Everything runs on Firebase's free plan (called "Spark"); you never need to enter a credit card.

It takes about 20 minutes. You need a Google account and a GitHub account (free).

## What's in this folder

| File | What it is |
|---|---|
| `index.html` | The page itself |
| `app.js` | The code that talks to Firebase |
| `firebase-config.js` | Where you paste your project's settings (step 3) |
| `firestore.rules` | Security rules: who can read and change what (step 5) |
| `firebase.json` | Only needed if you use Firebase Hosting (step 7, option B) |

## 1. Create a Firebase project

1. Go to https://console.firebase.google.com and sign in with Google.
2. Click **Create a project** (or **Add project**).
3. Name it, for example `solar-regatta-board`. Click through; you can turn **Google Analytics off**, it isn't needed.
4. Wait for it to finish, then click **Continue**.

## 2. Turn on "Sign in with Google"

1. In the left menu, open **Build → Authentication**, then click **Get started**.
2. Under **Sign-in method**, click **Google**, switch it to **Enable**, pick your email as the support email, and click **Save**.

## 3. Register the website and copy its settings

1. Click the gear icon next to **Project Overview** → **Project settings**.
2. Scroll to **Your apps** and click the **</>** (Web) icon.
3. Give it a nickname like `taskboard`. Leave "Firebase Hosting" unchecked for now. Click **Register app**.
4. You'll see a block of code with `const firebaseConfig = { apiKey: ..., authDomain: ..., ... }`.
5. Open `firebase-config.js` in a text editor (Notepad, TextEdit, or VS Code) and replace each `PASTE_HERE` with the matching value. Keep the quotes. Save.

These values are not passwords. It's normal for them to be visible in a website; the security rules in step 5 are what protect your data.

## 4. Create the database

1. In the left menu, open **Build → Firestore Database** and click **Create database**.
2. Choose a location near you (for example `nam5 (United States)`). You can't change this later, but any choice works.
3. Choose **Start in production mode** and click **Create**.

## 5. Add the security rules

1. Still in Firestore, open the **Rules** tab.
2. Delete everything in the editor.
3. Open `firestore.rules` from this folder, copy all of it, and paste it in.
4. Click **Publish**.

What these rules do:
- Only signed-in people can see the board.
- You can only join or leave subteams for yourself. Nobody can change someone else's subteams.
- Anyone signed in can add, move and delete tasks.
- You can take a task or unassign it, but you can't assign a task to someone else.
- Anyone signed in can post an announcement. Only the person who posted it can edit or delete it.

## 6. (Optional) Only allow school accounts

If everyone on the team has a school Google account (for example `name@delta.edu`), you can block everyone else:

1. In `firebase-config.js`, set `ALLOWED_DOMAIN = "delta.edu";` (use your school's real email domain).
2. In the Firestore **Rules** tab, change `function schoolDomain() { return ''; }` to `function schoolDomain() { return 'delta.edu'; }` and click **Publish**.

Use the exact part after the `@` in your school email. Skip this step if some teammates use personal Gmail accounts, or they won't be able to sign in.

## 7. Put the website online (pick one)

### Option A: GitHub Pages (easiest, nothing to install)

1. Go to https://github.com/new. Name the repository `solar-regatta-board`, choose **Public**, and click **Create repository**.
   (GitHub Pages is free for public repositories. The code is public, but your team's data is not: it stays in Firebase behind sign-in.)
2. On the new repository page, click **uploading an existing file**.
3. Drag in `index.html`, `app.js` and `firebase-config.js` (you can include the other files too, it doesn't hurt). Click **Commit changes**.
4. Go to **Settings → Pages**. Under **Branch**, pick `main` and `/ (root)`, then click **Save**.
5. Wait a minute and refresh. The page shows your address, like `https://yourname.github.io/solar-regatta-board/`.
6. Back in Firebase: **Authentication → Settings → Authorized domains → Add domain**, and enter `yourname.github.io` (just the domain, no `https://` and no path). Without this, Google sign-in will show an "unauthorized domain" error.

### Option B: Firebase Hosting (needs Node.js on your computer)

1. Install Node.js from https://nodejs.org (the LTS version).
2. Open a terminal in this folder and run:
   ```
   npm install -g firebase-tools
   firebase login
   firebase use --add
   ```
   Pick your project when asked.
3. Run `firebase deploy`. This uploads the site and the security rules together.
4. It prints your address, like `https://solar-regatta-board.web.app`. That domain is already authorized for sign-in.

## 8. Try it and share it

1. Open your site's address and click **Sign in with Google**.
2. Join a subteam on the Teams tab, add a test task, and post a test announcement.
3. Send the link to your team. Each person signs in with their own Google account.

## Moving data from the old Claude board

The old board's data lives inside Claude and can't be exported automatically. The easiest way is for everyone to re-join their subteams on the new site, and for someone to re-type the open tasks.

## If something goes wrong

- **"Setup needed" at the top of the page:** `firebase-config.js` still has `PASTE_HERE` in it, or the uploaded copy is the old one.
- **"auth/unauthorized-domain" when signing in:** add your site's domain in Authentication → Settings → Authorized domains (step 7A.6).
- **"Couldn't load subteams" or "That didn't save":** the rules weren't published, or the domain in the rules doesn't match your email (step 5 and 6).
- **Sign-in popup closes right away:** allow popups for your site in the browser.
- **Nothing happens at all:** open the page from its web address, not by double-clicking the file. Browsers block this kind of code from `file://` pages.

## Free plan limits

Firebase's free plan allows 50,000 reads and 20,000 writes a day, far more than a team board uses.

## Updating the site later

If you get a new version of these files, upload the new `index.html` and `app.js` again (keep your own `firebase-config.js`), and paste the new `firestore.rules` into the Rules tab and click **Publish**.
