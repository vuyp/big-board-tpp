# Big Board v1.1.4 for The Political Process

**Press B on election night** to move between the count and Big Board. To try it without loading a save, select **Studio guide** on the main menu or press **Shift+B**, then **Shift+G**. Everything runs locally.

## Compatibility

| Component | What you need |
| --- | --- |
| [The Political Process](https://store.steampowered.com/app/1184770/The_Political_Process/) | Tested on **v0.409**. On Linux use the Windows game through Steam Play (Proton). |
| [Executive](https://github.com/Xoraurea/tpp-executive/releases/tag/b0.1.2-v0.31x-v0.40x) | **Required.** Use **b0.1.2** for TPP v0.40x or a newer compatible build. Older Executive packages with the same version number can contain a pre-v0.4 game page. |
| [Decision Desk](https://github.com/vuyp/decision-desk-tpp) | **Optional.** Use **v1.5.4 or newer** with **Realistic reporting** enabled for live House county results and county reporting times in Senate specials. The House archive needs **v1.5.0 or newer**. |
| [Better Maps (NBC) v0.5.0](https://github.com/juanma-games/my-tpp-mods/releases/tag/v0.5.0) | Recommended with Baconator. For live House district boundaries, put the map data in `modFiles/better-maps` and enable **Congressional district maps** in Decision Desk. |
| Ontari’s Baconator + AdvOp | Optional. The board works alongside Baconator v1.2.0. The [Decision Desk compatibility notes](https://github.com/vuyp/decision-desk-tpp#compatibility) cover the overlapping features. |

### Election coverage

I recommend **Baconator + [Better Maps (NBC) v0.5.0](https://github.com/juanma-games/my-tpp-mods/releases/tag/v0.5.0)**. Use Baconator for statewide offices and special elections. I'll keep supporting v0.5.0 as the baseline for both mods.

[Better Maps v0.6.0](https://github.com/juanma-games/my-tpp-mods/releases/tag/v0.6.0) lets you do more in statewide offices, but some features overlap with Baconator. The two mods keep separate officeholders. If you're continuing a campaign, stick with the mod you used to start it.

Open **Options → Election coverage → Edit**. You can also get there from **Big Board → Help** or **Decision Desk → Settings**.

- **Open with** chooses the first screen for regular nights and standalone specials separately. Press **B** to switch views during the count. If a special falls on a regular election night, it shares that night's board.
- **Rules and results** appears with v0.6.0. By default, Decision Desk handles reporting, projections and House districts. Baconator handles statewide offices, primaries, runoffs and specials. You can switch any of these to Better Maps. Restart TPP after changing them.

## Install or update

1. Close The Political Process. Install [Executive b0.1.2 for TPP v0.40x](https://github.com/Xoraurea/tpp-executive/releases/tag/b0.1.2-v0.31x-v0.40x) first. If you already have it, check for **Running Executive** on the main menu.
2. Extract [big-board.zip](https://github.com/vuyp/big-board-tpp/releases/latest/download/big-board.zip). Open the **big-board** folder.
3. **Windows** — double-click **Install Big Board.bat**. **Linux / Steam Deck** — in Desktop Mode, open a terminal in that folder and run `sh install.sh`.
4. Restart the game. Press **B** on election night, or **Shift+B** from the main menu.

The installer checks Steam libraries, including additional drives. If prompted, use **Steam → The Political Process → Manage → Browse local files** and supply that folder. On Linux choose the game’s Steam folder, outside the Proton prefix.

You can continue an existing save. The installer keeps your custom portraits and framing files. Preferences saved in the game stay in place. When replacing an older copy, the installer moves it to a dated folder in `modFiles/TPP Backups/`. Executive ignores these nested backups.

### Manual installation

Use [big-board-lite.zip](https://github.com/vuyp/big-board-tpp/releases/latest/download/big-board-lite.zip) for the same mod without installer scripts. Move any previous copy outside `modFiles`, extract the ZIP and place **big-board** directly under **modFiles**. The final path should be `modFiles/big-board/manifest.json`. Restore `portraits/custom/` from your old copy if you use personal pictures.

### Remove or roll back

With the game closed, move `big-board` outside `modFiles`. To go back to an older build, put the saved `big-board` folder in its place. Custom pictures belong in the active copy’s `portraits/custom/` folder.

## Watch an election

1. Start the game normally with Executive enabled. Choose to watch election night. Finish voting first if you are offered a ballot.
2. Big Board opens by default. Press **B** to switch views and **H** to change your preferences.
3. Pick a state, then a county or district. Click a county inside the selected House district to open its local vote. Click the same county again to return to the district or statewide count. Drag the map to pan, scroll or pinch to zoom. **0** fits the map.
4. Use **Space** to pause. Press **T** or move to the bottom edge for the game clock. The game can continue while you draw, open a panel or try a hypothetical election.
5. Press **B** to return to the standard view. **Skip to end** and **Finish** ask before using the game's own controls.

For the closest view of the 2026 set, use the two displays on a wide 16∶9 screen. The angled floor camera opens by default at 1,440 × 810 or above on most widescreens. Press **Shift+A** for the floor camera or to return to the head-on view. **Shift+D** moves from the floor to the head-on camera, then switches the set off and on. For a large working map, use **D** to fill a single display. **V** cycles the 2026, 2024 and 2020 designs. The camera needs a viewport at least 1,020 pixels wide with an aspect ratio of 1.47 or wider. Some controls adapt to screen size. Use **H** if a button is out of view.

## A first run with the 2026 board

- **At the title screen** open **Studio guide**. In a loaded campaign outside a live count, use **Alt+B**, then **Shift+G**. In the offline HTML edition just press **Shift+G**.
- **Florida & Texas → Fort Bend County** opens the Senate count with the local 2024 presidential result beside it. Use **]** to add a column and **[** to fold one away. Click **Use public report** on a camera reading to inspect the underlying return.
- **Projections → Georgia** takes you to Rockefeller Plaza. The first view shows the winner, the second shows the margin. On a projection use **↑ / ↓** to change the layout and **← / →** to inspect other calls. **L** follows the latest available projection.
- **House control → Kentucky** puts the count progression beside the House list. Select the heading on the graph to change the 2024 comparison where available. **J** toggles the list and **Y** opens the scoreboard. Select a cell for a result, then open its map. The available pages change during the count.
- **Mississippi → Holmes County** starts with the expected turnout. Step through that chapter with **N** or **Shift+N** on linked readings. Watch how the remaining estimate changes as actual ballots arrive. **Shift+M** opens vote math.
- **Great Lakes → Ohio • Special election** pairs the race on the map with incoming Senate batches on the left. Tap Scarborough to open the Maine town. Press **Shift+J** and select **Senate battlegrounds** for this monitor at other times.
- **Great Lakes → Detroit • Senate** shows the city with 87% in. Use **S** for the link to the completed city count or choose **Detroit • Final count** in the guide. Tap a neighboring municipality to compare voting methods. **U** switches between places and counties when available.
- **Late races → Bangor** pairs the House vote with local statistics. Press **N** for the district. The two pairs of Tennessee and Nevada districts work the same way.

The guide contains 44 working views in seven chapters in the order they appear on the public [2026 Kornacki Cam](https://www.youtube.com/watch?v=b043z24ErQk). Hover over a row to preview, use the buttons below the picture or move with the arrow keys. Left and right change chapter. **Enter** opens a view. Choose **Play all** or **Play from here** for a guided run. Use **Space** to hold a view and **N** or **Shift+N** to move through the tour. **T** reveals the tour controls. **Esc** stops automatic changes.

## Follow two races together

1. On the 2026 display open the result you want to keep following. **Shift+K** holds it on the left monitor. Both sides stay on the same clock.
2. Press **F**, type a district such as **TX-02**, an office such as **Georgia governor**, or a county such as **Harris County, TX**. Use the arrows to choose a match and **Enter** to open it. A county can have returns in several districts. The **Places** tab searches map points. On campaign House maps it looks up the point in the saved plan once the district outlines are ready. If the outline and the county assignment disagree, an **Area match** opens the seat covering the whole county without pinning a point. If the county is split, typing the full place name can offer a choice among the districts sharing it. Places without either match stay out of the list. A point identifies a location and the return at that point, which may cover a larger area.
3. Press **Shift+Z** to follow a district or reporting area while you change places. In the 2026 design the main House map frames the seat you select. **Shift+X** toggles the state frame. Use **Shift+Z** for a closer look at the seat. Panning, manual zoom and **0** end automatic following.
4. Use **Q** to change the companion display or **Shift+J** to choose and pin a page. The available pages depend on the records. The held result has its own controls to swap, show on the map or release. **Shift+K** releases it.
5. Press **Shift+1** to save this layout in an empty slot. Recall it with **Shift+1**, even after the count advances. **Shift+F** manages all nine slots. These are session views that remember the selection, map position and display choices. A recalled view reads the current count. Different years and the Louisiana runoffs have separate slots.

## Explore a campaign district

1. On a Decision Desk election night, select **House** (**4**), a state and a district. Click a county inside the highlighted seat to see its part of the House vote. The strip below keeps the district total. Click the county name to go back.
2. For reporting progress, choose **Layers → Percent in** with a district selected. Each county portion has its own percentage. The map, reporting meter and **Statistics** (**S**) use the same return. **L** adds names where space permits. Zoom or press **F** for smaller areas.
3. **X** switches between district and county maps. At-large seats already use the county map. **Shift+X** fits the district or state. **M** shows local returns nationwide.
4. **Shift+Q** opens recent batches, **E** shows outstanding votes and **Shift+E** shows estimated progress by voting method. **Page Up** revisits the count and **End** returns to live.
5. Use **]** to compare earlier elections, **A** for the district profile or **Shift+H** for the same county in other seats. Switching back from a statewide office with **4** restores the last seat visited there. On a first visit, the board uses the seat with the largest share of the county population.

**Est. vote** identifies a local allocation of the district returns. The game publishes district totals. In multi-county seats the board estimates each part using the saved boundaries, voter mix and Decision Desk schedules. The parts reconcile to each candidate’s reported district vote, including corrections. A single-county seat uses the exact district result. Click the reporting meter for the county and district shares. See [Sources and data notes](SOURCES.md) for the method.


### Archived House votes

In a loaded campaign, press **Shift+B** outside election night. Pick a year and **House**, open the district and click a county inside the outline. **F** also works for small portions.

With Decision Desk v1.5 or newer, Big Board saves the final county estimates when the House count ends, even if you skip to the end and leave right away. For older elections the board can reconstruct the local split if the map and election records survive. **Est. vote** still applies. If the original boundaries are missing, the board shows county coverage where known, otherwise a numbered district grid.

### Primaries and special elections

Where Better Election Maps supplies primary county figures, Big Board checks the candidates, totals and reporting time before using them. Decision Desk still controls the pace of the regular election.

To watch a standalone special, choose **Yes** or **Watch Coverage** when prompted. With Baconator you can also go to **Office → Continue** on the election notice. If two Senate seats are up in one state, click the state and choose the race marked **Special**. If an office has both a general election and a primary, use **Gen**, **Dem** or **GOP** to switch ballots. **Est. vote** marks a county estimate based on the votes reported so far.

## Follow one place across districts

Pick a county or town and press **Shift+H** or choose **House by district** in Stats. Select a row for its map. On two monitors, **Hold** keeps that result beside your map. **Shift+K** releases it. The lead is in percentage points. The vote count includes all reported candidates in that row.

- **2026 archive** — search for TX-02, switch to the county map with **X** and select Harris County. **Local vote** compares the nine portions with returns. **Full districts** shows each entire seat. A gold label marks the current result. The statewide contests below show this county’s vote for each office.
- **Campaign** — select a county on the House map or in a statewide contest. **Local vote** compares its reported portions. **Full districts** switches to the whole seats. The statewide offices below cover that entire county. **Est.** identifies estimated local House votes.
- **A** opens the profile. When the selected result is part of a larger place, **Entire** identifies the scope of the Census figures. The monitor only shows a shift for comparable areas.

## Combine local returns

On a state map with local returns, press **Shift+S** or hold **Shift** while clicking a county. Tap places to add or remove them. Open **Stats → Select counties** for the same tool. In a House race with local returns, use **X** to switch to the county map first.

- Tap the name or the lower left menu to choose a group, such as the five largest places by population or places decided by under five points in the earlier presidential race. Groups keep the same places as more votes come in.
- Press **E** to see how many votes are estimated to be left in your selection. When only reported totals are available, the meter shows the group's share of those totals. Tap a different county to change the selection and update the meter.
- The fraction at top right counts places with votes. Tap it or press **Shift+Z** to frame the selection. The companion shows local leads and vote totals. Click its heading to sort. Select a row to remove that place. **Invert** selects the rest of the map.
- **]** adds an earlier election for the same places. **Ctrl+Z** and **Ctrl+Y** undo and redo selections with the pen off. **Shift+1–9** can save or recall the group. Press **Done** or **Esc** to leave the group.
- The total uses only mapped returns in this contest. Some sources have extra ballots or report local totals at different times. Unallocated candidates stay in Other. If a county is split, the district portion counts and the earlier result needs to match it. Population groups use whole places with local profiles. Geographic totals cannot tell us how individual people in a demographic group voted.

## Compare the polls

- **Shift+U** opens the pre-election survey board. In the 2026 archive, choose Congress, Job rating, Economy, Finances or Issues. Click a row to emphasize it. Use **M** on Congress, Job rating or Economy for an alternate set of dates. **Voter poll** opens the separate post-election survey.
- Inside the survey board, press **R** for **Key races**. Use **← / →** to switch between polls and returns. **M** adds the two leading figures. A state name takes you to the map. A portrait highlights the row. In the archive compare the five Senate races from October 3 and November 1. In a campaign, **[** and **]** move through groups of five. Select a portrait and choose **Polls** to open that race’s survey history.
- From the NBC News poll, **L** opens the NBC News and Telemundo survey of registered Latino voters. Use **← / →** to move between the three charts. Press **P** to annotate the figures.
- In the completed 2026 results, open a Senate or governor's race and choose **S → Voter Poll**. The 20 topics cover the national House vote and all 71 statewide contests. **R** or **States** changes the race. Choose **More** to reach the second group of questions. On a two-screen set, watch the returns on the left while reading the survey on the right.
- Press **X** inside the Voter Poll to compare three races. Tap any column heading or press **1**, **2** or **3** to change it. Press **M** to cycle party vote, party margin and voter share. **↑ / ↓** highlight a group, **← / →** change the question. **Map** takes you to the last chosen race. A dash means no published figure. Sample sizes are for each full question.
- During a campaign choose an office and state. **States** compares poll leads and current votes. **Polls** lists the original surveys. Select one for a direct comparison. **Average** returns to four-week readings. **M** switches between all respondents and decided voters. **Map** opens the selected race. The arrow keys change races, pages and highlights.
- **Shift+J → Polls and results** puts the same comparison on the second monitor when it exists. A campaign needs matching independent polls. It can have a national presidential poll, separate state polls, both or neither. A national reading never stands in for a missing state reading.

## Let the board run

**Shift+Space** starts or stops hands-free coverage. In a campaign it follows the game clock, including pauses. In the 2026 archive it starts the replay. The board follows active races, changes in the lead, county returns and calls. It can open a previous election alongside a result, circle a comparison, then move to a contrasting county. Marks clear on the next view and leave your pen strokes alone.

**T** reveals the controls. Use **N** and **Shift+N** to step forward or back. These revisit the view with the latest count. Use **Hold** to keep the picture on a result while the election continues. **Pace** changes how long the board spends on each view. Choose a result, move the map or press **Esc** to take over. Two or more saved views can also run in sequence.

For a closer watch, use **Shift+W** in a race to add or remove it. On the national map the same key opens the list. The list takes priority in automatic coverage, with changes of control still shown. **Shift+C** opens the call log across offices. **Shift+Y** opens the projection screen. **Shift+V** enables short automatic projection sequences in eligible counts and returns to your map. This option starts off. **K** holds the results strip. **,** and **.** step it backward and forward.

## Read the numbers

A check indicates a call. A lead can change before a call. Use **Leaders** for current leaders and **% In** for the progress of counting. The margin and shift scales use percentage points. Gray can mean uncalled, unmatched or unavailable. A projection can precede the first published local return.

| Key | Action |
| --- | --- |
| **G** or the peacock | Open the gallery for this election |
| **Esc** or right-click the map | Go back one level |
| **Home** | National view for this office |
| **1 / 2 / 3 / 4** | President, US Senate, governor or US House when available |
| **F** or **/** | Find results and map locations |
| **← / →** | Previous or next race |
| **M** | National county map where available |
| **X** / **Shift+X** | Change between districts and counties / fit the district or the state |
| **+ / − / 0** | Zoom in, zoom out or fit |
| **L** | Place labels or electoral votes on Road to 270 |
| **Shift+H** | House districts in the selected area and related local returns |
| **Shift+S** | Select several places and compare their combined results |
| **Shift+L** | Choose a comparison, inspect earlier results and identify lead changes |
| **S** / **A** | Race statistics / place profile |
| **E** | Remaining vote estimates where available, otherwise reported vote totals |
| **Shift+U** | Pre-election polls, trends and current returns |
| **Shift+Q** | Inspect vote history, including changes by candidate |
| **Shift+E** | Voting methods, or final voter groups in the Election Simulator |
| **Z** | Compare district boundaries where supplied |
| **O** | Ranked-choice rounds or the other Louisiana ballot when available |
| **P / C** | Draw or return to the controls / clear ink |
| **Ctrl+Z / Ctrl+Y** | Undo or redo ink |
| **H** | Board controls, keyboard shortcuts, coverage and credits |

On a dual display press **Shift+E** or **Shift+Q** once for the companion page, again for a larger view. On the House scoreboard, **↑ / ↓** moves through visible tiles, **Enter** opens a detail or its map and **Shift+W** adds the selected race to your watch list.

The pen works with a mouse, touch or compatible stylus. Move or fold its palette. Keys **1–6** select colors and **R** selects the eraser while drawing. A panel has its own marks that disappear when closed. Use **Done** to return to its controls.

In vote math, adjust the size and split of a hypothetical batch. Tap the goal for the minimum needed to move ahead. The tool assumes the two displayed candidates divide the hypothetical votes. Multi-candidate races, a changing turnout estimate and later corrections can affect the answer. Scenarios and ink leave the results untouched.

## Pick a clock

- **Live campaign** uses the game's clock. **Shift+T** takes you back through earlier returns where available. Use **Page Up / Page Down** to step and **End** to catch up. Reviewing an earlier return leaves the game clock alone. Pause with Space first if you want the campaign to wait.
- **2026 election night** starts from the static results board with **T**. Press **Space** to run. The quick timeline has 47 checkpoints from November 3 to November 20. **Shift+T** switches to the 6 pm–4 am Eastern timeline at one-second resolution. It advances when an archived report changes. Use **Page Up / Page Down**, the slider or the clock panel to move. The clock panel accepts an Eastern time or an elapsed camera time. The camera is a navigation aid. Most public reports differ in timing from the NBC feed.
- **Pre-election countdown** starts in the first two guide views. The countdown can run up to the first 6 pm poll close. The 2026 results board and its clock are independent of your game.
- **Louisiana** has a second ballot for LA-05 and LA-06. The latest results include both December 12 runoffs. Choose the original November ballot from the year menu to see the first round. Use **O** on either affected seat or open **Runoffs** to move between ballots. The runoff timeline has 59 archived reports. Its last figures remain provisional.
- **Campaign history** is available outside a live count through **Shift+B** or the Elections page where space allows. Choose an earlier year or use **Page Up / Page Down**. The offices depend on the records available in that save.
- **Election Simulator** adds **Calc + watch** beside a supported simulation. This asks the game to calculate the election. **Recalc + watch** asks for a fresh result. To keep an existing result, open **Big Board** on the results screen or press **B** there. The simulator supplies the totals. The timeline models their arrival. **Shift+T** changes how many late reports play, **End** jumps to the final tally and **Shift+E** shows available voter groups after completion.

## Try a scenario

In a presidential election press **R**. Click a candidate portrait to select a brush, or click a state repeatedly to cycle through the two colors and unassigned. Right-click clears a state. **Split EV** assigns a specific number of electoral votes to each side. **Undo** reverses an edit. **Save** and **Recall** keep one scenario until the board closes. In **W**, move to the right edge for tools or press **W** again for totals. **R** returns to results.

For the Senate, press **I** in the 2026 layout or open **G** and choose **Senate • What if?** Click a seat to cycle through parties, or right-click to clear it. Dark dots show continuing senators where roster data is available. The national **S** panel also links the chamber dots to races on the ballot.

Neither scenario changes the game. Assignments are temporary. A candidate can still gain or lose unassigned live states as new batches come in.

## Use the studio boards

**Race to Nomination** opens with **N** during a presidential general election or in a completed campaign archive with a full primary record. Choose **Dem** or **GOP**. Select a state for its own results. The slider replays the cumulative standings in the order the campaign recorded them. Use **One state** or **Running total** to change views and **Final** for the national total. The yellow line marks a majority of the delegates recorded for that party. A state selected on its own shows its assigned delegates.

After a presidential count ends, choose **G → Exit polls** when the game supplies a party breakdown. Select a section of the ring or a party label to see how that group voted. Select **All voters** to restore the overall vote. The location menu and left and right arrows switch states.

## Choose portraits

Campaigns use the game's characters by default, including statewide candidates from Baconator or Better Maps. **Shift+P** switches to an optional pool of 287 fictional AI portraits. A character keeps the same assigned face as returns change. Different races can reuse a face. Your own pictures take priority. See [the custom portrait instructions](portraits/custom/README.txt).

The built-in 2024 presidential simulator preset uses static photographs for recognized candidates. **Shift+P** returns to game portraits in that preset. The independent US results archive uses credited photographs with initials or party tiles for gaps. Only the bundled, credited reference photos appear in the portable package.

## Offline companion

Extract the optional [offline companion](https://github.com/vuyp/big-board-tpp/releases/latest/download/big-board-offline.zip) and open **Big Board - Guide.html** in a current desktop browser. Keep **Big Board - Interactive.html** beside it. The guide opens interactive views and offers optional links to the corresponding broadcast positions. Both files work offline. Following a link to an external source requires a connection. The companion has its own preferences and no access to campaigns or game saves. **B** returns to its gallery.

## About the board

Display preferences are stored locally in the game window. **H** opens the display options. The board works offline, with no save conversion or background service.

This is an unofficial reconstruction using publicly visible studio graphics. See [Sources and data notes](SOURCES.md) for the differences between campaign and real-world data, the broadcast references, imagery and font licenses.
