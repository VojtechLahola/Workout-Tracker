# Nextload

A workout tracker for phone and computer. Build your workouts from exercise pictures, plan them on days of the week,
see how much to lift each time, and watch your progress.

- **First-time guide:** a first plan in about a minute
- **Schedule:** your week, your streak, today's workout and the weight for every exercise
- **Workouts:** build a workout from 601 exercises and plan its days
- **Progress:** choose a workout, then an exercise, to see what to lift next, day by day, and a graph of done and planned weights
- **Body weight and measurements:** private, with graphs
- **Sharing:** send a workout as a link, so someone else can copy it
- **Friends:** add people by username, compare best lifts, and see who trained this week
- **Profile:** your picture, four color themes, a switch for what friends can see, and your data as files for Excel
- **Works without a connection:** put it on your phone like an app, and log sets where there is no signal

## How the weight is calculated

Finish every rep in three workouts in a row and the weight goes up by one step: 2.5 kg for most exercises, 5 kg for
barbell leg exercises and deadlifts, 2 kg for dumbbells and 4 kg for kettlebells. Miss a rep and the count starts again.
If you lift another weight than planned, the plan continues from that weight. The code is in
[`src/lib/progression.ts`](src/lib/progression.ts), its tests are next to it.

## Run it

You need [Node.js](https://nodejs.org) 24 or newer.

```sh
npm install
npm run dev         # downloads the exercise pictures the first time, then starts the site
npm test            # unit tests
VITE_LOCAL=1 npm run dev  # the same without an account, with data in this browser only
npm run test:rules  # security rules and accounts, against the Firebase emulators (needs Java)
npm run build       # finished site in dist/
```

## Without a connection

- Saved data: Firestore keeps a copy on the device, and sends changes when the connection is back.
- The site itself: a service worker, [`src/pwa/sw.js`](src/pwa/sw.js), saves the pages, the exercise list and the
  pictures of your own workouts, and the last 400 other pictures you looked at. `vite.config.ts` gives it the list of
  files of each build. It leaves Firebase alone.
- New versions: an open page shows "New version ready" and never reloads by itself. The files of the version before stay
  until the next update, so a page that is still open keeps working.

It only runs in a finished build, not with `npm run dev`. To try it, run `npm run build` and `npm run preview`.

## Admins

Admins get a "Manage people" button on their profile, where they can find people, rename them, and block or unblock them.
They can't see anyone's workouts. The site can't make anyone an admin: open Firestore in the Firebase console and add an
empty document to the collection `admins`, with the person's user ID (Authentication, Users) as the document ID.

Offensive names are refused when signing up and when changing a name. The word list is in [`src/lib/names.ts`](src/lib/names.ts)
and in `firestore.rules`.

## How it is built

React, TypeScript and Vite, with plain CSS. Firebase handles accounts (Authentication) and saved data (Firestore).

| Folder | What is in it |
| --- | --- |
| `src/pages` | One file per page, with its own styles |
| `src/components` | Parts shared by pages, such as the chart |
| `src/lib` | Weight calculation, dates, themes, the exercise catalog |
| `src/data` | `backend.ts` describes everything that is saved. `firebase.ts` is the real version, `local.ts` keeps data in the browser |
| `src/pwa` | Opening without a connection, updates and installing |
| `firestore.rules` | Who may read and write what |
| `tests` | Tests for the rules and the Firebase version |

The values in `src/data/config.ts` are public by design. They name the Firebase project but give no access;
`firestore.rules` does that. After changing the rules, publish them with `npx firebase-tools@15 deploy --only firestore`.

Every push to `main` is tested, built and published to GitHub Pages by [`deploy.yml`](.github/workflows/deploy.yml).

## Exercise pictures

Exercise data by [RepDB (repdb.co)](https://repdb.co).

RepDB's license allows using the pictures and texts inside an app with this credit, but not publishing them again as a
dataset. They are therefore not in this repository. `npm run exercises` downloads them from RepDB and prepares them in
`public/exercises/`, which git ignores. Please do not commit that folder.
