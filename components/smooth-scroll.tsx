/** Goes to a section with the browser's own scrolling, which never lags behind the wheel. */
export function scrollToSection(id: string) {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.getElementById(id)?.scrollIntoView({ behavior: calm ? "auto" : "smooth" });
}
