import { type FormEvent, useState } from "react";
import { type ApiError, type Project, post } from "../api";
import { ErrorNote } from "../components/common";
import { RuntimeNotice } from "../components/RuntimeNotice";
import { useI18n } from "../i18n";
import { navigate } from "../router";

/** Where a new app starts: describe it, then "Plan the app" opens the project with the plan. */
export function NewProject() {
  const { t } = useI18n();
  const [prompt, setPrompt] = useState("");
  const [model, setModel] = useState("");
  const [error, setError] = useState<ApiError>();
  const [busy, setBusy] = useState(false);

  const create = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      const created = await post<{ project: Project }>("/projects", { prompt, planModel: model || undefined, implementModel: model || undefined });
      navigate(`/projects/${created.project.id}`);
    } catch (err) {
      setError(err as ApiError);
      setBusy(false);
    }
  };

  return (
    <div className="page start">
      <RuntimeNotice />

      <section className="start-hero" aria-labelledby="start-heading">
        <h1 id="start-heading">{t("projects.heading")}</h1>
        <form className="card prompt" onSubmit={create}>
          <label htmlFor="prompt">{t("projects.promptLabel")}</label>
          <textarea id="prompt" rows={5} value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder={t("projects.promptPlaceholder")} required />
          <ErrorNote error={error} />
          <div className="prompt-foot">
            <details className="prompt-options">
              <summary>{t("projects.options")}</summary>
              <label>
                {t("projects.model")}
                <input value={model} onChange={(e) => setModel(e.target.value)} placeholder="anthropic:claude-opus-5-5" autoComplete="off" spellCheck={false} />
                <span className="hint">{t("projects.modelHint")}</span>
              </label>
            </details>
            <button type="submit" className="button-primary" disabled={busy || !prompt.trim()}>
              {t("projects.create")}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
