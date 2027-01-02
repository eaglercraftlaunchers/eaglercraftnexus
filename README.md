# Eaglercraft Nexus

A browser launcher for Eaglercraft. Pick a version from **1.8.8 to 26.4.1**, set your username and skin in the **Locker**, and press **Launch**. Your name and skin are put into the game before it starts.

**Play:** https://eaglercraftnexus.pages.dev · **Welcome page:** https://eaglercraftlaunchers.github.io/eaglercraftnexus/

## Welcome page

`index.html` (`css/welcome.css`, `js/welcome.js`) is on GitHub Pages; the launcher (`launcher.html`) is on Cloudflare Pages. The **Launch Nexus** buttons show a loading screen, then open the launcher. Old launcher links (`./#versions`), and `launcher.html` on github.io, go straight to it. `LAUNCHER` in `js/welcome.js`, and the links in `index.html` and `launcher.html`, hold the launcher's address. **Friends** in its top bar goes to a section about friends (`#friends`). The pictures are in `images/welcome/`; the chat in `friends.webp` is made up.

Browsers keep the two addresses' saved data apart, so the welcome page can't tell who's signed in or whether the app is installed. **Sign in**, **Support** and **Install the app** open the launcher with `?from=welcome&open=...`, and `openAsked` in `js/app.js` opens the right thing there (`js/install.js` for installing). The app's `id` in the manifest names Nexus's own folder, because the launcher used to share its address with others.

## What's inside

- **Home**: the picked version, Launch (with a download bar), Mods, a news feed, your player in 3D, and the Singleplayer / Multiplayer card. Friends, your name and your face are at the top right. See Home below.
- **Versions**: every version as a card, with a search and a dropdown next to it, Vanilla or Modded (the modded clients, see Clients below). Versions with WASM and JS builds can switch between them. The gear opens per-version settings (build, open in new tab, join a server on launch). The stars show a version's average rating; see Ratings below.
- **Locker**: your player in 3D in the fireplace room (`images/locker-room.webp`), with tabs for capes, skins (upload, a Java player's skin, starters, favorites and history) and your username. Picking something only tries it on; **Save look** keeps it. The capes are Nexus's own pixel art, in `js/capes.js`.
- **Messages**: text messages between friends, laid out like Discord's direct messages. See Friends and messages below.
- **Servers**: top Eaglercraft servers, numbered by rank, with one-click Join. Clicking a server opens its own page (`#servers/<address>`): description, tags, compatible versions (read from the owner's own text by Feather Launcher's `scripts/server-versions.mjs`), similar servers, and its live status, message and players, which the page asks the server for (`askServer` in `js/app.js`).
- **Gallery**: screenshots taken with F2 inside Nexus are saved here automatically; you can also drop pictures in. Filters by version and date.
- **Crash dialog**: if a game crashes, Nexus shows the cause and lets you relaunch, copy or open the log, or report it with the Support link.
- **Settings**: how games open (in Nexus, in a window of their own, or in a new tab), game options, account, light or dark mode, privacy, storage usage and notifications. Clearing the gallery or the saved game files means holding the button down for 2 seconds (`js/hold.js`).

## Home

- **The scene** is `images/home-platform.webp` in both themes, a picture of a server that Vardhika picked and chose to keep. `js/home.js` puts the Locker's player on the steps in front of its round platform in live 3D, with the picture's own camera worked out from its blocks (`PICTURE`). `.hs` in `css/nexus.css` places the player between the news and the card. Another picture needs new numbers in both. Without WebGL there's only the picture. The crystal hall that was here before is `images/home.webp` and `home-light.webp`, from `scripts/home-scene.py`.
- **The lobby** of the server the player has spent the most time on replaces that scene, in live 3D. `js/lobby-save.js` runs in the game's page: when the player joins a server it saves the blocks around the place they arrive at (64 each way, gzip, in the `nexus-lobbies-v1` cache, the 6 most played) and counts the minutes per server (`nexus.servertime`). `js/lobby.js` draws it on Home with WebGL, in natural colors and at the server's own time of day. Its block textures and shapes are Nexus's own, made in code; an unknown block is drawn as stone. Only what stands in the world is drawn: no players, NPCs, holograms, heads or banner patterns. It works in every version that can join servers, from 1.8 to 26.4.1. Each has its packet numbers in `PLAY` in `js/lobby-save.js` and, from 1.13 on, its block names in `data/lobby/<protocol>.json` (`scripts/lobby-blocks.js`, and `scripts/lobby-blocks-new.py` from 26.2 on); `js/lobby-names.js` turns a name into textures and a shape. A new version needs both. 1.17.1 and 26.1.2 can't join servers. Nothing leaves the device. No lobby saved yet: the picture.
- **Opening Nexus**: the player walks in from the right, then the picture comes a bit closer (`enter` in `js/home.js`). Once per page load, and not with reduced motion.
- **Pointing at the player** with a mouse brings the scene and the player a bit closer (`.near` on `.hs`), and it goes back after.
- **Launch** flies into the player and goes black, and the game fades in out of the black (`zoomIn` in `js/home.js`, Nexus's own animation). The game already loads underneath. It starts when the game opens, so after the download if there is one, and not for a game in its own window or tab.
- **The card** (`paintCard` in `js/app.js`): Singleplayer has the worlds played last (`findWorlds`): from the games' own storage (`js/fworlds.js`), and from what `js/ingame.js` says was opened, for versions whose storage can't be read. Play opens the world's version; a game can't be told to open a world. A world's picture is its own `icon.png`, or one `js/ingame.js` takes while it's played (`nexus.worldpics`), or the version's. Multiplayer has the server played on last, with the number of players the server itself reports (nothing if it doesn't answer), or a button to the Servers page until there is one. The small icons are the last three worlds or servers (`nexus.servers` in this browser; the busiest servers until one has been joined).
- **Mods** has the number of mods that are on for the picked version (`countMods` in `js/app.js`). It's dimmed and can't be clicked when the version can't load mods.
- **The news** is the list `NEWS` in `js/app.js`. The first one is the big one, and up to three more are beside it.

## The game's own window

Settings > Game > How games open > **Own window** opens the game with `window.open` (`openWindow` in `js/game.js`): no tabs or toolbar, only a thin address bar, and not even that in the installed app. The window starts on `game-window.html`, which shows the download and then goes to the game. Crashes, screenshots and playtime work as they do inside Nexus while the launcher stays open, and `#play` has the Invite, Reload, Report and Quit buttons. If the browser blocks the window, Nexus offers to try again or play in the page. Chrome on a Mac opens it as a tab while the browser is full screen, so there Nexus asks the player to leave full screen first. The installed app doesn't do that, so there the window just opens.

## Light mode

Settings > Appearance switches between dark (the default) and light, saved in this browser (`nexus.settings`). Light mode is the class `light` on the `html` element, and its colours are in one block near the top of `css/nexus.css`. Colours written `var(--l-name,#dark)` use the one after the comma in dark mode and `--l-name` in light mode: write new ones the same way. The games, the Locker's room and the crash dialog stay dark.

## Floating buttons

Settings > Appearance > Sidebar > **Floating buttons** hides the sidebar and leaves its buttons floating over the page (`floatNav` in `nexus.settings`, off by default). It's the class `float-nav` on the `html` element, styled at the end of `css/nexus.css`. Home's picture goes behind the buttons; the other pages and games start beside them, so nothing is covered. On phones it's the bottom bar that goes.

## Dropdowns

Every dropdown is a normal `<select>` passed to `NGlide` (`js/glide.js`), which shows Nexus's own button and menu in front of it: the highlight glides between the options, and `data-tag` on an option adds the small text beside it. Use it for new dropdowns too.

## Versions

| Version | Builds | Game files |
|---|---|---|
| 26.4.1 (made by q13x) | WASM | featherlauncher-versions3 |
| 26.4 | WASM | featherlauncher-versions1 |
| 26.3, 26.2 | single | featherlauncher |
| 26.1.2 | WASM | featherlauncher-versions1 |
| 1.21.11 | WASM, JS | featherlauncher |
| 1.20.6 | WASM | featherlauncher-clientextras |
| 1.19.4 (update U1), 1.18.2 | WASM, JS | featherlauncher-versions3 |
| 1.17.1 (made by q13x) | WASM | featherlauncher-versions4 |
| 1.15.2 | WASM, JS | featherlauncher-versions1 / -versions2 |
| 1.16.5 | JS | featherlauncher-versions2 |
| 1.16.1 (made by Chromium Client) | WASM | featherlauncher-clientextras |
| 1.14.4, 1.13.2 | WASM | featherlauncher-versions1 |
| 1.12.2, 1.8.8 | WASM, JS | featherlauncher |
| 1.11.2, 1.10.2 (made by q13x) | WASM, JS | featherlauncher-versions3 |
| 1.9.4 | WASM, JS | featherlauncher-versions1 / -versions2 |

The list lives in `js/versions.js`.

## Clients

Picking Modded on the Versions page shows a card for each Minecraft version that has clients, and each opens a page with that version's clients. The search there finds any client directly. There are 14 modded clients (`CLIENTS` in `js/versions.js`), the newest Minecraft version first. The game files are Feather Launcher's.

| Client | Minecraft | Follows the Locker |
|---|---|---|
| Resent, Astra (1 and 2), Shadow | 1.8.8 | name + skin |
| Tuff (and Tuff Beta), Pixel, Modern | 1.12.2 | name + skin |
| EB, Lunar 1.8.8 (made by xXJ0NXx, in featherlauncher-versions4) | 1.8.8 | name + skin |
| EB, Solix | 1.14.4 | name only: 1.14.4 clients never save a custom skin |
| Opus, Lunar, OneClient, Dawn | 26.2 | name + skin |
| Dylan (needs WebGPU) | 26.3 | name + skin |
| Chromium: Launcher, Standard, Shaders, Rust, Live Mods | 26.2 | name + skin |
| Chromium | 26.3, 1.12.2, 1.8.8 | name + skin (26.3: files in the browser's private storage, `syncChromium263` in `js/skins.js`) |

To add one: put its art in `images/clients/` (960x540, logo in the middle and not too big, so the buttons don't cover it), add a card to `CLIENTS`, and check in the game that it follows the Locker. A client with its own `localStorageNamespace` needs a line in `TARGETS` in `js/skins.js`. If the game isn't a single page, list its other files in `files` so they're downloaded and saved with it. Chromium has one card on each Minecraft version's page (its 1.16.1 is plain Minecraft, so that's with the Vanilla versions); its 26.2 Standard and Shaders list files with a date in the name, so change those in `js/versions.js` when Feather replaces them. Rust and Live Mods are in featherlauncher-versions3.

## Mods

The gear on a version's card > **Mods**. What's turned on there is written straight into the game's own storage, so it's on in the game too, and the game's own Mods screen shows and changes the same mods.

- **Lua mods**, in 26.2, 26.3, 26.4 and 26.4.1 (`lua` in `js/versions.js`, code in `js/luamods.js`). Nexus's own are the files in `lua/`: FPS Counter, Coordinates, CPS Counter, Keystrokes, Zoom and Toggle Sprint. The tab credits them to the Nexus team. Players can add a .zip or .lua of their own. Don't add other people's mods to `lua/` without asking them.
  - The rest are from [Eaglerinth](https://www.eaglerinth.xyz), read live from its public list the way FeatherLauncher does, with their makers' names (`js/eaglerinth.js`). Nexus keeps no copies and hasn't checked them. Posts there that aren't Lua are left out, and so are cheats (`CHEAT`, which goes by their title and description). Ones that ask for a permission are confirmed first, because mods added from the tab skip the game's own question.
  - To change one of Nexus's mods, edit its file and raise its version there and in `OURS`. Players who have it on get the new one when they open the Mods tab.
  - A setting's name can't be one of `settings`' own functions (`color`, `key`, `text`, `toggle`...).
  - 26.2, 26.3 and 26.4 share their storage, so they share their mods. 26.4.1 has its own, kept another way, and doesn't run saved mods unless `main` is `<id>/main.lua`. `tidy` sets that before every start. Mods there that load more files of their own haven't been tested.
- **Java mods** (Fabric), in Chromium Live Mods (`live` in `js/versions.js`, code in `js/javamods.js`): a list from Modrinth, or a .jar of the player's own. Nexus keeps no copies. That game runs them in an interpreter that's in beta, so some don't work; its Mods > Live Mods screen says which. It gets the libraries a mod needs by itself.
- A world started with a data pack is kept apart, in storage that has no mods in it.

If one of these games is replaced, check that its mods still load: turn one on, press Play and open a world.

## Data packs

The gear on a version's card > **Data Packs** lists the data packs on [Modrinth](https://modrinth.com/datapacks) for that version, with each one's maker and license, and **Play with this data pack** starts the game with it. Every version from 1.13.2 up can do this except 26.1.2 (`packs` in `js/versions.js`). Older ones can't, because Minecraft had no data packs before 1.13, and they say so. Data packs add things like world generation, structures, recipes and scripts. They aren't mods, and the launcher never calls them that: mods have a tab of their own, see below. Clients have no Data Packs tab.

- `js/mods.js`: the list, and getting a pack ready. The list and the files come from Modrinth straight to the player's browser; Nexus keeps no copies. Packs that a pack needs are added with it. The last 10 are kept in the `nexus-mods-v1` cache.
- `js/modgame.js`: added to the game's page by `sw.js` when the address has `?nxMod=`. Up to 1.21.11 it puts the pack in the world's own `datapacks` folder just before the game opens the world. **If one of those games is replaced**, check that `folder` and `db` in `js/versions.js` still fit. 26.x ignores that folder, so there the pack is merged into the game's own data (`assets.epk`) as the game reads it. `FIX` works around a bug that crashes 26.x worlds when there are scripts, and is made for the exact `server-worker.wasm` in each game file: **if 26.2, 26.3, 26.4 or 26.4.1 is replaced, `FIX` needs a new entry**, or packs with scripts won't open a world.
- Packs keep structures in the format of older Minecraft versions, and the game's converter doesn't work in a browser, so `js/mods.js` marks them as current and renames the blocks that changed (`RENAMED`).
- Worlds made with a data pack are kept in a database of their own (`worlds_mod_<Modrinth id>`), so a pack can't break normal worlds.
- Like saved games, this needs `sw.js`, so it doesn't work on localhost (`nexus.localhost` does).

## How the username, skin and cape reach the game

Eaglercraft keeps its profile in the browser's `localStorage`, which is separate for every website. Nexus and the game files are all served from `eaglercraftlaunchers.github.io`, so they share it: `js/skins.js` (from Feather Launcher) writes the Locker name, skin and cape into every game's profile right before it launches.

| Syncs name + skin + cape | Not yet (set them inside the game) |
|---|---|
| 1.8.8, 1.9.4, 1.10.2, 1.11.2, 1.12.2, 1.13.2, 1.16.1, 1.17.1, 1.18.2, 1.19.4, 1.21.11, 26.2, 26.3, 26.4, 26.4.1 | 1.14.4, 1.15.2, 1.16.5, 1.20.6, 26.1.2 |

1.18.2 takes the name and skin but never draws a custom cape (`noCape` in `js/versions.js`). 1.9.4 (WASM) and 1.19.4 keep the red and blue of a skin or cape the other way round (`rgb` in `TARGETS`).

The "not yet" builds are community ports that keep the profile in their own in-browser file system instead of `localStorage`, so each needs its own small patch (like Feather Launcher's `scripts/add-profile-sync-114.py`).

**So Nexus has to be opened from eaglercraftlaunchers.github.io.** On another address (a custom domain, Vercel, Cloudflare) the games still run, but they won't see the Locker name and skin.

## Accounts

Accounts are optional. On first visit everyone picks a username, then can **Create account**, **Sign in**, or **Skip**. Settings → Account has Sign up, Sign in and Sign out.

Nexus uses Feather Launcher's Firebase project (`featherlauncher-30f99`, see `js/account.js`), so a Feather account works in Nexus and the other way round. Signed in, the username and Locker skin (`eag.name`, `eag.skin`) are saved to the account's `users/<uid>` document and come back on any device.

Email sign-up needs **Email/Password** turned on in the Firebase console (Authentication → Sign-in method). Google sign-in works as it does in Feather.

Each new account is labelled with the launcher it was made in (Firestore `signups/<uid>`, written by `recordSignup` in `js/account.js`; Feather has the same function). The counts are on the Accounts section of Feather's `admin.html`, and the rules are in Feather's `firestore.rules`.

## Friends and messages

`js/friends.js` (data), the Friends panel in `js/app.js`, and `js/relay.js` (the chat page). They use the same Firebase accounts as Feather, but Nexus's friends, chats, reports and bans are its own (`nexus...` collections in Firestore).

- People add each other by **username**. A username belongs to one account: the first signed-in player to use it on Nexus gets it (`nexusnames/<name in lowercase>`), and changing your username frees the old one. Someone whose name is already taken can still play with it, but has to pick another before using friends. Players without an account aren't checked.
- Only people who added each other can message. Messages are text only, up to 300 characters, and go through `js/chatfilter.js` (the same file as Feather's).
- The open chat has the friend's **profile** beside it: face, username, nickname, pronouns and bio (Settings > Account, saved on `nexusprofiles/<uid>`, 40 and 190 characters at most), when they first used Nexus chat, and the date of the first message.
- The rules are in Feather's `firestore.rules`. Until they're published, Nexus says friends aren't switched on yet.

### What friends are playing

`sw.js` adds `js/ingame.js` (and `js/lobby-save.js`, see Home) to every game page it opens. After changing either, raise the `?v=` in `sw.js`. It watches the connections the game makes (the header comment lists them) and tells the launcher which server or world the player is in. `js/activity.js` shares that with friends and draws the friends' side: the line under their name, **Join**, **Invite** (in the bar under the game and in a friend's menu) and the invite popup.

- It's kept in `nexusactivity/<uid>`, readable only by the friends listed in it, rewritten every 4 minutes while online, and removed when the player leaves. Friends see someone as offline after 9 minutes without news. Invites are times in `nexusinbox/<uid>.invites`, checked about once a minute.
- Settings > Privacy > **What friends see** hides the game, or everything. Addresses that only work on the player's own network are never shared.
- **Servers**: Join opens the friend's version on the same server (`?joinServer=`). Versions with `noJoin` can't open a server by themselves.
- **Worlds**: only a world opened to LAN and not set to Hidden can be joined, and the last step is in the game. Up to 1.12 the world is put in the Multiplayer list (`?nxWorld=`); newer versions ask for the code, which Nexus shows above the game. 1.12.2 has no shared worlds and doesn't give its worlds' names.
- None of this works where `sw.js` doesn't open the games, such as on localhost.

## Ratings

`js/rate.js` puts five stars on every version's and client's card. Everyone sees the average; signed-in players can rate from 1 to 5, once per account. Another star changes their rating and the same star takes it back. The version picked in a card's list is the one that's rated, by its id in `js/versions.js`, so changing an id loses its ratings.

The totals are one Firestore document (`nexusratings/all`), and each account's own ratings are in `nexusrated/<uid>`, which only that account can read. Feather's `firestore.rules` only accepts both written together and adding up. Until those rules are published in Firebase, no stars are shown.

## Admin page

`admin.html` (not in the menu) is only for the owner: someone with a document `admins/<uid>` in Firestore, the same one Feather's admin page uses. Code: `js/admin.js`, `css/admin.css`.

- **Accounts**: the ones used on Nexus, how many were made here or are also used on Feather, and new accounts per day. The rule for which launcher an account was made in is a copy of the one in Feather's `admin.html`; change both together.
- **Plays**: `nexusplays/<build>`, one count per build, added to by `js/feedback.js` when a game launches.
- **Problem reports**: `nexusreports/<id>`, sent from "Report a problem" (Settings, the bar under a game, and the Support link in the crash dialog).
- **Audit log**: deletes made here, in the `audit` collection shared with Feather, marked `app: "nexus"`.
- **Chat reports** and **Chat bans**: reports about chat messages (`nexuschatreports`) and who can't send messages (`nexusbans`). Separate from Feather's.

The Firestore rules for all of this are in Feather's `firestore.rules`.

## Analytics

`js/analytics.js` sends page views to Nexus's own Google Analytics property (not Feather's). The property's `G-` measurement ID is `GA_ID` in that file. Each view (Home, Versions, Locker...) counts as a page. In the property, turn off **Page changes based on browser history events** (Data streams → Enhanced measurement → Page views), otherwise views are counted twice.

## Saved games

`js/games.js` downloads a game once into the browser's Cache Storage and `sw.js` opens it from there (as
`games/<path of the game>`), so a version that's been played starts without downloading again. The eight most recently
played builds are kept, fewer if the device is short on space; Settings > Storage clears them without touching worlds.
Shortly after a saved game starts, Nexus asks the site whether the file's size changed, and if so the next launch downloads the new copy.
If a game is replaced by one of exactly the same size, players keep the old one until they clear saved games.
This runs wherever Nexus and the games share an address, so everywhere but localhost.

A file that arrives cut short isn't saved (its size is in the site's ETag). If a saved game made of parts still won't unpack, `js/ingame.js` downloads its parts again, once, and restarts it.

## Hosting

**Cloudflare Pages** (the launcher, eaglercraftnexus.pages.dev), built from `main`: framework preset None, no build command, build output directory `/`. `_redirects` opens the launcher at the bare address.

- The games stay on GitHub Pages, because Cloudflare won't store files over 25 MB. `functions/[[path]].js` passes them through under Nexus's own address, which is what lets the Locker's name and skin reach them. `_routes.json` limits it to the game folders; the free plan allows 100,000 of those requests a day. A new game repo has to be added to both files.
- Google sign-in only works on addresses listed in Firebase (Authentication → Settings → Authorized domains).
- Feather's `nexus-import.html` lists the addresses it may send data to.

**GitHub Pages** (the welcome page) serves `main`, `/ (root)`. The game repos have to stay on GitHub Pages.

## Credits

Fan-made. Not affiliated with Mojang or Microsoft. 3D skin viewer: [skinview3d](https://github.com/bs-community/skinview3d) (MIT, `vendor/`). Game builds: Feather Launcher's copies.

## Import from Feather Launcher

On a first visit Nexus asks once whether to import from Feather Launcher; Settings > Import runs it again. Feather lives on
featherlauncher.pages.dev, and browsers keep each site's data apart, so Nexus opens `nexus-import.html` on Feather's site
in a small window. What Feather saved on the account (username, skin, recently played and favourite versions, in
`users/<uid>.settings`) comes from Firebase on any device; Nexus reads it directly. Worlds and each game's settings,
servers and relays aren't on the account, so that window reads them from this browser and posts them back to this window only, and only when
Feather is signed in to the same account as Nexus (the player can sign in there with Google, or with their Nexus email and
password, since the two launchers share accounts). Signed out of Nexus, the import asks them to sign up first. The popup
("Moving over from Feather Launcher?") is only shown to signed-in players whose account has been used on Feather: Feather
writes `users/<uid>.feather` whenever it's signed in, and accounts made in Feather count too. Both launchers save settings
with an update mask, so neither wipes that field. The player then
ticks what to bring in: username, skin, each singleplayer world (copied in, as "<world> (Feather)" if that spot is taken,
so nothing is deleted), each game's settings, server list and relays, and recently played and favourite versions (into
Recent on Home). Downloaded game files aren't imported. Code: `js/import.js`, plus `js/fworlds.js` (Feather's world
packing code, copied).
