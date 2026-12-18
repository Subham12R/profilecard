# Profile Card

A digital business card you can share by link, QR code or NFC. Update your profile at the same address so the QR code on your printed cards keeps working.

**[View Subham’s card](https://profilecard.monostack.in/p/6feff92aeae0ee0de812ed3f)** · [Create your card](https://profilecard.monostack.in/register) · [Sign in](https://profilecard.monostack.in/login)

<p align="center">
  <img src="docs/profile.png" width="45%" alt="Light theme showing a sample profile with an illustrated portrait, bio, skills and contact buttons">
  <img src="docs/qr.png" width="45%" alt="Dark theme showing the back of the card with a QR code linking to Subham’s profile">
</p>

*Example views with sample details. Tap the card to flip it, or use the QR button below it.*

## Make your card

1. **Start with your details.** Register with your name, title, location, a short bio and three to eight skills.
2. **Personalize the front.** Crop your photo, preview changes as you type and add up to four links. Mix social profiles with a portfolio, booking page or custom URL.
3. **Publish when ready.** Saving changes keeps a draft on your device. Flip the card and choose **Publish card** to make it public. Anyone with the link can see your card email and selected links.
4. **Share it.** Copy the link, save the QR image or download a two-sided PDF for printing. On a compatible device, choose **Write NFC** to program a blank tag.

To change a live card, open the [editor](https://profilecard.monostack.in/edit), save your edits and choose **Update published card** on the back.

## Self-hosting

<details>
<summary>Local setup, account behavior and Dokploy deployment</summary>

### Run locally

Use Node 24 and a running MongoDB instance. Run `npm ci` and `npm start`, then open http://localhost:3000. The server defaults to `mongodb://127.0.0.1:27017/profilecard`. Set `MONGODB_URI` with a database name and optionally `PORT` in the server environment or in the project’s .env file. Restart the server after changes. Exported variables take precedence. Keep credentials out of client files.

### Accounts and publishing

Set `JWT_SECRET` to a random secret of at least 32 characters in the server environment or .env. Generate one with `openssl rand -hex 32`. Without a configured secret, sessions expire on restart. All replicas must use the same secret.

Register at `/register` or sign in at `/login`. Registration creates a private starter card from your details. Open the question mark in the editor to replay the first-use tips. The owner editor lives at `/edit`. One account manages one card. A new login invalidates the previous session. Sessions use an eight-hour HttpOnly JWT cookie. Sign out revokes that session. Use localhost for development and HTTPS in deployment. No password recovery or email verification is provided.

To keep a pre-login card URL, register from the browser that published it and check the import option. The original edit key must match a profile in the configured database. Registration binds the card to the account once.

Save changes stores an account-specific local draft. Publishing writes the profile to MongoDB. Choose Update published card to replace it at the same address. Public pages show the card email and social links. Account controls, NFC writing and downloads stay in the owner view. Edit the profile on the private page. A local draft stays on the device after sign-out.

The profiles collection holds one document per key with an embedded binary JPEG. Replacing the document removes previous photo bytes from the active record. Removing the image stores null and displays initials. Database backups and replication logs follow the database operator's retention settings.

For sharing, serve the Node app at a stable public HTTPS origin. QR and NFC use that origin. Use Write NFC with a blank tag on a compatible browser or copy the profile URL into a tag writer. Anyone with the URL can read the profile. Registration is open. Apply deployment-level request limits and monitor storage usage.

### Deploy with Dokploy

1. Give the Dokploy GitHub integration access to your repository. Create a Docker Compose service from branch `main` with compose path `./docker-compose.yml`.
2. Set `MONGODB_URI` to your existing MongoDB connection string including the database name. Set `JWT_SECRET` to a stable secret generated with `openssl rand -hex 32`.
3. Add an HTTPS domain for service `app` on container port `3000` with path `/`. Enable TLS and deploy. There are no published host ports.
4. Open `/register`, create a card, publish it and test its QR code on your domain.

Compose runs only the app. Accounts, cards and photos use the database selected by the URI. Ensure the Dokploy server can reach MongoDB and has read/write access. If your provider uses an IP allowlist, add the server’s outbound IP.

</details>
