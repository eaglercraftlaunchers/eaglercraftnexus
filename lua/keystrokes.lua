-- name: Keystrokes
-- id: nexus_keystrokes
-- version: 1.0.0
-- author: Eaglercraft Nexus
-- description: Shows the movement keys and mouse buttons you press.

settings.choice("side", { label = "Side of the screen", options = { "left", "right" }, default = "left" })
settings.color("pressed", { label = "Pressed color", default = "#FFFFFF" })

local TOP = 78

-- 26.3 and 26.4 give the mouse buttons the wrong names: left is "right", and right is "button3"
local NAMES = { left = "left", right = "right" }
if game.version == "26.3" or game.version == "26.4" then NAMES = { right = "left", button3 = "right" } end

local held = {}
on("mouse_click", function(e)
  local button = NAMES[e.button]
  if button then held[button] = e.action == "press" end
end)

local function key(ctx, x, y, w, label, down)
  ctx:rect(x, y, w, 18, down and settings.pressed or "#80000000")
  ctx:centeredText(label, x + w // 2, y + 5, down and "#000000" or "#FFFFFF")
end

hud.add("keystrokes", function(ctx)
  local x = settings.side == "right" and ctx.width - 62 or 4
  local typing = game.screen() ~= nil
  local function on(k) return not typing and keys.isDown(k) end
  key(ctx, x + 20, TOP, 18, "W", on("w"))
  key(ctx, x, TOP + 20, 18, "A", on("a"))
  key(ctx, x + 20, TOP + 20, 18, "S", on("s"))
  key(ctx, x + 40, TOP + 20, 18, "D", on("d"))
  key(ctx, x, TOP + 40, 28, "LMB", not typing and held.left)
  key(ctx, x + 30, TOP + 40, 28, "RMB", not typing and held.right)
  key(ctx, x, TOP + 60, 58, "SPACE", on("space"))
end)
