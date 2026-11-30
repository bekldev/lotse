import { type KeyboardEvent, type ReactNode, type RefObject, useState } from "react";
import { get, type Project, post, type User, useLoad } from "../api";
import { useI18n } from "../i18n";
import logo from "../logo.svg";
import { Link } from "../router";

/** Line icons in the text colour; decorative, so screen readers skip them. */
function Icon({ children }: { children: ReactNode }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
      {children}
    </svg>
  );
}
export const PlusIcon = () => (
  <Icon>
    <path d="M12 5v14M5 12h14" />
  </Icon>
);
const SearchIcon = () => (
  <Icon>
    <circle cx="11" cy="11" r="6.5" />
    <path d="m16 16 4 4" />
  </Icon>
);
const PlugIcon = () => (
  <Icon>
    <path d="M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4" />
  </Icon>
);
const GearIcon = () => (
  <Icon>
    <circle cx="12" cy="12" r="3" />
    <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" />
  </Icon>
);
export const MenuIcon = () => (
  <Icon>
    <path d="M4 7h16M4 12h16M4 17h16" />
  </Icon>
);

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? (parts.at(-1)?.[0] ?? "") : "")).toUpperCase() || "?";
}

/**
 * The app's navigation: the brand, "New app", the searchable list of apps with
 * the open one highlighted, and providers and settings at the bottom. On wide
 * screens it is always visible; on phones it opens from the menu button.
 */
export function Sidebar({
  path,
  version,
  user,
  open,
  onClose,
  ref,
}: {
  path: string;
  version: string;
  /** Only with sign-in: who is signed in, with "Sign out". */
  user?: User;
  open: boolean;
  onClose: () => void;
  ref: RefObject<HTMLDivElement | null>;
}) {
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  // Reloaded on every navigation, so a new or renamed app shows up.
  const projects = useLoad(() => get<{ projects: Project[] }>("/projects"), [path]);
  const current = path.match(/^\/projects\/([a-z0-9]+)$/)?.[1];
  const all = projects.data?.projects ?? [];
  const words = query.trim().toLowerCase();
  const shown = words ? all.filter((p) => `${p.title} ${p.name}`.toLowerCase().includes(words)) : all;

  const onKeyDown = (e: KeyboardEvent) => {
    if (open && e.key === "Escape") {
      e.stopPropagation();
      onClose();
    }
  };

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: Escape closes the menu on phones; the controls inside handle everything else
    <div id="sidebar" ref={ref} className="sidebar" data-open={open || undefined} onKeyDown={onKeyDown}>
      <div className="sidebar-head">
        <Link to="/" className="brand">
          <img src={logo} alt="" width={20} height={20} />
          Lotse
        </Link>
        <span className="sidebar-version">v{version}</span>
      </div>

      <nav className="sidebar-nav" aria-label={t("nav.main")}>
        <Link to="/new" className="button sidebar-new" current={path === "/new"}>
          <PlusIcon />
          {t("nav.newApp")}
        </Link>

        <search className="sidebar-search">
          <label className="sr-only" htmlFor="app-search">
            {t("nav.search")}
          </label>
          <SearchIcon />
          <input
            id="app-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("nav.search")}
            autoComplete="off"
            spellCheck={false}
          />
        </search>

        <div className="sidebar-apps-head">
          <span id="sidebar-apps">{t("nav.projects")}</span>
          <Link to="/" className="sidebar-all" current={path === "/"}>
            {t("nav.viewAll")}
          </Link>
        </div>
        <div className="sidebar-apps">
          {projects.data && all.length === 0 && <p className="sidebar-empty">{t("nav.noApps")}</p>}
          {all.length > 0 && shown.length === 0 && (
            <p className="sidebar-empty" role="status">
              {t("nav.noMatch")}
            </p>
          )}
          {shown.length > 0 && (
            <ul aria-labelledby="sidebar-apps">
              {shown.map((p) => (
                <li key={p.id}>
                  <Link to={`/projects/${p.id}`} className="sidebar-link" current={p.id === current}>
                    <span className="sidebar-link-text">{p.title}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        <ul className="sidebar-foot">
          <li>
            <Link to="/accounts" className="sidebar-link" current={path === "/accounts"}>
              <PlugIcon />
              {t("nav.accounts")}
            </Link>
          </li>
          <li>
            <Link to="/settings" className="sidebar-link" current={path === "/settings"}>
              <GearIcon />
              {t("nav.settings")}
            </Link>
          </li>
        </ul>
      </nav>

      {user && (
        <div className="sidebar-user">
          <span className="avatar" aria-hidden="true">
            {initials(user.name)}
          </span>
          <span className="sidebar-user-text">
            <span className="sidebar-user-name">{user.name}</span>
            <span className="sidebar-user-email">{user.email}</span>
          </span>
          <button type="button" className="button-quiet sidebar-signout" onClick={() => void post("/auth/logout").then(() => location.assign("/"))}>
            {t("nav.signout")}
          </button>
        </div>
      )}
    </div>
  );
}
