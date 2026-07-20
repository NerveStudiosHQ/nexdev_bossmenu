-- ============================================================================
-- nexdev_bossmenu — Client (markers, blips, server-job poll)
-- ============================================================================
-- Renders markers + blips for each location the player's job matches and
-- delegates UI work to nui.lua.
-- ============================================================================

Locations = Locations or {}
local Blips = {}
local CachedJob

local function currentJob()
    return CachedJob
end

local function isPlayerBoss(job)
    job = job or currentJob()
    if not job or not job.name then return false end
    if job.isboss then return true end
    if job.grade_name and (Config.BossGradeNames or {})[job.grade_name] == true then
        return true
    end
    return false
end

-- ---------------------------------------------------------------------------
-- Location sync + blips
-- ---------------------------------------------------------------------------
local function clearBlips()
    for _, b in ipairs(Blips) do if DoesBlipExist(b) then RemoveBlip(b) end end
    Blips = {}
end

local function rebuildBlips()
    clearBlips()
    if not Config.Blip or Config.Blip.enabled == false then return end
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

RegisterNetEvent('nexdev_bossmenu:syncLocations', function(list)
    Locations = list or {}
    rebuildBlips()
    if rebuildTargets then rebuildTargets() end
end)

AddEventHandler('onResourceStop', function(name)
    if name == GetCurrentResourceName() then
        clearBlips()
        if clearTargets then clearTargets() end
    end
end)

-- Poll the authoritative job from the server. Going to the server side means
-- a job change made by any other resource (which may not have fired
-- esx:setJob / OnJobUpdate on the client) still propagates here.
CreateThread(function()
    local lastName, lastGrade
    while true do
        local job = lib.callback.await('nexdev_bossmenu:getMyJob', false)
        CachedJob = job
        if Bridge and Bridge.SetJob then Bridge.SetJob(job) end

        local name  = job and job.name or nil
        local grade = job and job.grade or nil
        if name ~= lastName or grade ~= lastGrade then
            lastName, lastGrade = name, grade
            TriggerServerEvent('nexdev_bossmenu:requestLocations')
            rebuildBlips()
            if rebuildTargets then rebuildTargets() end
        end

        Wait(Config.JobPollMs or 2000)
    end
end)

-- ---------------------------------------------------------------------------
-- Marker + interaction
-- ---------------------------------------------------------------------------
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

local function drawArrowMarker(loc)
    local m = Config.Marker
    local zOff = tonumber(m.zOffset) or 1.0
    local x, y, z = loc.x, loc.y, loc.z + zOff

    -- Outer pass: larger black silhouette (the "outline").
    local os_ = m.outlineSize  or vector3(0.42, 0.42, 0.42)
    local oc  = m.outlineColor or { r = 0, g = 0, b = 0, a = 255 }
    DrawMarker(
        m.type or 2,
        x, y, z,
        0, 0, 0, 0, 0, 0,
        os_.x, os_.y, os_.z,
        oc.r, oc.g, oc.b, oc.a,
        m.bobUpAndDown or false, false, 2,
        m.rotate or false, nil, nil, false
    )

    -- Inner pass: smaller white fill, very slightly above the outline so
    -- there's no z-fighting on the top face of the chevron.
    local fs = m.fillSize  or vector3(0.30, 0.30, 0.30)
    local fc = m.fillColor or { r = 255, g = 255, b = 255, a = 255 }
    DrawMarker(
        m.type or 2,
        x, y, z + 0.002,
        0, 0, 0, 0, 0, 0,
        fs.x, fs.y, fs.z,
        fc.r, fc.g, fc.b, fc.a,
        m.bobUpAndDown or false, false, 2,
        m.rotate or false, nil, nil, false
    )
end

-- ---------------------------------------------------------------------------
-- Interaction mode (textui vs target)
-- ---------------------------------------------------------------------------
local function pickTargetBackend()
    if GetResourceState('ox_target') == 'started' then return 'ox' end
    if GetResourceState('qb-target') == 'started' then return 'qb' end
    return nil
end

local function resolvedMode()
    local m = (Config.Interaction and Config.Interaction.mode) or 'textui'
    if m == 'target' and not pickTargetBackend() then
        -- Soft fall back to textui so a misconfigured server still works.
        return 'textui'
    end
    return m
end

-- Marker draw loop is shared by both modes; only the prompt logic differs.
local function markerLoop(useTextUI)
    local textCfg = (Config.Interaction and Config.Interaction.textui) or {}
    local label   = textCfg.label   or L('interact.textui_label')
    local pos     = textCfg.position or 'right-center'
    local keyCode = tonumber(textCfg.keyCode) or 38

    while true do
        local sleep = 1000
        local job = currentJob()
        if isPlayerBoss(job) and job.name then
            local pcoords = GetEntityCoords(PlayerPedId())
            local loc, dist = nearestEntryForJob(pcoords, job.name)
            if loc and dist < (Config.DrawDistance or 15.0) then
                sleep = 0
                drawArrowMarker(loc)
                if useTextUI then
                    if dist < (Config.InteractDistance or 1.6) then
                        lib.showTextUI(label, { position = pos })
                        if IsControlJustReleased(0, keyCode) then
                            lib.hideTextUI()
                            OpenBossMenu(job.name, loc.label or job.label or job.name, loc.icon)
                        end
                    else
                        lib.hideTextUI()
                    end
                end
            else
                if useTextUI then lib.hideTextUI() end
            end
        else
            if useTextUI then lib.hideTextUI() end
        end
        Wait(sleep)
    end
end

-- ---------------------------------------------------------------------------
-- Target mode (ox_target / qb-target)
-- ---------------------------------------------------------------------------
local TargetZones = {} -- list of unique zone names we registered

function clearTargets()
    local backend = pickTargetBackend()
    if not backend then TargetZones = {}; return end
    for _, name in ipairs(TargetZones) do
        if backend == 'ox' then
            pcall(function() exports.ox_target:removeZone(name) end)
        else
            pcall(function() exports['qb-target']:RemoveZone(name) end)
        end
    end
    TargetZones = {}
end

local function zoneName(loc) return ('nexdev_bossmenu:%d'):format(loc.id) end

function rebuildTargets()
    if resolvedMode() ~= 'target' then
        clearTargets()
        return
    end

    clearTargets()

    local backend = pickTargetBackend()
    if not backend then return end

    local t = (Config.Interaction and Config.Interaction.target) or {}
    local icon     = t.icon     or 'fas fa-briefcase'
    local label    = t.label    or L('interact.target_label')
    local distance = tonumber(t.distance) or 2.0
    local radius   = tonumber(t.radius)   or 1.0

    for _, loc in ipairs(Locations) do
        local jobName  = loc.job
        local jobLabel = loc.label or jobName
        local jobIcon  = loc.icon
        local name     = zoneName(loc)

        -- We register a zone per location for every player regardless of
        -- whether they currently match the job; canInteract gates the
        -- option on each eye-target check. This means a player who gets
        -- promoted into the job mid-session immediately gets the option
        -- without us having to re-register zones on every job change.
        if backend == 'ox' then
            local ok = pcall(function()
                exports.ox_target:addSphereZone({
                    coords  = vec3(loc.x, loc.y, loc.z),
                    radius  = radius,
                    name    = name,
                    debug   = false,
                    options = {
                        {
                            icon        = icon,
                            label       = label,
                            distance    = distance,
                            onSelect    = function()
                                OpenBossMenu(jobName, jobLabel, jobIcon)
                            end,
                            canInteract = function()
                                local j = currentJob()
                                return j and j.name == jobName and isPlayerBoss(j)
                            end,
                        },
                    },
                })
            end)
            if ok then TargetZones[#TargetZones + 1] = name end
        else
            local ok = pcall(function()
                exports['qb-target']:AddBoxZone(
                    name,
                    vector3(loc.x, loc.y, loc.z),
                    radius * 2.0, radius * 2.0,
                    {
                        name    = name,
                        heading = 0.0,
                        minZ    = loc.z - 1.0,
                        maxZ    = loc.z + 1.0,
                    },
                    {
                        options = {
                            {
                                icon  = icon,
                                label = label,
                                action = function()
                                    OpenBossMenu(jobName, jobLabel, jobIcon)
                                end,
                                canInteract = function()
                                    local j = currentJob()
                                    return j and j.name == jobName and isPlayerBoss(j)
                                end,
                            },
                        },
                        distance = distance,
                    }
                )
            end)
            if ok then TargetZones[#TargetZones + 1] = name end
        end
    end
end

-- ---------------------------------------------------------------------------
-- Export: let other resources open the boss menu directly.
-- jobName defaults to the player's current job; label/icon fall back to the
-- nearest matching location entry. Access is still validated server-side by
-- the openRequest callback, so this can't be used to bypass boss checks.
-- ---------------------------------------------------------------------------
exports('openBossMenu', function(jobName, label, icon)
    local job = currentJob()
    jobName = jobName or (job and job.name)
    if not jobName then return false end

    if not label and job and job.name == jobName then
        label = job.label
    end
    if not label or not icon then
        for _, loc in ipairs(Locations) do
            if loc.job == jobName then
                label = label or loc.label
                icon  = icon  or loc.icon
                break
            end
        end
    end

    return OpenBossMenu(jobName, label or jobName, icon) == true
end)

-- Kick the right loop on boot. Mode is decided once at start; if a server
-- swaps modes at runtime they need to restart the resource (consistent with
-- how target zones / textui state are managed elsewhere).
CreateThread(function()
    -- Wait a tick so Config and target resources have finished loading.
    Wait(500)
    if resolvedMode() == 'target' then
        markerLoop(false)
    else
        markerLoop(true)
    end
end)
