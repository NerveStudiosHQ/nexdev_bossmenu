-- =========================================================================
-- DB readers (no caching: every call hits the database)
-- =========================================================================

local function getJobLabel(jobName)
    local row = MySQL.single.await('SELECT label FROM jobs WHERE name = ?', { jobName })
    return row and row.label or jobName
end

local function getEligibleJobs()
    local rows = MySQL.query.await('SELECT name, label FROM jobs ORDER BY label ASC') or {}
    local list = {}
    for _, row in ipairs(rows) do
        if not Config.JobBlacklist[row.name] then
            list[#list + 1] = { name = row.name, label = row.label or row.name }
        end
    end
    return list
end

local function jobExists(jobName)
    local row = MySQL.single.await('SELECT name FROM jobs WHERE name = ?', { jobName })
    return row ~= nil
end

local function getGradesForJob(jobName)
    local rows = MySQL.query.await('SELECT grade, name, label, salary FROM job_grades WHERE job_name = ? ORDER BY grade ASC', { jobName }) or {}
    local list = {}
    for _, row in ipairs(rows) do
        list[#list + 1] = {
            grade  = tonumber(row.grade),
            name   = row.name or '',
            label  = row.label or row.name or ('Grade ' .. row.grade),
            salary = tonumber(row.salary) or 0,
        }
    end
    return list
end

local function getGradeRow(jobName, grade)
    return MySQL.single.await(
        'SELECT grade, name, label FROM job_grades WHERE job_name = ? AND grade = ?',
        { jobName, tonumber(grade) }
    )
end

local function isBossGradeName(name)
    return name and Config.BossGradeNames[name] == true
end

-- Boss check uses ESX's in-memory player object — that's the only state
-- that's guaranteed-fresh after /setjob. The `users` table is only written
-- on save (batched), so a player who just got promoted reads stale here
-- for several minutes if you go to the DB. We also prefer the grade_name
-- ESX has cached on self.job (set from gradeObject.name in setJob); only
-- fall back to a DB lookup of job_grades.name if for some reason it's
-- missing from the in-memory job table.
local function isBoss(src, jobName)
    local xPlayer = ESX.GetPlayerFromId(src)
    if not xPlayer then return false end

    local pjob = xPlayer.getJob()
    if not pjob or pjob.name ~= jobName then return false end

    local gradeName = pjob.grade_name
    if not gradeName then
        local row = getGradeRow(jobName, tonumber(pjob.grade))
        gradeName = row and row.name
    end

    return isBossGradeName(gradeName)
end

-- =========================================================================
-- Locations (boss_menu_locations table)
-- =========================================================================

local function getAllLocations()
    -- Join against jobs so the client always gets the current label.
    -- COLLATE is forced because boss_menu_locations and jobs may have been
    -- created with different default collations (utf8mb4_unicode_ci vs
    -- utf8mb4_general_ci), which makes the equality comparison fail.
    local rows = MySQL.query.await([[
        SELECT l.id, l.job_name AS job, l.x, l.y, l.z, j.label
        FROM boss_menu_locations l
        LEFT JOIN jobs j
               ON j.name COLLATE utf8mb4_general_ci = l.job_name COLLATE utf8mb4_general_ci
        ORDER BY l.id ASC
    ]]) or {}
    local list = {}
    for _, r in ipairs(rows) do
        list[#list + 1] = {
            id    = r.id,
            job   = r.job,
            label = r.label or r.job,
            x     = r.x, y = r.y, z = r.z,
        }
    end
    return list
end

local function broadcastLocations()
    local list = getAllLocations()
    -- Send to every currently-connected client explicitly. Using `-1` should
    -- be equivalent, but iterating GetPlayers() is the defensive form: if a
    -- player joins mid-broadcast or one client misses the wildcard event,
    -- this still fans out to each known source individually.
    local players = GetPlayers()
    for i = 1, #players do
        TriggerClientEvent('boss_menu:syncLocations', tonumber(players[i]), list)
    end
    print(('^3[boss_menu] Broadcast %d location(s) to %d player(s)^7'):format(#list, #players))
end

-- =========================================================================
-- Society accounts (direct SQL on addon_account_data)
--
-- Bypasses esx_addonaccount because that resource caches the account list
-- in memory at boot and won't recognise a society account inserted at
-- runtime. Reading/writing the underlying tables directly avoids the cache
-- entirely.
--
-- IMPORTANT: This script does NOT create society accounts anymore. The
-- single source of truth for "this society exists" is esx_jobsmanager's
-- createJob flow — when a job is created there, the addon_account /
-- addon_account_data rows are created alongside it. boss_menu only reads
-- and updates the rows; if a row is missing the boss menu reports the
-- account as missing instead of silently inserting a duplicate.
-- =========================================================================

local function accountFor(jobName)
    return 'society_' .. jobName
end

local function getSocietyBalance(jobName)
    local row = MySQL.single.await(
        'SELECT money FROM addon_account_data WHERE account_name = ? AND owner IS NULL',
        { accountFor(jobName) }
    )
    return row and tonumber(row.money) or 0
end

-- Atomic add/subtract on the existing row. Returns true on success, false
-- if subtracting would overdraw OR if the society row doesn't exist yet
-- (meaning the job was created before esx_jobsmanager started seeding
-- societies — see migration SQL in /esx_jobsmanager/MIGRATION.md style).
local function adjustSocietyBalance(jobName, delta)
    local accName = accountFor(jobName)
    if delta < 0 then
        local affected = MySQL.update.await(
            'UPDATE addon_account_data SET money = money + ? WHERE account_name = ? AND owner IS NULL AND money + ? >= 0',
            { delta, accName, delta }
        )
        return (affected or 0) > 0
    end
    local affected = MySQL.update.await(
        'UPDATE addon_account_data SET money = money + ? WHERE account_name = ? AND owner IS NULL',
        { delta, accName }
    )
    return (affected or 0) > 0
end

-- =========================================================================
-- Permission helpers
-- =========================================================================

local function isAdmin(src)
    if Config.Admin.acePermission and IsPlayerAceAllowed(src, Config.Admin.acePermission) then
        return true
    end
    local xPlayer = ESX.GetPlayerFromId(src)
    if xPlayer and xPlayer.getGroup and Config.Admin.esxGroups[xPlayer.getGroup()] then
        return true
    end
    return false
end

local function notify(src, msg, type)
    TriggerClientEvent('ox_lib:notify', src, { title = 'Boss Menu', description = msg, type = type or 'inform' })
end

-- =========================================================================
-- Boot / events
-- =========================================================================

local SCHEMA = [[
CREATE TABLE IF NOT EXISTS `boss_menu_locations` (
    `id` INT NOT NULL AUTO_INCREMENT,
    `job_name` VARCHAR(60) NOT NULL,
    `x` DOUBLE NOT NULL,
    `y` DOUBLE NOT NULL,
    `z` DOUBLE NOT NULL,
    `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    INDEX `idx_boss_menu_locations_job` (`job_name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
]]

-- Convert any pre-existing table to the ESX-standard collation so the JOIN
-- against `jobs` works without an explicit COLLATE clause.
local SCHEMA_ALTER = [[
ALTER TABLE `boss_menu_locations`
    CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
]]

CreateThread(function()
    Wait(500)
    local ok, err = pcall(function()
        MySQL.query.await(SCHEMA)
        MySQL.query.await(SCHEMA_ALTER)
    end)
    if not ok then
        print(('^1[boss_menu] Failed to ensure schema: %s^7'):format(tostring(err)))
    else
        print('^2[boss_menu] Schema ready.^7')
    end
end)

RegisterNetEvent('boss_menu:requestLocations', function()
    TriggerClientEvent('boss_menu:syncLocations', source, getAllLocations())
end)

-- Authoritative job lookup. Client polls this every couple seconds and
-- uses the result to drive blip / marker rendering. Going to the server
-- side means we don't depend on the client-side `esx:setJob` event firing
-- — if a custom job manager updates xPlayer.job by some other path,
-- xPlayer.getJob() still returns the new value here.
lib.callback.register('boss_menu:getMyJob', function(source)
    local xPlayer = ESX.GetPlayerFromId(source)
    if not xPlayer then return nil end
    return xPlayer.getJob()
end)

-- Push a fresh location list whenever a player's character loads or their
-- job changes. Without this, a boss who got promoted mid-session has to
-- /ensure (or relog) to see the marker — the broadcast at place-time
-- happened before they had the boss grade so isPlayerBoss() was false
-- and the marker thread skipped the draw.
AddEventHandler('esx:playerLoaded', function(src)
    TriggerClientEvent('boss_menu:syncLocations', src, getAllLocations())
end)

AddEventHandler('esx:setJob', function(src)
    TriggerClientEvent('boss_menu:syncLocations', src, getAllLocations())
end)

-- =========================================================================
-- Admin placement
-- =========================================================================

lib.callback.register('boss_menu:isAdmin', function(source)
    return isAdmin(source)
end)

lib.callback.register('boss_menu:listJobs', function(source)
    if not isAdmin(source) then return {} end
    return getEligibleJobs()
end)

lib.callback.register('boss_menu:listLocations', function(source)
    if not isAdmin(source) then return {} end
    return getAllLocations()
end)

RegisterNetEvent('boss_menu:adminAdd', function(jobName, coords)
    local src = source
    if not isAdmin(src) then return end
    if Config.JobBlacklist[jobName] or not jobExists(jobName) then
        notify(src, ('Unknown or blacklisted job: %s'):format(tostring(jobName)), 'error')
        return
    end
    if type(coords) ~= 'table' or not coords.x or not coords.y or not coords.z then
        notify(src, 'Invalid coordinates.', 'error')
        return
    end

    local newId = MySQL.insert.await(
        'INSERT INTO boss_menu_locations (job_name, x, y, z) VALUES (?, ?, ?, ?)',
        { jobName, coords.x + 0.0, coords.y + 0.0, coords.z + 0.0 }
    )

    print(('^2[boss_menu] Admin %s placed location #%d for job "%s"^7'):format(GetPlayerName(src) or src, newId or -1, jobName))
    broadcastLocations()
    notify(src, ('Placed %s boss menu (#%d)'):format(getJobLabel(jobName), newId), 'success')
end)

RegisterNetEvent('boss_menu:adminRemove', function(id)
    local src = source
    if not isAdmin(src) then return end
    id = tonumber(id)
    if not id then return end

    local affected = MySQL.update.await('DELETE FROM boss_menu_locations WHERE id = ?', { id })
    if affected and affected > 0 then
        broadcastLocations()
        notify(src, ('Removed boss menu #%d'):format(id), 'success')
    else
        notify(src, 'Location not found.', 'error')
    end
end)

-- =========================================================================
-- Boss menu actions (every gate re-reads from the database)
-- =========================================================================

lib.callback.register('boss_menu:openRequest', function(source, jobName)
    return isBoss(source, jobName)
end)

lib.callback.register('boss_menu:getBalance', function(source, jobName)
    if not isBoss(source, jobName) then return 0 end
    return getSocietyBalance(jobName)
end)

lib.callback.register('boss_menu:withdraw', function(source, jobName, amount)
    amount = math.floor(tonumber(amount) or 0)
    if amount <= 0 or amount > Config.MaxTransaction then return false, 'Invalid amount.' end
    if not isBoss(source, jobName) then return false, 'Not authorized.' end

    local xPlayer = ESX.GetPlayerFromId(source)
    if not xPlayer then return false, 'Player not found.' end

    if not adjustSocietyBalance(jobName, -amount) then
        return false, 'Insufficient society funds.'
    end
    xPlayer.addMoney(amount, 'Society withdrawal')
    return true, ('Withdrew $%s'):format(amount)
end)

lib.callback.register('boss_menu:deposit', function(source, jobName, amount)
    amount = math.floor(tonumber(amount) or 0)
    if amount <= 0 or amount > Config.MaxTransaction then return false, 'Invalid amount.' end
    if not isBoss(source, jobName) then return false, 'Not authorized.' end

    local xPlayer = ESX.GetPlayerFromId(source)
    if not xPlayer then return false, 'Player not found.' end
    if xPlayer.getMoney() < amount then return false, 'You do not have that much cash.' end

    xPlayer.removeMoney(amount, 'Society deposit')
    if not adjustSocietyBalance(jobName, amount) then
        -- Society row missing — refund and bail rather than silently losing
        -- the player's cash. Should never happen now that esx_jobsmanager
        -- seeds the row at createJob time and the boot migration backfills
        -- pre-existing jobs.
        xPlayer.addMoney(amount, 'Society deposit refund (account missing)')
        return false, 'Society account missing — restart esx_jobsmanager to seed it.'
    end
    return true, ('Deposited $%s'):format(amount)
end)

lib.callback.register('boss_menu:getEmployees', function(source, jobName)
    if not isBoss(source, jobName) then return {} end

    -- Single source of truth: the users table joined to job_grades for the labels.
    local rows = MySQL.query.await([[
        SELECT u.identifier, u.firstname, u.lastname, u.job_grade,
               g.name AS grade_name, g.label AS grade_label
        FROM users u
        LEFT JOIN job_grades g
               ON g.job_name = u.job AND g.grade = u.job_grade
        WHERE u.job = ?
        ORDER BY u.job_grade DESC
    ]], { jobName }) or {}

    -- Mark online status against currently connected players.
    local onlineByIdent = {}
    for _, src in ipairs(GetPlayers()) do
        local xp = ESX.GetPlayerFromId(tonumber(src))
        if xp then onlineByIdent[xp.getIdentifier()] = true end
    end

    local employees = {}
    for _, row in ipairs(rows) do
        employees[#employees + 1] = {
            identifier  = row.identifier,
            name        = ('%s %s'):format(row.firstname or '', row.lastname or ''),
            grade       = tonumber(row.job_grade),
            grade_name  = row.grade_name or '',
            grade_label = row.grade_label or ('Grade ' .. (row.job_grade or 0)),
            online      = onlineByIdent[row.identifier] == true,
        }
    end
    return employees
end)

lib.callback.register('boss_menu:getOnlineCandidates', function(source, jobName)
    if not isBoss(source, jobName) then return {} end

    -- The boss opens this menu by pressing E at the marker, so their
    -- current position is effectively the marker's position. Use it as
    -- the proximity anchor and only return players within HireDistance.
    -- This keeps hiring physical (a candidate has to walk up to be seen)
    -- instead of letting a boss pull anyone from anywhere in the city.
    local bossPed = GetPlayerPed(source)
    if bossPed == 0 then return {} end
    local anchor = GetEntityCoords(bossPed)
    local maxDist = tonumber(Config.HireDistance) or 5.0

    local list = {}
    for _, src in ipairs(GetPlayers()) do
        local sid = tonumber(src)
        if sid ~= source then
            local xPlayer = ESX.GetPlayerFromId(sid)
            if xPlayer and xPlayer.getJob().name ~= jobName then
                local pPed = GetPlayerPed(sid)
                if pPed ~= 0 and #(GetEntityCoords(pPed) - anchor) <= maxDist then
                    list[#list + 1] = {
                        source     = sid,
                        identifier = xPlayer.getIdentifier(),
                        name       = xPlayer.getName(),
                        job        = xPlayer.getJob().label,
                    }
                end
            end
        end
    end
    return list
end)

lib.callback.register('boss_menu:hire', function(source, jobName, identifier)
    if not isBoss(source, jobName) then return false, 'Not authorized.' end
    if not jobExists(jobName) then return false, 'Unknown job.' end

    local target
    for _, src in ipairs(GetPlayers()) do
        local xp = ESX.GetPlayerFromId(tonumber(src))
        if xp and xp.getIdentifier() == identifier then target = xp break end
    end
    if not target then return false, 'Target not online.' end

    -- Proximity re-check at hire time — the candidate may have walked away
    -- or logged out between opening the menu and pressing the button. We
    -- gate the action the same way we gate the list.
    local bossPed = GetPlayerPed(source)
    local targetPed = GetPlayerPed(target.source)
    local maxDist = tonumber(Config.HireDistance) or 5.0
    if bossPed == 0 or targetPed == 0
       or #(GetEntityCoords(bossPed) - GetEntityCoords(targetPed)) > maxDist then
        return false, 'Candidate is no longer near you.'
    end

    target.setJob(jobName, 0)
    notify(target.source, ('You have been hired to %s'):format(getJobLabel(jobName)), 'success')
    return true, ('Hired %s'):format(target.getName())
end)

lib.callback.register('boss_menu:fire', function(source, jobName, identifier)
    if not isBoss(source, jobName) then return false, 'Not authorized.' end

    -- Pull current job + grade from DB to make the boss-protection check accurate.
    local row = MySQL.single.await('SELECT job, job_grade FROM users WHERE identifier = ?', { identifier })
    if not row or row.job ~= jobName then return false, 'Target is not in your job.' end

    local gradeRow = getGradeRow(jobName, row.job_grade)
    if gradeRow and isBossGradeName(gradeRow.name) then
        return false, 'Cannot fire a boss.'
    end

    local online
    for _, src in ipairs(GetPlayers()) do
        local xp = ESX.GetPlayerFromId(tonumber(src))
        if xp and xp.getIdentifier() == identifier then online = xp break end
    end

    if online then
        online.setJob('unemployed', 0)
        notify(online.source, ('You have been fired from %s'):format(getJobLabel(jobName)), 'inform')
        return true, ('Fired %s'):format(online.getName())
    else
        MySQL.update.await('UPDATE users SET job = ?, job_grade = ? WHERE identifier = ?', { 'unemployed', 0, identifier })
        return true, 'Fired (offline).'
    end
end)

lib.callback.register('boss_menu:promote', function(source, jobName, identifier, grade)
    if not isBoss(source, jobName) then return false, 'Not authorized.' end
    grade = tonumber(grade)
    if not grade then return false, 'Invalid grade.' end

    if not getGradeRow(jobName, grade) then
        return false, 'That grade does not exist for this job.'
    end

    local row = MySQL.single.await('SELECT job FROM users WHERE identifier = ?', { identifier })
    if not row or row.job ~= jobName then return false, 'Target is not in your job.' end

    local online
    for _, src in ipairs(GetPlayers()) do
        local xp = ESX.GetPlayerFromId(tonumber(src))
        if xp and xp.getIdentifier() == identifier then online = xp break end
    end

    if online then
        online.setJob(jobName, grade)
        notify(online.source, 'Your grade has been updated.', 'inform')
        return true, ('Updated %s'):format(online.getName())
    else
        MySQL.update.await('UPDATE users SET job_grade = ? WHERE identifier = ?', { grade, identifier })
        return true, 'Updated (offline).'
    end
end)

lib.callback.register('boss_menu:getJobGrades', function(source, jobName)
    return getGradesForJob(jobName)
end)
