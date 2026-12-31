# Big Board

An election-night map for [The Political Process](https://store.steampowered.com/app/1184770/The_Political_Process/), based on Steve Kornacki’s board during NBC’s 2026 midterm coverage.

[**Download Big Board for Windows and Linux**](https://github.com/vuyp/big-board-tpp/releases/latest/download/big-board.zip) · [Lite ZIP](https://github.com/vuyp/big-board-tpp/releases/latest/download/big-board-lite.zip) · [Release notes](https://github.com/vuyp/big-board-tpp/releases/latest) · [Full guide](big-board/README.md)

You can watch a Senate race on one screen while you work through a House district county by county on the other. Pull up the last presidential election, circle the numbers with the green pen, or press **Shift+Space** and let the board follow the count for you.

![Ohio’s special Senate election and the latest county returns in the 2026 replay](docs/studio.png)

## Install or update

Tested with **TPP v0.409**. You need [**Executive b0.1.2 for v0.40x**](https://github.com/Xoraurea/tpp-executive/releases/tag/b0.1.2-v0.31x-v0.40x) or a newer compatible build. If the main menu already says **Running Executive**, check the version there. [Executive setup instructions](https://github.com/Xoraurea/tpp-executive#setting-up-executive)

1. Close the game, unzip [big-board.zip](https://github.com/vuyp/big-board-tpp/releases/latest/download/big-board.zip) and open the `big-board` folder.
2. On **Windows**, double-click **Install Big Board.bat**. On **Linux**, open a terminal in that folder and run `sh install.sh`. On Steam Deck, use Desktop Mode.
3. Restart the game and choose to watch an election night. Press **B** to switch views.

The installer checks your Steam libraries. If it asks for a folder, right-click the game in Steam and use **Manage → Browse local files**.

Run the same installer to update. Your custom portraits and preferences are kept. The previous copy goes in `modFiles/TPP Backups/`. You can keep playing your current save.

<details>
<summary><strong>Manual install, custom Steam library or removal</strong></summary>

Use [big-board-lite.zip](https://github.com/vuyp/big-board-tpp/releases/latest/download/big-board-lite.zip) to install without running scripts. Close the game, move any older copy outside `modFiles`, then copy the extracted **big-board** folder into **modFiles**. It should look like this.

```text
The Political Process/
├── executive.js
└── modFiles/
    └── big-board/
        ├── main.js
        ├── manifest.json
        └── src/
```

Restore your old `portraits/custom/` folder if you use custom images. Keep the folder name **big-board** and only one copy directly inside **modFiles**.

To specify a path with the full ZIP, run the appropriate command from the extracted folder.

```bat
"Install Big Board.bat" -GamePath "D:\SteamLibrary\steamapps\common\The Political Process"
```

```sh
sh install.sh "/mnt/games/SteamLibrary/steamapps/common/The Political Process"
```

To uninstall, close the game and move the mod folder outside **modFiles**. To undo an upgrade, move the previous **big-board** folder from **TPP Backups** back into **modFiles**.

</details>

## Compatibility

Big Board can read the game’s own count with just Executive installed. If you’re adding it to a campaign in progress, keep the other mods that save already uses.

| Component | What you need |
| --- | --- |
| [The Political Process](https://store.steampowered.com/app/1184770/The_Political_Process/) | Tested on **v0.409**. On Linux use the Windows game through Steam Play (Proton). |
| [Executive](https://github.com/Xoraurea/tpp-executive/releases/tag/b0.1.2-v0.31x-v0.40x) | **Required.** Use **b0.1.2** for TPP v0.40x or a newer compatible build. Older Executive packages with the same version number can contain a pre-v0.4 game page. |
| [Decision Desk](https://github.com/vuyp/decision-desk-tpp) | **Optional.** Use **v1.5.3 or newer** with Realistic reporting on for Senate specials on county clocks and live House county results. The House archive needs **v1.5.0 or newer**. |
| [Better Election Maps, NBC News Edition](https://github.com/juanma-games/my-tpp-mods/releases/tag/v0.6.0) | **For live district outlines**, pair Decision Desk with Juanma’s map data. Tested with **v0.6.0** and **v0.5.0** in `modFiles/better-maps`. Keep Congressional district maps enabled in Decision Desk. |
| Ontari’s Baconator + AdvOp | Optional. The board works alongside Baconator v1.2.0. The [Decision Desk compatibility notes](https://github.com/vuyp/decision-desk-tpp#compatibility) cover the overlapping features. |

### Better Maps 0.6.0

Open **Options → Election coverage → Edit**. Choose which mod handles each feature, save, then restart TPP. The same choices are available in **Decision Desk → Settings** and **Big Board → Help** when those mods are installed.

By default, Big Board opens on election night, Decision Desk counts and calls races, and the House tab uses the campaign’s districts. You can use Better Maps for any of those separately. **B** still opens Big Board if you switch the opening screen.

If you use Baconator, its statewide offices, primary calendar and special coverage take priority. Choosing Better Maps for statewide offices or primaries replaces the corresponding Baconator module for that session. Better Maps has its own officeholders and uses standard primary dates. Pick the setup you want before loading a campaign. Switching providers doesn’t transfer candidates or results.

The menu only lists features you have installed. The compatibility fix runs in memory. You don’t need to edit Better Maps or Baconator.

## On election night

| Key | What it does |
| --- | --- |
| **B** | Switch between Big Board and the regular count |
| **Shift+K** | Hold a race on the second screen |
| **Shift+W** | Add or remove a race from the watch list |
| **Shift+Space** | Start or stop hands-free coverage |
| **N** / **Shift+N** | Go forward or back during coverage |
| **]** / **[** | Add or close a previous election |
| **H** | Open settings and keyboard shortcuts |

### How much of Lehigh County is in?

In this save, Baker leads PA-07 and McGowan leads in the part of Lehigh County that falls inside it. The district is 70% in. Lehigh’s part is 72% in.

![Lehigh County’s local House vote with the PA-07 district result below](docs/house.png)

To try this, open **House**, pick a state and district, then choose **Layers → Percent in**. Click a county inside the outline. **Shift+H** shows how the county voted in its other districts.

The game gives us the district totals. In a seat that crosses county lines, **Est. vote** means the board split the reported votes using your saved map and Decision Desk’s reporting schedule. Each candidate’s county figures add up to their current district total. A seat inside one county uses the exact count.

## County results in past elections

Press **Shift+B** in a loaded campaign. Choose **House** and the year, open a seat and click a county inside the district. The earlier election in this screenshot is PA-08 in 2034.

![The Luzerne County portion of PA-08, with all three candidates and the district winner below](docs/archive-pa08.png)

With Decision Desk v1.5 or newer, Big Board saves the final county estimates when the House count ends. For older contests the board can estimate the county breakdown if the map survives. If the save contains only seat totals, the board shows numbered results. It never substitutes a later map.

## Primaries and specials

On primary nights, Big Board checks each candidate’s reported total before using the county breakdown from Better Election Maps.

Press **B** on election night. Regular races and specials share the board. If two Senate seats are up in one state, click the state and choose the race marked **Special**. If an office has both a general election and a primary, use **Gen**, **Dem** or **GOP** to switch ballots.

## Try the 2026 replay

Press **Shift+B** on the main menu and **Shift+G** for the studio guide. You can also [download the offline companion](https://github.com/vuyp/big-board-tpp/releases/latest/download/big-board-offline.zip) without installing the game. Extract it, keep both files together and open **Big Board - Guide.html** in a browser. The companion has the US archive and 44 studio views. It has no access to your saves.

[Controls and guide](big-board/README.md) · [Broadcast references and data](big-board/SOURCES.md) · [Photo credits](big-board/PORTRAITS.txt) · [Build and test](CONTRIBUTING.md)

Big Board is an unofficial fan project, independent of NBC News, NBCUniversal, Steve Kornacki and the developers of The Political Process.
