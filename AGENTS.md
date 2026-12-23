This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md

## Git workflow

- **Small commits:** one commit per working piece (one screen, one component, one fix). Stage only that piece's files with `git add <files>`; never `git add -A` or `git add .`.
- **Build before every commit:** run `npx tsc --noEmit` and only commit if it passes.
- **Message format:** `feat: …` for new features (e.g. `feat: add Today screen`), `fix: …` for bug fixes, `chore: …` for cleanup, config and dependencies, `docs: …` for documentation.
- **No AI trailers:** Never add Co-Authored-By or 'Generated with' lines to commit messages.
- **Push regularly:** `git push origin main` after every 3–4 commits, and at the end of each task.
- **No secrets:** never commit `.env` files, API keys, keystores (`*.jks`, `*.keystore`), `*.p8`/`*.p12`/`*.pem`, or Firebase/Google service-account JSON. Run `git status` before staging and check what is about to be committed.
- **Never rewrite history:** no `git push --force`, no `git rebase` or `git commit --amend` on pushed commits, no `git reset --hard` on shared branches. Fix mistakes with a new commit.
- **Report at the end of each task:** list the commits made (hash and message) and say whether they were pushed.

## Testing on the device

An Android phone is connected via adb with Dosely running in Expo Go (`npx expo start`). Use the `agent-device` CLI to check changes on it.

- **Use it after changes to:** screens and layouts, navigation, forms, notifications and reminders, permissions, camera and photo flows, and anything visual in dark mode or at Extra large text.
- **Don't use it for:** copy or text-only changes, data or model refactors covered by the type check, Firestore rules, README and docs, or git work.
- **Check first:** run `agent-device devices`. If the phone isn't connected or Expo Go isn't running, don't stop: finish with `npx tsc --noEmit` and list what the user should test by hand.
- **Stay focused:** test only the screens and states the change affects, with one screenshot before and one after. Don't tour the whole app unless asked.
- **Leave the phone alone:** never change phone settings, uninstall apps or reset permissions unless the task says so, and don't touch the phone's other apps or personal data.
