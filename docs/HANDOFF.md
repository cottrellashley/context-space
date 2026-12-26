# Handing over: from a Claude artifact to a GitHub repository and a Vercel app

Written on 22 December 2026 for whichever agent, or person, does the conversion.

## Where things stand

- The live site is a public Claude artifact called Theory Space. Its files were last saved as version
  `1797994355-7e96`.
- This folder is that site made able to stand alone. It is not yet a git repository and has never been deployed
  anywhere but Claude.
- Checked in the workspace where this folder was made:
  - `npm run build` writes eleven files to `public/`, and each is byte for byte the file the artifact serves.
  - `npm run drawing`, `npm run data` and `npm run glyphs` regenerate `src/studies.html`,
    `src/js/studies.js`, `src/data.json` and `src/js/glyphs.js` exactly as they are committed.
  - `npm test` passes against `public/`: 376 checks of the Context Space picture, the home chart and wayfinding, then
    all 69 views opened at 390 and 1360 pixels wide on paper and at 390 on the blackboard, with nothing found.
    The checks run with no Claude host, so this is the site as Vercel will serve it.
  - `npm run serve` serves the build.
  - All of the above was done with Node 22 and Python 3.13.
- Not checked, because that workspace has no way to do it:
  - a real deployment on Vercel,
  - the GitHub Actions workflow in `.github/workflows/build.yml` (it only builds and looks for the files),
  - any browser other than Chromium. The owner reads on an iPhone, so look at `#studies` in Safari first: it is the
    newest page and the one that asks most of a browser (two canvases, one of them drawn on every frame, gestures, and
    names moving over them).

## The job

1. Make this folder a git repository and push it to a new GitHub repository.
2. Make a Vercel project from that repository so that every push to the main branch deploys.
3. Open the deployed site and check it (list below).
4. Tell the owner what is different from the Claude version and ask about the open decisions.

## Ask the owner first

None of these has been decided. Do not pick for them.

1. **Repository name and visibility.** `theory-space` is the obvious name. Private is the safe start, because
   `docs/history/` quotes the owner's feedback during the build word for word, `docs/ROADMAP.md` quotes it in places,
   and `docs/owner-brief-context-space.md` is the owner's own document. Get a yes, or take them out, before going
   public.
2. **Licence.** None has been chosen for the code or for the lesson texts. Third-party notices are already in
   `src/licenses.txt`.
3. **Which copy is the real one.** The Claude artifact and the Vercel app will drift apart if both are kept.
   The artifact has asking and synced progress. The Vercel app has neither yet.
4. **"Ask about this page".** Outside Claude the section shows one line, "Asking works when this page is open
   in Claude." Either leave it, reword it, hide it, or give it a server (see below).
5. **Progress across devices.** On Vercel, progress and notes live in the reader's browser only.
6. **A domain**, if not the one Vercel gives.

## Three ways to do steps 1 and 2

### A. From a Claude session with the owner's GitHub connected

GitHub is already connected to the owner's Claude account. A cloud session can push to a repository that is
attached to it, but cannot create one: in the session that made this folder, the GitHub CLI had no working
login, so `gh repo create` was not an option there.

1. The owner creates an empty repository on GitHub: no README, no licence, no .gitignore.
2. Attach it to the session with push access, clone it, copy this folder's contents in, commit, push.
3. The owner opens vercel.com/new, imports the repository and presses Deploy. `vercel.json` supplies the
   settings, so there is nothing to type.
4. If the Vercel connector is added to Claude, the agent can then list the project's deployments and read
   what happened in each.

### B. On the owner's computer, with git, the GitHub CLI and the Vercel CLI

```
cd theory-space
npm run build && npm run serve          # look at it first
git init -b main
git add -A
git commit -m "Theory Space: the site as it stood in Claude on 22 December 2026"
gh repo create theory-space --private --source . --push
npx vercel                              # links the folder to a new project and makes a preview
npx vercel --prod
```

Check `gh repo create --help` and `npx vercel --help` before relying on the exact flags; both tools change.
Connecting the GitHub repository to the Vercel project afterwards (in the project's Git settings) is what makes
later pushes deploy.

### C. In the browser only

Create the repository on github.com, upload the folder, then import it at vercel.com/new.

## What Vercel needs to know

It is all in `vercel.json`:

```json
{ "framework": null, "buildCommand": "npm run build", "outputDirectory": "public" }
```

- `framework: null` is the "Other" preset: Vercel does not look for a framework.
- The build needs Node only, and there are no dependencies to install. Vercel's build image offered Node 22,
  24 and 26 when this was written (check the current list in Vercel's documentation), and any of them will do.
- There are no environment variables, no functions and no rewrites. Routes are in the hash (`#map`, `#paths`),
  so every address is the one file `index.html`.
- If a build on Vercel ever has to be avoided: set the Build Command to empty, commit `public/` (take it out of
  `.gitignore`), and Vercel will serve it as it is.

## Check the deployed site

1. The front page draws the chart, and the rule of time moves it.
2. A plate opens (`#plate-flow`), and a lesson opens from it with its mathematics typeset.
3. A figure in a lesson responds to its controls.
4. `#studies` opens Context Space: the globe opens and the mountain grows from the Big Bang to today the first time. The
   three views, the rule of time, the three grounds, the switches c, ħ and G and the three paths all work. In the
   regress, pulling the globe open goes in and tapping outside it goes back. In the laws the cube spins. Tapping VI in
   the globe of mathematics offers the plate, tapping the Hopf fibration at the top right offers its page, and the links
   open them.
5. The paper and blackboard switch works and is remembered after a reload.
6. Mark a page as understood, reload, and it is still marked.
7. On a phone, nothing slides sideways.
8. No errors in the console.

`npm test` against a local build covers all of this except the phone in your hand. To run it against the
deployed files, download them into a folder and pass that folder to `tests/run_all.py`.

## What is different outside Claude

| In Claude | On Vercel as it stands | To close the gap |
| --- | --- | --- |
| Progress and notes are saved to the artifact's store under the signed-in reader, and merged with the browser's copy. | Browser storage only. | Sign-in and a store. The app wants an object like the one in `docs/ARCHITECTURE.md`, "The seam". |
| "Ask about this page" and "Check my answer" send the page's text and the question to Claude through the host. | Hidden, with one line saying asking works in Claude. | A server route that holds an Anthropic API key and streams the answer, plus a limit on use, since the site is public and each question costs money. |
| A new version reloads open pages and puts the reader back where they were. | A reader gets the new version at their next visit. | Nothing needed. |
| The host supplies the tab icon. | No favicon. | Add one to `src/` and the build. |

## Smaller things worth doing after the first deploy

- Two places speak to the owner alone, and will read oddly to anyone else. Under "Further reading" on every
  lesson: "The same files are in ~/workspace/ref/papers/qft on your machine." (`src/js/app.js`, in the
  "reading" section). On the Library page each source shows where the owner's copy is kept (the `local`
  field in the data). Ask the owner whether the site is still only for them before changing either.
- A favicon, and Open Graph tags if links to the site should unfurl.
- `src/index.html` carries `<meta name="claude:search">`, which only Claude reads. Harmless; remove or keep.
- File names are not content-hashed, so the files are served with Vercel's default caching. `fonts.css` is
  686 KB and rarely changes. Hashed names and long cache lifetimes would make repeat visits faster.
- `lessons.html` (842 KB) and `sims.js` (509 KB) are fetched whole. Splitting them by plate is the obvious
  next step if first load matters.

## Not in this folder

- The books and lecture notes the lessons were woven from. They belong to their authors and publishers. The
  Library page links to the public copies.
- The single-file original of the site from before its redesign. Nothing here is built from it.
- Screenshots and scratch files from the sessions.
