Config = {}

-- =========================================================================
-- Locale
-- =========================================================================
-- Language for every player-facing string (locales/<code>.json). To add a
-- language: copy locales/en.json to e.g. locales/de.json, translate the
-- values (keep the keys and the %s / %d placeholders in the same order),
-- then set Config.Locale = 'de'. Missing or invalid locales fall back to
-- English.
Config.Locale = 'en'

-- =========================================================================
-- Framework selection
-- =========================================================================
-- 'auto'   — detect at runtime (qbx_core > qb-core > es_extended)
-- 'qbx'    — force qbx_core
-- 'qb'     — force qb-core
-- 'esx'    — force es_extended
Config.Framework = 'auto'

-- Optional society-balance backend hint. Leave 'auto' for auto-detection.
-- 'auto'           — pick whatever is started
-- 'qb-management'  — Renewed-Banking / qb-management exports (QB + QBX)
-- 'qb-banking'     — qb-banking exports (QB + QBX)
-- 'esx_addonaccount' — addon_account_data table (ESX)
Config.SocietyBackend = 'auto'

-- =========================================================================
-- Marker / interaction
-- =========================================================================
Config.InteractDistance = 1.6
Config.DrawDistance     = 15.0

-- =========================================================================
-- Interaction
-- =========================================================================
-- 'textui'  — classic ox_lib textUI prompt + key press (the default).
-- 'target'  — register an eye-target zone on each location. Resource
--             auto-detects ox_target first, then qb-target. If neither is
--             started the resource falls back to 'textui'.
-- Marker draw is unaffected — only the interaction prompt changes.
Config.Interaction = {
    mode = 'textui',

    -- Used by 'textui' mode. The prompt text lives in locales/<lang>.json
    -- ('interact.textui_label'); set `label = '...'` here to override it.
    textui = {
        key      = 'E',
        keyCode  = 38,            -- INPUT_PICKUP (E by default)
        position = 'right-center', -- ox_lib textUI positions
    },

    -- Used by 'target' mode. Both ox_target and qb-target accept this shape.
    -- The option text lives in locales/<lang>.json ('interact.target_label');
    -- set `label = '...'` here to override it.
    target = {
        icon     = 'fas fa-briefcase',
        distance = 2.0,           -- how close the eye-target activates
        radius   = 1.0,           -- sphere zone radius around the marker
    },
}

-- Boss menu marker — black-outlined white arrow that hovers above the floor.
-- Marker type 2 is GTA's "chevron-down" arrow (the classic "press E here").
-- We draw it twice on top of itself: once larger in black, once smaller in
-- white, which gives the two-tone outlined look.
Config.Marker = {
    type         = 2,
    -- The outer (black outline) pass.
    outlineSize  = vector3(0.42, 0.42, 0.42),
    outlineColor = { r = 0, g = 0, b = 0, a = 255 },
    -- The inner (white fill) pass.
    fillSize     = vector3(0.30, 0.30, 0.30),
    fillColor    = { r = 255, g = 255, b = 255, a = 255 },
    -- Z offset from the placed coord (positive = above the ground).
    zOffset      = 0.0,
    rotate       = true,
    bobUpAndDown = true,
}

Config.Blip = {
    enabled    = true,
    sprite     = 408,
    color      = 5,
    scale      = 0.8,
    shortRange = true,
}

-- =========================================================================
-- Admin
-- =========================================================================
-- Any of these paths grants admin access:
--   * any ACE permission listed in `acePermissions` (auto-includes the
--     built-in `group.admin` / `group.superadmin` groups so txAdmin admins
--     just work)
--   * a framework group/permission in `esxGroups` / `qbGroups`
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

-- Command that opens the admin placement menu (admins only).
Config.AdminCommand = 'bossmenu_admin'

-- =========================================================================
-- Boss gating
-- =========================================================================
-- ESX: grade.name must match one of these.
-- QB/QBX: Falls back to PlayerData.job.isboss FIRST; this list is also a
--         secondary path so a grade explicitly named "boss" still works.
Config.BossGradeNames = {
    boss = true,
}

-- Caps per single transaction.
Config.MaxTransaction = 250000

-- Proximity gate for hiring (boss must be within this many meters of the
-- candidate). Matches how qbx_management does its hire check.
Config.HireDistance = 5.0

-- Default account to deposit/withdraw from on the player side.
-- 'cash' or 'bank' (most servers want 'cash').
Config.PlayerAccount = 'cash'

-- Menu items shown in the boss menu.
Config.MenuOptions = {
    balance   = true,
    withdraw  = true,
    deposit   = true,
    employees = true,
    hire      = true,
}

-- Jobs the admin placement dropdown should never offer.
Config.JobBlacklist = {
    unemployed = true,
    offstate   = true,
}

-- Job-poll cadence (ms). Higher = less DB / framework calls, slower marker
-- refresh after a job change.
Config.JobPollMs = 2000

-- =========================================================================
-- UI
-- =========================================================================
Config.UI = {
    Enabled = true,
    -- Accent color the whole UI themes around (buttons, glows, highlights,
    -- headings). Accepts a hex string ('#ffffff', '#c229ff') or an "r g b"
    -- triplet. Default is white for the clean monochrome look; recolor to
    -- brand the menu. Readable on-accent text is picked automatically.
    Accent  = '#ffffff',
}
