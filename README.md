# RTDC Content Management UI

Admin interface for the RTDC content management API. The app is built with React, TypeScript, Vite, TanStack Router, TanStack Query, Ant Design, Tailwind CSS, and TipTap.

## What This App Does

- Manage websites and website-level settings.
- Create and edit dynamic content schemas.
- Create draft and published content entries.
- Manage media folders and uploads.
- Manage translations, roles, users, profile details, and audit logs.
- Explore generated content/API endpoints for each website.

## Prerequisites

- Node.js 22 or newer.
- npm.
- The RTDC API running locally or available behind the same `/api` path.

For local development, the API is expected at:

```bash
http://localhost:5091
```

That matches `../rtdc-contentmanagement-api/Properties/launchSettings.json`.

## Local Setup

Install dependencies:

```bash
npm install
```

Start the API in another terminal:

```bash
cd ../rtdc-contentmanagement-api
dotnet run --launch-profile http
```

Start the UI:

```bash
npm run dev
```

Open:

```bash
http://localhost:5173
```

## API Proxy

The UI uses relative `/api/...` requests. In development, Vite proxies those requests to the API:

```ts
server: {
  port: 5173,
  proxy: {
    "/api": {
      target: "http://localhost:5091",
      changeOrigin: true,
      secure: false,
    },
  },
}
```

If the API runs on a different local port, update `vite.config.ts`.

## Login

The login page posts to `/api/auth/login`. On success:

- the access token is stored in browser local storage as `jwt`;
- the API sets an HTTP-only `refresh_token` cookie;
- failed admin requests trigger `/api/auth/refresh` automatically.

Local development credentials come from the API's `appsettings.Development.json`. At the time of writing, the seeded default is:

```text
username: admin
password: admin123
```

Change those before using any shared or production environment.

## Available Scripts

Run the development server:

```bash
npm run dev
```

Create a production build:

```bash
npm run build
```

Run ESLint:

```bash
npm run lint
```

Preview the built app locally:

```bash
npm run preview
```

## Production Build

The production build outputs static files to `dist/`.

```bash
npm run build
```

The app does not currently depend on `VITE_*` runtime variables. API calls stay relative to `/api`, so production hosting should serve the UI and proxy `/api` to the backend.

## Docker Deployment

The included `Dockerfile` builds the app with Node 22 and serves it with Nginx on port `18081`.

```bash
docker build -t rtdc-contentmanagement-ui .
docker run --rm -p 18081:18081 rtdc-contentmanagement-ui
```

The Nginx config:

- serves the static app from `/usr/share/nginx/html`;
- caches hashed assets under `/assets/`;
- avoids caching `index.html`;
- proxies `/api/` to `http://api:18080`;
- falls back to `index.html` for client-side routes.

When using the root `docker-compose.yml`, the UI container expects an API service named `api` on the same Docker network.

## Troubleshooting

- If login fails locally, confirm the API is running at `http://localhost:5091`.
- If API requests return CORS errors, check `Cors:AllowedOrigins` in the API config includes `http://localhost:5173`.
- If refresh/logout does not work, make sure browser requests include credentials and the API is reachable through the same `/api` path.
- If direct page refreshes return 404 in production, check that the hosting layer falls back to `index.html`.
- If the production UI cannot reach the API, check the Nginx `/api/` proxy target and Docker service name.
