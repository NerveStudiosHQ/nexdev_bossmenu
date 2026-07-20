-- ============================================================================
-- nexdev_bossmenu — Server Bridge (framework-agnostic)
-- ============================================================================
-- Detects qbx_core / qb-core / es_extended and exposes a unified API for the
-- rest of the resource. Every function returns nil / false / 0 if the
-- framework hasn't loaded yet, so callers never need to nil-check the bridge.
--
-- The bridge intentionally does NOT cache the player object across calls — QB
-- and ESX both mutate state in-place, and a stale reference to a player who
-- relogged is a very common source of "boss menu hires me into nothing" bugs.
-- Every public function re-resolves the player from source.
-- ============================================================================

Bridge = Bridge or {}

local FW_QBX = 'qbx'
local FW_QB  = 'qb'
local FW_ESX = 'esx'

local framework      -- 'qbx' | 'qb' | 'esx' | nil
local core           -- core object for QBCore / ESX

-- ---------------------------------------------------------------------------
-- Detection
-- ---------------------------------------------------------------------------
local function detectFramework()
    local forced = (Config and Config.Framework) or 'auto'

    if forced ~= 'auto' then
        if forced == FW_QBX and GetResourceState('qbx_core') == 'started' then
            framework = FW_QBX
            return
        end
        if forced == FW_QB and GetResourceState('qb-core') == 'started' then
            framework = FW_QB
            local ok, c = pcall(function() return exports['qb-core']:GetCoreObject() end)
            if ok then core = c end
            return
        end
        if forced == FW_ESX and GetResourceState('es_extended') == 'started' then
            framework = FW_ESX
            local ok, c = pcall(function() return exports['es_extended']:getSharedObject() end)
            if ok then core = c end
            return
        end
    end

    if GetResourceState('qbx_core') == 'started' then
        framework = FW_QBX
    elseif GetResourceState('qb-core') == 'started' then
        framework = FW_QB
        local ok, c = pcall(function() return exports['qb-core']:GetCoreObject() end)
        if ok then core = c end
    elseif GetResourceState('es_extended') == 'started' then
        framework = FW_ESX
        local ok, c = pcall(function() return exports['es_extended']:getSharedObject() end)
        if ok then core = c end
    end
end

CreateThread(function()
    -- Wait a tick so framework cores have a chance to expose their globals.
    Wait(200)
    detectFramework()
    if not framework then
        print('^1[nexdev_bossmenu] No supported framework detected (qbx_core / qb-core / es_extended). Resource will idle.^7')
    else
        print(('^2[nexdev_bossmenu] Framework: %s^7'):format(framework))
    end
end)

function Bridge.Framework()
    return framework
end

function Bridge.IsReady()
    return framework ~= nil
end

-- ---------------------------------------------------------------------------
-- Society backend detection
-- ---------------------------------------------------------------------------
local function pickSocietyBackend()
    local hint = (Config and Config.SocietyBackend) or 'auto'
    if hint ~= 'auto' then return hint end
    if framework == FW_ESX then return 'esx_addonaccount' end
    -- QB / QBX
    if GetResourceState('Renewed-Banking') == 'started' then return 'qb-management' end
    if GetResourceState('qb-management') == 'started' then return 'qb-management' end
    if GetResourceState('qb-banking') == 'started' then return 'qb-banking' end
    return 'qb-management'
end

-- ---------------------------------------------------------------------------
-- Player resolution
-- ---------------------------------------------------------------------------
function Bridge.GetPlayer(source)
    if not framework then return nil end
    if framework == FW_QBX then
        return exports.qbx_core:GetPlayer(source)
    elseif framework == FW_QB and core then
        return core.Functions.GetPlayer(source)
    elseif framework == FW_ESX and core then
        return core.GetPlayerFromId(source)
    end
end

function Bridge.GetPlayerByIdentifier(identifier)
    if not framework or not identifier then return nil end
    if framework == FW_QBX then
        return exports.qbx_core:GetPlayerByCitizenId(identifier)
    elseif framework == FW_QB and core then
        return core.Functions.GetPlayerByCitizenId(identifier)
    elseif framework == FW_ESX and core then
        return core.GetPlayerFromIdentifier(identifier)
    end
end

function Bridge.GetIdentifier(player)
    if not player then return nil end
    if framework == FW_QBX or framework == FW_QB then
        return player.PlayerData and player.PlayerData.citizenid
    elseif framework == FW_ESX then
        return player.identifier or (player.getIdentifier and player:getIdentifier())
    end
end

function Bridge.GetName(player)
    if not player then return L('common.unknown') end
    if framework == FW_QBX or framework == FW_QB then
        local ci = player.PlayerData and player.PlayerData.charinfo
        if ci then return ('%s %s'):format(ci.firstname or '', ci.lastname or '') end
    elseif framework == FW_ESX then
        if player.getName then return player.getName() end
        return player.name or L('common.unknown')
    end
    return L('common.unknown')
end

function Bridge.GetSource(player)
    if not player then return nil end
    if framework == FW_QBX or framework == FW_QB then
        return player.PlayerData and player.PlayerData.source
    elseif framework == FW_ESX then
        return player.source
    end
end

-- ---------------------------------------------------------------------------
-- Job lookup
-- ---------------------------------------------------------------------------
-- Returns: { name, label, grade, grade_name, grade_label, isboss }
function Bridge.GetPlayerJob(source)
    local p = Bridge.GetPlayer(source)
    if not p then return nil end
    if framework == FW_QBX or framework == FW_QB then
        local j = p.PlayerData and p.PlayerData.job
        if not j then return nil end
        return {
            name        = j.name,
            label       = j.label or j.name,
            grade       = (j.grade and (j.grade.level or j.grade)) or 0,
            grade_name  = (j.grade and j.grade.name) or '',
            grade_label = (j.grade and (j.grade.name or '')) or '',
            isboss      = j.isboss == true,
        }
    elseif framework == FW_ESX then
        local j = p.getJob and p.getJob() or p.job
        if not j then return nil end
        return {
            name        = j.name,
            label       = j.label or j.name,
            grade       = tonumber(j.grade) or 0,
            grade_name  = j.grade_name or '',
            grade_label = j.grade_label or (j.grade_name or ''),
            isboss      = false, -- ESX doesn't expose it; resolved separately
        }
    end
end

-- ---------------------------------------------------------------------------
-- Job catalogue
-- ---------------------------------------------------------------------------
-- Returns: [{ name, label }, ...]
function Bridge.GetAllJobs()
    if framework == FW_QBX then
        local jobs = exports.qbx_core:GetJobs() or {}
        local list = {}
        for name, data in pairs(jobs) do
            list[#list + 1] = { name = name, label = data.label or name }
        end
        return list
    elseif framework == FW_QB and core then
        local list = {}
        for name, data in pairs(core.Shared.Jobs or {}) do
            list[#list + 1] = { name = name, label = data.label or name }
        end
        return list
    elseif framework == FW_ESX then
        local rows = MySQL.query.await('SELECT name, label FROM jobs ORDER BY label ASC') or {}
        local list = {}
        for _, r in ipairs(rows) do list[#list + 1] = { name = r.name, label = r.label or r.name } end
        return list
    end
    return {}
end

function Bridge.GetJobLabel(jobName)
    if framework == FW_QBX then
        local jobs = exports.qbx_core:GetJobs() or {}
        return (jobs[jobName] and jobs[jobName].label) or jobName
    elseif framework == FW_QB and core then
        local j = core.Shared.Jobs[jobName]
        return (j and j.label) or jobName
    elseif framework == FW_ESX then
        local row = MySQL.single.await('SELECT label FROM jobs WHERE name = ?', { jobName })
        return (row and row.label) or jobName
    end
    return jobName
end

function Bridge.JobExists(jobName)
    if not jobName then return false end
    if framework == FW_QBX then
        local jobs = exports.qbx_core:GetJobs() or {}
        return jobs[jobName] ~= nil
    elseif framework == FW_QB and core then
        return (core.Shared.Jobs[jobName]) ~= nil
    elseif framework == FW_ESX then
        local row = MySQL.single.await('SELECT name FROM jobs WHERE name = ?', { jobName })
        return row ~= nil
    end
    return false
end

-- Returns: [{ grade, name, label, salary, isboss }, ...]
function Bridge.GetJobGrades(jobName)
    if framework == FW_QBX then
        local jobs = exports.qbx_core:GetJobs() or {}
        local jd = jobs[jobName]
        if not jd or not jd.grades then return {} end
        local list = {}
        for grade, data in pairs(jd.grades) do
            list[#list + 1] = {
                grade  = tonumber(grade),
                name   = data.name or ('grade_' .. grade),
                label  = data.name or L('common.grade', grade),
                salary = data.payment or 0,
                isboss = data.isboss == true,
            }
        end
        table.sort(list, function(a, b) return a.grade < b.grade end)
        return list
    elseif framework == FW_QB and core then
        local jd = core.Shared.Jobs[jobName]
        if not jd or not jd.grades then return {} end
        local list = {}
        for grade, data in pairs(jd.grades) do
            list[#list + 1] = {
                grade  = tonumber(grade),
                name   = data.name or ('grade_' .. grade),
                label  = data.name or L('common.grade', grade),
                salary = data.payment or 0,
                isboss = data.isboss == true,
            }
        end
        table.sort(list, function(a, b) return a.grade < b.grade end)
        return list
    elseif framework == FW_ESX then
        local rows = MySQL.query.await(
            'SELECT grade, name, label, salary FROM job_grades WHERE job_name = ? ORDER BY grade ASC',
            { jobName }
        ) or {}
        local list = {}
        for _, r in ipairs(rows) do
            local nm = r.name or ''
            list[#list + 1] = {
                grade  = tonumber(r.grade),
                name   = nm,
                label  = r.label or nm or L('common.grade', r.grade),
                salary = tonumber(r.salary) or 0,
                isboss = (Config.BossGradeNames or {})[nm] == true,
            }
        end
        return list
    end
    return {}
end

-- Look up a single grade row (used by isBoss / fire checks). Returns
-- { grade, name, label } or nil.
function Bridge.GetGradeRow(jobName, grade)
    local grades = Bridge.GetJobGrades(jobName)
    grade = tonumber(grade)
    for _, g in ipairs(grades) do
        if g.grade == grade then return g end
    end
    return nil
end

-- ---------------------------------------------------------------------------
-- Boss check
-- ---------------------------------------------------------------------------
local function isBossGradeName(name)
    return name and (Config.BossGradeNames or {})[name] == true
end

function Bridge.IsBoss(source, jobName)
    local job = Bridge.GetPlayerJob(source)
    if not job or job.name ~= jobName then return false end

    -- QB/QBX: trust the framework's grade.isboss / job.isboss first because
    -- both core implementations honour `isboss = true` in shared.jobs grades
    -- and surface it on the player payload. Falling back to the grade name
    -- handles servers that named a grade "boss" but never set isboss.
    if job.isboss then return true end
    if isBossGradeName(job.grade_name) then return true end

    -- ESX: look up the grade row by number and check its name.
    local row = Bridge.GetGradeRow(jobName, job.grade)
    if row and isBossGradeName(row.name) then return true end
    if row and row.isboss then return true end

    return false
end

-- ---------------------------------------------------------------------------
-- Set / clear job
-- ---------------------------------------------------------------------------
-- Returns (ok:boolean, msg:string).
function Bridge.SetJob(source, jobName, grade)
    grade = tonumber(grade) or 0
    local p = Bridge.GetPlayer(source)
    if not p then return false, 'player not found' end

    if framework == FW_QBX then
        local cid = p.PlayerData and p.PlayerData.citizenid
        if not cid then return false, 'no citizenid' end
        -- qbx_core 1.18+: AddPlayerToJob / SetPlayerPrimaryJob return
        -- (success, errorResult). Capture both so we report the real cause.
        local pcOk, addOk, addErr = pcall(function()
            return exports.qbx_core:AddPlayerToJob(cid, jobName, grade)
        end)
        if not pcOk then return false, 'qbx AddPlayerToJob raised: ' .. tostring(addOk) end
        if addOk == false then return false, 'qbx AddPlayerToJob: ' .. tostring(addErr and addErr.message or addErr or 'rejected') end

        local pcOk2, primOk, primErr = pcall(function()
            return exports.qbx_core:SetPlayerPrimaryJob(cid, jobName)
        end)
        if not pcOk2 then return false, 'qbx SetPlayerPrimaryJob raised: ' .. tostring(primOk) end
        if primOk == false then return false, 'qbx SetPlayerPrimaryJob: ' .. tostring(primErr and primErr.message or primErr or 'rejected') end
        return true, 'ok'

    elseif framework == FW_QB then
        -- QB SetJob returns true on success / false on unknown job.
        local ok = p.Functions.SetJob(jobName, grade)
        if ok == false then return false, 'qb-core rejected the job change' end
        return true, 'ok'

    elseif framework == FW_ESX then
        -- ESX setJob doesn't return anything reliably across versions, so
        -- we wrap in pcall and then verify by re-reading the job. ESX
        -- mutates xPlayer.job synchronously inside setJob, so reading
        -- right after is authoritative.
        local ok, err = pcall(function() p.setJob(jobName, grade) end)
        if not ok then return false, 'esx setJob raised: ' .. tostring(err) end
        local now = p.getJob and p.getJob() or p.job
        if not now or now.name ~= jobName then
            return false, ('esx setJob did not stick (current=%s)'):format(now and now.name or 'nil')
        end
        return true, 'ok'
    end

    return false, 'no framework'
end

-- Fire path. Different from SetJob('unemployed', 0) on QBX, where a
-- player keeps every secondary job they've ever held — RemovePlayerFromJob
-- is the correct call. For QB / ESX it's still just setJob('unemployed').
function Bridge.RemoveFromJob(source, jobName)
    local p = Bridge.GetPlayer(source)
    if not p then return false, 'player not found' end

    if framework == FW_QBX then
        local cid = p.PlayerData and p.PlayerData.citizenid
        if not cid then return false, 'no citizenid' end
        local pcOk, remOk, remErr = pcall(function()
            return exports.qbx_core:RemovePlayerFromJob(cid, jobName)
        end)
        if not pcOk then return false, 'qbx RemovePlayerFromJob raised: ' .. tostring(remOk) end
        if remOk == false then return false, 'qbx RemovePlayerFromJob: ' .. tostring(remErr and remErr.message or remErr or 'rejected') end
        return true, 'ok'

    elseif framework == FW_QB then
        local ok = p.Functions.SetJob('unemployed', 0)
        if ok == false then return false, 'qb-core rejected unemployed' end
        return true, 'ok'

    elseif framework == FW_ESX then
        local ok, err = pcall(function() p.setJob('unemployed', 0) end)
        if not ok then return false, 'esx setJob raised: ' .. tostring(err) end
        local now = p.getJob and p.getJob() or p.job
        if not now or now.name ~= 'unemployed' then
            return false, ('esx fire did not stick (current=%s)'):format(now and now.name or 'nil')
        end
        return true, 'ok'
    end

    return false, 'no framework'
end

-- Offline setter (used by /fire when target is offline). Updates the DB
-- directly using the framework's storage layout.
function Bridge.SetJobOffline(identifier, jobName, grade)
    grade = tonumber(grade) or 0
    if framework == FW_QBX or framework == FW_QB then
        local row = MySQL.single.await('SELECT job FROM players WHERE citizenid = ?', { identifier })
        if not row then return false, 'player row missing' end
        local job = (row.job and json.decode(row.job)) or {}
        local label = jobName
        local newGrade = { level = grade, name = ('grade_%d'):format(grade), payment = 0 }
        local isboss = false
        if framework == FW_QBX then
            local jobs = exports.qbx_core:GetJobs() or {}
            local jd = jobs[jobName]
            if jd then
                label = jd.label or jobName
                if jd.grades and jd.grades[grade] then
                    newGrade = {
                        level   = grade,
                        name    = jd.grades[grade].name,
                        payment = jd.grades[grade].payment or 0,
                    }
                    isboss = jd.grades[grade].isboss == true
                end
            end
        elseif framework == FW_QB and core then
            local jd = core.Shared.Jobs[jobName]
            if jd then
                label = jd.label or jobName
                if jd.grades and jd.grades[grade] then
                    newGrade = {
                        level   = grade,
                        name    = jd.grades[grade].name,
                        payment = jd.grades[grade].payment or 0,
                    }
                    isboss = jd.grades[grade].isboss == true
                end
            end
        end
        job.name   = jobName
        job.label  = label
        job.grade  = newGrade
        job.isboss = isboss
        job.onduty = job.onduty == true
        job.payment = newGrade.payment
        MySQL.update.await('UPDATE players SET job = ? WHERE citizenid = ?', { json.encode(job), identifier })
        return true
    elseif framework == FW_ESX then
        MySQL.update.await('UPDATE users SET job = ?, job_grade = ? WHERE identifier = ?', { jobName, grade, identifier })
        return true
    end
    return false
end

-- Force-flush an online player's state to the database. ESX, QB, and QBX
-- all batch saves on a periodic timer; without an explicit save the DB
-- lags behind whatever SetJob/SetPlayerPrimaryJob just did. Called after
-- every hire/fire/promote so SQL tools / cross-resource queries see the
-- new state immediately.
function Bridge.SavePlayer(source)
    local p = Bridge.GetPlayer(source)
    if not p then return false end

    if framework == FW_QBX then
        pcall(function() exports.qbx_core:Save(source) end)
        return true
    elseif framework == FW_QB then
        if p.Functions and p.Functions.Save then
            pcall(function() p.Functions.Save() end)
            return true
        end
    elseif framework == FW_ESX then
        if p.save then
            pcall(function() p.save() end)
            return true
        elseif core and core.SavePlayer then
            pcall(function() core.SavePlayer(p) end)
            return true
        end
    end
    return false
end

-- ---------------------------------------------------------------------------
-- Online iteration + employees
-- ---------------------------------------------------------------------------
function Bridge.GetOnlinePlayers()
    local out = {}
    for _, src in ipairs(GetPlayers()) do
        local sid = tonumber(src)
        local p = Bridge.GetPlayer(sid)
        if p then out[#out + 1] = { source = sid, player = p } end
    end
    return out
end

local function findOnlineByIdentifier(identifier)
    for _, src in ipairs(GetPlayers()) do
        local sid = tonumber(src)
        local p = Bridge.GetPlayer(sid)
        if p and Bridge.GetIdentifier(p) == identifier then
            return p, sid
        end
    end
end
Bridge.FindOnlineByIdentifier = findOnlineByIdentifier

-- Returns: [{ identifier, name, grade, grade_name, grade_label, online }, ...]
function Bridge.GetEmployees(jobName)
    if framework == FW_QBX then
        local members = exports.qbx_core:GetGroupMembers(jobName, 'job') or {}
        local list = {}
        local jobs = exports.qbx_core:GetJobs() or {}
        local jd = jobs[jobName]
        for _, m in ipairs(members) do
            local cid = m.citizenid
            local grade = tonumber(m.grade) or 0
            local p = exports.qbx_core:GetPlayerByCitizenId(cid)
            local name = '?'
            local online = p ~= nil
            if p and p.PlayerData and p.PlayerData.charinfo then
                local ci = p.PlayerData.charinfo
                name = ('%s %s'):format(ci.firstname or '', ci.lastname or '')
            else
                local off = exports.qbx_core:GetOfflinePlayer(cid)
                if off and off.PlayerData and off.PlayerData.charinfo then
                    local ci = off.PlayerData.charinfo
                    name = ('%s %s'):format(ci.firstname or '', ci.lastname or '')
                end
            end
            local gradeData = jd and jd.grades and jd.grades[grade]
            list[#list + 1] = {
                identifier  = cid,
                name        = name,
                grade       = grade,
                grade_name  = gradeData and gradeData.name or '',
                grade_label = gradeData and gradeData.name or L('common.grade', grade),
                online      = online,
            }
        end
        table.sort(list, function(a, b) return a.grade > b.grade end)
        return list
    elseif framework == FW_QB then
        -- QB: in-memory PlayerData.job is mutated synchronously by SetJob,
        -- but the players.job JSON column only writes back on the periodic
        -- save (or on logout). So we source ONLINE players from the live
        -- core state and only fall back to the DB for OFFLINE employees.
        -- This is what makes "just hired Bob" actually show up immediately
        -- instead of waiting for the next save tick.
        local list = {}
        local seen = {}
        local jd   = core and core.Shared.Jobs[jobName]

        for _, src in ipairs(GetPlayers()) do
            local sid = tonumber(src)
            local p   = Bridge.GetPlayer(sid)
            if p and p.PlayerData then
                local cid = p.PlayerData.citizenid
                seen[cid] = true -- mark every online player as "accounted for"
                local jb  = p.PlayerData.job
                if jb and jb.name == jobName then
                    local ci    = p.PlayerData.charinfo or {}
                    local grade = (jb.grade and (jb.grade.level or jb.grade)) or 0
                    local gradeData = jd and jd.grades and jd.grades[grade]
                    list[#list + 1] = {
                        identifier  = cid,
                        name        = ('%s %s'):format(ci.firstname or '', ci.lastname or ''),
                        grade       = grade,
                        grade_name  = gradeData and gradeData.name or (jb.grade and jb.grade.name) or '',
                        grade_label = gradeData and gradeData.name or (jb.grade and jb.grade.name) or L('common.grade', grade),
                        online      = true,
                    }
                end
            end
        end

        local rows = MySQL.query.await([[
            SELECT citizenid, charinfo, job
            FROM players
            WHERE JSON_UNQUOTE(JSON_EXTRACT(job, '$.name')) = ?
        ]], { jobName }) or {}
        for _, r in ipairs(rows) do
            if not seen[r.citizenid] then
                local ci    = (r.charinfo and json.decode(r.charinfo)) or {}
                local jb    = (r.job and json.decode(r.job)) or {}
                local grade = (jb.grade and (jb.grade.level or jb.grade)) or 0
                local gradeData = jd and jd.grades and jd.grades[grade]
                list[#list + 1] = {
                    identifier  = r.citizenid,
                    name        = ('%s %s'):format(ci.firstname or '', ci.lastname or ''),
                    grade       = grade,
                    grade_name  = gradeData and gradeData.name or (jb.grade and jb.grade.name) or '',
                    grade_label = gradeData and gradeData.name or (jb.grade and jb.grade.name) or L('common.grade', grade),
                    online      = false,
                }
            end
        end

        table.sort(list, function(a, b) return a.grade > b.grade end)
        return list

    elseif framework == FW_ESX then
        -- Same story as QB: ESX's xPlayer.setJob mutates xPlayer.job
        -- synchronously but the users.job column only flushes on save. So
        -- we read every online xPlayer first (always fresh), mark them as
        -- seen, and only pull DB rows for identifiers we didn't already
        -- account for online. Without this a freshly-hired player wouldn't
        -- appear in the Employees list until ESX's next periodic save.
        local list = {}
        local seen = {}

        for _, src in ipairs(GetPlayers()) do
            local sid = tonumber(src)
            local xp  = Bridge.GetPlayer(sid)
            if xp then
                local id = Bridge.GetIdentifier(xp)
                if id then seen[id] = true end
                local jb = xp.getJob and xp.getJob() or xp.job
                if jb and jb.name == jobName then
                    list[#list + 1] = {
                        identifier  = id,
                        name        = Bridge.GetName(xp),
                        grade       = tonumber(jb.grade) or 0,
                        grade_name  = jb.grade_name or '',
                        grade_label = jb.grade_label or jb.grade_name or L('common.grade', jb.grade or 0),
                        online      = true,
                    }
                end
            end
        end

        local rows = MySQL.query.await([[
            SELECT u.identifier, u.firstname, u.lastname, u.job_grade,
                   g.name AS grade_name, g.label AS grade_label
            FROM users u
            LEFT JOIN job_grades g
                   ON g.job_name = u.job AND g.grade = u.job_grade
            WHERE u.job = ?
        ]], { jobName }) or {}
        for _, r in ipairs(rows) do
            if not seen[r.identifier] then
                list[#list + 1] = {
                    identifier  = r.identifier,
                    name        = ('%s %s'):format(r.firstname or '', r.lastname or ''),
                    grade       = tonumber(r.job_grade),
                    grade_name  = r.grade_name or '',
                    grade_label = r.grade_label or r.grade_name or L('common.grade', r.job_grade or 0),
                    online      = false,
                }
            end
        end

        table.sort(list, function(a, b) return a.grade > b.grade end)
        return list
    end
    return {}
end

-- ---------------------------------------------------------------------------
-- Player money (cash / bank)
-- ---------------------------------------------------------------------------
local function account()
    local a = (Config and Config.PlayerAccount) or 'cash'
    if a ~= 'cash' and a ~= 'bank' then a = 'cash' end
    return a
end

function Bridge.GetPlayerMoney(source)
    local p = Bridge.GetPlayer(source)
    if not p then return 0 end
    local acc = account()
    if framework == FW_QBX or framework == FW_QB then
        return (p.PlayerData and p.PlayerData.money and p.PlayerData.money[acc]) or 0
    elseif framework == FW_ESX then
        if acc == 'cash' then
            return p.getMoney and p.getMoney() or (p.getAccount and p.getAccount('money').money) or 0
        end
        local a = p.getAccount and p.getAccount('bank')
        return (a and a.money) or 0
    end
    return 0
end

function Bridge.AddPlayerMoney(source, amount, reason)
    local p = Bridge.GetPlayer(source)
    if not p then return false end
    local acc = account()
    reason = reason or L('reason.withdraw')
    if framework == FW_QBX or framework == FW_QB then
        p.Functions.AddMoney(acc, amount, reason)
        return true
    elseif framework == FW_ESX then
        if acc == 'cash' then
            if p.addMoney then p.addMoney(amount, reason) else p.addAccountMoney('money', amount, reason) end
        else
            p.addAccountMoney('bank', amount, reason)
        end
        return true
    end
    return false
end

function Bridge.RemovePlayerMoney(source, amount, reason)
    local p = Bridge.GetPlayer(source)
    if not p then return false end
    local acc = account()
    reason = reason or L('reason.deposit')
    if framework == FW_QBX or framework == FW_QB then
        local have = (p.PlayerData and p.PlayerData.money and p.PlayerData.money[acc]) or 0
        if have < amount then return false end
        p.Functions.RemoveMoney(acc, amount, reason)
        return true
    elseif framework == FW_ESX then
        if acc == 'cash' then
            if (p.getMoney and p.getMoney() or 0) < amount then return false end
            if p.removeMoney then p.removeMoney(amount, reason) else p.removeAccountMoney('money', amount, reason) end
        else
            local a = p.getAccount and p.getAccount('bank')
            if not a or a.money < amount then return false end
            p.removeAccountMoney('bank', amount, reason)
        end
        return true
    end
    return false
end

-- ---------------------------------------------------------------------------
-- Society balance
-- ---------------------------------------------------------------------------
local function accountFor(jobName) return 'society_' .. jobName end

local function ensureESXSocietyRow(jobName)
    -- Only used by ESX path. If the row is missing, create it so balance
    -- queries don't return nil silently.
    local exists = MySQL.single.await(
        'SELECT money FROM addon_account_data WHERE account_name = ? AND owner IS NULL',
        { accountFor(jobName) }
    )
    if exists then return end

    -- Make sure parent account row exists too.
    local accRow = MySQL.single.await('SELECT name FROM addon_account WHERE name = ?', { accountFor(jobName) })
    if not accRow then
        MySQL.insert.await(
            'INSERT INTO addon_account (name, label, shared) VALUES (?, ?, 1)',
            { accountFor(jobName), Bridge.GetJobLabel(jobName) }
        )
    end
    MySQL.insert.await(
        'INSERT INTO addon_account_data (account_name, money, owner) VALUES (?, 0, NULL)',
        { accountFor(jobName) }
    )
end

function Bridge.GetSocietyBalance(jobName)
    local backend = pickSocietyBackend()

    if backend == 'qb-management' then
        local ok, bal = pcall(function() return exports['qb-management']:GetAccount(jobName) end)
        if ok and bal then return tonumber(bal) or 0 end
    elseif backend == 'qb-banking' then
        local ok, bal = pcall(function() return exports['qb-banking']:GetAccountBalance(jobName) end)
        if ok and bal then return tonumber(bal) or 0 end
    elseif backend == 'esx_addonaccount' then
        ensureESXSocietyRow(jobName)
        local row = MySQL.single.await(
            'SELECT money FROM addon_account_data WHERE account_name = ? AND owner IS NULL',
            { accountFor(jobName) }
        )
        return (row and tonumber(row.money)) or 0
    end

    return 0
end

function Bridge.AddSociety(jobName, amount, reason)
    local backend = pickSocietyBackend()
    amount = math.floor(tonumber(amount) or 0)
    if amount <= 0 then return false end

    if backend == 'qb-management' then
        local ok, success = pcall(function()
            return exports['qb-management']:AddMoney(jobName, amount, reason or L('reason.deposit'))
        end)
        return ok and (success ~= false)
    elseif backend == 'qb-banking' then
        local ok, success = pcall(function()
            return exports['qb-banking']:AddMoney(jobName, amount, reason or L('reason.deposit'))
        end)
        return ok and (success ~= false)
    elseif backend == 'esx_addonaccount' then
        ensureESXSocietyRow(jobName)
        local affected = MySQL.update.await(
            'UPDATE addon_account_data SET money = money + ? WHERE account_name = ? AND owner IS NULL',
            { amount, accountFor(jobName) }
        )
        return (affected or 0) > 0
    end

    return false
end

function Bridge.RemoveSociety(jobName, amount, reason)
    local backend = pickSocietyBackend()
    amount = math.floor(tonumber(amount) or 0)
    if amount <= 0 then return false end

    if backend == 'qb-management' then
        local ok, success = pcall(function()
            return exports['qb-management']:RemoveMoney(jobName, amount, reason or L('reason.withdraw'))
        end)
        return ok and (success ~= false)
    elseif backend == 'qb-banking' then
        local ok, success = pcall(function()
            return exports['qb-banking']:RemoveMoney(jobName, amount, reason or L('reason.withdraw'))
        end)
        return ok and (success ~= false)
    elseif backend == 'esx_addonaccount' then
        ensureESXSocietyRow(jobName)
        -- Atomic guard against overdraw.
        local affected = MySQL.update.await(
            'UPDATE addon_account_data SET money = money - ? WHERE account_name = ? AND owner IS NULL AND money >= ?',
            { amount, accountFor(jobName), amount }
        )
        return (affected or 0) > 0
    end

    return false
end

-- ---------------------------------------------------------------------------
-- Permission helpers
-- ---------------------------------------------------------------------------
local function aceList()
    local admin = Config.Admin or {}
    if type(admin.acePermissions) == 'table' then return admin.acePermissions end
    if type(admin.acePermission) == 'string' then return { admin.acePermission } end
    return { 'bossmenu.admin', 'group.admin', 'group.superadmin' }
end

function Bridge.IsAdmin(source)
    -- ACE check first. We probe every entry in the list so common txAdmin
    -- groups (group.admin / group.superadmin) work out of the box without
    -- needing an explicit `add_ace`.
    for _, ace in ipairs(aceList()) do
        if IsPlayerAceAllowed(source, ace) then return true end
    end

    local p = Bridge.GetPlayer(source)
    if not p then return false end

    if framework == FW_ESX then
        local group = p.getGroup and p.getGroup()
        if group and (Config.Admin.esxGroups or {})[group] then return true end
    elseif framework == FW_QB or framework == FW_QBX then
        local groups = Config.Admin.qbGroups or {}
        local perm = p.PlayerData and p.PlayerData.permission
        if perm and groups[perm] then return true end
        if framework == FW_QBX then
            local list = {}
            local ok, res = pcall(function() return exports.qbx_core:GetPermission(source) end)
            if ok and res then
                if type(res) == 'table' then list = res else list = { res } end
            end
            for _, g in ipairs(list) do if groups[g] then return true end end
        elseif framework == FW_QB and core then
            local ok, hasPerm = pcall(function()
                for g in pairs(groups) do
                    if core.Functions.HasPermission(source, g) then return true end
                end
                return false
            end)
            if ok and hasPerm then return true end
        end
    end

    return false
end

-- ---------------------------------------------------------------------------
-- Notify
-- ---------------------------------------------------------------------------
function Bridge.Notify(source, message, kind, title)
    TriggerClientEvent('ox_lib:notify', source, {
        title       = title or L('notify.title'),
        description = message,
        type        = kind or 'inform',
        position    = 'top-right',
    })
end
