-- ============================================================================
-- nex_bossmenu — NUI bridge (boss panel + admin placement panel)
-- ============================================================================

local uiVisible = false
local activeJob, activeLabel

local function setFocus(visible, cursor)
    SetNuiFocus(visible == true, cursor == true)
end

local function send(action, data)
    SendNUIMessage({ action = action, data = data or {} })
end

local SOUND = {
    open    = { 'SELECT',        'HUD_FRONTEND_DEFAULT_SOUNDSET' },
    close   = { 'BACK',          'HUD_FRONTEND_DEFAULT_SOUNDSET' },
    confirm = { 'CONFIRM_BEEP',  'HUD_MINI_GAME_SOUNDSET'        },
    success = { 'WAYPOINT_SET',  'HUD_FRONTEND_DEFAULT_SOUNDSET' },
    error   = { 'ERROR',         'HUD_FRONTEND_DEFAULT_SOUNDSET' },
}

local function playSound(kind)
    if Config.UI and Config.UI.Sounds == false then return end
    local s = SOUND[kind]
    if not s then return end
    PlaySoundFrontend(-1, s[1], s[2], true)
end

-- ---------------------------------------------------------------------------
-- Open / close
-- ---------------------------------------------------------------------------
local function closeUI()
    if not uiVisible then return end
    uiVisible = false
    activeJob, activeLabel = nil, nil
    send('hide', {})
    setFocus(false, false)
    playSound('close')
end

local function refreshBoss()
    if not activeJob then return end

    local ok = lib.callback.await('nex_bossmenu:openRequest', false, activeJob)
    if not ok then
        Bridge.Notify('You are not the boss of this society.', 'error')
        closeUI()
        return
    end

    local balance   = lib.callback.await('nex_bossmenu:getBalance', false, activeJob) or 0
    local employees = lib.callback.await('nex_bossmenu:getEmployees', false, activeJob) or {}
    local grades    = lib.callback.await('nex_bossmenu:getJobGrades', false, activeJob) or {}

    send('boss:data', {
        balance   = balance,
        employees = employees,
        grades    = grades,
        options   = Config.MenuOptions or {},
        maxTx     = Config.MaxTransaction or 250000,
    })
end

function OpenBossMenu(jobName, label)
    if uiVisible then closeUI() end

    local ok = lib.callback.await('nex_bossmenu:openRequest', false, jobName)
    if not ok then
        Bridge.Notify('You are not the boss of this society.', 'error')
        return
    end

    activeJob, activeLabel = jobName, label or jobName
    uiVisible = true
    setFocus(true, true)
    send('show', {
        view   = 'boss',
        title  = activeLabel,
        job    = jobName,
        accent = (Config.UI and Config.UI.Accent) or '#ffffff',
    })
    playSound('open')
    refreshBoss()
end

-- ---------------------------------------------------------------------------
-- Boss callbacks
-- ---------------------------------------------------------------------------
RegisterNUICallback('close', function(_, cb)
    closeUI()
    cb({ ok = true })
end)

RegisterNUICallback('boss:refresh', function(_, cb)
    refreshBoss()
    cb({ ok = true })
end)

RegisterNUICallback('boss:withdraw', function(data, cb)
    local amount = tonumber(data and data.amount) or 0
    local ok, msg = lib.callback.await('nex_bossmenu:withdraw', false, activeJob, amount)
    playSound(ok and 'success' or 'error')
    Bridge.Notify(msg or (ok and 'Done' or 'Failed'), ok and 'success' or 'error')
    refreshBoss()
    cb({ ok = ok, msg = msg })
end)

RegisterNUICallback('boss:deposit', function(data, cb)
    local amount = tonumber(data and data.amount) or 0
    local ok, msg = lib.callback.await('nex_bossmenu:deposit', false, activeJob, amount)
    playSound(ok and 'success' or 'error')
    Bridge.Notify(msg or (ok and 'Done' or 'Failed'), ok and 'success' or 'error')
    refreshBoss()
    cb({ ok = ok, msg = msg })
end)

RegisterNUICallback('boss:promote', function(data, cb)
    local identifier = data and data.identifier
    local grade = tonumber(data and data.grade)
    if not identifier or not grade then return cb({ ok = false, msg = 'Bad input' }) end
    local ok, msg = lib.callback.await('nex_bossmenu:promote', false, activeJob, identifier, grade)
    playSound(ok and 'success' or 'error')
    Bridge.Notify(msg or (ok and 'Done' or 'Failed'), ok and 'success' or 'error')
    refreshBoss()
    cb({ ok = ok, msg = msg })
end)

RegisterNUICallback('boss:fire', function(data, cb)
    local identifier = data and data.identifier
    if not identifier then return cb({ ok = false, msg = 'Bad input' }) end
    local ok, msg = lib.callback.await('nex_bossmenu:fire', false, activeJob, identifier)
    playSound(ok and 'success' or 'error')
    Bridge.Notify(msg or (ok and 'Done' or 'Failed'), ok and 'success' or 'error')
    refreshBoss()
    cb({ ok = ok, msg = msg })
end)

RegisterNUICallback('boss:hireList', function(_, cb)
    local list = lib.callback.await('nex_bossmenu:getOnlineCandidates', false, activeJob) or {}
    cb({ ok = true, players = list })
end)

RegisterNUICallback('boss:hire', function(data, cb)
    local identifier = data and data.identifier
    if not identifier then return cb({ ok = false, msg = 'Bad input' }) end
    local ok, msg = lib.callback.await('nex_bossmenu:hire', false, activeJob, identifier)
    playSound(ok and 'success' or 'error')
    Bridge.Notify(msg or (ok and 'Done' or 'Failed'), ok and 'success' or 'error')
    refreshBoss()
    cb({ ok = ok, msg = msg })
end)

-- ---------------------------------------------------------------------------
-- Admin placement UI
-- ---------------------------------------------------------------------------
local adminVisible = false

local function refreshAdmin()
    local jobs = lib.callback.await('nex_bossmenu:listJobs', false) or {}
    local locations = lib.callback.await('nex_bossmenu:listLocations', false) or {}
    local pcoords = GetEntityCoords(PlayerPedId())
    for _, l in ipairs(locations) do
        l.distance = #(pcoords - vector3(l.x, l.y, l.z))
    end
    table.sort(locations, function(a, b) return (a.distance or 0) < (b.distance or 0) end)
    send('admin:data', { jobs = jobs, locations = locations })
end

local function openAdminPanel()
    local ok = lib.callback.await('nex_bossmenu:isAdmin', false)
    if not ok then
        Bridge.Notify('You are not authorized.', 'error')
        return
    end
    adminVisible = true
    uiVisible = true
    setFocus(true, true)
    send('show', { view = 'admin', title = 'Boss Menu Admin', accent = (Config.UI and Config.UI.Accent) or '#ffffff' })
    playSound('open')
    refreshAdmin()
end

RegisterNUICallback('admin:refresh', function(_, cb)
    refreshAdmin()
    cb({ ok = true })
end)

RegisterNUICallback('admin:place', function(data, cb)
    local jobName = data and data.job
    if type(jobName) ~= 'string' or jobName == '' then
        return cb({ ok = false, msg = 'Pick a job' })
    end
    local coords = GetEntityCoords(PlayerPedId())
    TriggerServerEvent('nex_bossmenu:adminAdd', jobName, { x = coords.x, y = coords.y, z = coords.z })
    playSound('confirm')
    -- The server broadcasts the new list; refresh after a beat.
    SetTimeout(400, refreshAdmin)
    cb({ ok = true })
end)

RegisterNUICallback('admin:delete', function(data, cb)
    local id = tonumber(data and data.id)
    if not id then return cb({ ok = false, msg = 'Bad id' }) end
    TriggerServerEvent('nex_bossmenu:adminRemove', id)
    playSound('confirm')
    SetTimeout(400, refreshAdmin)
    cb({ ok = true })
end)

RegisterNUICallback('admin:waypoint', function(data, cb)
    local id = tonumber(data and data.id)
    if not id then return cb({ ok = false }) end
    -- Re-fetch list to pick coords.
    local locations = lib.callback.await('nex_bossmenu:listLocations', false) or {}
    for _, l in ipairs(locations) do
        if l.id == id then
            SetNewWaypoint(l.x, l.y)
            Bridge.Notify('Waypoint set.', 'inform')
            break
        end
    end
    cb({ ok = true })
end)

-- Register the admin command (lifted from config).
RegisterCommand(Config.AdminCommand or 'bossmenu_admin', function()
    openAdminPanel()
end, false)

AddEventHandler('onResourceStop', function(name)
    if name ~= GetCurrentResourceName() then return end
    if uiVisible then setFocus(false, false) end
end)
