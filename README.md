# Multiagent Account Hub

Free local app to control many accounts in one window, instead of one browser
profile per account.

- Sections on the left: TikTok, Facebook, Instagram, YouTube, Muse
- **Manage sections** button: you control the sections. Show or hide any
  section (example only Facebook), Select all / Deselect all, rename,
  reorder with ↑ ↓, delete your own sections, and add your own section
  with any name and website (example Gmail, ChatGPT, WhatsApp Web).
  Limit reached always shows so resting accounts are never lost.
- Select a section, only that section's accounts show
- Each account card shows its name and an email label you write
- Click an account, its page opens in a tab on top, like Chrome tabs
- Each account has its own isolated login session on your PC, so TikTok 1
  and TikTok 2 stay logged in at the same time
- Close a tab with × to save RAM; the account stays logged in
- Starts with TikTok 1 to TikTok 10 ready
- Click an account again to open another tab of the same account
  (Muse 1, Muse 1 (2), Muse 1 (3)), same saved login
- Same email twice in the same section is blocked:
  "Email already exists in Muse section."
- Parking sections need no link (example "region not disponible"):
  move accounts there with Options > Move to section or drag, or add
  a new account there and choose its website
- Drag everywhere: accounts to any section, accounts reorder, tabs
  reorder, sections reorder
- Editable URL box per tab: paste any link, it opens inside that
  account tab with its saved login
- Side arrow button hides/shows the sidebar; Options menu holds
  Hit limit / Move to section / Rename / Logout / Remove
- **Hit limit** button: an account that reached its limit (example a Muse
  account after generating videos) moves to the **Limit reached** section,
  counting starts automatically (default 8 days, editable), and when the
  days finish it returns to its section by itself. **Return now** brings it
  back early. Works for any account, not only Muse.

## Install on Ubuntu

Download the `.deb` from Releases, then:

```bash
sudo apt install ./multiagent-account-hub_1.5.1_amd64.deb
```

Open **Account Hub** from your apps, like Chrome.

## Run from source on Ubuntu / Linux

You need Node.js installed once. Then:

```bash
cd multiagent-account-hub
npm install
npm start
```

`npm install` downloads Electron one time, about 100 MB. After that the app
is free and works offline except for the platform pages themselves.

## Run on Windows

Install Node.js from nodejs.org, open PowerShell in this folder, then:

```powershell
npm install
npm start
```

## Use

1. Select a section, for example TikTok.
2. Click TikTok 1 and log in on TikTok's official page.
3. Click TikTok 2 and log in with the second account.
4. Use the tabs on top to switch open accounts. Ctrl+1 to Ctrl+0 also works.
5. Rename lets you set the name and the email label.
6. Logout clears only that account's login on this PC.
7. Hit limit moves the open account to Limit reached for the days you set.
   It returns automatically, even if the app was closed when time finished.
8. Remove deletes the account from the hub and clears its login on this PC.
   It does not delete the real platform account.

## Safety and honest limits

- Passwords are typed only into official platform pages, never into this app.
  The app never sees or stores your passwords.
- The email on a card is only a label you write to remember the account.
- Sessions and cookies stay in the app data folder on your PC. Do not share
  that folder with anyone.
- Accounts are separate inside the app, but they use the same PC and the same
  internet connection. This app does not hide accounts from platforms, does
  not bypass captchas or bans, and does not automate likes, follows,
  comments, or posting. It is a manual account manager.
- Opening many account tabs at once uses RAM. Close tabs you are not using.
