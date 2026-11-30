import { get, type Project, useLoad } from "../api";
import { ErrorNote, Spinner, StatusBadge, timeAgo } from "../components/common";
import { RuntimeNotice } from "../components/RuntimeNotice";
import { type MessageKey, useI18n } from "../i18n";
import { Link } from "../router";

const STATUS: Record<Project["status"], MessageKey> = {
  planning: "status.planning",
  planned: "status.planned",
  generating: "status.generating",
  ready: "status.ready",
  failed: "status.failed",
};

/** Rows that need a look stand out: failed apps, and apps the model is working on. */
const ATTENTION: Partial<Record<Project["status"], string>> = {
  failed: "app-row-failed",
  planning: "app-row-busy",
  generating: "app-row-busy",
};

/** The list of apps; a new app starts at /new. */
export function Projects() {
  const { t, locale } = useI18n();
  const projects = useLoad(() => get<{ projects: Project[] }>("/projects"), []);
  const list = projects.data?.projects;

  return (
    <div className="page start">
      <RuntimeNotice />

      <section aria-labelledby="apps-heading">
        <h1 id="apps-heading">{t("projects.yours")}</h1>
        <ErrorNote error={projects.error} />
        {!list && !projects.error && <Spinner label={t("common.loading")} />}
        {list?.length === 0 && (
          <div className="empty">
            <h3>{t("projects.empty.title")}</h3>
            <p className="hint">{t("projects.empty.text")}</p>
            <p>
              <Link to="/new" className="button button-primary">
                {t("projects.empty.action")}
              </Link>
            </p>
          </div>
        )}
        {list && list.length > 0 && (
          <ul className="app-list">
            {list.map((p) => (
              <li key={p.id} className={`app-row ${ATTENTION[p.status] ?? ""}`}>
                <Link to={`/projects/${p.id}`} className="app-title">
                  {p.title}
                </Link>
                <span className="app-meta">
                  <StatusBadge status={p.status} label={t(STATUS[p.status])} />
                  {p.stack && <span className="app-stack">{p.stack}</span>}
                  <time dateTime={new Date(p.updatedAt).toISOString()} title={new Date(p.updatedAt).toLocaleString(locale)}>
                    {t("projects.changed", { when: timeAgo(p.updatedAt, locale) })}
                  </time>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export { STATUS as PROJECT_STATUS };
