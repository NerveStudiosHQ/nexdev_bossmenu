Config = {}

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
    -- Sounds for open/close/confirm/error/success.
    Sounds  = true,
}
