-- name: CPS Counter
-- id: nexus_cps
-- version: 1.0.0
-- author: Eaglercraft Nexus
-- description: Shows how many times you click each second, left and right.

settings.choice("side", { label = "Side of the screen", options = { "left", "right" }, default = "left" })
settings.color("textColor", { label = "Text color", default = "#FFFFFF" })

-- each Nexus mod has its own place, under the game's own FPS text, so they don't cover each other
local function line(ctx, text, y)
  local w = ctx:textWidth(text)
  local x = settings.side == "right" and ctx.width - w - 7 or 4
  ctx:rect(x, y, w + 6, 12, "#80000000")
  ctx:text(text, x + 3, y + 2, settings.textColor)
end

-- 26.3 and 26.4 give the mouse buttons the wrong names: left is "right", and right is "button3"
local NAMES = { left = "left", right = "right" }
if game.version == "26.3" or game.version == "26.4" then NAMES = { right = "left", button3 = "right" } end

local clicks = { left = {}, right = {} }

on("mouse_click", function(e)
  local list = clicks[NAMES[e.button]]
  if list and e.action == "press" and not game.screen() then list[#list + 1] = util.now() end
end)

-- clicks in the last second
local function count(button)
  local list, now = clicks[button], util.now()
  while list[1] and now - list[1] > 1000 do table.remove(list, 1) end
  return #list
end

hud.add("cps", function(ctx)
  line(ctx, count("left") .. " | " .. count("right") .. " CPS", 63)
end)
