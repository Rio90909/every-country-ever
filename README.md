# EarthQuest 5.1 · Reliability and progress protection

This checkpoint builds on V4. The app needs no API key. Use Node 24 and Bun with the included lockfile.

```sh
bun install --frozen-lockfile --ignore-scripts
npm run lint
node --import tsx --test src/utils/*.test.ts
npm run build
npm run preview -- --host 127.0.0.1 --port 4187 --strictPort
```

For development use `npm run dev`. Test offline behavior on the production preview at http://127.0.0.1:4187/ in a disposable profile. A different origin, including a different port, has separate progress. Export your V4 backup before switching and close all older tabs. A V4 tab cannot participate in the V5.1 Web Lock.

## Reproduce browser checks

After building, with Chromium available, install the test runner outside the project. The script serves dist on loopback port 4397 at /atlas/, stops and restarts that server, uses a new temporary Chromium profile, and saves evidence PNGs in the parent directory. Set CHROMIUM if your executable differs.

```sh
npm install --prefix ../tools playwright-core@1.66.1
NODE_PATH="$(cd ../tools/node_modules && pwd)" CHROMIUM=/usr/bin/chromium node tests/reliability.mjs
```

The update fixture serves a bad checksum and then a new worker identity from the same build. The browser waits for the final controlled window to close. Update when ready acknowledges that queue. Finish work, close all EarthQuest windows and reopen. There is no forced reload. Check and Repair in Learn verify the active build. If the server only has a different build, reconnect and close all windows for the update. Keep site data intact.

## Storage contract

The four V4 keys and backup schema 1 remain intact. The exporter reports app version 5.1. V1 local saves may omit only currentStreak, which defaults to zero. Schema 1 backups require all ten fields. Lists may have duplicate known IDs, which normalize to one membership. Daily sets may be shorter than ten as in V4. The full serialized value acts as the revision for destructive replacements. Ordinary learning actions use the newest save under a Web Lock. Without coordination, or after a failed learning write, export your temporary progress before closing. An invalid save remains in place until explicit replacement. Learn offers the last damaged raw record after recovery. Undo stores the pre-undo bytes in earthquest_before_undo_v1. Keep your own exports because browser storage can be evicted.
