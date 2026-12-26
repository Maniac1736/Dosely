# Dosely

Dosely is a medicine tracker for families. Everyone in a family logs their own doses, and anyone in the family can see at a glance who has taken their medicines today and who has missed one.

It is built with Expo and React Native and runs on Android and iOS. Data syncs live through Firebase.

- **App:** this repository
- **AI server:** [Maniac1736/dosely-server](https://github.com/Maniac1736/dosely-server), live at https://dosely-server.deployxa.online

## Try it

Dosely has been tested on Android. To install build 5 (version 1.0.4):

1. On your Android phone, open the [build page on expo.dev](https://expo.dev/accounts/maniac0357/projects/dosely/builds/db978be8-97e8-44b5-adeb-43e0edfd5373) and tap **Install**. You don't need an Expo account.
2. When Android asks, allow your browser to **install unknown apps**, then install the APK.
3. Open Dosely and **allow notifications**, so reminders can show.
4. For reminders on the exact minute, allow **Alarms & reminders** when Dosely asks, or later in Android Settings > Apps > Dosely.

## Screenshots

<table>
  <tr>
    <td align="center"><img src="docs/today.jpeg" width="200" alt="Today screen: greeting, 0 of 1 taken, morning, afternoon and night tiles, and tonight's 7:00 PM dose"><br><b>Today</b></td>
    <td align="center"><img src="docs/family.jpeg" width="200" alt="Family screen: a missed-dose alert, a tile for each person and the This week card"><br><b>Family</b></td>
    <td align="center"><img src="docs/history.jpeg" width="200" alt="History screen: treatments split into Taking now and Finished, with search"><br><b>History</b></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/add-prescription.jpeg" width="200" alt="Add prescription, step 1 of 4: take a photo or choose one from the gallery"><br><b>Add prescription</b></td>
    <td align="center"><img src="docs/profile.jpeg" width="200" alt="Profile screen: allergies, flagged medicines and my medicines"><br><b>Profile</b></td>
    <td></td>
  </tr>
</table>

## Features

**Today**
- Your doses for the day, grouped into morning, afternoon, night and any time, with a progress ring and a card for the dose that needs action now.
- Mark doses as taken or skipped (with a reason), undo, and log "only when needed" medicines each time you take one.
- Early and late doses are noted. A dose counts as missed after a grace period you choose: 15, 30 or 60 minutes.
- An optional water tracker with a daily goal and reminders.

**Medicines and prescriptions**
- Add a prescription in four steps: an optional photo, the problem, the doctor and date, then each medicine.
- **Read from photo:** an AI server reads the prescription and fills in the medicines. Anything it couldn't read is left empty and marked *Please check*.
- Flexible schedules: daily, every other day, set days of the week, every few days, any time of day, or only when needed. Dose steps let the amount change over a course (tapering).
- Before saving, Dosely warns you about your allergies, medicines you've flagged, and unusual amounts or times.

**Family**
- Create a family, or join one with an invite code.
- A tile for each person showing their day, a missed-dose alert, and a *This week* view of the last 7 days.
- Open a family member's day, treatments and profile (read-only), and give them a private nickname.
- Switch families or leave one. Your own data comes with you.

**History**
- Treatments grouped by prescription and split into *Taking now* and *Finished*, with search.
- Each course shows its photo, doctor, dose steps, how many doses were taken, and skip reasons.
- When a course ends, Dosely asks how it went. If you skip a medicine twice because of side effects, it suggests flagging it.

**Reminders**
- Local notifications with **Taken**, **Snooze** and **Skip** buttons, plus follow-ups for doses not yet marked.
- Reminders arrive on the exact minute on Android once *Alarms & reminders* is allowed.
- An in-app reminder pops up at the top while Dosely is open, one dose at a time. Answer it and the next one shows. A dose you mark on Today leaves it.
- Taken, Snooze and Skip are saved on the phone first, so they work without internet and sync to your family when you're back online.
- A snoozed dose shows *Snoozed until…* on Today and Family.
- A help page for when reminders don't arrive, covering notification and battery settings.

**Accessibility and language**
- Large type by default, text size from 80% to 160%, and light, dark and system themes.
- Light mode colours meet WCAG AA contrast, and every status uses a symbol as well as a colour.
- 8 languages: English, हिन्दी, Español, Français, Português, Deutsch, Bahasa Indonesia and বাংলা. Your choice is saved to your account.

## Tech stack

| Area | What's used |
| --- | --- |
| App | Expo SDK 58, React Native 0.88, React 19, TypeScript, React Compiler |
| Navigation | Expo Router (file-based, typed routes) |
| Backend | Firebase Auth (email and password) and Cloud Firestore |
| Notifications | `expo-notifications` with a background task (`expo-task-manager`) |
| Photos | `expo-image-picker`, `expo-image-manipulator` and `expo-image` |
| Translations | `i18next` / `react-i18next` with `expo-localization` |
| Builds | EAS Build |

## Getting started

### Prerequisites

- Node.js (LTS) and npm
- A Firebase project
- An Android phone or emulator with [Expo Go](https://expo.dev/go), or a development build (see [Expo Go or a development build](#expo-go-or-a-development-build))

### 1. Install

```bash
git clone https://github.com/Maniac1736/Dosely.git
cd Dosely
npm install
```

### 2. Set up Firebase

1. Create a project in the [Firebase console](https://console.firebase.google.com) and add a **Web app** to it.
2. Turn on **Authentication → Sign-in method → Email/Password**.
3. Create a **Firestore Database**.
4. Open **Firestore Database → Rules**, paste the whole of [`firestore.rules`](firestore.rules) in, and click **Publish**. The version line at the top of the file shows which rules are live. If the console has older rules, some saves fail with a permission error.

### 3. Add your environment variables

Copy `.env.example` to `.env` and fill it in with the values from your Firebase web app's config:

```bash
cp .env.example .env
```

| Variable | What it is |
| --- | --- |
| `EXPO_PUBLIC_FIREBASE_*` | Your Firebase web app config. The app won't start if any of these is missing. |
| `EXPO_PUBLIC_AI_SERVER_URL` | Optional. The base URL of the Dosely AI server used by *Read from photo* (see below). |

Never commit `.env`. It is already listed in `.gitignore`.

### 4. Run

```bash
npx expo start
```

Scan the QR code with Expo Go, or press `a` to open the app on an Android emulator or a connected phone. Restart Expo after you change `.env`.

## Expo Go or a development build

Most of Dosely works in Expo Go. A few features need native code that Expo Go doesn't include:

- The background notification task, which handles **Taken**, **Snooze** and **Skip** while the app is closed
- Exact-minute reminders on Android

To test those, make a development build:

```bash
npx expo run:android                                # local build
npx eas-cli@latest build --profile development      # or build in the cloud with EAS
```

The `ios/` and `android/` folders are generated (Continuous Native Generation), so don't edit them by hand. Native settings live in `app.json`.

## Reading prescriptions with AI

*Read from photo* sends the photo to a separate **Dosely AI server**. This repository contains only the app. The server's code is in [dosely-server](https://github.com/Maniac1736/dosely-server), and it runs at https://dosely-server.deployxa.online. The server holds the Gemini API key, so the key never ships in the app. The app sends:

```
POST {EXPO_PUBLIC_AI_SERVER_URL}/v1/read-prescription
Authorization: Bearer <Firebase ID token>
{ "imageBase64": "...", "mimeType": "image/jpeg" }
```

Without `EXPO_PUBLIC_AI_SERVER_URL`, or when the server can't be reached, Dosely says so and you can type the medicines in instead. The response format is the `PrescriptionReading` type in [`src/lib/ai.ts`](src/lib/ai.ts).

## Building with EAS

The project is linked to EAS, and [`eas.json`](eas.json) has three profiles:

| Profile | Output |
| --- | --- |
| `development` | Development client APK for internal testing |
| `preview` | APK for internal testing |
| `production` | Android App Bundle for the Play Store |

```bash
npx eas-cli@latest build --platform android --profile preview
```

Set the same `EXPO_PUBLIC_*` variables in the matching EAS environment so cloud builds get them.

## Project structure

```
src/
  app/          Screens. Each file is a route (Expo Router); _layout.tsx files are navigators
    (tabs)/     Today, Family, History and Profile tabs
    settings/   Settings pages
  components/   Shared UI: buttons, cards, timeline, sheets, pickers, ...
  constants/    Theme tokens: colours, type scale, spacing and radii
  data/         App logic and Firestore access: schedules, dose status, reminders, family, ...
  hooks/        Shared React hooks
  i18n/         Translation files (one JSON per language) and i18next setup
  lib/          Firebase, the AI client and notification setup
assets/images/  App icon, splash, notification icon and bundled sample prescriptions
docs/           Screenshots used in this README
firestore.rules Firestore security rules (paste into the Firebase console)
```

## Data and privacy

- Each user can change only their own medicines and dose logs. Family members can read them but not edit them.
- Nicknames and water data are private to the user who made them.
- Prescription photos are compressed (to 1280 px on the longest side, under 900 KB) and stored in Firestore for the family. They are sent only to the Dosely AI server, and only when you choose *Read from photo*.
- Analytics is not set up.

## Adding a language

1. Copy `src/i18n/en.json` to `src/i18n/<code>.json` and translate the values. Keep the keys, the `{{placeholders}}`, and the `_one` / `_other` plural endings as they are.
2. Import the file in [`src/i18n/languages.ts`](src/i18n/languages.ts) and add an entry to `LANGUAGES` with its code, its name in its own language, its locale and its script.

Any text not translated yet shows in English. Only left-to-right languages are supported for now.

## Scripts

```bash
npm start            # start the Expo dev server
npm run android      # start and open on Android
npm run ios          # start and open on iOS
npm run lint         # ESLint (expo lint)
npx tsc --noEmit     # type check
npx expo-doctor      # check dependencies and config
```

Always add packages with `npx expo install <package>` so you get versions that work with SDK 58.

## Contributing

Before committing, run `npx expo lint` and `npx tsc --noEmit`. Keep commits small: one screen, one component or one fix each. Prefix messages with `feat:`, `fix:`, `chore:` or `docs:`. See [`AGENTS.md`](AGENTS.md) for the full workflow.

## License

[MIT](LICENSE)
