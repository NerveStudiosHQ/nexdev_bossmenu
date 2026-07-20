-- ============================================================================
-- nexdev_bossmenu — Server (locations + boss/admin callbacks)
-- ============================================================================
-- All framework-specific work goes through Bridge (bridge/server.lua). This
-- file is concerned with:
--   * the nexdev_bossmenu table (CRUD + broadcast)
--   * gating callbacks on isBoss / isAdmin
--   * forwarding hire / fire / promote / withdraw / deposit through the bridge
--
-- Society balance, employee lookup, and job mutation are all bridge calls so
-- the resource works the same on ESX, QBCore, and QBX.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- Schema
-- ---------------------------------------------------------------------------
local SCHEMA = [[
CREATE TABLE IF NOT EXISTS `nexdev_bossmenu` (
    `id` INT NOT NULL AUTO_INCREMENT,
    `job_name` VARCHAR(60) NOT NULL,
    `x` DOUBLE NOT NULL,
    `y` DOUBLE NOT NULL,
    `z` DOUBLE NOT NULL,
    `label` VARCHAR(80) DEFAULT NULL,
    `icon` VARCHAR(255) DEFAULT NULL,
    `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    INDEX `idx_nexdev_bossmenu_job` (`job_name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
]]

local SCHEMA_ALTER = [[
ALTER TABLE `nexdev_bossmenu`
    CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
]]

-- One-shot migration from the original boss_menu_locations table created
-- by 3.x. RENAME TABLE is atomic on InnoDB and preserves data + indexes,
-- so any markers placed under the old name carry over. Wrapped in pcall
-- because on a fresh install neither table exists (the CREATE below makes
-- the new one) or the new one already exists (later boots).
local function migrateLegacyTable()
    local legacy = MySQL.single.await(
        "SELECT TABLE_NAME FROM information_schema.tables WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'boss_menu_locations'"
    )
    if not legacy then return end
    local already = MySQL.single.await(
        "SELECT TABLE_NAME FROM information_schema.tables WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'nexdev_bossmenu'"
    )
    if already then
        -- Both exist (shouldn't happen, but defend against it). Leave the
        -- legacy alone so an operator can manually copy/drop.
        print('^3[nexdev_bossmenu] Both `boss_menu_locations` and `nexdev_bossmenu` exist — leaving legacy table untouched. Drop it manually after verifying the migration.^7')
        return
    end
    local ok, err = pcall(function()
        MySQL.query.await('RENAME TABLE `boss_menu_locations` TO `nexdev_bossmenu`')
    end)
    if ok then
        print('^2[nexdev_bossmenu] Migrated `boss_menu_locations` -> `nexdev_bossmenu`.^7')
    else
        print(('^1[nexdev_bossmenu] Failed to rename legacy table: %s^7'):format(tostring(err)))
    end
end

local function backfillLabelColumn()
    -- Older versions of the schema (pre-4.0) did not have a label column.
    -- ADD IF NOT EXISTS is MariaDB-only, so wrap it.
    pcall(function()
        MySQL.query.await('ALTER TABLE `nexdev_bossmenu` ADD COLUMN `label` VARCHAR(80) DEFAULT NULL')
    end)
end

local function backfillIconColumn()
    pcall(function()
        MySQL.query.await('ALTER TABLE `nexdev_bossmenu` ADD COLUMN `icon` VARCHAR(255) DEFAULT NULL')
    end)
end

CreateThread(function()
    Wait(500)
    local ok, err = pcall(function()
        migrateLegacyTable()
        MySQL.query.await(SCHEMA)
        pcall(function() MySQL.query.await(SCHEMA_ALTER) end)
        backfillLabelColumn()
        backfillIconColumn()
    end)
    if not ok then
        print(('^1[nexdev_bossmenu] Schema bootstrap failed: %s^7'):format(tostring(err)))
    else
        print('^2[nexdev_bossmenu] Schema ready.^7')
    end
end)

-- ---------------------------------------------------------------------------
-- Locations
-- ---------------------------------------------------------------------------
local function getAllLocations()
    local rows = MySQL.query.await([[
        SELECT id, job_name AS job, x, y, z, label, icon
        FROM nexdev_bossmenu
        ORDER BY id ASC
    ]]) or {}
    for _, r in ipairs(rows) do
        if not r.label or r.label == '' then
            r.label = Bridge.GetJobLabel(r.job) or r.job
        end
    end
    return rows
end

local function broadcastLocations()
    local list = getAllLocations()
    for _, src in ipairs(GetPlayers()) do
        TriggerClientEvent('nexdev_bossmenu:syncLocations', tonumber(src), list)
    end
    print(('^3[nexdev_bossmenu] Broadcast %d location(s) to %d player(s)^7'):format(#list, #GetPlayers()))
end

RegisterNetEvent('nexdev_bossmenu:requestLocations', function()
    local src = source
    TriggerClientEvent('nexdev_bossmenu:syncLocations', src, getAllLocations())
end)

-- Fan out a fresh location list on player load / job change so a player who
-- just got promoted sees the marker without a /restart.
AddEventHandler('esx:playerLoaded', function(src)
    TriggerClientEvent('nexdev_bossmenu:syncLocations', src, getAllLocations())
end)
AddEventHandler('esx:setJob', function(src)
    TriggerClientEvent('nexdev_bossmenu:syncLocations', src, getAllLocations())
end)
AddEventHandler('QBCore:Server:OnPlayerLoaded', function()
    TriggerClientEvent('nexdev_bossmenu:syncLocations', source, getAllLocations())
end)
AddEventHandler('QBCore:Server:OnJobUpdate', function(src)
    TriggerClientEvent('nexdev_bossmenu:syncLocations', src, getAllLocations())
end)
AddEventHandler('qbx_core:server:onJobUpdate', function()
    -- jobs catalogue changed; rebroadcast labels.
    broadcastLocations()
end)

-- ---------------------------------------------------------------------------
-- Client-facing callbacks
-- ---------------------------------------------------------------------------

-- Authoritative job lookup. The client polls this every couple seconds.
lib.callback.register('nexdev_bossmenu:getMyJob', function(source)
    return Bridge.GetPlayerJob(source)
end)

lib.callback.register('nexdev_bossmenu:isBoss', function(source, jobName)
    return Bridge.IsBoss(source, jobName)
end)

-- ---------------------------------------------------------------------------
-- Admin placement
-- ---------------------------------------------------------------------------
lib.callback.register('nexdev_bossmenu:isAdmin', function(source)
    return Bridge.IsAdmin(source)
end)

lib.callback.register('nexdev_bossmenu:listJobs', function(source)
    if not Bridge.IsAdmin(source) then return {} end
    local jobs = Bridge.GetAllJobs() or {}
    local out = {}
    local blacklist = Config.JobBlacklist or {}
    for _, j in ipairs(jobs) do
        if not blacklist[j.name] then
            out[#out + 1] = { name = j.name, label = j.label or j.name }
        end
    end
    table.sort(out, function(a, b) return (a.label or '') < (b.label or '') end)
    return out
end)

lib.callback.register('nexdev_bossmenu:listLocations', function(source)
    if not Bridge.IsAdmin(source) then return {} end
    return getAllLocations()
end)

local function sanitizeIcon(icon)
    if type(icon) ~= 'string' then return nil end
    icon = icon:gsub('^%s+', ''):gsub('%s+$', '')
    if icon == '' then return nil end
    if #icon > 255 then icon = icon:sub(1, 255) end
    -- Only allow http(s) URLs. Defends against javascript:/data: injection
    -- that would render in NUI.
    if not (icon:match('^https?://') or icon:match('^/')) then return nil end
    return icon
end

local function sanitizeLabel(label)
    if type(label) ~= 'string' then return nil end
    label = label:gsub('^%s+', ''):gsub('%s+$', '')
    if label == '' then return nil end
    if #label > 80 then label = label:sub(1, 80) end
    return label
end

RegisterNetEvent('nexdev_bossmenu:adminAdd', function(jobName, coords, opts)
    local src = source
    if not Bridge.IsAdmin(src) then return end
    if (Config.JobBlacklist or {})[jobName] or not Bridge.JobExists(jobName) then
        Bridge.Notify(src, L('error.unknown_or_blacklisted', tostring(jobName)), 'error')
        return
    end
    if type(coords) ~= 'table' or not coords.x or not coords.y or not coords.z then
        Bridge.Notify(src, L('error.invalid_coords'), 'error')
        return
    end

    opts = type(opts) == 'table' and opts or {}
    local label = sanitizeLabel(opts.label) or Bridge.GetJobLabel(jobName)
    local icon  = sanitizeIcon(opts.icon)

    local newId = MySQL.insert.await(
        'INSERT INTO nexdev_bossmenu (job_name, x, y, z, label, icon) VALUES (?, ?, ?, ?, ?, ?)',
        { jobName, coords.x + 0.0, coords.y + 0.0, coords.z + 0.0, label, icon }
    )

    print(('^2[nexdev_bossmenu] %s placed location #%d for "%s"^7')
        :format(GetPlayerName(src) or src, newId or -1, jobName))
    broadcastLocations()
    Bridge.Notify(src, L('notify.placed', label, newId or -1), 'success')
end)

RegisterNetEvent('nexdev_bossmenu:adminUpdate', function(id, patch)
    local src = source
    if not Bridge.IsAdmin(src) then return end
    id = tonumber(id)
    if not id or type(patch) ~= 'table' then return end

    local existing = MySQL.single.await(
        'SELECT job_name AS job, x, y, z, label, icon FROM nexdev_bossmenu WHERE id = ?',
        { id }
    )
    if not existing then
        Bridge.Notify(src, L('error.location_not_found'), 'error')
        return
    end

    local jobName = existing.job
    if patch.job and type(patch.job) == 'string' and patch.job ~= '' then
        if (Config.JobBlacklist or {})[patch.job] or not Bridge.JobExists(patch.job) then
            Bridge.Notify(src, L('error.unknown_or_blacklisted', patch.job), 'error')
            return
        end
        jobName = patch.job
    end

    local x, y, z = existing.x, existing.y, existing.z
    if type(patch.coords) == 'table' and patch.coords.x and patch.coords.y and patch.coords.z then
        x, y, z = patch.coords.x + 0.0, patch.coords.y + 0.0, patch.coords.z + 0.0
    end

    -- Empty string for label/icon resets to default. nil = keep existing.
    local label = existing.label
    if patch.label ~= nil then
        label = sanitizeLabel(patch.label) or Bridge.GetJobLabel(jobName)
    elseif jobName ~= existing.job then
        -- Job changed and caller didn't override label — refresh to the new job's label.
        label = Bridge.GetJobLabel(jobName)
    end

    local icon = existing.icon
    if patch.icon ~= nil then
        icon = sanitizeIcon(patch.icon)
    end

    MySQL.update.await(
        'UPDATE nexdev_bossmenu SET job_name = ?, x = ?, y = ?, z = ?, label = ?, icon = ? WHERE id = ?',
        { jobName, x, y, z, label, icon, id }
    )

    print(('^2[nexdev_bossmenu] %s updated location #%d (job=%s)^7')
        :format(GetPlayerName(src) or src, id, jobName))
    broadcastLocations()
    Bridge.Notify(src, L('notify.updated', id), 'success')
end)

RegisterNetEvent('nexdev_bossmenu:adminRemove', function(id)
    local src = source
    if not Bridge.IsAdmin(src) then return end
    id = tonumber(id)
    if not id then return end

    local affected = MySQL.update.await('DELETE FROM nexdev_bossmenu WHERE id = ?', { id })
    if affected and affected > 0 then
        broadcastLocations()
        Bridge.Notify(src, L('notify.removed', id), 'success')
    else
        Bridge.Notify(src, L('error.location_not_found'), 'error')
    end
end)

-- ---------------------------------------------------------------------------
-- Boss actions
-- ---------------------------------------------------------------------------
lib.callback.register('nexdev_bossmenu:openRequest', function(source, jobName)
    return Bridge.IsBoss(source, jobName)
end)

lib.callback.register('nexdev_bossmenu:getBalance', function(source, jobName)
    if not Bridge.IsBoss(source, jobName) then return 0 end
    return Bridge.GetSocietyBalance(jobName)
end)

lib.callback.register('nexdev_bossmenu:getJobGrades', function(source, jobName)
    if not Bridge.IsBoss(source, jobName) then return {} end
    return Bridge.GetJobGrades(jobName)
end)

lib.callback.register('nexdev_bossmenu:withdraw', function(source, jobName, amount)
    amount = math.floor(tonumber(amount) or 0)
    if amount <= 0 or amount > (Config.MaxTransaction or math.huge) then
        return false, L('error.invalid_amount')
    end
    if not Bridge.IsBoss(source, jobName) then return false, L('error.not_authorized') end

    if not Bridge.RemoveSociety(jobName, amount, L('reason.withdraw')) then
        return false, L('error.insufficient_society')
    end
    if not Bridge.AddPlayerMoney(source, amount, L('reason.withdraw')) then
        -- Refund the society if the player payout failed (e.g. logged out
        -- between the two ops). Better to leave society whole than to
        -- silently lose money.
        Bridge.AddSociety(jobName, amount, L('reason.withdraw_refund'))
        return false, L('error.credit_failed')
    end
    return true, L('notify.withdrew', amount)
end)

lib.callback.register('nexdev_bossmenu:deposit', function(source, jobName, amount)
    amount = math.floor(tonumber(amount) or 0)
    if amount <= 0 or amount > (Config.MaxTransaction or math.huge) then
        return false, L('error.invalid_amount')
    end
    if not Bridge.IsBoss(source, jobName) then return false, L('error.not_authorized') end

    if Bridge.GetPlayerMoney(source) < amount then
        return false, L('error.not_enough_money')
    end
    if not Bridge.RemovePlayerMoney(source, amount, L('reason.deposit')) then
        return false, L('error.debit_failed')
    end
    if not Bridge.AddSociety(jobName, amount, L('reason.deposit')) then
        -- Refund the player rather than silently lose their money.
        Bridge.AddPlayerMoney(source, amount, L('reason.deposit_refund'))
        return false, L('error.society_write_failed')
    end
    return true, L('notify.deposited', amount)
end)

lib.callback.register('nexdev_bossmenu:getEmployees', function(source, jobName)
    if not Bridge.IsBoss(source, jobName) then return {} end
    return Bridge.GetEmployees(jobName)
end)

-- ---------------------------------------------------------------------------
-- Hire / fire / promote
-- ---------------------------------------------------------------------------
local function findOnlinePlayerForBoss(source, jobName)
    local bossPed = GetPlayerPed(source)
    if bossPed == 0 then return nil end
    local bossCoords = GetEntityCoords(bossPed)
    local maxDist = tonumber(Config.HireDistance) or 5.0

    local list = {}
    for _, src in ipairs(GetPlayers()) do
        local sid = tonumber(src)
        if sid ~= source then
            local p = Bridge.GetPlayer(sid)
            if p then
                local theirJob = Bridge.GetPlayerJob(sid)
                if not theirJob or theirJob.name ~= jobName then
                    local pPed = GetPlayerPed(sid)
                    if pPed ~= 0 and #(GetEntityCoords(pPed) - bossCoords) <= maxDist then
                        list[#list + 1] = {
                            source     = sid,
                            identifier = Bridge.GetIdentifier(p),
                            name       = Bridge.GetName(p),
                            job        = theirJob and theirJob.label or L('common.unknown'),
                        }
                    end
                end
            end
        end
    end
    return list
end

lib.callback.register('nexdev_bossmenu:getOnlineCandidates', function(source, jobName)
    if not Bridge.IsBoss(source, jobName) then return {} end
    return findOnlinePlayerForBoss(source, jobName) or {}
end)

lib.callback.register('nexdev_bossmenu:hire', function(source, jobName, identifier)
    if not Bridge.IsBoss(source, jobName) then return false, L('error.not_authorized') end
    if not Bridge.JobExists(jobName) then return false, L('error.unknown_job') end

    local target, targetSrc = Bridge.FindOnlineByIdentifier(identifier)
    if not target then return false, L('error.target_not_online') end

    -- Re-check proximity at action time — they may have walked away after
    -- the menu opened.
    local bossPed = GetPlayerPed(source)
    local tgtPed = GetPlayerPed(targetSrc)
    local maxDist = tonumber(Config.HireDistance) or 5.0
    if bossPed == 0 or tgtPed == 0
       or #(GetEntityCoords(bossPed) - GetEntityCoords(tgtPed)) > maxDist then
        return false, L('error.candidate_left')
    end

    local ok, err = Bridge.SetJob(targetSrc, jobName, 0)
    if not ok then
        print(('^1[nexdev_bossmenu] hire failed on %s for %s -> %s : %s^7')
            :format(Bridge.Framework(), Bridge.GetName(target), jobName, tostring(err)))
        return false, err or L('error.hire_failed')
    end
    -- Flush the new job to disk so the next employees query (which reads
    -- the DB for offline rows) sees it without waiting for the periodic
    -- save tick. The Employees panel also reads live in-memory state so
    -- this is belt-and-braces.
    Bridge.SavePlayer(targetSrc)

    print(('^2[nexdev_bossmenu] %s hired %s into %s (%s)^7')
        :format(Bridge.GetName(Bridge.GetPlayer(source) or {}), Bridge.GetName(target), jobName, Bridge.Framework()))
    Bridge.Notify(targetSrc, L('notify.hired_you', Bridge.GetJobLabel(jobName)), 'success')
    return true, L('notify.hired', Bridge.GetName(target))
end)

lib.callback.register('nexdev_bossmenu:fire', function(source, jobName, identifier)
    if not Bridge.IsBoss(source, jobName) then return false, L('error.not_authorized') end

    -- A boss can't fire themselves. The Employees list happily shows them
    -- because they're still part of the society, but acting on themselves
    -- would lock them out of their own menu mid-session.
    local self = Bridge.GetPlayer(source)
    local selfId = self and Bridge.GetIdentifier(self)
    if selfId and selfId == identifier then
        return false, L('error.fire_self')
    end

    -- Resolve target — online OR offline. We need their current job to
    -- guard against a boss firing themselves or another boss.
    local online, onlineSrc = Bridge.FindOnlineByIdentifier(identifier)
    local currentJobName, currentGrade

    if online then
        local jobInfo = Bridge.GetPlayerJob(onlineSrc)
        if jobInfo then
            currentJobName = jobInfo.name
            currentGrade   = jobInfo.grade
        end
    else
        if Bridge.Framework() == 'qbx' or Bridge.Framework() == 'qb' then
            local row = MySQL.single.await('SELECT job FROM players WHERE citizenid = ?', { identifier })
            if row and row.job then
                local jb = json.decode(row.job) or {}
                currentJobName = jb.name
                currentGrade   = (jb.grade and (jb.grade.level or jb.grade)) or 0
            end
        elseif Bridge.Framework() == 'esx' then
            local row = MySQL.single.await('SELECT job, job_grade FROM users WHERE identifier = ?', { identifier })
            if row then
                currentJobName = row.job
                currentGrade   = tonumber(row.job_grade) or 0
            end
        end
    end

    if not currentJobName then return false, L('error.resolve_target') end
    if currentJobName ~= jobName then return false, L('error.not_in_job') end

    local row = Bridge.GetGradeRow(jobName, currentGrade)
    if row and (row.isboss or (Config.BossGradeNames or {})[row.name] == true) then
        return false, L('error.fire_boss')
    end

    if online then
        -- Use RemoveFromJob so QBX actually drops the secondary; QB/ESX
        -- routes through setJob('unemployed', 0) internally.
        local ok, err = Bridge.RemoveFromJob(onlineSrc, jobName)
        if not ok then
            print(('^1[nexdev_bossmenu] fire failed on %s for %s from %s : %s^7')
                :format(Bridge.Framework(), Bridge.GetName(online), jobName, tostring(err)))
            return false, err or L('error.fire_failed')
        end
        Bridge.SavePlayer(onlineSrc)
        print(('^2[nexdev_bossmenu] %s fired %s from %s (%s)^7')
            :format(Bridge.GetName(Bridge.GetPlayer(source) or {}), Bridge.GetName(online), jobName, Bridge.Framework()))
        Bridge.Notify(onlineSrc, L('notify.fired_you', Bridge.GetJobLabel(jobName)), 'inform')
        return true, L('notify.fired', Bridge.GetName(online))
    end

    local ok = Bridge.SetJobOffline(identifier, 'unemployed', 0)
    if not ok then return false, L('error.offline_fire_failed') end
    print(('^2[nexdev_bossmenu] %s fired offline %s from %s (%s)^7')
        :format(Bridge.GetName(Bridge.GetPlayer(source) or {}), identifier, jobName, Bridge.Framework()))
    return true, L('notify.fired_offline')
end)

lib.callback.register('nexdev_bossmenu:promote', function(source, jobName, identifier, grade)
    if not Bridge.IsBoss(source, jobName) then return false, L('error.not_authorized') end
    grade = tonumber(grade)
    if not grade then return false, L('error.invalid_grade') end

    local self = Bridge.GetPlayer(source)
    local selfId = self and Bridge.GetIdentifier(self)
    if selfId and selfId == identifier then
        return false, L('error.change_own_grade')
    end

    if not Bridge.GetGradeRow(jobName, grade) then
        return false, L('error.grade_not_exist')
    end

    -- Don't allow promoting someone above your own grade (matches qbx_management).
    local bossJob = Bridge.GetPlayerJob(source)
    if bossJob and grade >= (bossJob.grade or 0) then
        -- but allow if the boss grade itself is the requested grade (i.e. self-equiv)
        local bossGradeRow = Bridge.GetGradeRow(jobName, bossJob.grade)
        if not (bossGradeRow and bossGradeRow.isboss) then
            return false, L('error.promote_above')
        end
    end

    local online, onlineSrc = Bridge.FindOnlineByIdentifier(identifier)
    if online then
        local theirs = Bridge.GetPlayerJob(onlineSrc)
        if not theirs or theirs.name ~= jobName then return false, L('error.not_in_job') end
        local ok, err = Bridge.SetJob(onlineSrc, jobName, grade)
        if not ok then return false, err or L('error.promote_failed') end
        Bridge.SavePlayer(onlineSrc)
        Bridge.Notify(onlineSrc, L('notify.grade_updated'), 'inform')
        return true, L('notify.updated_employee', Bridge.GetName(online))
    end

    local ok = Bridge.SetJobOffline(identifier, jobName, grade)
    if not ok then return false, L('error.offline_update_failed') end
    return true, L('notify.updated_offline')
end)
