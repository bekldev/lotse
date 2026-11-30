import { type FormEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { type Account, type Adapters, type ApiError, api, type DeployPlan, get, type Job, type Project, post, useJob, useLoad } from "../api";
import { useI18n } from "../i18n";
import { Link } from "../router";
import { Dialog, ErrorNote, Spinner } from "./common";
import { JobActivity } from "./JobActivity";

/** The result of checking what publishing to one account would do. */
interface Checked {
  accountId: string;
  plan?: DeployPlan;
  error?: ApiError;
}

/**
 * Publishing, started from the project's header: choose a target, see the planned
 * changes, publish, follow the progress. The first deployment to a target needs an
 * explicit confirmation as a second step; nothing is deployed before it. Domains are
 * not set here: they are a critical action of their own in the Publish tab.
 */
export function PublishDialog({
  project,
  open,
  publishable,
  onClose,
  onFinished,
}: {
  project: Project;
  open: boolean;
  /** False while the app is not built yet; the dialog then says so instead of offering targets. */
  publishable: boolean;
  onClose: () => void;
  onFinished: (job: Job) => void;
}) {
  const { t } = useI18n();
  // Loaded again on every opening, so accounts connected in the meantime show up.
  const accounts = useLoad(() => (open ? get<{ accounts: Account[] }>("/accounts") : Promise.resolve(undefined)), [open]);
  const adapters = useLoad(() => (open ? get<Adapters>("/adapters") : Promise.resolve(undefined)), [open]);
  const hosting = (accounts.data?.accounts ?? []).filter((a) => a.kind === "hosting");
  const [accountId, setAccountId] = useState("");
  const selected = [accountId, project.target?.accountId].find((id) => id && hosting.some((a) => a.id === id)) ?? hosting[0]?.id ?? "";
  const [step, setStep] = useState<"choose" | "confirm" | "running">("choose");
  const [checked, setChecked] = useState<Checked>();
  const [secrets, setSecrets] = useState<Record<string, string>>({});
  const [error, setError] = useState<ApiError>();
  const [busy, setBusy] = useState(false);
  const [jobId, setJobId] = useState<string | null>(null);
  const latest = useRef("");
  const back = useRef<HTMLButtonElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const stream = useJob(jobId, onFinished);

  const plan = checked?.accountId === selected ? checked.plan : undefined;
  const checkError = checked?.accountId === selected ? checked.error : undefined;
  const checking = open && step === "choose" && publishable && Boolean(selected) && checked?.accountId !== selected;

  /** Asks the server what publishing to the account would do. A dry run: nothing changes. */
  const check = async (account: string) => {
    latest.current = account;
    setChecked(undefined);
    try {
      const result = await get<DeployPlan>(`/projects/${project.id}/deploy/plan?account=${encodeURIComponent(account)}`);
      if (latest.current === account) setChecked({ accountId: account, plan: result });
    } catch (err) {
      if (latest.current === account) setChecked({ accountId: account, error: err as ApiError });
    }
  };

  // The planned changes appear as soon as a target is chosen.
  // biome-ignore lint/correctness/useExhaustiveDependencies: check again only when the target changes or the dialog opens
  useEffect(() => {
    if (open && publishable && selected && step === "choose" && checked?.accountId !== selected) void check(selected);
  }, [open, publishable, selected, step]);

  // Keep the focus inside the dialog when a step replaces the buttons; on the safe choice, not on "Yes, publish".
  useEffect(() => {
    if (!open) return;
    if (step === "confirm") back.current?.focus();
    if (step === "running") close.current?.focus();
  }, [open, step]);

  const reset = () => {
    setStep("choose");
    setChecked(undefined);
    setSecrets({});
    setError(undefined);
    setJobId(null);
    latest.current = "";
  };

  const closeDialog = () => {
    // A running deployment continues on the server; opening the dialog again shows its progress.
    if (!stream.running) reset();
    onClose();
  };

  const deploy = async (approved: boolean) => {
    setBusy(true);
    setError(undefined);
    try {
      for (const [name, value] of Object.entries(secrets)) if (value) await api("PUT", `/projects/${project.id}/secrets/${name}`, { value });
      setSecrets({});
      const started = await post<{ jobId: string }>(`/projects/${project.id}/deploy`, { accountId: selected, approved });
      setJobId(started.jobId);
      setStep("running");
    } catch (err) {
      setError(err as ApiError);
    } finally {
      setBusy(false);
    }
  };

  const publish = (e: FormEvent) => {
    e.preventDefault();
    if (!plan) return;
    // The first deployment to a new target is a critical action: the user approves it explicitly.
    if (plan.firstDeployment) {
      setError(undefined);
      setStep("confirm");
    } else void deploy(false);
  };

  const adapterName = (id: string) => adapters.data?.hosting.find((a) => a.id === id)?.name ?? id;
  const liveUrl = stream.job?.status === "succeeded" && typeof stream.job.result?.url === "string" ? stream.job.result.url : undefined;
  const loaded = Boolean(accounts.data) || Boolean(accounts.error);

  const title = step === "confirm" ? t("publish.confirmFirstTitle") : t("publish.dialogTitle", { app: project.title });

  let body: ReactNode;
  let actions: ReactNode;
  if (!publishable) {
    body = <p className="hint">{t("publish.notYet")}</p>;
    actions = (
      <button type="button" onClick={closeDialog}>
        {t("common.close")}
      </button>
    );
  } else if (step === "running" && jobId) {
    body = (
      <div className="stack">
        <JobActivity jobId={jobId} stream={stream} runningHint={t("publish.runningHint")} />
        {liveUrl && (
          <p className="note note-ok" role="status">
            {t("publish.live")}{" "}
            <a href={liveUrl} target="_blank" rel="noreferrer">
              {liveUrl}
            </a>
          </p>
        )}
      </div>
    );
    actions = (
      <>
        <button type="button" ref={close} onClick={closeDialog}>
          {t("common.close")}
        </button>
        {liveUrl && (
          <a className="button button-primary" href={liveUrl} target="_blank" rel="noreferrer">
            <span aria-hidden="true">↗</span>
            {t("publish.open")}
          </a>
        )}
      </>
    );
  } else if (step === "confirm" && plan) {
    body = (
      <div className="stack">
        <p>{t("publish.confirmFirstText", { app: plan.app, provider: adapterName(plan.adapter) })}</p>
        <ErrorNote error={error} />
      </div>
    );
    actions = (
      <>
        <button type="button" ref={back} onClick={() => setStep("choose")} disabled={busy}>
          {t("publish.back")}
        </button>
        <button type="button" className="button-primary" disabled={busy} onClick={() => void deploy(true)}>
          {t("publish.confirmFirst")}
        </button>
      </>
    );
  } else if (!loaded) {
    body = <Spinner label={t("common.loading")} />;
    actions = (
      <button type="button" onClick={closeDialog}>
        {t("common.cancel")}
      </button>
    );
  } else if (hosting.length === 0) {
    body = (
      <div className="stack">
        <ErrorNote error={accounts.error} />
        {!accounts.error && <p className="hint">{t("publish.noAccounts")}</p>}
      </div>
    );
    actions = (
      <>
        <button type="button" onClick={closeDialog}>
          {t("common.cancel")}
        </button>
        {!accounts.error && (
          <Link to="/accounts" className="button button-primary">
            {t("publish.connect")}
          </Link>
        )}
      </>
    );
  } else {
    body = (
      <form id="publish-form" className="publish-dialog stack" onSubmit={publish}>
        <fieldset className="publish-targets">
          <legend>{t("publish.targets")}</legend>
          <div className="target-cards">
            {hosting.map((a) => (
              <label key={a.id} className="target-card">
                <input
                  type="radio"
                  name="publish-target"
                  value={a.id}
                  checked={a.id === selected}
                  onChange={() => {
                    setAccountId(a.id);
                    setError(undefined);
                  }}
                />
                <span className="target-text">
                  <span className="target-name">{adapterName(a.adapter)}</span>
                  <span className="target-account">
                    {a.label}
                    {a.scope === "team" ? ` (${t("accounts.team")})` : ""}
                  </span>
                </span>
                {a.id === project.target?.accountId && <span className="badge badge-live">{t("publish.currentTarget")}</span>}
              </label>
            ))}
          </div>
          <p className="target-foot hint">
            <span>{t("publish.connected", { count: hosting.length })}</span>
            <Link to="/accounts">{t("publish.connectMore")}</Link>
          </p>
        </fieldset>

        <section className="publish-plan stack" aria-labelledby="planned-heading" aria-busy={checking}>
          <div>
            <h3 id="planned-heading">{t("publish.planned")}</h3>
            <p className="hint">{t("publish.plannedHint")}</p>
          </div>
          {checking && <Spinner label={t("publish.checking")} />}
          {checkError && (
            <>
              <ErrorNote error={checkError} />
              <div className="actions">
                <button type="button" className="button-sm" onClick={() => void check(selected)}>
                  {t("publish.checkAgain")}
                </button>
              </div>
            </>
          )}
          {plan && (
            <>
              <h4>
                {plan.firstDeployment
                  ? t("publish.planFirst", { provider: adapterName(plan.adapter) })
                  : t("publish.planUpdate", { provider: adapterName(plan.adapter) })}
              </h4>
              <ol className="plan-steps" aria-label={t("publish.steps")}>
                {plan.steps.map((s) => (
                  <li key={s.id}>
                    <span className="plan-step-title">{s.title}</span>
                    {s.detail ? <span className="hint">{s.detail}</span> : null}
                  </li>
                ))}
              </ol>
              {plan.warnings.map((w) => (
                <p key={w} className="note note-warn">
                  {w}
                </p>
              ))}
              {plan.missingSecrets.length > 0 && (
                <fieldset className="stack">
                  <legend>{t("publish.secretsNeeded")}</legend>
                  <p className="hint">{t("publish.secretHint")}</p>
                  {plan.missingSecrets.map((name) => (
                    <label key={name}>
                      {t("publish.secret", { name })}
                      <input
                        type="password"
                        autoComplete="off"
                        required
                        value={secrets[name] ?? ""}
                        onChange={(e) => setSecrets({ ...secrets, [name]: e.target.value })}
                      />
                    </label>
                  ))}
                </fieldset>
              )}
            </>
          )}
        </section>
        <ErrorNote error={error} />
      </form>
    );
    actions = (
      <>
        <button type="button" onClick={closeDialog}>
          {t("common.cancel")}
        </button>
        <button type="submit" form="publish-form" className="button-primary" disabled={busy || !plan || stream.running}>
          {t("publish.go")}
        </button>
      </>
    );
  }

  return (
    <Dialog
      open={open}
      onClose={closeDialog}
      title={title}
      description={step === "choose" && publishable ? t("publish.intro") : undefined}
      wide
      actions={actions}
    >
      {body}
    </Dialog>
  );
}
