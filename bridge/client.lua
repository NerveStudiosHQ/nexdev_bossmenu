-- ============================================================================
-- nexdev_bossmenu — Client Bridge
-- ============================================================================
-- The client bridge is intentionally thin: it doesn't trust local player data
-- to decide who's a boss because some custom job managers fail to fire
-- esx:setJob / OnJobUpdate. Job state on the client is treated as a hint;
-- the authoritative answer always comes from the server via the bossmenu
-- callback.
-- ============================================================================

Bridge = Bridge or {}

local localJob   -- { name, label, grade, grade_name, isboss }
local listeners = {}

local function emit()
    for _, cb in ipairs(listeners) do pcall(cb, localJob) end
end

function Bridge.GetJob()
    return localJob
end

function Bridge.OnJobUpdate(cb)
    if type(cb) ~= 'function' then return end
    listeners[#listeners + 1] = cb
    if localJob then pcall(cb, localJob) end
end

local function set(job)
    if not job then
        if localJob == nil then return end
        localJob = nil
        emit()
        return
    end
    if localJob
       and localJob.name == job.name
       and localJob.grade == job.grade
       and localJob.grade_name == job.grade_name
       and localJob.isboss == job.isboss then
        return
    end
    localJob = job
    emit()
end

Bridge.SetJob = set

local function fromESX(j)
    if not j then return nil end
    return {
        name       = j.name,
        label      = j.label or j.name,
        grade      = tonumber(j.grade) or 0,
        grade_name = j.grade_name or '',
        isboss     = false,
    }
end

local function fromQB(j)
    if not j then return nil end
    return {
        name       = j.name,
        label      = j.label or j.name,
        grade      = (j.grade and (j.grade.level or j.grade)) or 0,
        grade_name = (j.grade and j.grade.name) or '',
        isboss     = j.isboss == true,
    }
end

CreateThread(function()
    Wait(500)

    if GetResourceState('es_extended') == 'started' then
        local ok, ESX = pcall(function() return exports['es_extended']:getSharedObject() end)
        if ok and ESX then
            local pd = ESX.GetPlayerData()
            if pd and pd.job then set(fromESX(pd.job)) end
        end
        RegisterNetEvent('esx:playerLoaded', function(_, xPlayer)
            if xPlayer and xPlayer.job then set(fromESX(xPlayer.job)) end
        end)
        RegisterNetEvent('esx:setJob', function(job) if job then set(fromESX(job)) end end)
    end

    if GetResourceState('qb-core') == 'started' then
        local ok, QB = pcall(function() return exports['qb-core']:GetCoreObject() end)
        if ok and QB then
            local pd = QB.Functions.GetPlayerData()
            if pd and pd.job then set(fromQB(pd.job)) end
        end
        RegisterNetEvent('QBCore:Client:OnPlayerLoaded', function()
            local ok2, QB2 = pcall(function() return exports['qb-core']:GetCoreObject() end)
            if ok2 and QB2 then
                local pd = QB2.Functions.GetPlayerData()
                if pd and pd.job then set(fromQB(pd.job)) end
            end
        end)
        RegisterNetEvent('QBCore:Client:OnJobUpdate', function(job)
            if job then set(fromQB(job)) end
        end)
    end

    if GetResourceState('qbx_core') == 'started' then
        local ok, pd = pcall(function() return exports.qbx_core:GetPlayerData() end)
        if ok and pd and pd.job then set(fromQB(pd.job)) end
        RegisterNetEvent('QBCore:Client:OnPlayerLoaded', function()
            local ok2, pd2 = pcall(function() return exports.qbx_core:GetPlayerData() end)
            if ok2 and pd2 and pd2.job then set(fromQB(pd2.job)) end
        end)
        RegisterNetEvent('qbx_core:client:onSetJob', function(job)
            if job then set(fromQB(job)) end
        end)
        RegisterNetEvent('QBCore:Client:OnJobUpdate', function(job)
            if job then set(fromQB(job)) end
        end)
    end
end)

function Bridge.Notify(message, kind, title)
    lib.notify({
        title       = title or L('notify.title'),
        description = message,
        type        = kind or 'inform',
        position    = 'top-right',
    })
end
