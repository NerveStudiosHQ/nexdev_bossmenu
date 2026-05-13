local Locations = {}   -- live list pushed from server (per-player view of boss_menu_locations)
local Blips = {}
local CachedJob = nil  -- server-sourced; refreshed by the polling thread below

-- =========================================================================
-- Live job lookup
-- =========================================================================
-- The client side does NOT trust ESX.PlayerData.job. That field only stays
-- in sync if `esx:setJob` fires on the client, which some custom job
-- managers fail to do. Instead we poll the server every couple seconds
-- (boss_menu:getMyJob) which reads xPlayer.getJob() — that's ESX's
-- in-memory state and is updated synchronously by every setJob call
-- regardless of which script called it. CachedJob is the result of the
-- last successful poll.

local function currentJob()
    return CachedJob
end

-- Only players whose grade is named in Config.BossGradeNames may see/use
-- the marker. The server enforces the same check, this is purely UX so
-- regular employees aren't shown a prompt they can't act on.
local function isPlayerBoss(job)
    job = job or currentJob()
    if not job or not job.grade_name then return false end
    return Config.BossGradeNames[job.grade_name] == true
end

-- =========================================================================
-- Location sync + blips
-- =========================================================================

local function clearBlips()
    for _, blip in ipairs(Blips) do
        if DoesBlipExist(blip) then RemoveBlip(blip) end
    end
    Blips = {}
end

local function rebuildBlips()
    clearBlips()
    if not Config.Blip or Config.Blip.enabled == false then return end
    -- Blips are gated on the SAME criteria as the floor marker: you must be
    -- at a boss-named grade AND the location's job_name has to match yours.
    -- Without this filter every player on the server saw a blip on the map
    -- for every boss-menu location regardless of their job.
    local job = currentJob()
    if not isPlayerBoss(job) or not job.name then return end
    local b = Config.Blip
    for _, loc in ipairs(Locations) do
        if loc.job == job.name then
            local blip = AddBlipForCoord(loc.x, loc.y, loc.z)
            SetBlipSprite(blip, b.sprite or 408)
            SetBlipColour(blip, b.color or 5)
            SetBlipScale(blip, b.scale or 0.8)
            SetBlipAsShortRange(blip, b.shortRange ~= false)
            BeginTextCommandSetBlipName('STRING')
            AddTextComponentString(loc.label or loc.job)
            EndTextCommandSetBlipName(blip)
            Blips[#Blips + 1] = blip
        end
    end
end

RegisterNetEvent('boss_menu:syncLocations', function(list)
    Locations = list or {}
    rebuildBlips()
end)

AddEventHandler('onResourceStop', function(name)
    if name == GetCurrentResourceName() then clearBlips() end
end)

-- Single poller: asks the server for our current job every couple seconds.
-- xPlayer.getJob() server-side is updated synchronously by xPlayer.setJob()
-- regardless of which script called it, so this is the most reliable signal
-- a job change actually happened. When name OR grade_name changes, refresh
-- the location list and rebuild blips immediately.
CreateThread(function()
    local lastName, lastGrade
    while true do
        local job = lib.callback.await('boss_menu:getMyJob', false)
        CachedJob = job

        local name = job and job.name or nil
        local grade = job and job.grade_name or nil

        if name ~= lastName or grade ~= lastGrade then
            lastName, lastGrade = name, grade
            -- Pull fresh locations (we may have just gained or lost access
            -- to a job's markers) and re-filter blips against the new job.
            TriggerServerEvent('boss_menu:requestLocations')
            rebuildBlips()
        end

        Wait(2000)
    end
end)

-- =========================================================================
-- Marker draw + interaction (only renders for the player's own job)
-- =========================================================================

local function nearestEntryForJob(coords, jobName)
    local best, bestDist = nil, math.huge
    for _, loc in ipairs(Locations) do
        if loc.job == jobName then
            local d = #(coords - vector3(loc.x, loc.y, loc.z))
            if d < bestDist then best, bestDist = loc, d end
        end
    end
    return best, bestDist
end

CreateThread(function()
    while true do
        local sleep = 1000
        local job = currentJob()
        if isPlayerBoss(job) and job.name then
            local pcoords = GetEntityCoords(PlayerPedId())
            local loc, dist = nearestEntryForJob(pcoords, job.name)
            if loc and dist < Config.DrawDistance then
                sleep = 0
                local m = Config.Marker
                DrawMarker(
                    m.type,
                    loc.x, loc.y, loc.z - 0.95,
                    0, 0, 0, 0, 0, 0,
                    m.size.x, m.size.y, m.size.z,
                    m.color.r, m.color.g, m.color.b, m.color.a,
                    m.bobUpAndDown or false, false, 2,
                    m.rotate or false, nil, nil, false
                )
                if dist < Config.InteractDistance then
                    lib.showTextUI('[E] Open Boss Menu', { position = 'right-center' })
                    if IsControlJustReleased(0, 38) then
                        lib.hideTextUI()
                        OpenBossMenu(job.name, loc.label or job.label or job.name)
                    end
                else
                    lib.hideTextUI()
                end
            else
                lib.hideTextUI()
            end
        end
        Wait(sleep)
    end
end)

-- =========================================================================
-- Boss menu (ox_lib context) - all data sourced via server callbacks → DB
-- =========================================================================

function OpenBossMenu(jobName, label)
    local ok = lib.callback.await('boss_menu:openRequest', false, jobName)
    if not ok then
        lib.notify({ title = 'Boss Menu', description = 'You are not the boss of this society.', type = 'error' })
        return
    end

    local opts = Config.MenuOptions or {}
    local options = {}

    if opts.balance ~= false then
        local balance = lib.callback.await('boss_menu:getBalance', false, jobName)
        options[#options + 1] = {
            title = 'Society Balance',
            description = ('$%s'):format(balance or 0),
            icon = 'wallet',
            readOnly = true,
        }
    end

    if opts.withdraw ~= false then
        options[#options + 1] = {
            title = 'Withdraw', icon = 'money-bill-wave',
            onSelect = function() OpenAmountDialog(jobName, label, 'withdraw') end,
        }
    end
    if opts.deposit ~= false then
        options[#options + 1] = {
            title = 'Deposit', icon = 'piggy-bank',
            onSelect = function() OpenAmountDialog(jobName, label, 'deposit') end,
        }
    end
    if opts.employees ~= false then
        options[#options + 1] = {
            title = 'Manage Employees', icon = 'users',
            onSelect = function() OpenEmployees(jobName, label) end,
        }
    end
    if opts.hire ~= false then
        options[#options + 1] = {
            title = 'Hire Player', icon = 'user-plus',
            onSelect = function() OpenHire(jobName, label) end,
        }
    end

    lib.registerContext({
        id = 'boss_menu_root_' .. jobName,
        title = (label or jobName) .. ' - Boss Menu',
        options = options,
    })
    lib.showContext('boss_menu_root_' .. jobName)
end

function OpenAmountDialog(jobName, label, action)
    local input = lib.inputDialog(action == 'withdraw' and 'Withdraw' or 'Deposit', {
        { type = 'number', label = 'Amount', min = 1, required = true },
    })
    if not input or not input[1] then OpenBossMenu(jobName, label) return end

    local cb = action == 'withdraw' and 'boss_menu:withdraw' or 'boss_menu:deposit'
    local ok, msg = lib.callback.await(cb, false, jobName, input[1])
    lib.notify({ title = 'Boss Menu', description = msg or (ok and 'Done' or 'Failed'), type = ok and 'success' or 'error' })
    OpenBossMenu(jobName, label)
end

function OpenEmployees(jobName, label)
    local employees = lib.callback.await('boss_menu:getEmployees', false, jobName)
    local options = {}

    for _, emp in ipairs(employees) do
        options[#options + 1] = {
            title = emp.name,
            description = ('%s | %s'):format(emp.grade_label ~= '' and emp.grade_label or ('Grade ' .. emp.grade), emp.online and 'Online' or 'Offline'),
            icon = emp.online and 'circle-check' or 'circle',
            onSelect = function() OpenEmployeeActions(jobName, label, emp) end,
        }
    end

    options[#options + 1] = {
        title = 'Back', icon = 'arrow-left',
        onSelect = function() OpenBossMenu(jobName, label) end,
    }

    lib.registerContext({
        id = 'boss_menu_employees_' .. jobName,
        title = 'Employees',
        menu = 'boss_menu_root_' .. jobName,
        options = options,
    })
    lib.showContext('boss_menu_employees_' .. jobName)
end

function OpenEmployeeActions(jobName, label, emp)
    lib.registerContext({
        id = 'boss_menu_emp_' .. emp.identifier,
        title = emp.name,
        menu = 'boss_menu_employees_' .. jobName,
        options = {
            {
                title = 'Promote / Demote', icon = 'arrows-up-down',
                onSelect = function() OpenPromote(jobName, label, emp) end,
            },
            {
                title = 'Fire', icon = 'user-minus',
                onSelect = function()
                    local confirm = lib.alertDialog({
                        header = 'Fire ' .. emp.name .. '?',
                        content = 'They will be set to unemployed.',
                        cancel = true,
                    })
                    if confirm == 'confirm' then
                        local ok, msg = lib.callback.await('boss_menu:fire', false, jobName, emp.identifier)
                        lib.notify({ title = 'Boss Menu', description = msg, type = ok and 'success' or 'error' })
                        OpenEmployees(jobName, label)
                    end
                end,
            },
        },
    })
    lib.showContext('boss_menu_emp_' .. emp.identifier)
end

function OpenPromote(jobName, label, emp)
    local grades = lib.callback.await('boss_menu:getJobGrades', false, jobName)
    local choices = {}
    for _, g in ipairs(grades) do
        choices[#choices + 1] = { value = g.grade, label = ('%d - %s'):format(g.grade, g.label) }
    end

    local input = lib.inputDialog('Set grade for ' .. emp.name, {
        { type = 'select', label = 'New Grade', options = choices, required = true, default = emp.grade },
    })
    if not input or input[1] == nil then return end

    local ok, msg = lib.callback.await('boss_menu:promote', false, jobName, emp.identifier, input[1])
    lib.notify({ title = 'Boss Menu', description = msg, type = ok and 'success' or 'error' })
    OpenEmployees(jobName, label)
end

function OpenHire(jobName, label)
    local list = lib.callback.await('boss_menu:getOnlineCandidates', false, jobName)
    local options = {}

    for _, p in ipairs(list) do
        options[#options + 1] = {
            title = p.name,
            description = ('Currently: %s'):format(p.job),
            icon = 'user',
            onSelect = function()
                local ok, msg = lib.callback.await('boss_menu:hire', false, jobName, p.identifier)
                lib.notify({ title = 'Boss Menu', description = msg, type = ok and 'success' or 'error' })
                OpenBossMenu(jobName, label)
            end,
        }
    end

    options[#options + 1] = {
        title = 'Back', icon = 'arrow-left',
        onSelect = function() OpenBossMenu(jobName, label) end,
    }

    lib.registerContext({
        id = 'boss_menu_hire_' .. jobName,
        title = 'Hire Player',
        menu = 'boss_menu_root_' .. jobName,
        options = options,
    })
    lib.showContext('boss_menu_hire_' .. jobName)
end

-- =========================================================================
-- Admin placement tool (ox_lib menu) - admins only, jobs sourced from DB
-- =========================================================================

local function openAdminMenu()
    local locations = lib.callback.await('boss_menu:listLocations', false) or {}

    local options = {
        {
            title = 'Place at my position', icon = 'location-pin',
            onSelect = function() openPlaceMenu() end,
        },
        {
            title = ('Locations placed: %d'):format(#locations),
            description = 'Browse / remove existing markers',
            icon = 'list',
            onSelect = function() openManageMenu(locations) end,
        },
    }

    lib.registerContext({
        id = 'boss_menu_admin_root',
        title = 'Boss Menu Admin',
        options = options,
    })
    lib.showContext('boss_menu_admin_root')
end

function openPlaceMenu()
    local jobs = lib.callback.await('boss_menu:listJobs', false)
    if #jobs == 0 then
        lib.notify({ title = 'Boss Menu', description = 'No eligible jobs found in the database.', type = 'error' })
        return
    end

    local choices = {}
    for _, j in ipairs(jobs) do
        choices[#choices + 1] = { value = j.name, label = j.label }
    end

    local input = lib.inputDialog('Place Boss Menu', {
        { type = 'select', label = 'Job', options = choices, required = true },
    })
    if not input or not input[1] then return end

    local coords = GetEntityCoords(PlayerPedId())
    TriggerServerEvent('boss_menu:adminAdd', input[1], { x = coords.x, y = coords.y, z = coords.z })
end

function openManageMenu(locations)
    local pcoords = GetEntityCoords(PlayerPedId())
    table.sort(locations, function(a, b)
        return #(pcoords - vector3(a.x, a.y, a.z)) < #(pcoords - vector3(b.x, b.y, b.z))
    end)

    local options = {}
    for _, loc in ipairs(locations) do
        local d = #(pcoords - vector3(loc.x, loc.y, loc.z))
        options[#options + 1] = {
            title = ('%s (#%d)'):format(loc.label or loc.job, loc.id),
            description = ('%.1f m away  |  %.1f, %.1f, %.1f'):format(d, loc.x, loc.y, loc.z),
            icon = 'map-pin',
            onSelect = function()
                lib.registerContext({
                    id = 'boss_menu_admin_loc_' .. loc.id,
                    title = ('Location #%d'):format(loc.id),
                    menu = 'boss_menu_admin_root',
                    options = {
                        {
                            title = 'Set GPS waypoint', icon = 'compass',
                            onSelect = function()
                                SetNewWaypoint(loc.x, loc.y)
                                lib.notify({ title = 'Boss Menu', description = 'Waypoint set.', type = 'inform' })
                            end,
                        },
                        {
                            title = 'Delete', icon = 'trash',
                            onSelect = function()
                                local confirm = lib.alertDialog({
                                    header = 'Delete this location?',
                                    content = ('Job: %s\nID: %d'):format(loc.job, loc.id),
                                    cancel = true,
                                })
                                if confirm == 'confirm' then
                                    TriggerServerEvent('boss_menu:adminRemove', loc.id)
                                end
                            end,
                        },
                    },
                })
                lib.showContext('boss_menu_admin_loc_' .. loc.id)
            end,
        }
    end

    if #options == 0 then
        options[#options + 1] = { title = 'No locations placed yet', readOnly = true, icon = 'circle-info' }
    end

    options[#options + 1] = {
        title = 'Back', icon = 'arrow-left',
        onSelect = function() openAdminMenu() end,
    }

    lib.registerContext({
        id = 'boss_menu_admin_manage',
        title = 'Placed Locations',
        menu = 'boss_menu_admin_root',
        options = options,
    })
    lib.showContext('boss_menu_admin_manage')
end

RegisterCommand(Config.AdminCommand or 'bossmenu_admin', function()
    local ok = lib.callback.await('boss_menu:isAdmin', false)
    if not ok then
        lib.notify({ title = 'Boss Menu', description = 'You are not authorized.', type = 'error' })
        return
    end
    openAdminMenu()
end, false)
