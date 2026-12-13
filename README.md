# Full Day

A daily checklist where every task is worth points. Reach 100 (and finish your must-dos) and the day counts as a full day.

## Put it on your phone

1. Open the site in Safari on your iPhone.
2. Tap the Share button, then **Add to Home Screen**.
3. From then on, open it from the home screen icon. Safari and the home screen app keep separate copies of your data, so stick to the icon.

On Android, open it in Chrome and choose **Install app** from the menu.

## How it works

- **Today**: tap a task when you finish it. Repeatable tasks count each tap, up to their daily limit. The minus button takes one back.
- **Slip-ups** take points away.
- **Must-dos**: a day only counts as full when every must-do on that day's list is done, even if you're past 100. Tap **Edit** next to the must-dos on Today (or **Must-dos** on the Tasks screen) to switch any task between must-do and optional.
- **Your own tasks**: tap **Add a task to your list** on Today, or **New task** on the Tasks screen.
- **Time periods**: give any task dates under **Time period**, like SIE study from Jan 1 for 2 months. It only shows up between those dates.
- **School day / Off day**: tasks can show on every day, school days only, off days only, or days you pick. Tap the pill at the top of Today to switch a single day, like a break or a holiday.
- **One-time tasks** show up on a single day only.
- **History** shows your streaks, the last 7 days, and a calendar where full days light up. Tap any day to see it or fix it.
- A new day starts at 3:00 AM by default, so late-night homework still counts for the day you did it. You can change this in Settings.

## Your data

Everything is saved on the device in the browser's local storage. Without sync, nothing is sent anywhere. Use **Settings > Save a backup file** now and then, and **Restore from a backup file** to move to a new device.

## Sync between your Mac and phone (optional)

Sync keeps one meter across your devices by saving it to a **private** GitHub repo that only your key can open.

1. Create a private repo named `full-day-data`.
2. Create a fine-grained personal access token at github.com/settings/personal-access-tokens/new: set Expiration to the longest option, Repository access to only `full-day-data`, and Repository permissions → Contents to **Read and write**.
3. In Full Day, open **Settings > Sync > Set up sync**, and paste the repo name and the token.
4. On your other device, choose **Copy setup code** on the first one, then paste that code under **Set up sync** on the second.

Each device pulls, merges, and pushes a single `full-day.json` file. Check-offs from both devices combine, unchecks carry over, and a one-time task checked on both devices counts once. The key is stored only on your devices, never in this repo.

## Updating the app

When any file changes, bump the version number in `app.js` (`APP_VERSION`), in `index.html` (the `?v=` on `styles.css` and `app.js`), and in `sw.js` (`VERSION` and the `CORE` list) so phones pick up the new files.

The Archivo font is licensed under the SIL Open Font License (see `fonts/OFL-LICENSE.txt`).
