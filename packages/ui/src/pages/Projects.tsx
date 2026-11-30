import { type Adapters, get, type Project, useLoad } from "../api";
import { ErrorNote, Spinner, StatusBadge, timeAgo } from "../components/common";
import { RuntimeNotice } from "../components/RuntimeNotice";
import { PlusIcon } from "../components/Sidebar";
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

/**
 * The address under the app's name. The list of apps does not carry it, so a
 * published app asks for its deployments; they come from the local deployment
 * state, not from the provider.
 */
function LiveAddress({ project }: { project: Project }) {
  const { t } = useI18n();
  const target = project.target;
  const history = useLoad(
    () => (target ? get<{ deployments: { state: string; url?: string }[] }>(`/projects/${project.id}/deployments`) : Promise.resolve({ deployments: [] })),
    [project.id, target?.adapter, project.updatedAt],
  );
  if (!history.data && !history.error) return null;
  const url = history.data?.deployments.find((d) => d.state === "live")?.url;
  return <span className="app-address">{url ? url.replace(/^https?:\/\//, "").replace(/\/$/, "") : t("projects.notPublished")}</span>;
}

/** The list of apps; a new app starts at /new. */
export function Projects() {
  const { t, locale } = useI18n();
  const projects = useLoad(() => get<{ projects: Project[] }>("/projects"), []);
  const adapters = useLoad(() => get<Adapters>("/adapters"), []);
  const list = projects.data?.projects;
  const adapterName = (id: string) => adapters.data?.hosting.find((a) => a.id === id)?.name ?? id;

  return (
    <div className="page projects">
      <RuntimeNotice />

      <section aria-labelledby="apps-heading">
        <div className="projects-head">
          <h1 id="apps-heading">{t("projects.yours")}</h1>
          {list && list.length > 0 && (
            <Link to="/new" className="button button-primary">
              <PlusIcon />
              {t("nav.newApp")}
            </Link>
          )}
        </div>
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
          // On narrow screens the table scrolls sideways; the region is focusable, so the keyboard scrolls it too.
          // biome-ignore lint/a11y/noNoninteractiveTabindex: a scrollable region must be reachable by keyboard
          <section className="table-wrap app-table" aria-label={t("projects.table")} tabIndex={0}>
            <table>
              <thead>
                <tr>
                  <th scope="col">{t("projects.col.name")}</th>
                  <th scope="col">{t("projects.col.stack")}</th>
                  <th scope="col">{t("projects.col.target")}</th>
                  <th scope="col">{t("projects.col.status")}</th>
                  <th scope="col">{t("projects.col.changed")}</th>
                  <th scope="col" className="app-action">
                    {t("projects.col.action")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {list.map((p) => (
                  <tr key={p.id} className={`app-row ${ATTENTION[p.status] ?? ""}`}>
                    <th scope="row">
                      <Link to={`/projects/${p.id}`} className="app-title">
                        {p.title}
                      </Link>
                      <LiveAddress project={p} />
                    </th>
                    <td className="app-stack">{p.stack ?? <span className="app-unset">{t("projects.unset")}</span>}</td>
                    <td>{p.target ? adapterName(p.target.adapter) : <span className="app-unset">{t("projects.unset")}</span>}</td>
                    <td>
                      <StatusBadge status={p.status} label={t(STATUS[p.status])} />
                    </td>
                    <td>
                      <time className="app-time" dateTime={new Date(p.updatedAt).toISOString()} title={new Date(p.updatedAt).toLocaleString(locale)}>
                        {timeAgo(p.updatedAt, locale)}
                      </time>
                    </td>
                    <td className="app-action">
                      <Link to={`/projects/${p.id}`} className="button button-small">
                        {t("projects.open")}
                        <span className="sr-only"> {p.title}</span>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}
      </section>
    </div>
  );
}

export { STATUS as PROJECT_STATUS };
