# nexdev_bossmenu

Multi-framework boss menu for FiveM. Drop placeable, DB-driven access points
on the map, gate them by job + boss grade, and let bosses manage their
society's balance and roster from a single panel.

Works on **ESX**, **QBCore**, and **QBX** out of the box.

---

## Highlights

- **Framework agnostic** — auto-detects qbx_core, qb-core, or es_extended.
  All framework calls go through a single bridge so the same install file
  runs unchanged across all three.
- **Society balance** that actually works on each framework
  - ESX → `addon_account_data` (auto-seeds missing rows)
  - QB / QBX → Renewed-Banking / qb-management exports, with qb-banking
    fallback
- **Real hire / fire / promote**
  - QBX fire calls `RemovePlayerFromJob` (drops the secondary job entry, not
    just demotes their primary to unemployed)
  - QB / ESX use `SetJob('unemployed', 0)` and verify the change actually
    stuck (ESX's `setJob` silently swallows errors otherwise)
  - Self-fire and self-promote are blocked server-side
  - Cannot fire someone whose grade is a configured boss grade
  - Hire requires the candidate to be within `Config.HireDistance` of the
    boss at action time (re-checked, not just when the menu opens)
- **Two interaction styles** — choose `textui` (classic `[E]` prompt) or
  `target` (eye-target zone, auto-detects ox_target → qb-target)
- **Admin placement tool** — `/bossmenu_admin` places markers at your
  position, lists existing ones with distance + GPS + delete actions
- **txAdmin-friendly perms** — `group.admin` and `group.superadmin` grant
  admin access out of the box, no `add_ace` needed
- **Refund on failure** — failed society writes refund the player, never
  silently lose money
- **Cfx escrow ready** — `config.lua` and the bridge files are
  `escrow_ignore`d so customers can tune behaviour and add custom framework
  support without source access to the rest of the resource

---

## Dependencies

| Resource    | Purpose                                                     |
|-------------|-------------------------------------------------------------|
| `ox_lib`    | Callbacks, text UI, notifications                           |
| `oxmysql`   | Database access                                             |

Plus exactly **one** of:

- `es_extended` (ESX 1.7+ / Legacy)
- `qb-core`
- `qbx_core`

Optional:

- `Renewed-Banking`, `qb-management`, or `qb-banking` for society balance on
  QB / QBX (auto-detected, in that order)
- `ox_target` or `qb-target` if you want eye-target interaction instead of
  text UI

---

## Installation

1. Drop the folder into `resources/[assets]/nexdev_bossmenu`.
2. Import `install/boss_menu.sql` into your database
   *(or just start the resource — it bootstraps the schema on first boot
   and migrates the legacy `boss_menu_locations` table automatically)*.
3. Add `ensure nexdev_bossmenu` to your `server.cfg`, **after** your framework
   core and after `ox_lib` / `oxmysql`.
4. Edit `config.lua` as needed (see below).
5. Restart the server, log in as an admin, run `/bossmenu_admin`, and place
   your first marker.

### Society accounts (ESX only)

If you create a new ESX job through `esx_jobsmanager`, the matching
`society_<jobname>` row in `addon_account_data` is created for you. For jobs
created before this resource was installed (or in any non-esx_jobsmanager
flow), the bridge **auto-seeds the missing society row** the first time the
boss menu touches its balance, so you don't have to insert anything by hand.

---

## Configuration

Everything lives in `config.lua`. The interesting knobs:

### Framework

```lua
Config.Framework = 'auto'  -- 'auto' | 'qbx' | 'qb' | 'esx'
```

`auto` picks the first framework whose resource is started, preferring
`qbx_core` → `qb-core` → `es_extended`. Pin a specific one if you run more
than one core simultaneously.

### Society backend

```lua
Config.SocietyBackend = 'auto'
-- 'auto' | 'qb-management' | 'qb-banking' | 'esx_addonaccount'
```

`auto` resolves to `esx_addonaccount` on ESX and prefers Renewed-Banking /
qb-management on QB / QBX (falls back to qb-banking).

### Boss grade

```lua
Config.BossGradeNames = { boss = true }
```

A player is treated as a boss for a given society if:

- the framework reports `job.isboss == true` *(QB / QBX)*, **or**
- their grade name is in `Config.BossGradeNames` *(any framework)*

You can add more names (`'owner'`, `'ceo'`, etc.) if your jobs use them.

### Admin access

```lua
Config.Admin = {
    acePermissions = {
        'bossmenu.admin',
        'group.admin',
        'group.superadmin',
        'command.bossmenu_admin',
    },
    esxGroups = { admin = true, superadmin = true },
    qbGroups  = { admin = true, god = true, superadmin = true },
}
```

Admin status is granted if **any** of these match. `group.admin` /
`group.superadmin` are the built-in txAdmin / Cfx ACE groups, so most
servers get admin access for free without touching `permissions.cfg`.

### Marker

```lua
Config.Marker = {
    type         = 2,                       -- chevron-down arrow
    outlineSize  = vector3(0.42, 0.42, 0.42),
    outlineColor = { r = 0, g = 0, b = 0, a = 255 },
    fillSize     = vector3(0.30, 0.30, 0.30),
    fillColor    = { r = 255, g = 255, b = 255, a = 255 },
    zOffset      = 0.0,
    rotate       = true,
    bobUpAndDown = true,
}
```

Two `DrawMarker` passes per frame — a larger black silhouette behind a
smaller white fill — gives the floating two-tone outlined arrow look.
Tweak the sizes / colors / `zOffset` to your taste.

### Interaction (text UI vs target)

```lua
Config.Interaction = {
    mode = 'textui',  -- 'textui' | 'target'

    textui = {
        key      = 'E',
        keyCode  = 38,              -- INPUT_PICKUP
        label    = '[E] Open Boss Menu',
        position = 'right-center',
    },

    target = {
        icon     = 'fas fa-briefcase',
        label    = 'Open Boss Menu',
        distance = 2.0,
        radius   = 1.0,
    },
}
```

If `target` is requested but neither ox_target nor qb-target is started, the
client soft-falls back to `textui` so a misconfigured server still works.

### Other knobs

| Key                       | What                                                            |
|---------------------------|-----------------------------------------------------------------|
| `Config.InteractDistance` | Distance at which the `[E]` prompt shows (`textui` mode)        |
| `Config.DrawDistance`     | Distance at which the marker starts drawing                     |
| `Config.HireDistance`     | Max meters between boss and candidate at hire time              |
| `Config.MaxTransaction`   | Cap on a single withdraw / deposit                              |
| `Config.PlayerAccount`    | `'cash'` or `'bank'` for withdraw / deposit on the player side  |
| `Config.MenuOptions`      | Per-tab toggles: balance / withdraw / deposit / employees / hire |
| `Config.JobBlacklist`     | Jobs that won't show up in the admin placement dropdown         |
| `Config.JobPollMs`        | How often the client re-asks the server for the player's job    |
| `Config.AdminCommand`     | Chat command that opens the placement panel                     |
| `Config.Blip.enabled`     | Toggle minimap blips (only shown to bosses of the matching job) |

---

## Commands

| Command            | Who      | What                                                |
|--------------------|----------|-----------------------------------------------------|
| `/bossmenu_admin`  | Admins   | Opens the placement panel (place / list / delete)   |

End users open the boss menu by walking up to a marker — they don't get a
chat command.

---

## Exports

### Client

```lua
-- Open the boss menu for the player's current job:
exports.nexdev_bossmenu:openBossMenu()

-- Or for a specific job (label and icon are optional):
exports.nexdev_bossmenu:openBossMenu('police', 'LSPD', 'shield')
```

Returns `true` if the menu opened, `false` if no job could be resolved or
the server denied access. Access is always validated server-side — a
player who isn't a boss of the job just gets the "not a boss" notification,
so other resources can call this without doing their own permission checks.
(Every data/action callback re-checks boss status on the server too, so
even bypassing this export entirely gains nothing.)

---

## Permissions

| Path                | Effect                                                            |
|---------------------|-------------------------------------------------------------------|
| `group.admin`       | Can use `/bossmenu_admin` *(default; from `Config.Admin`)*        |
| `group.superadmin`  | Same                                                              |
| `bossmenu.admin`    | Same — for servers that want a dedicated ACE                       |
| (framework group)   | `admin` / `god` / `superadmin` permissions on QB / QBX / ESX      |

To use a dedicated ACE instead of (or alongside) the built-ins:

```cfg
add_ace group.admin bossmenu.admin allow
```

---

## Database

Single table:

```sql
CREATE TABLE IF NOT EXISTS `nexdev_bossmenu` (
    `id` INT NOT NULL AUTO_INCREMENT,
    `job_name` VARCHAR(60) NOT NULL,
    `x` DOUBLE NOT NULL,
    `y` DOUBLE NOT NULL,
    `z` DOUBLE NOT NULL,
    `label` VARCHAR(80) DEFAULT NULL,
    `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    INDEX `idx_nexdev_bossmenu_job` (`job_name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
```

If you upgraded from the original 3.x build, the resource will atomically
`RENAME TABLE boss_menu_locations TO nexdev_bossmenu` on first boot — your
placed markers carry over with no manual SQL.

The schema bootstrap also handles the older pre-4.0 layout that didn't have
the `label` column (`ALTER TABLE ... ADD COLUMN label ...`).

---

## Adding a custom framework

The bridge files are intentionally left **outside** the escrow encrypted
set (`escrow_ignore` in `fxmanifest.lua`), so customers running ND_Core,
ox_core, or a fully custom framework can plug it in without source access
to the rest of the resource.

`bridge/server.lua` exposes:

```
Bridge.GetPlayer(source)              -> opaque player
Bridge.GetIdentifier(player)          -> string
Bridge.GetName(player)                -> "First Last"
Bridge.GetPlayerJob(source)           -> { name, label, grade, grade_name, isboss }
Bridge.GetAllJobs() / GetJobLabel() / JobExists() / GetJobGrades()
Bridge.IsBoss(source, jobName)
Bridge.SetJob(source, jobName, grade)
Bridge.RemoveFromJob(source, jobName)         -- used for fire
Bridge.SetJobOffline(identifier, jobName, grade)
Bridge.GetEmployees(jobName)
Bridge.GetPlayerMoney / AddPlayerMoney / RemovePlayerMoney
Bridge.GetSocietyBalance / AddSociety / RemoveSociety
Bridge.IsAdmin(source)
Bridge.Notify(source, msg, kind, title)
```

Add a new branch alongside the existing `FW_QBX` / `FW_QB` / `FW_ESX`
checks. Mirror the corresponding event subscriptions on the client side in
`bridge/client.lua`. The rest of the resource doesn't need to change.

---

## Troubleshooting

**"You are not authorized." on `/bossmenu_admin`**

You're not a) `group.admin` / `group.superadmin`, b) in the framework
permission list, c) ACE-allowed for any path in `Config.Admin.acePermissions`.
Most txAdmin admins are `group.admin` by default and should just work — if
not, double-check your `permissions.cfg`.

**"You are not the boss of this society."**

Your job's grade isn't a configured boss grade. Either:
- Set `isboss = true` on the grade in your framework's shared jobs config
  *(QB / QBX)*
- Or add your grade's `name` to `Config.BossGradeNames`

**Hire fails with "esx setJob did not stick"**

The target job or grade 0 doesn't exist in `ESX.Jobs` at runtime. Check the
`jobs` and `job_grades` tables actually have a `grade = 0` row for that
job. ESX's `setJob` silently warns and refuses to mutate otherwise — the
bridge does a readback so this surfaces as an error instead of looking like
a success.

**"Society account write failed." on QB / QBX**

Your society backend (Renewed-Banking / qb-management) isn't started or
doesn't recognise the job. Make sure the banking resource started **before**
nexdev_bossmenu (load order matters because the export check happens at the
first balance call, not at boot).

**Markers don't appear after promoting someone mid-session**

The client polls the server-side job every `Config.JobPollMs` (2s by
default). Lower it if you want faster reaction, raise it to save callbacks.

---

## Console output

On boot you should see:

```
[nexdev_bossmenu] Framework: qbx          -- detected core
[nexdev_bossmenu] Schema ready.           -- DB ready
[nexdev_bossmenu] Migrated `boss_menu_locations` -> `nexdev_bossmenu`.   -- if 3.x upgrade
```

Hire / fire / promote each log a single line with framework, actor, and
target. If a mutation fails, the failure reason is logged red — so any
misconfig surfaces immediately instead of being swallowed.

---

## Credits

NEX.dev | Donk
