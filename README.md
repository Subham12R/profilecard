# Profile card

Use Node 24 and a running MongoDB instance. Run `npm ci` and `npm start`, then open http://localhost:3000. The server defaults to `mongodb://127.0.0.1:27017/profilecard`. Set `MONGODB_URI` with a database name and optionally `PORT` in the server environment or in the project’s .env file. Restart the server after changes. Exported variables take precedence. Keep credentials out of client files.

## Accounts and publishing

Set `JWT_SECRET` to a random secret of at least 32 characters in the server environment or .env. Generate one with `openssl rand -hex 32`. Without a configured secret, sessions expire on restart. All replicas must use the same secret.

Register at `/register` or sign in at `/login`. Registration creates a private starter card from your details. Open the question mark in the editor to replay the first-use tips. The owner editor lives at `/edit`. One account manages one card. A new login invalidates the previous session. Sessions use an eight-hour HttpOnly JWT cookie. Sign out revokes that session. Use localhost for development and HTTPS in deployment. No password recovery or email verification is provided.

To keep a pre-login card URL, register from the browser that published it and check the import option. The original edit key must match a profile in the configured database. Registration binds the card to the account once.

Save changes stores an account-specific local draft. Publishing writes the profile to MongoDB. Choose Update published card to replace it at the same address. Public pages show the card email and social links. Account controls, NFC writing and downloads stay in the owner view. Edit the profile on the private page. A local draft stays on the device after sign-out.

The profiles collection holds one document per key with an embedded binary JPEG. Replacing the document removes previous photo bytes from the active record. Removing the image stores null and displays initials. Database backups and replication logs follow the database operator's retention settings.

For sharing, serve the Node app at a stable public HTTPS origin. QR and NFC use that origin. Use Write NFC with a blank tag on a compatible browser or copy the profile URL into a tag writer. Anyone with the URL can read the profile. Registration is open. Apply deployment-level request limits and monitor storage usage.

## Deploy with Dokploy

1. Give the Dokploy GitHub integration access to this private repository. Create a Docker Compose service from branch `main` with compose path `./docker-compose.yml`.
2. In Environment, add the three keys in `.env.example`. Run `openssl rand -hex 32` separately for each value. Use hex to keep the database URL valid.
3. Add an HTTPS domain for service `app` on container port `3000` with path `/`. Enable TLS and deploy. There are no published host ports.
4. Open `/register`, create a card, publish it and test its QR code on your domain.

MongoDB starts empty. Existing local accounts, cards and photos are not transferred. Back up the `mongo-data` volume before migrations. MongoDB creates credentials on first startup only. Keep them stable across deploys and change them in MongoDB as well if rotating. Keep the JWT secret stable to preserve sessions.
