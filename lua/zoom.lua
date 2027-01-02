-- name: Zoom
-- id: nexus_zoom
-- version: 1.0.0
-- author: Eaglercraft Nexus
-- description: Hold C to zoom in. You can change the key in Controls.

settings.slider("fov", { label = "Zoomed-in FOV", min = 30, max = 60, step = 1, default = 30 })

-- the player's own FOV. Kept in storage while zoomed in, so closing the game then doesn't leave it zoomed
local function stop()
  if storage.fov then
    game.setOption("fov", storage.fov)
    storage.fov = nil
    mod.save()
  end
end
stop()

keys.bind({
  id = "zoom",
  label = "Zoom",
  default = "c",
  onPress = function()
    if storage.fov or game.screen() then return end
    storage.fov = game.option("fov")
    mod.save()
    game.setOption("fov", math.floor(math.min(settings.fov, storage.fov)))
  end,
  onRelease = stop,
})

-- a menu that opens while the key is held can hide the release
on("tick", function()
  if storage.fov and game.screen() then stop() end
end)
on("unload", stop)
