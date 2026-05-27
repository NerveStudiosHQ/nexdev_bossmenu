-- ============================================================================
-- nex_bossmenu — Client (markers, blips, server-job poll)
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

RegisterNetEvent('nex_bossmenu:syncLocations', function(list)
    Locations = list or {}
    rebuildBlips()
end)

AddEventHandler('onResourceStop', function(name)
    if name == GetCurrentResourceName() then clearBlips() end
end)

-- Poll the authoritative job from the server. Going to the server side means
-- a job change made by any other resource (which may not have fired
-- esx:setJob / OnJobUpdate on the client) still propagates here.
CreateThread(function()
    local lastName, lastGrade
    while true do
        local job = lib.callback.await('nex_bossmenu:getMyJob', false)
        CachedJob = job
        if Bridge and Bridge.SetJob then Bridge.SetJob(job) end

        local name  = job and job.name or nil
        local grade = job and job.grade or nil
        if name ~= lastName or grade ~= lastGrade then
            lastName, lastGrade = name, grade
            TriggerServerEvent('nex_bossmenu:requestLocations')
            rebuildBlips()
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

CreateThread(function()
    while true do
        local sleep = 1000
        local job = currentJob()
        if isPlayerBoss(job) and job.name then
            local pcoords = GetEntityCoords(PlayerPedId())
            local loc, dist = nearestEntryForJob(pcoords, job.name)
            if loc and dist < (Config.DrawDistance or 15.0) then
                sleep = 0
                drawArrowMarker(loc)
                if dist < (Config.InteractDistance or 1.6) then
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
