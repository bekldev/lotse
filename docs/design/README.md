# Design mockups

The images in this folder show the intended look of the Lotse interface, in light and dark mode:

| Mockup                                                                    | Page                                   |
| ------------------------------------------------------------------------- | -------------------------------------- |
| `project_overview_light.png`, `project_overview_dark.png`                 | Project list (`/`)                     |
| `builder_light.png`, `builder_dark.png`                                   | Project page (`/projects/:id`)         |
| `publish_light.png`, `publish_dark.png`                                   | Publish dialog on the project page     |
| `connections_and_settings_light.png`, `connections_and_settings_dark.png` | Connections and settings (`/settings`) |

## Ground rule

**The mockups define layout and visual style only.** They were drawn without knowledge of the specification, so they leave out features and show some that do not exist.

- Keep all existing behavior, content, pages and confirmations. Nothing that works today may disappear.
- Where a mockup conflicts with the current app or the specification, the app wins.
- Do not add server features or API fields for the design. Show a value only if the API already provides it; otherwise leave it out.
- The names, people, projects, prices and model names in the mockups are sample data. Do not copy them.

## What to take from the mockups

- **Shell:** a left sidebar with the brand, "New project", a project search, the project list (current project highlighted) and settings at the bottom, instead of the top navigation bar.
- **Visual style:** a calm, neutral look: warm off-white background in light mode, near-black in dark mode, one dark blue accent (light periwinkle in dark mode), thin borders, small radii, a sans-serif for text and a monospace for technical values (stacks, addresses, file names, times).
- **Project list:** a table with one row per app.
- **Project page:** a header with the app name, stack and status and a primary "Publish" button; the conversation on the left with the steps as a compact checklist; the preview on the right with a toolbar and a desktop/phone width switch.
- **Publish:** a dialog that starts from the header button, with the targets as selectable cards and the planned changes before deploying.
- **Settings:** one page with sections in cards, including a Light/Dark/System appearance switch.

## Decisions where the mockups and the app differ

| Mockup                                                           | What applies                                                                                                                                               |
| ---------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| No plan step in the builder                                      | The plan stays: after describing an app, Lotse shows the plan in the conversation with **Build it** and **Change the plan**. Nothing is built before that. |
| No prompt for new apps                                           | "New project" opens a page with the description field and options (the current start page prompt). Planning then works as today.                           |
| Only Preview and Files                                           | Versions, Publish and Usage stay as tabs next to Preview and Files.                                                                                        |
| Publish with one click                                           | The explicit confirmation before the first deployment to a target stays. Changing domains, rollbacks and deleting keep their confirmations too.            |
| Four model providers as radio buttons                            | All current options stay, including OpenAI-compatible, the planning model and free model ids.                                                              |
| Step durations, file sizes, model name per message, sandbox port | Only if the API already provides them.                                                                                                                     |
| Name and email of a person in the sidebar                        | Only in the web app with sign-in (`auth: "oidc"`), together with "Sign out". Not in single-user mode or the desktop app.                                   |
| One "Save settings" button for the whole page                    | Keep how each section saves today.                                                                                                                         |
| Language selector                                                | Moves into settings; the sign-in page keeps its own selector.                                                                                              |

## Constraints that always apply

- Colors only through the design tokens in `packages/ui/src/styles.css`; light and dark mode; the contrast test (`packages/ui/test/contrast.test.ts`) passes.
- Fonts are bundled with the app (open licenses, no external font service), because the desktop app works offline.
- Every user-visible text in `packages/ui/src/locales/en.ts` and `de.ts`.
- Keyboard use, visible focus, labels on all form controls and the skip link stay.
- Usable at 390 px width.
- The end-to-end test `tests/e2e/ui.test.ts` keeps covering every step it covers today; only selectors and labels may change.
- The handbook in `guide/` follows when navigation or screens change.
