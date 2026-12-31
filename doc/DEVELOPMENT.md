# Development and Verification

## Prerequisites

- Node.js and npm
- MongoDB for the backend
- Optional Supabase configuration for doctor verification storage
- Optional Brevo configuration for email and OTP delivery
- Optional Google OAuth credentials

## Frontend

```powershell
cd frontend
npm install
npm run dev
```

Build:

```powershell
cd frontend
npm run build
```

Lint:

```powershell
cd frontend
npm run lint
```

## Backend

```powershell
cd backend
npm install
npm start
```

Run tests:

```powershell
cd backend
npm test
```

The backend loads `backend/.env` and serves the API on `PORT`, which defaults to `3000`.

## Environment split

Frontend variables are exposed through Vite and must use the `SWASTHA_`/`VITE_` conventions already used by the repository.

Backend-only secrets must remain in `backend/.env` or the backend deployment environment. Do not place service-role keys, OAuth client secrets, chatbot tokens, or email provider keys in frontend variables.

For cross-origin frontend and backend deployments, configure:

- `SWASTHA_API_URL` in the frontend build
- `CORS_ORIGINS` in the backend
- `FRONTEND_URL` in the backend
- appropriate secure cookie settings

## Health Library verification

Verify the current static implementation by opening:

```text
/health-library
```

Check:

1. English and Hindi switching
2. Category filtering
3. Search across article title and summary
4. Empty-state behavior
5. Mobile navigation and footer rendering
6. Browser focus and keyboard operation of buttons

This verification does not test a live article database because the current page uses static frontend data.
