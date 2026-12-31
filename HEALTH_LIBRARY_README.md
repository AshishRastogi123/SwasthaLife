# Health Library README

## Summary

The SwasthaLife Health Library now includes:

- MongoDB-backed bilingual article records
- Public article listing, categories, featured/popular/search endpoints
- Authenticated bookmark APIs
- Admin create, edit, submit, publish, and archive workflows
- Verified-doctor approve/request-correction workflows
- Protected admin review queue at `/admin/health-library`
- Protected verified-doctor review page at `/doctor-dashboard/health-library-reviews`
- Idempotent 25-topic draft seed
- Bilingual library and article detail React routes
- Debounced search, category filtering, pagination, saved articles, sharing, and Web Speech controls
- Localized page metadata and article JSON-LD hooks
- `/sitemap.xml` and `/robots.txt`

## New and modified files

### Backend

- `backend/models/HealthArticle.js`
- `backend/models/HealthBookmark.js`
- `backend/services/healthLibraryService.js`
- `backend/controllers/healthLibraryController.js`
- `backend/routes/healthLibraryRoutes.js`
- `backend/seeds/healthArticles.js`
- `backend/app.js`
- `backend/package.json`

### Frontend

- `frontend/src/components/HealthLibrary.jsx`
- `frontend/src/components/HealthLibrary.css`
- `frontend/src/components/healthLibrary/HealthArticleDetails.jsx`
- `frontend/src/hooks/useSpeechSynthesis.js`
- `frontend/src/services/healthLibraryApi.js`
- `frontend/src/App.jsx`

### Documentation

- `HEALTH_LIBRARY_README.md`
- `doc/`

## Article seed

Run after MongoDB is configured:

```powershell
cd backend
npm run seed:health-library
```

The seed creates 25 draft articles if their slug does not already exist. It does not delete existing articles or overwrite reviewed/published content.

## API endpoints

Public:

- `GET /api/library`
- `GET /api/library/categories`
- `GET /api/library/featured`
- `GET /api/library/popular`
- `GET /api/library/search`
- `GET /api/library/:slug`
- `GET /api/library/:slug/related`

Authenticated:

- `GET /api/library/bookmarks`
- `POST /api/library/:id/bookmark`
- `DELETE /api/library/:id/bookmark`

Admin:

- `GET /api/library/admin`
- `POST /api/library`
- `PUT /api/library/:id`
- `PATCH /api/library/:id/submit-review`
- `PATCH /api/library/:id/publish`
- `PATCH /api/library/:id/archive`

Verified doctor:

- `GET /api/library/reviews/pending`
- `PATCH /api/library/:id/approve`
- `PATCH /api/library/:id/request-changes`

The publishing workflow is `draft` → `in_review` → `approved` → `published`. A doctor account must be verified before reviewing. An administrator can preview and edit bilingual article content, submit it for clinical review, then publish only after a doctor has approved it. Clinical edits to an approved or published article revoke the previous approval and return the article to review.

## Environment variables

Existing MongoDB and API variables remain required. For sitemap metadata, set:

```env
PUBLIC_SITE_URL=https://swasthalife.example
```

`FRONTEND_URL` is an existing fallback, but `PUBLIC_SITE_URL` is preferred for SEO.

## Publishing and medical review

The seed creates draft articles only. Publishing requires:

1. Admin submits for review.
2. An approved, verified doctor approves the article.
3. An admin publishes the approved article.

No reviewer identity, credential, or approval date is fabricated by the seed.

## Verification

- Frontend production build: passed
- Backend test suite: 42 tests passed, including draft privacy, role checks, approval-before-publish, and re-review after content edits
- Frontend source lint: the library implementation has no remaining known library-specific lint errors; the existing `AuthContext.jsx` fast-refresh export pattern still reports a repository lint warning/error
- Database seed: 25 draft records created successfully
- Development preview: verified with `GET /api/library?preview=1`
- Production-style public listing: verified as published-only

## Remaining deployment work

- Run medical review against each seed article before publication
- Configure `PUBLIC_SITE_URL`
- Configure real article images and localized alt text
- Add server-side prerendering or SSR if the deployment requires initial HTML article content
- Expand admin article editing to cover references, image uploads, SEO metadata, and complete structured article authoring
- Run Lighthouse and schema validators against the deployed URL
- Configure Search Console and analytics only with appropriate authorization and privacy controls
