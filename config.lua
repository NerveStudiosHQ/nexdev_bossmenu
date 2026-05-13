Config = {}

-- Distance the player must be within to press E and open the menu.
Config.InteractDistance = 1.6

-- Distance to start drawing the marker.
Config.DrawDistance = 15.0

-- Marker visuals.
Config.Marker = {
    type    = 27,
    size    = vector3(1.0, 1.0, 0.5),
    color   = { r = 102, g = 204, b = 255, a = 100 },
    rotate  = false,
    bobUpAndDown = false,
}

-- Default blip used for every placed marker. Label comes from the jobs table.
Config.Blip = {
    enabled    = true,
    sprite     = 408,
    color      = 5,
    scale      = 0.8,
    shortRange = true,
}

-- Admin gating for the in-game placement tool.
-- ACE permission is preferred; ESX group is the fallback.
Config.Admin = {
    acePermission = 'bossmenu.admin', -- add_ace group.admin bossmenu.admin allow
    esxGroups     = { admin = true, superadmin = true },
}

-- Command that opens the admin placement menu (admins only).
-- This is the ONLY chat command this resource registers. End users open the
-- menu by pressing E at a placed marker.
Config.AdminCommand = 'bossmenu_admin'

-- Job grade names that count as "boss". Read from job_grades.name.
-- Anyone whose grade has one of these names can open the menu.
Config.BossGradeNames = {
    boss = true,
}

-- Withdraw / deposit caps per single transaction.
Config.MaxTransaction = 250000

-- How close (in meters) a player has to be to the boss for them to show up
-- in the Hire menu. The boss is standing at the marker when this fires, so
-- effectively this is "how close to the marker the candidate has to be".
-- Keeps interview flow physical instead of letting bosses hire anyone in
-- the city from a menu.
Config.HireDistance = 5.0

-- Menu items shown to bosses. Toggle individual options globally.
Config.MenuOptions = {
    balance   = true,
    withdraw  = true,
    deposit   = true,
    employees = true,
    hire      = true,
}

-- Jobs excluded from the eligible list (the admin won't see these in the dropdown).
-- Anything not listed here that exists in the `jobs` table is fair game.
Config.JobBlacklist = {
    unemployed = true,
}
