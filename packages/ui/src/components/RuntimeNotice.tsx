import { get, useLoad } from "../api";
import { type MessageKey, useI18n } from "../i18n";

interface Runtime {
  ready: boolean;
  installed: string[];
  guidance: { state: "missing" | "stopped"; title: string; steps: string[]; links: { id: string; label: string; url: string }[] };
}

const RUNTIME_NAMES: Record<string, string> = {
  "docker-desktop": "Docker Desktop",
  "docker-engine": "Docker Engine",
  podman: "Podman",
  orbstack: "OrbStack",
  colima: "Colima",
};
const RUNTIME_LINKS: Record<string, MessageKey> = {
  podman: "runtime.link.podman",
  orbstack: "runtime.link.orbstack",
  "docker-engine": "runtime.link.dockerEngine",
  "docker-desktop": "runtime.link.dockerDesktop",
};

/** What to do when no container runtime is running, in the user's language. */
function runtimeGuidance(runtime: Runtime, t: (key: MessageKey, params?: Record<string, string>) => string): { title: string; steps: string[] } {
  if (runtime.guidance.state === "missing")
    return { title: t("runtime.missing.title"), steps: [t("runtime.missing.step1"), t("runtime.missing.step2"), t("runtime.missing.step3")] };
  const names = runtime.installed.map((r) => RUNTIME_NAMES[r] ?? r).join(", ");
  return {
    title: t("runtime.stopped.title", { runtimes: names }),
    steps: runtime.installed.includes("podman") ? [t("runtime.stopped.podman1"), t("runtime.stopped.podman2")] : [t("runtime.stopped.other")],
  };
}

/** A notice with setup steps when no container runtime is running; nothing otherwise. */
export function RuntimeNotice() {
  const { t } = useI18n();
  const runtime = useLoad(() => get<Runtime>("/runtime"), []);
  if (!runtime.data || runtime.data.ready) return null;
  const guidance = runtimeGuidance(runtime.data, t);
  return (
    <div className="note note-warn runtime-note" role="status">
      <p>
        <strong>{guidance.title}</strong>
      </p>
      <details>
        <summary>{t("runtime.howTo")}</summary>
        <ol>
          {guidance.steps.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
        <p>
          {runtime.data.guidance.links.map((l) => (
            <a key={l.url} href={l.url} target="_blank" rel="noreferrer" className="inline-link">
              {RUNTIME_LINKS[l.id] ? t(RUNTIME_LINKS[l.id] as MessageKey) : l.label}
            </a>
          ))}
        </p>
      </details>
    </div>
  );
}
