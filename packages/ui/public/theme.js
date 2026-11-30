// The stored appearance (src/theme.ts), applied before the first paint so a dark page does not flash
// white while the app loads. A file of its own, because the content security policy forbids inline scripts.
try {
  const theme = localStorage.getItem("lotse.appearance");
  if (theme === "light" || theme === "dark") document.documentElement.dataset.theme = theme;
} catch {}
