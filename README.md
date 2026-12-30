# Four Wings – Cleaning Operations (local development project)

This is the source code of the Four Wings photo-evidence web app. This export is configured for local testing, with a fresh local database and local image storage. It is independent of the published Four Wings Site.

## Requirements

- Node.js 24 LTS (recommended) or a compatible Node version meeting package.json's engine requirement.
- npm (included with Node.js).
- Internet access for the initial dependency install.

## Start on Windows

1. Extract the ZIP.
2. Open the `Four-Wings-Local` folder in Visual Studio Code.
3. Open Terminal > New Terminal (PowerShell or Command Prompt).
4. Run these commands in order:

```powershell
npm ci
npm run db:local
npm run dev:local
```

Open **http://127.0.0.1:5173/**. If the terminal prints a different port (e.g. 5174), use that port instead. Keep the terminal open. Use Ctrl+C to stop.

You can also double-click `START_LOCAL_WINDOWS.bat` after installing Node.js. The batch file installs dependencies when missing, applies migrations, and starts the server.

The same three npm commands work on macOS and Linux. On later runs you normally only need `npm run dev:local`; run `npm run db:local` when migrations change.

## Updating an existing local project

If you tested an earlier export, stop its server and back up the old folder first.
Extract this ZIP to a new folder. To retain old sites, QR tokens, cleaning records
and photos, copy the old project's **.wrangler/state** directory to the same
location in the new project before starting it. Run `npm ci`, then
`npm run db:local`, then `npm run dev:local`. The new SQL migration adds the
independent account and session tables without changing those records.

The first launch uses the new owner-account setup, even if you already used the
previous mock ChatGPT sign-in. Old ChatGPT-based admin entries are not used by
the new login; create the owner and any other admins again.

## Create your Four Wings account

1. Open **http://127.0.0.1:5173/** on the computer running the app.
2. On the **Create your owner account** screen, enter your name, email address
   and a password of at least 12 characters. Use your own strong, unique password.
3. Click **Create account**. You are signed in as the workspace owner.
4. The next time, sign in using the same email and password.
5. To create another administrator, open **Admins > Add admin**, and enter their
   name, email and initial password. Share the password securely.
6. Use the sign-out button at the bottom of the sidebar to end your session.

There is no ChatGPT login, external identity provider, default password, or
public administrator sign-up. Only the first setup is available without admin
access, on the local computer. Passwords are stored as salted scrypt hashes,
sessions expire after seven days, and cookies are HTTP-only. Removing an admin
revokes their access and sessions. Accounts are stored in the local database.
There is no email-based password reset or email verification in this local
version, so keep credentials somewhere safe. Never expose this development
server to the public internet.

Cleaning staff do not need accounts: they can submit via active QR links, but
cannot see admin records or photos.

## Test the full workflow

1. From Overview, click **Add site**. Enter a test site name and address.
2. Open the new site and add one or more cleaning locations, e.g. Reception or Bathroom.
3. Click **Site QR code**. Open its submission page or copy the link.
4. Open the link in a private/incognito browser window to simulate a cleaner who is not signed in. Enter a name and add 1–5 JPG/PNG/WebP photos for every active cleaning location. Each location has its own camera and file buttons.
5. Once every location has evidence, click **Submit all photos** and verify the success page lists all uploaded areas.
6. Back in the admin dashboard, click the refresh button and review the submission under **Submissions**. Open it to view or download the evidence.
7. Test a location-specific QR code. The page should display just that location.
8. Archive a location or site to check that the associated code can no longer accept new submissions; its historic evidence is retained. Restore it to re-enable it.

## Testing from a phone on the same Wi-Fi (optional)

The default server listens only on the computer. QR links based on localhost/127.0.0.1 will not work on another device.

For temporary LAN testing on a trusted private network, stop the local server and run:

```powershell
npm run dev -- --host 0.0.0.0
```

Keep the admin dashboard on `http://127.0.0.1:5173/`, and copy a site/area QR link. Replace only its hostname (127.0.0.1) with your computer's local Wi-Fi IPv4 address (find it using `ipconfig` on Windows). Open the modified link on the phone. Do not expose development mode to the internet; restrict the firewall to the private network. Local admin sign-in over HTTP remains loopback-only; use the computer running the server for administrator access. Mobile camera behavior depends on browser permissions and HTTPS; choosing an existing photo should work.

Each site checklist saves one evidence record per completed area, sharing a submission timestamp. Notes apply to the entire checklist. The combined photo limit is 40 MB (up to 5 images per area), and every area must contain at least one image.

## Local data

- D1 (SQLite-compatible database) and R2 (object storage) are simulated locally by Cloudflare's tooling.
- The `npm run db:local` command applies the supplied SQL migrations using the local-only Wrangler configuration and records applied migrations.
- Your site's data and images are stored in `.wrangler/state`. They persist between local restarts.
- Nothing is synced to the hosted app. The ZIP does not contain real customer records, production credentials, or submitted photos.
- To reset test data, stop the server and move or back up the `.wrangler/state` folder, then rerun `npm run db:local`. This creates an empty local database.

## Project structure

- `app/page.tsx` – dashboard, QR-code management, mobile submission form.
- `app/globals.css` – responsive styles.
- `app/api/ops/route.ts` – authorized admin operations, site/area data and image uploads.
- `lib/local-accounts.ts` – password hashing, session cookies and independent account helpers.
- `db/schema.ts` and `drizzle/` – table definitions and SQL migrations.
- `lib/qr.ts` – self-contained QR generator.
- `worker/index.ts` – Worker entry point.
- `vite.config.ts` – local Worker, D1 and R2 simulation without external authentication.
- `wrangler.local.json` – local-only migration configuration.

This export includes the original application source plus local-development convenience configuration. Hosting identity was omitted; it cannot overwrite the published Site using this configuration. The independent login is intended for local use. Public deployment would require a separate production setup and security review, HTTPS, secure account provisioning/recovery, stronger abuse controls, and durable storage. See README-FRAMEWORK.md for the original framework starter documentation; its general hosting steps are not required for local testing.
