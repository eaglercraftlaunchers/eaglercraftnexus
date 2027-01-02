-- name: FPS Counter
-- id: nexus_fps
-- version: 1.0.0
-- author: Eaglercraft Nexus
-- description: Shows your frames per second.

settings.choice("side", { label = "Side of the screen", options = { "left", "right" }, default = "left" })
settings.color("textColor", { label = "Text color", default = "#FFFFFF" })

-- each Nexus mod has its own place, under the game's own FPS text, so they don't cover each other
local function line(ctx, text, y)
  local w = ctx:textWidth(text)
  local x = settings.side == "right" and ctx.width - w - 7 or 4
  ctx:rect(x, y, w + 6, 12, "#80000000")
  ctx:text(text, x + 3, y + 2, settings.textColor)
end

hud.add("fps", function(ctx)
  line(ctx, game.fps() .. " FPS", 13)
end)
