-- Pallet: read-only mGBA signal bridge.
-- Requires mGBA 0.10+ and the local Pallet server (node server.mjs).
-- Sends the loaded ROM title, game code, and frame counter. It does not
-- change the ROM, save file, emulator input, or game memory.

local frames = 0
local connection = nil
local retryAt = 0
local lastPacketAt = 0

local function escapeJson(value)
    value = tostring(value or "")
    value = value:gsub('\\', '\\\\'):gsub('"', '\\"')
    value = value:gsub('[\r\n]', ' ')
    return value
end

local function connectServer()
    local ok, sock = pcall(function() return socket.tcp() end)
    if not ok or not sock then return false end
    local connected = sock:connect("127.0.0.1", 4174)
    if connected ~= 0 then return false end
    connection = sock
    return true
end

local function report()
    frames = frames + 1
    if frames % 30 ~= 0 then return end
    if not connection then
        if frames < retryAt then return end
        retryAt = frames + 180
        if not connectServer() then return end
    end

    local packet = string.format(
        '{"title":"%s","code":"%s","frame":%d}\n',
        escapeJson(emu:getGameTitle()), escapeJson(emu:getGameCode()), emu:currentFrame()
    )
    local ok, sent = pcall(function() return connection:send(packet) end)
    if not ok or not sent then
        pcall(function() connection:close() end)
        connection = nil
        retryAt = frames + 180
    end
end

callbacks:add("frame", report)
console:log("Pallet bridge loaded. FireRed ROM status will appear in the browser dashboard.")

