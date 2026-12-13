# Orbit for Windows

A desktop version of Orbit. Everyone signs in with an email and password, shares the same servers and messages through Supabase (free), and the app updates itself from GitHub Releases.

## One-time setup

### 1. Backend (Supabase, about 5 minutes)
1. Make a free project at supabase.com.
2. Open **SQL Editor**, paste all of `supabase/schema.sql`, press **Run**.
3. **Authentication → Providers → Email:** turn **off** "Confirm email" so new accounts work straight away.
4. **Project Settings → API:** copy the **Project URL** and the **anon public** key into `www/config.js`.

### 2. Try it on your PC
You need Node.js 20 or newer.
```
npm install
npm start
```
Create an account in the sign-in screen, then set up your profile.

### 3. Release it to your friend
1. Make a **public** GitHub repository (for example `orbit`) and put this folder in it.
2. In `package.json`, under `build.publish`, replace `YOUR_GITHUB_USERNAME` with your GitHub username (and `orbit` if you named the repo differently).
3. Push, then create a release build:
```
npm version patch
git push --follow-tags
```
GitHub builds the installer for you (Actions tab, takes a few minutes). When it finishes, the new release has `Orbit Setup x.y.z.exe`. Send that file to your friend. Windows may show a "Windows protected your PC" warning because the app isn't code-signed: click **More info → Run anyway**.

## Shipping updates
Change the app, then run `npm version patch` and `git push --follow-tags` again. Installed copies check for updates when they open (and every 30 minutes), download the new version quietly, and show **"Restart to update"**. Your friend never reinstalls.

## Things worth knowing
- `www/index.html` is the whole app. Edit that file to change how Orbit looks and works.
- **Keep sign-ups closed once your friends are in.** The anon key sits inside the app, so anyone who finds it could create an account and see your chats. After you and your friends have accounts, turn off **Authentication → Sign In / Providers → Allow new users to sign up** in Supabase. Turn it back on when you want to add someone.
- Free Supabase projects pause after about a week with no activity. Open the project in the dashboard to wake it up.
- Direct messages are stored unencrypted in your Supabase database, and you (as the project owner) can read them.
- "Catch me up" summaries aren't available in the desktop app.
