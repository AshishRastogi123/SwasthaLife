import { useEffect } from "react";

const SITE_ORIGIN = "https://swasthalife.vercel.app";
const SOCIAL_IMAGE = `${SITE_ORIGIN}/favicon-192x192.png`;

const setMeta = (selector, attribute, value) => {
  let element = document.head.querySelector(selector);
  if (!element) {
    element = document.createElement("meta");
    const [key, name] = selector.match(/(name|property)="([^"]+)"/).slice(1);
    element.setAttribute(key, name);
    document.head.appendChild(element);
  }
  element.setAttribute(attribute, value);
};

export default function PageMeta({ title, description, canonicalPath }) {
  useEffect(() => {
    const canonical = `${SITE_ORIGIN}${canonicalPath}`;
    document.title = title;
    setMeta('meta[name="description"]', "content", description);
    setMeta('meta[property="og:type"]', "content", "website");
    setMeta('meta[property="og:site_name"]', "content", "SwasthaLife");
    setMeta('meta[property="og:title"]', "content", title);
    setMeta('meta[property="og:description"]', "content", description);
    setMeta('meta[property="og:url"]', "content", canonical);
    setMeta('meta[property="og:image"]', "content", SOCIAL_IMAGE);
    setMeta('meta[name="twitter:card"]', "content", "summary");
    setMeta('meta[name="twitter:title"]', "content", title);
    setMeta('meta[name="twitter:description"]', "content", description);
    setMeta('meta[name="twitter:image"]', "content", SOCIAL_IMAGE);

    let canonicalTag = document.head.querySelector('link[rel="canonical"]');
    if (!canonicalTag) {
      canonicalTag = document.createElement("link");
      canonicalTag.rel = "canonical";
      document.head.appendChild(canonicalTag);
    }
    canonicalTag.href = canonical;
  }, [canonicalPath, description, title]);

  return null;
}
