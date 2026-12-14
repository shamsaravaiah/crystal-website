# UNIQUE ALL IN ONE — Crystal & Jewelry Store

Professional storefront for [UNIQUE ALL IN ONE](https://www.instagram.com/unique.all.in.one/) with an admin panel for uploading product photos.

## Quick start

```bash
cd website
npm install
npm run seed
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Render deploy

- **Root Directory:** `website`
- **Build Command:** `npm install --include=dev && npm run build`
- **Start Command:** `npm start`

Product data uses a JSON file store (`data/products.seed.json`) — no native SQLite.

Set these environment variables on Render:

- `ADMIN_USERNAME`
- `ADMIN_PASSWORD_HASH` (from `npm run hash-password`)
- `JWT_SECRET` (long random string)
- `NODE_ENV=production`
- `NODE_VERSION=20`

## Admin

- URL: `/admin` (not linked in the public footer)
- Credentials live only in `.env.local` / host env — never commit them

### Security notes

- Password verified with **bcrypt** (`ADMIN_PASSWORD_HASH`)
- Login rate-limited: **3 attempts / 15 min**, then **30 min** lockout
- Sessions: httpOnly + SameSite=strict, **2 hour** expiry
- Middleware guards `/admin` pages and mutating product/upload APIs
- Same-origin checks on login and admin write APIs
- Security headers: CSP, X-Frame-Options, nosniff, Referrer-Policy
- `X-Powered-By` disabled

Rotate credentials:

```bash
npm run hash-password -- "your-strong-password"
openssl rand -hex 48
# paste ADMIN_PASSWORD_HASH and JWT_SECRET into .env.local / Render
```

## Features

- Branded crystal / jewelry storefront (EN / NL)
- Collection with category filters
- Product pages with multi-image galleries
- Contact + KVK details
- Admin upload / manage products
