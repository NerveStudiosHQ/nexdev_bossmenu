-- ════════════════════════════════════════════════════════════════════════════
--   NEX.dev Boss Menu — Localization (shared)
-- ════════════════════════════════════════════════════════════════════════════
--   Loads locales/<Config.Locale>.json and exposes a global L(key, ...) used
--   throughout the resource on both the client and the server. English (en)
--   is always loaded as the fallback so any key missing from a translation
--   still resolves to readable text.
--
--   Add a language by dropping a new locales/<code>.json next to en.json and
--   pointing Config.Locale at its code.
-- ════════════════════════════════════════════════════════════════════════════

local Locale_Active   = {}
local Locale_Fallback = {}

local function LoadLocale(code)
    if not code or code == "" then return nil end
    local raw = LoadResourceFile(GetCurrentResourceName(), ("locales/%s.json"):format(code))
    if not raw then return nil end
    local ok, decoded = pcall(json.decode, raw)
    if not ok or type(decoded) ~= "table" then return nil end
    return decoded
end

Locale_Fallback = LoadLocale("en") or {}

local requested = (Config and Config.Locale) or "en"
Locale_Active   = LoadLocale(requested)
if not Locale_Active then
    if requested ~= "en" then
        print(("^1[nexdev_bossmenu]^7 Locale '%s' not found in locales/ — falling back to 'en'."):format(tostring(requested)))
    end
    Locale_Active = Locale_Fallback
end

-- Resolve a dot-separated key ("notify.not_boss") against a decoded table.
local function Lookup(tbl, key)
    local node = tbl
    for part in string.gmatch(key, "[^.]+") do
        if type(node) ~= "table" then return nil end
        node = node[part]
    end
    return node
end

-- Global translation accessor.
--   L("notify.not_boss")        → "You are not the boss of this society."
--   L("notify.withdrew", 500)   → "Withdrew $500"   (string.format on extra args)
--   L("ui")                     → { common = { ... }, boss = { ... }, ... }   (raw value passthrough)
-- Missing keys fall back to English, then to the key string itself so nothing
-- ever renders as nil.
function L(key, ...)
    local val = Lookup(Locale_Active, key)
    if val == nil then val = Lookup(Locale_Fallback, key) end
    if val == nil then return key end
    if type(val) == "string" and select("#", ...) > 0 then
        local ok, formatted = pcall(string.format, val, ...)
        if ok then return formatted end
    end
    return val
end
