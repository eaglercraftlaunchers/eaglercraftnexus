-- name: Coordinates
-- id: nexus_coords
-- version: 1.0.0
-- author: Eaglercraft Nexus
-- description: Shows where you are, which way you face and the biome.

settings.choice("side", { label = "Side of the screen", options = { "left", "right" }, default = "left" })
settings.color("textColor", { label = "Text color", default = "#FFFFFF" })
settings.toggle("biome", { label = "Show the biome", default = true })

-- each Nexus mod has its own place, under the game's own FPS text, so they don't cover each other
local function line(ctx, text, y)
  local w = ctx:textWidth(text)
  local x = settings.side == "right" and ctx.width - w - 7 or 4
  ctx:rect(x, y, w + 6, 12, "#80000000")
  ctx:text(text, x + 3, y + 2, settings.textColor)
end

local function nice(id)
  local s = tostring(id):gsub("^.*:", ""):gsub("_", " ")
  return s:sub(1, 1):upper() .. s:sub(2)
end

hud.add("coords", function(ctx)
  if not player.exists() then return end
  local x, y, z = player.pos()
  line(ctx, string.format("XYZ %d %d %d", math.floor(x), math.floor(y), math.floor(z)), 26)
  line(ctx, "Facing " .. player.facing(), 38)
  if settings.biome then line(ctx, nice(player.biome() or "unknown"), 50) end
end)
