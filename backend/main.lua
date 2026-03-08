local http = require("http")
local millennium = require("millennium")

local CACHE_TTL = 24 * 60 * 60 -- 24 hours in seconds

local function resolve_cache_path()
    local candidates = {
        millennium.get_install_path() .. "/plugins/protondb-library",
        millennium.steam_path() .. "/../millennium/plugins/protondb-library",
    }
    for _, dir in ipairs(candidates) do
        local f = io.open(dir .. "/plugin.json", "r")
        if f then
            f:close()
            return dir .. "/cache.tsv"
        end
    end
    return millennium.get_install_path() .. "/protondb-cache.tsv"
end

local CACHE_FILE = resolve_cache_path()
local cache = {} -- { [appId] = { tier = "gold", ts = 1234567890 } }

local function load_cache()
    local f = io.open(CACHE_FILE, "r")
    if not f then return end
    for line in f:lines() do
        local appId, tier, ts = line:match("^(%d+)\t([%a]+)\t(%d+)$")
        if appId and tier and ts then
            cache[appId] = { tier = tier, ts = tonumber(ts) }
        end
    end
    f:close()
end

local function save_cache()
    local f = io.open(CACHE_FILE, "w")
    if not f then return end
    local now = os.time()
    for appId, entry in pairs(cache) do
        if now - entry.ts < CACHE_TTL then
            f:write(appId .. "\t" .. entry.tier .. "\t" .. tostring(entry.ts) .. "\n")
        end
    end
    f:close()
end

-- Accepts comma-separated appIds, returns JSON { "appId": "tier", ... }
function get_proton_tiers_batch(appIds)
    local ids = {}
    for id in tostring(appIds):gmatch("(%d+)") do
        table.insert(ids, id)
    end

    local now = os.time()
    local parts = {}
    local dirty = false

    for _, id in ipairs(ids) do
        local cached = cache[id]
        if cached and now - cached.ts < CACHE_TTL then
            table.insert(parts, '"' .. id .. '":"' .. cached.tier .. '"')
        else
            local response = http.get("https://www.protondb.com/api/v1/reports/summaries/" .. id .. ".json")
            if response and response.status == 200 then
                local tier = response.body:match('"tier"%s*:%s*"([%a]+)"')
                if tier then
                    cache[id] = { tier = tier, ts = now }
                    dirty = true
                    table.insert(parts, '"' .. id .. '":"' .. tier .. '"')
                end
            end
        end
    end

    if dirty then save_cache() end

    return '{' .. table.concat(parts, ',') .. '}'
end

return {
    on_load = function()
        load_cache()
        millennium.ready()
    end
}
