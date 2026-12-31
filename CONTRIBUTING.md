# Building Big Board

The installable mod lives in [big-board/](./big-board/). Work on a checkout outside the game folder. Keep your own config, save files and photos out of the repository.

## Check a checkout

Use Python 3.10+ and Node.js 22+ from the repository root. Players need neither.

```sh
node tools/check.cjs
python tools/package.py
python tools/test_install.py
```

The ZIP builder checks the file list and writes the full ZIP, Lite ZIP and `SHA256SUMS.txt` under `dist/`. The installer test makes a temporary Steam library and runs the actual launcher for the current platform. It checks path detection, updates, preserved files, duplicate mods and invalid packages. The game is never launched. The **Check downloads** workflow runs the same checks on Windows and Linux when requested from Actions.

After changing mod files, review them and run `python tools/package.py --refresh` to update `big-board/payload.sha256`. Commit that index with the change. It covers the files installed into the game. The release checksums cover the complete ZIPs, including the launchers.

For a read-only check against a real installation run `"Install Big Board.bat" -CheckOnly` in Windows Command Prompt or `sh install.sh --check` in a Linux terminal from the extracted folder.

## Optional browser edition

```sh
npm ci --prefix tools/companion --ignore-scripts
npm run build --prefix tools/companion
python tools/offline.py
```

Run this after the regular build. It adds `big-board-offline.zip` to `dist/` and to the checksum file. The two HTML files need to stay together. The preview images show the mod itself, including examples from a fictional campaign. See [sources](big-board/SOURCES.md) before changing data or imagery.

## Better Maps compatibility

Keep **Better Maps (NBC) v0.5.0 with Baconator** working in every release. Test a regular count, a special and a combined ballot on this setup before checking newer versions. The v0.6.0 integration must leave v0.5.0's code, election rules and saved preferences alone. Keep the shared coverage settings in sync across Big Board and Decision Desk.

## Publishing a release

Use the version string in `manifest.json` for the tag. Attach the ZIPs and checksum file from `dist/`. Keep the filenames stable so the links on the project page continue to work. The full and Lite downloads must contain the same mod files.
