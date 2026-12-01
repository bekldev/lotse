import { type ReactNode, useEffect, useRef, useState } from "react";
import { type ApiError, get, type User, useLoad } from "./api";
import { ErrorNote, Spinner } from "./components/common";
import { MenuIcon, Sidebar } from "./components/Sidebar";
import { LOCALES, type Locale, useI18n } from "./i18n";
import logo from "./logo.svg";
import { NewProject } from "./pages/NewProject";
import { ProjectPage } from "./pages/Project";
import { Projects } from "./pages/Projects";
import { type Config, Settings } from "./pages/Settings";
import { Link, redirect, usePath } from "./router";

export function App() {
  const { t } = useI18n();
  const path = usePath().split("?")[0] ?? "/";
  const config = useLoad(() => get<Config>("/config"), []);
  const me = useLoad(() => get<{ user: User }>("/me"), []);
  // Providers used to have their own page; old links, bookmarks and returning sign-ins land on the settings.
  useEffect(() => {
    if (path === "/accounts") redirect(`/settings${location.search}${location.hash}`);
  }, [path]);

  if (config.error)
    return (
      <main className="page">
        <ErrorNote error={config.error} />
      </main>
    );
  if (!config.data || (me.loading && !me.data))
    return (
      <main className="page">
        <Spinner label={t("common.loading")} />
      </main>
    );

  // Not signed in: with single sign-on the only thing to do is to sign in.
  if ((me.error as ApiError | undefined)?.status === 401) {
    return (
      <main className="login">
        <div className="login-card">
          <img className="login-logo" src={logo} alt="" width={48} height={48} />
          <h1>{t("login.heading")}</h1>
          <p className="hint">{t("login.text")}</p>
          <a className="button button-primary" href={`/api/v1/auth/login?returnTo=${encodeURIComponent(location.pathname + location.search)}`}>
            {t("login.button")}
          </a>
          <p className="login-note hint">{t("login.note")}</p>
        </div>
        <LocaleSelect />
      </main>
    );
  }
  if (!me.data)
    return (
      <main className="page">
        <ErrorNote error={me.error} />
      </main>
    );
  const user = me.data.user;
  const project = path.match(/^\/projects\/([a-z0-9]+)$/)?.[1];

  return (
    <Shell path={path} version={config.data.version} user={config.data.auth === "oidc" ? user : undefined}>
      {project ? (
        <ProjectPage key={project} id={project} />
      ) : path === "/new" ? (
        <NewProject />
      ) : path === "/settings" || path === "/accounts" ? (
        <Settings me={user} config={config.data} />
      ) : (
        <Projects />
      )}
    </Shell>
  );
}

/** The sidebar next to the page. On phones a bar with a menu button replaces the sidebar until it is opened. */
function Shell({ path, version, user, children }: { path: string; version: string; user?: User; children: ReactNode }) {
  const { t } = useI18n();
  // The menu is open for the page it was opened on, so it closes by itself when a link is followed.
  const [openOn, setOpenOn] = useState<string>();
  // Forgotten once another page opens, so coming back to this page later does not open the menu again.
  if (openOn !== undefined && openOn !== path) setOpenOn(undefined);
  const open = openOn === path;
  const menuButton = useRef<HTMLButtonElement>(null);
  const sidebar = useRef<HTMLDivElement>(null);

  // Opening moves the focus into the menu; closing it brings the focus back to the menu button.
  const wasOpen = useRef(false);
  useEffect(() => {
    if (open) sidebar.current?.querySelector<HTMLElement>("a[href], button, input")?.focus();
    else if (wasOpen.current && (document.activeElement === document.body || sidebar.current?.contains(document.activeElement))) menuButton.current?.focus();
    wasOpen.current = open;
  }, [open]);
  // Growing the window past phone width leaves no menu to close.
  useEffect(() => {
    const phone = matchMedia(`(max-width: ${PHONE_WIDTH})`);
    const update = () => {
      if (!phone.matches) setOpenOn(undefined);
    };
    phone.addEventListener("change", update);
    return () => phone.removeEventListener("change", update);
  }, []);

  const close = () => setOpenOn(undefined);

  return (
    <div className="shell">
      <a href="#main" className="skip-link">
        {t("nav.skip")}
      </a>
      <header className="mobile-bar" inert={open}>
        <button
          ref={menuButton}
          type="button"
          className="button-quiet mobile-menu"
          aria-expanded={open}
          aria-controls="sidebar"
          onClick={() => setOpenOn(path)}
        >
          <MenuIcon />
          {t("nav.menu")}
        </button>
        <Link to="/" className="brand">
          <img src={logo} alt="" width={20} height={20} />
          Lotse
        </Link>
      </header>
      <Sidebar ref={sidebar} path={path} version={version} user={user} open={open} onClose={close} />
      {open && <button type="button" className="sidebar-backdrop" tabIndex={-1} aria-label={t("nav.closeMenu")} onClick={close} />}
      <main id="main" tabIndex={-1} inert={open}>
        {children}
      </main>
    </div>
  );
}

/** Below this width the sidebar becomes a menu; keep in step with styles.css. */
const PHONE_WIDTH = "48rem";

function LocaleSelect() {
  const { t, locale, setLocale } = useI18n();
  return (
    <span className="locale">
      <label className="sr-only" htmlFor="locale">
        {t("nav.language")}
      </label>
      <select id="locale" value={locale} onChange={(e) => setLocale(e.target.value as Locale)}>
        {LOCALES.map((l) => (
          <option key={l.id} value={l.id}>
            {l.name}
          </option>
        ))}
      </select>
    </span>
  );
}
