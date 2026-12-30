# Four Wings — Vercel edition (v5)

This is a native Next.js App Router project for Vercel. It replaces the older
Vinext/Cloudflare-specific runtime. Existing V4 installations are not migrated
automatically. This edition uses PostgreSQL (Neon) and private Vercel Blob.

## 1. Prepare GitHub

Extract this archive. The contents of the Four-Wings-Vercel folder must be at
the repository root, where package.json is. Keep your old project backed up
or use a new branch. Replace the old source rather than merging the two
frameworks. Keep the .git folder if updating an existing checkout. Never
commit environment files or actual account records.

## 2. Prepare a database and private photo storage

- In the Vercel dashboard, create or select a Neon PostgreSQL database through
  Marketplace and connect it to your project. Set the `DATABASE_URL`
  environment variable to your Neon connection string if the integration
  has not already provided it.
- Open the Neon SQL Editor for that database. Open `db/schema.sql` in the
  project folder, copy all its SQL, paste it into the SQL Editor, and run it.
  This creates the needed empty tables and indexes. It is safe to execute
  again; do not run destructive reset queries.
- In Vercel Storage, create a **Private** Blob store and connect it to this
  project. Ensure `BLOB_READ_WRITE_TOKEN` is configured. Do not create a
  public store for cleaning evidence.
- Generate a private first-owner setup key in your local terminal:
  `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
  Save the result securely, and add it to Vercel Environment Variables as
  `OWNER_SETUP_TOKEN`. The setup key is not your account password.
- All three environment variables must be set for the Production
  environment. For previews, use isolated databases/storage if needed.
  Never share or commit these secrets.

## 3. Build and deploy on Vercel

Import the GitHub repository. Choose **Next.js** as the Framework Preset,
Root Directory `./`, Node.js **22.x**. Use default Install, Build and Output
settings (build runs `npm run build`, i.e. `next build`; output is `.next`).
Deploy or redeploy after configuring environment variables. Do not run vinext,
set output to dist, or create a static export: the app has a server API.

For actual commercial use, check the Vercel plan requirements (Hobby is for
personal/non-commercial use). Review Neon and Blob plans and usage limits.

## 4. Create your own account

Open the HTTPS production deployment. The first screen requests your full
name, private owner setup key, email and password (at least 12 characters).
Create the first owner account. Thereafter sign in using your own email and
password; the owner can add or remove administrator accounts. The setup key
can be removed from Vercel after creating the owner and redeploying.

Add a site, add each cleaning location, and download the site's QR code.
A cleaner opens the QR link, enters their name, and attaches 1–5 photos to
every location before submitting. A dedicated location QR is also available.
Photos are uploaded in individual requests and finalized together; individual
photos are compressed where possible and limited to 3 MB, with a 40 MB
combined checklist limit. Staff do not need accounts. Admin-only photo access
is enforced by the server. Do not share QR URLs publicly.

## 5. Change the company logo

Replace `public/logo.png` with your own PNG image (same name). The logo links
back to the homepage. Edit `public/favicon.svg` if changing the browser tab
icon, and `app/layout.tsx` if changing the site title.

## Local development

Use Node 22.x. Copy `.env.example` to `.env.local`, fill in your development
database, private Blob token, and setup key. Run:

```sh
npm ci
node --env-file=.env.local scripts/db-init.mjs
npm run dev
```

Open http://localhost:3000. The development app still needs the connected
database and private Blob store. For a production-style local build run
`npm run build` and `npm start`. `npm test` runs account and photo validation
tests.

## Operations

Keep a database and photo retention/backup plan. The app keeps submitted
photos in the private Blob store. Abandoned temporary uploads expire after
one hour and are cleaned opportunistically during subsequent uploads.
Changing the production URL requires regenerating QR codes for that URL.
