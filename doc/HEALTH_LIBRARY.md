# Health Library

## Overview

The Health Library is backed by MongoDB and served through the Express API. The React frontend provides bilingual listing and article-detail pages at `/en/health-library` and `/hi/health-library`. The unprefixed `/health-library` route remains available; choosing Hindi updates the URL and the saved language preference.

## Publishing and clinical review

Articles follow `draft` → `in_review` → `approved` → `published`. Administrators manage content at `/admin/health-library`; verified doctors review it at `/doctor-dashboard/health-library-reviews`. Doctor approval does not publish an article: an administrator must publish it afterward.

An approval requires the reviewing doctor's name and a professional qualification from the doctor's profile or doctor record. The API returns reviewer name, qualification(s), specialization, and review date for public article listings and details. These fields come from the persisted reviewer account; the seed does not invent reviewer credentials. Clinical edits to an approved or published article clear the prior review and require a new one.

The public library API exposes published articles only. Draft preview is restricted to non-production environments. `indexable` controls sitemap inclusion and does not change public visibility of a published article.

## Frontend behavior

- Language controls navigate between `/en/...` and `/hi/...`; explicit URL language wins on refresh.
- Article cards and detail pages show clinical reviewer information returned by the API.
- Detail pages include sharing, bookmarks, speech controls, reading progress, and localized metadata.
- The homepage emergency callback form/promise was removed. Emergency guidance is not an emergency-response service.

## Sitemap and robots

The backend serves `/sitemap.xml` as XML and `/robots.txt` as plain text. The Vercel config explicitly rewrites these paths to the Render backend before the SPA fallback. This routing change takes effect only after deploying the frontend. Verify the deployed response body and `Content-Type`; HTTP 200 alone does not confirm the right content.

After deployment, submit `https://swasthalife.vercel.app/sitemap.xml` in Google Search Console using an authorized site account. Search Console submission is a manual account action and is not performed by this code change.

## Seed data

Run from `backend/` after configuring MongoDB:

```powershell
npm run seed:health-library
```

The seed inserts missing draft articles and preserves existing records. Seeded articles are not publicly listed until reviewed and published.
