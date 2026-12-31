# SEO Implementation

## Frontend article URLs

Health Library listing and detail routes support `/en/health-library/...` and `/hi/health-library/...`. Selecting Hindi navigates to the `/hi/` URL and persists the preference; the URL takes precedence when a localized route is loaded or refreshed. Article pages update their canonical, hreflang, description, robots, Open Graph, and JSON-LD metadata in the browser.

The static homepage document includes its own title, description, canonical URL, and Open Graph title, description, URL, type, and site name so crawlers receive metadata before the React app loads.

## Sitemap and robots routing

The Express backend provides `/sitemap.xml` and `/robots.txt`. The sitemap includes the canonical homepage (`https://swasthalife.vercel.app/`) and published, indexable article routes. Vercel previously routed sitemap and robots paths through the SPA catch-all, causing HTML to be returned with HTTP 200. `frontend/vercel.json` now places explicit rewrites to the Render backend before the catch-all.

The routing fix is local until the frontend is deployed. After deployment verify:

- `https://swasthalife.vercel.app/sitemap.xml` returns XML (not the SPA HTML).
- `https://swasthalife.vercel.app/robots.txt` returns plain text (not the SPA HTML).
- Both responses have suitable content types.

Then submit `https://swasthalife.vercel.app/sitemap.xml` in Google Search Console. This requires an authorized account and has not been submitted by this change.

## Clinical review metadata

Public article list and detail responses include the persisted reviewer name, professional qualification(s), specialization, and review date. Clinical approval rejects a reviewer record without a name or qualification. Doctor approval and administrator publication remain separate workflow steps.

## Limitations

Article metadata is currently set by client-side React after page load; this is not server-side rendering. Deployment and Search Console verification are still required before claiming that search crawlers receive the intended responses or have indexed the pages.
