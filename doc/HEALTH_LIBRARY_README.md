# Health Library Reference

## Features

- MongoDB-backed bilingual articles with listing, category, featured, popular, and search APIs
- Protected admin creation, editing, review submission, publishing, and archive workflow
- Verified-doctor clinical approval and correction requests
- Reviewer name, professional qualification(s), specialization, and review date returned in public list/detail responses
- Bilingual library/detail routes, search, categories, pagination, bookmarks, sharing, and text-to-speech
- Localized client-side metadata and article JSON-LD
- Backend sitemap and robots endpoints, proxied through explicit Vercel rewrites

## Article workflow

`draft` → `in_review` → `approved` → `published`

Doctor approval requires the doctor's persisted name and qualification. Approval does not publish an article; an administrator publishes it separately. Substantive changes to an approved or published article revoke the previous review.

The public API returns published articles only. Seeded articles are drafts and are not public until reviewed and published.

## Seed data

From `backend/`, with the MongoDB environment configured:

```powershell
npm run seed:health-library
```

The operation inserts missing records and does not overwrite existing articles.

## API endpoints

Public:

- `GET /api/library`
- `GET /api/library/categories`
- `GET /api/library/featured`
- `GET /api/library/popular`
- `GET /api/library/search`
- `GET /api/library/:slug`
- `GET /api/library/:slug/related`

Authenticated bookmarks:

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

## Production checks remaining

Deploy the Vercel configuration, confirm `/sitemap.xml` returns XML and `/robots.txt` returns plain text with appropriate content types, then submit `https://swasthalife.vercel.app/sitemap.xml` in Google Search Console using an authorized account. These deployment/account actions have not been performed by this code change.
