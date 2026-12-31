# Health Library Implementation

## Overview

The current Health Library is a bilingual, frontend-only educational information page available at `/health-library`.

It is integrated through the existing React application, navigation, mobile navigation, and shared care-page styling.

## Implemented features

- English and Hindi language switching
- Language-specific article titles and summaries
- Category filtering
- Client-side text search
- English, Hindi, and category-text matching
- Responsive article cards
- Empty search state
- Localized medical-review availability notice
- Localized general health disclaimer
- Footer and existing application navbar integration
- Route-based lazy loading through `App.jsx`
- Shared `CarePages.css` styling

## Article data

The current implementation contains four static article records in `frontend/src/components/HealthLibrary.jsx`:

1. Everyday habits for heart health
2. Understanding blood pressure checks
3. Preparing for a preventive health visit
4. Building a regular sleep routine

The records contain `title`, `summary`, `category`, and `id` fields for English and Hindi. They are data held in the frontend and are not currently fetched from MongoDB.

## User interface

Relevant files:

- `frontend/src/components/HealthLibrary.jsx`
- `frontend/src/components/CarePages.css`
- `frontend/src/App.jsx`
- `frontend/src/components/Navbar.jsx`
- `frontend/src/components/Footer.jsx`
- `frontend/src/components/MobileBottomNav.jsx`

The page uses the existing Bootstrap, Bootstrap Icons, React Router, and application theme conventions. Category and language controls use accessible buttons with `aria-pressed`. The article region and search labels include localized text.

## Search behavior

Search is:

- Debounced only implicitly through React state updates; there is no timer or server request
- Case-insensitive using `toLocaleLowerCase()`
- A substring match across the localized title, summary, English category, and Hindi category label
- Combined with category filtering

Clearing the search field restores articles in the selected category.

## Disclaimer

The library makes clear that its content is general health information, not a diagnosis or personalized medical advice. It also directs users to seek emergency assistance for an emergency.

## Current limitations

The following features from the larger Health Library specification are not implemented in the current codebase:

- MongoDB article models and library REST APIs
- Article detail routes or per-article pages
- 25-article seed collection
- Publishing and medical-review workflow
- Backend article validation and permissions
- Bookmarks and saved-article APIs
- Search suggestions or search history
- Featured and popular article sections
- Reading-time and view-count sorting
- Pagination or Load More
- Recently viewed history
- Article sharing or text-to-speech
- Table of contents or reading progress
- English/Hindi content loaded from a database
- Admin or doctor article-management dashboards
- Dynamic sitemap or hreflang SEO
- Server-side article HTML

These features require a separate implementation before they should be described as available.
