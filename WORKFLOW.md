# Team workflow and releases

Open `game/project.godot` to work on Khursi Showdown. The two developers share this game across all four platforms. Character packs live in `game/characters/`, input actions in `game/project.godot`, and the fight input handling in `game/main.gd`. When adding touch controls, route them through the existing actions so keyboard and touch exercise the same combat logic. The earlier games are under `legacy/`.

## Branches and access

| Branch | What belongs here | How changes arrive |
| --- | --- | --- |
| `dev-1` | `CloudSnapManage`’s work | Developer 1 pushes commits |
| `dev-2` | `sugam-dev11`’s work | Developer 2 pushes commits |
| `testing` | Features ready to try together | Pull request from a developer branch, passing **Godot smoke test** |
| `main` | Production releases | Pull request from `testing`, passing **Godot smoke test** and one other developer’s approval |

Developer 2 can accept the repository’s write-access invitation while signed in as `sugam-dev11`. The owner can check it or invite a future teammate under **Settings → Collaborators → Add people**. Each developer signs in with their own account. GitHub requires a reviewer other than the PR author to approve a production release. The required check on `main` accepts PRs from this repository’s own `testing` branch. [Repository invitation](https://github.com/CloudSnapManage/Khursi-Showdown/invitations)

On each computer, install Git and the GitHub CLI, then sign in and clone the project over HTTPS.

```sh
gh auth login --hostname github.com --git-protocol https
gh auth setup-git --hostname github.com
git clone https://github.com/CloudSnapManage/Khursi-Showdown.git
cd Khursi-Showdown
gh repo set-default CloudSnapManage/Khursi-Showdown
git switch dev-1
git pull --ff-only
```

Developer 2 substitutes `dev-2` for `dev-1` throughout. In an existing clone, run `git fetch origin --prune` before switching. Commit or stash unfinished work before switching branches.

## Develop and combine changes

1. **Start from current staging.** From your personal branch, pull your own remote commits, then merge the latest tested work.

   ```sh
   git switch dev-1
   git pull --ff-only
   git fetch origin --prune
   git merge origin/testing
   ```

2. **Make and test one feature.** Press **F5** in Godot, or run the editor executable with `--path game`. For a fighter change, try fighter select, a CPU round and a local two-player round. For input changes, try both player slots and the pause menu.

3. **Review and push your changes.** Stage the paths you worked on. This example stages the game project, including new assets and Godot’s source-side `.import` and `.uid` metadata.

   ```sh
   git status --short
   git add -- game
   git diff --cached --stat
   git diff --cached
   git commit -m "Add crouch feedback to the fighter HUD"
   git push origin dev-1
   ```

   Use a commit message describing your actual change. Stage `tools/` or documentation explicitly when those files are part of the feature. The generated `builds/` packages and `game/.godot/` cache are ignored.

4. **Open the staging PR.** The base is `testing` and the head is your own branch.

   ```sh
   gh pr create --base testing --head dev-1 --fill
   gh pr checks dev-1 --watch
   gh pr merge dev-1 --merge
   ```

   You can do the same in GitHub’s **Pull requests** tab. Select **Create a merge commit** and keep the personal branch for your next feature. If another feature lands first, fetch again and merge `origin/testing` into your branch. Push any resolution to update the same PR.

### Resolve a conflict

1. Bring the conflict onto your personal branch with `git fetch origin` and `git merge origin/testing`. List the affected files with `git diff --name-only --diff-filter=U`.
2. Edit the conflicting files to combine the intended changes and remove Git’s conflict markers. For a binary asset such as a GLB, agree on the source with its other author and re-export the combined model if necessary.
3. Check the affected scene in Godot. Stage each resolved path with `git add -- path/to/file`, then run `git merge --continue` and `git push origin dev-1`.
4. To cancel an unfinished merge and return to the starting point, use `git merge --abort`. A rejected push means your branch has remote commits to integrate. Use `git fetch origin` and `git merge origin/dev-1` before pushing again.

## Promote staging to production

1. Set the upcoming version in `game/project.godot` on your developer branch and merge that change into staging with the features. Pull the exact staging revision, run the game and export the platforms you intend to ship.

   ```sh
   git switch testing
   git pull --ff-only
   git rev-parse --short HEAD
   python3 tools/build.py
   ```

2. Open the release PR, include the staging commit and test results in its description, and request the teammate’s review.

   ```sh
   gh pr create --base main --head testing --title "Release the tested game" --body "Describe the game changes, tested platforms, and staging commit here."
   ```

3. The teammate inspects the diff, tests the build and approves in GitHub or with `gh pr review NUMBER --approve`. Replace `NUMBER` with the release PR number. Once the required check and approval are present, use `gh pr merge NUMBER --merge`. If a production hotfix is present only on `main`, first bring it into `testing` through a PR and retest.
4. Fetch the merged release, export from that revision and publish the resulting packages. Each developer can then switch back to their own branch and start the next feature from `origin/testing`.

   ```sh
   git switch main
   git pull --ff-only
   git rev-parse --short HEAD
   python3 tools/build.py
   ```

After merging a release PR, tag the tested `main` revision and attach the exports to a GitHub Release. `v0.1.0` is the initial release. The example below uses `v0.1.1` for a subsequent update. Use the version recorded in `game/project.godot` each time.

```sh
git tag -a v0.1.1 -m "Release 0.1.1"
git push origin v0.1.1
gh release create v0.1.1 builds/khursi-showdown-web.zip builds/khursi-showdown-windows.zip builds/khursi-showdown-macos.zip --verify-tag --title "Khursi Showdown 0.1.1" --generate-notes
```

Players can download the ZIPs from the repository’s releases. The Pages deployment uses the Web ZIP from the published GitHub Release. [GitHub Releases](https://github.com/CloudSnapManage/Khursi-Showdown/releases)

## Export browser and desktop builds

Install Python 3.8 or later and **Godot 4.7.2 Standard**. In **Editor → Manage Export Templates**, install the matching 4.7.2 standard templates. The game uses GDScript and the Compatibility renderer. The Web exporter requires the Standard editor. [Godot export documentation](https://docs.godotengine.org/en/4.7/tutorials/export/exporting_projects.html)

Run these commands from the repository root. On Windows, use `py -3` in place of `python3`. If the editor executable has a custom name or lives outside your PATH, pass `--godot "/path/to/Godot"` or set the `GODOT_BIN` environment variable. For a macOS app installation, the executable is usually `/Applications/Godot.app/Contents/MacOS/Godot`.

| Target | Command | Result |
| --- | --- | --- |
| Browser, Windows and macOS together | `python3 tools/build.py` | All three release ZIPs |
| Browser | `python3 tools/build.py web` | `builds/khursi-showdown-web.zip` |
| Windows x86-64 | `python3 tools/build.py windows` | `builds/khursi-showdown-windows.zip` |
| macOS Intel and Apple silicon | `python3 tools/build.py macos` | `builds/khursi-showdown-macos.zip` |

The script imports assets, exports each preset from `game/export_presets.cfg` to its own directory, checks the package and replaces the corresponding file under `builds/`. The browser ZIP contains `index.html` at its root plus the JavaScript, WebAssembly, and game data. The Mac ZIP preserves the app bundle and executable permissions. The macOS preset uses built-in ad hoc signing. To ship a Developer ID release recognized by Gatekeeper, configure **Codesign** and **Notarization** with the team’s Apple Developer credentials and test the downloaded app on macOS. [macOS distribution guide](https://docs.godotengine.org/en/4.7/tutorials/export/exporting_for_macos.html)

To test the browser build locally, use Python to extract the ZIP and start a loopback HTTP server.

```sh
python3 -m zipfile -e builds/khursi-showdown-web.zip builds/web-preview
python3 -m http.server 8000 --bind 127.0.0.1 --directory builds/web-preview
```

Open `http://127.0.0.1:8000/` in a WebGL 2 browser, click the game to focus keyboard and audio, choose fighters, and start a match. Stop the server with **Ctrl+C**. For desktop QA, extract the Windows ZIP and launch the EXE on Windows. Extract the macOS ZIP on a Mac and launch its app.

## Android base export

The Android preset targets arm64 and produces a prebuilt-template APK with application ID `io.github.cloudsnapmanage.khursishowdown`. Godot 4.7.2 targets Android API 36 and supports API 24 and newer. Touch controls are planned. Use a connected keyboard for any combat checks on a device.

1. Install OpenJDK 17 and the Android SDK command-line tools. Use the SDK and Build Tools versions from the 4.7.2 template’s `android_source.zip/config.gradle`. With `ANDROID_HOME` set to your SDK directory, run the following in a shell with `sdkmanager` on PATH. On Windows, Android Studio’s **SDK Manager** offers the same packages. [Godot Android setup](https://docs.godotengine.org/en/4.7/tutorials/export/exporting_for_android.html)

   ```sh
   sdkmanager --sdk_root="$ANDROID_HOME" "platform-tools" "build-tools;36.1.0" "platforms;android-36" "cmdline-tools;latest"
   sdkmanager --sdk_root="$ANDROID_HOME" --licenses
   ```

2. In Godot’s **Editor Settings → Export → Android**, set **Java SDK Path** and **Android SDK Path**. Select the Android preset in **Project → Export** to see any missing local prerequisites.
3. Enable USB debugging on a test device, connect and authorize it, then build and install a debug APK.

   ```sh
   python3 tools/build.py android
   adb install -r builds/khursi-showdown-android-debug.apk
   ```

4. When preparing a signed download, use the team’s release keystore. For a first release, create one outside the checkout and back it up with its password. Godot uses the same key and keystore password.

   ```sh
   keytool -genkeypair -keystore ~/khursi-release.keystore -alias khursi -keyalg RSA -keysize 2048 -validity 10000
   ```

   Supply the keystore path, alias and password using the Android preset’s **Keystore → Release** fields on the export machine or process secrets named `GODOT_ANDROID_KEYSTORE_RELEASE_PATH`, `GODOT_ANDROID_KEYSTORE_RELEASE_USER`, and `GODOT_ANDROID_KEYSTORE_RELEASE_PASSWORD`. Run the release export after supplying those values.

   ```sh
   python3 tools/build.py android --android-release
   ```

   The resulting file is `builds/khursi-showdown-android-release.apk`. Future Android updates must use the same application ID and signing key. Increase the Android version code for each published update.

## Publish on itch.io

1. Sign in to itch.io with access to `lfgsikk/khursi-showdown` and open **Edit game** from the creator dashboard. Set **Kind of project** to **HTML**. The same page hosts browser play and desktop downloads. [Khursi Showdown on itch.io](https://lfgsikk.itch.io/khursi-showdown)
2. Under **Uploads**, upload the three release ZIPs. Mark the Web upload **This file will be played in the browser**. Mark the Windows and macOS uploads as downloadable executables and select their respective platforms. Set the embed to **1280 × 720** or use the fullscreen option. Leave the **Mobile friendly** setting off until the touch controls are ready. [itch.io HTML game settings](https://itch.io/docs/creators/html5)
3. Preview the game on the page. Start a match inside the embed and use the two download links. Under **Visibility & access**, choose **Public** and save when the team is ready to release. On subsequent updates replace the corresponding upload or keep its existing Butler channel.

For repeat uploads, sign in with Butler using the account that can edit the project. The following commands target the team’s channels and illustrate the initial version `0.1.0`. Use the new release version for each update. The CLI accepts the ZIPs directly.

```sh
butler login
butler push builds/khursi-showdown-web.zip lfgsikk/khursi-showdown:html5 --userversion 0.1.0
butler push builds/khursi-showdown-windows.zip lfgsikk/khursi-showdown:windows --userversion 0.1.0
butler push builds/khursi-showdown-macos.zip lfgsikk/khursi-showdown:macos --userversion 0.1.0
butler status lfgsikk/khursi-showdown
```

After the first push, set the HTML5 playable checkbox on **Edit game**. Reuse the same channel names to update existing downloads. When touch support is ready for distribution, upload the signed release APK on the same edit page and mark it **Android**. [Butler installation](https://itch.io/docs/butler/installing.html) · [Pushing builds](https://itch.io/docs/butler/pushing.html)
