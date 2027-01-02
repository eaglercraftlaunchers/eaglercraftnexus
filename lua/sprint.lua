-- name: Toggle Sprint
-- id: nexus_sprint
-- version: 1.0.0
-- author: Eaglercraft Nexus
-- description: Press R to keep sprinting without holding a key. You can change the key in Controls.

settings.choice("side", { label = "Side of the screen", options = { "left", "right" }, default = "left" })

local sprinting = false
local lastX, lastZ

keys.bind({
  id = "sprint",
  label = "Toggle sprint",
  default = "r",
  onPress = function()
    if not game.screen() then sprinting = not sprinting end
  end,
})

-- only while walking forward, like the game's own sprint
on("tick", function()
  if not player.exists() then lastX = nil return end
  local x, _, z = player.pos()
  if sprinting and lastX and not player.isSprinting() and not player.isSneaking() then
    local yaw = math.rad(player.yaw())
    if (z - lastZ) * math.cos(yaw) - (x - lastX) * math.sin(yaw) > 0.05 then player.setSprinting(true) end
  end
  lastX, lastZ = x, z
end)

hud.add("sprint", function(ctx)
  if not sprinting then return end
  local w = ctx:textWidth("Sprint on")
  local x = settings.side == "right" and ctx.width - w - 7 or 4
  ctx:rect(x, 159, w + 6, 12, "#80000000")
  ctx:text("Sprint on", x + 3, 161, "#55FF55")
end)
