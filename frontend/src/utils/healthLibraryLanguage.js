export function getHealthLibraryLanguage(pathname, fallback = "en") {
  const match = pathname.match(/^\/(en|hi)(?=\/|$)/);
  return match ? match[1] : fallback;
}

export function localizeHealthLibraryPath(pathname, language) {
  const unprefixed = pathname.replace(/^\/(en|hi)(?=\/|$)/, "");
  const libraryPath = unprefixed.startsWith("/health-library")
    ? unprefixed
    : "/health-library";
  return `/${language}${libraryPath}`;
}
