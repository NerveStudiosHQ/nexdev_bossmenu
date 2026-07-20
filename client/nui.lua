-- ============================================================================
-- nexdev_bossmenu — NUI bridge (boss panel + admin placement panel)
-- ============================================================================

local uiVisible = false
local activeJob, activeLabel

local function setFocus(visible, cursor)
    SetNuiFocus(visible == true, cursor == true)
end

local function send(action, data)
    SendNUIMessage({ action = action, data = data or {} })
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
end

local function refreshBoss()
    if not activeJob then return end

    local ok = lib.callback.await('nexdev_bossmenu:openRequest', false, activeJob)
    if not ok then
        Bridge.Notify(L('notify.not_boss'), 'error')
        closeUI()
        return
    end

    local balance   = lib.callback.await('nexdev_bossmenu:getBalance', false, activeJob) or 0
    local employees = lib.callback.await('nexdev_bossmenu:getEmployees', false, activeJob) or {}
    local grades    = lib.callback.await('nexdev_bossmenu:getJobGrades', false, activeJob) or {}

    send('boss:data', {
        balance   = balance,
        employees = employees,
        grades    = grades,
        options   = Config.MenuOptions or {},
        maxTx     = Config.MaxTransaction or 250000,
    })
end

function OpenBossMenu(jobName, label, icon)
    if uiVisible then closeUI() end

    local ok = lib.callback.await('nexdev_bossmenu:openRequest', false, jobName)
    if not ok then
        Bridge.Notify(L('notify.not_boss'), 'error')
        return false
    end

    activeJob, activeLabel = jobName, label or jobName
    uiVisible = true
    setFocus(true, true)
    send('show', {
        view   = 'boss',
        title  = activeLabel,
        job    = jobName,
        icon   = (type(icon) == 'string' and icon ~= '') and icon or nil,
        accent = (Config.UI and Config.UI.Accent) or '#ffffff',
        locale = L('ui'),
    })
    refreshBoss()
    return true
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
    local ok, msg = lib.callback.await('nexdev_bossmenu:withdraw', false, activeJob, amount)
    Bridge.Notify(msg or (ok and L('notify.done') or L('notify.failed')), ok and 'success' or 'error')
    refreshBoss()
    cb({ ok = ok, msg = msg })
end)

RegisterNUICallback('boss:deposit', function(data, cb)
    local amount = tonumber(data and data.amount) or 0
    local ok, msg = lib.callback.await('nexdev_bossmenu:deposit', false, activeJob, amount)
    Bridge.Notify(msg or (ok and L('notify.done') or L('notify.failed')), ok and 'success' or 'error')
    refreshBoss()
    cb({ ok = ok, msg = msg })
end)

RegisterNUICallback('boss:promote', function(data, cb)
    local identifier = data and data.identifier
    local grade = tonumber(data and data.grade)
    if not identifier or not grade then return cb({ ok = false, msg = L('error.bad_input') }) end
    local ok, msg = lib.callback.await('nexdev_bossmenu:promote', false, activeJob, identifier, grade)
    Bridge.Notify(msg or (ok and L('notify.done') or L('notify.failed')), ok and 'success' or 'error')
    refreshBoss()
    cb({ ok = ok, msg = msg })
end)

RegisterNUICallback('boss:fire', function(data, cb)
    local identifier = data and data.identifier
    if not identifier then return cb({ ok = false, msg = L('error.bad_input') }) end
    local ok, msg = lib.callback.await('nexdev_bossmenu:fire', false, activeJob, identifier)
    Bridge.Notify(msg or (ok and L('notify.done') or L('notify.failed')), ok and 'success' or 'error')
    refreshBoss()
    cb({ ok = ok, msg = msg })
end)

RegisterNUICallback('boss:hireList', function(_, cb)
    local list = lib.callback.await('nexdev_bossmenu:getOnlineCandidates', false, activeJob) or {}
    cb({ ok = true, players = list })
end)

RegisterNUICallback('boss:hire', function(data, cb)
    local identifier = data and data.identifier
    if not identifier then return cb({ ok = false, msg = L('error.bad_input') }) end
    local ok, msg = lib.callback.await('nexdev_bossmenu:hire', false, activeJob, identifier)
    Bridge.Notify(msg or (ok and L('notify.done') or L('notify.failed')), ok and 'success' or 'error')
    refreshBoss()
    cb({ ok = ok, msg = msg })
end)

-- ---------------------------------------------------------------------------
-- Admin placement UI
-- ---------------------------------------------------------------------------
local adminVisible = false

local function refreshAdmin()
    local jobs = lib.callback.await('nexdev_bossmenu:listJobs', false) or {}
    local locations = lib.callback.await('nexdev_bossmenu:listLocations', false) or {}
    local pcoords = GetEntityCoords(PlayerPedId())
    for _, l in ipairs(locations) do
        l.distance = #(pcoords - vector3(l.x, l.y, l.z))
    end
    table.sort(locations, function(a, b) return (a.distance or 0) < (b.distance or 0) end)
    send('admin:data', { jobs = jobs, locations = locations })
end

local function openAdminPanel()
    local ok = lib.callback.await('nexdev_bossmenu:isAdmin', false)
    if not ok then
        Bridge.Notify(L('notify.not_authorized'), 'error')
        return
    end
    adminVisible = true
    uiVisible = true
    setFocus(true, true)
    send('show', {
        view   = 'admin',
        title  = L('ui.admin.title'),
        accent = (Config.UI and Config.UI.Accent) or '#ffffff',
        locale = L('ui'),
    })
    refreshAdmin()
end

RegisterNUICallback('admin:refresh', function(_, cb)
    refreshAdmin()
    cb({ ok = true })
end)

RegisterNUICallback('admin:place', function(data, cb)
    local jobName = data and data.job
    if type(jobName) ~= 'string' or jobName == '' then
        return cb({ ok = false, msg = L('error.pick_job') })
    end
    local coords = GetEntityCoords(PlayerPedId())
    local opts = {
        label = data and data.label,
        icon  = data and data.icon,
    }
    TriggerServerEvent('nexdev_bossmenu:adminAdd', jobName, { x = coords.x, y = coords.y, z = coords.z }, opts)
    -- The server broadcasts the new list; refresh after a beat.
    SetTimeout(400, refreshAdmin)
    cb({ ok = true })
end)

RegisterNUICallback('admin:update', function(data, cb)
    local id = tonumber(data and data.id)
    if not id then return cb({ ok = false, msg = L('error.bad_id') }) end

    local patch = {}
    if data.job   ~= nil then patch.job   = data.job   end
    if data.label ~= nil then patch.label = data.label end
    if data.icon  ~= nil then patch.icon  = data.icon  end
    if data.useMyCoords == true then
        local c = GetEntityCoords(PlayerPedId())
        patch.coords = { x = c.x, y = c.y, z = c.z }
    elseif type(data.coords) == 'table' then
        patch.coords = data.coords
    end

    TriggerServerEvent('nexdev_bossmenu:adminUpdate', id, patch)
    SetTimeout(400, refreshAdmin)
    cb({ ok = true })
end)

RegisterNUICallback('admin:delete', function(data, cb)
    local id = tonumber(data and data.id)
    if not id then return cb({ ok = false, msg = L('error.bad_id') }) end
    TriggerServerEvent('nexdev_bossmenu:adminRemove', id)
    SetTimeout(400, refreshAdmin)
    cb({ ok = true })
end)

RegisterNUICallback('admin:teleport', function(data, cb)
    local id = tonumber(data and data.id)
    if not id then return cb({ ok = false }) end
    -- Re-verify admin server-side at action time.
    local isAdmin = lib.callback.await('nexdev_bossmenu:isAdmin', false)
    if not isAdmin then
        Bridge.Notify(L('notify.not_authorized'), 'error')
        return cb({ ok = false })
    end
    local locations = lib.callback.await('nexdev_bossmenu:listLocations', false) or {}
    for _, l in ipairs(locations) do
        if l.id == id then
            local ped = PlayerPedId()
            -- Nudge Z slightly up so we don't spawn inside the ground.
            SetEntityCoords(ped, l.x + 0.0, l.y + 0.0, l.z + 0.2, false, false, false, false)
            SetEntityHeading(ped, 0.0)
            Bridge.Notify(L('notify.teleported', id), 'success')
            break
        end
    end
    cb({ ok = true })
end)

RegisterNUICallback('openUrl', function(data, cb)
    local url = data and data.url
    if type(url) ~= 'string' or url == '' then return cb({ ok = false }) end
    if not (url:match('^https?://') or url:match('^/')) then return cb({ ok = false }) end
    -- invokeNative('openUrl:silent') is unreliable across FiveM builds and
    -- gets eaten by the Steam overlay; clipboard + notify always works.
    if lib and lib.setClipboard then
        lib.setClipboard(url)
        Bridge.Notify(L('notify.copied', url), 'inform')
    else
        Bridge.Notify(L('notify.visit', url), 'inform')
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
