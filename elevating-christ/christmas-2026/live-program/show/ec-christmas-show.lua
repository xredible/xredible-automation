--[[
Elevating CHRIST - Christmas 2026 live programme: projector cue player for OBS.

Setup (once):
  1. Keep this file next to the "media" folder (unzip the whole folder anywhere).
  2. OBS > Tools > Scripts > "+" > pick this file.
  3. Click "1. Build EC PROJECTOR scene".
  4. Click "2. Put EC PROJECTOR behind every scene" (so its music reaches the hall and the stream).
  5. Right-click the scene "EC PROJECTOR" > Fullscreen Projector (Scene) > the projector screen.
During the programme:
  Page Down = next cue, Page Up = previous cue, Home = standby slide, End = black, Insert = replay cue.
  Delete = alarm clock sound, F9 = phone alarm sound (play over the current picture).
  (A presentation clicker sends Page Down / Page Up, so it works too. Change keys in Settings > Hotkeys.)
]]

local obs = obslua

local PROJ = "EC PROJECTOR"

-- every cue: id, file in media/, label
local CUES = {
  {"STANDBY", "STANDBY.png", "Standby slide (logo + Luke 2:11)"},
  {"BLACK",   "BLACK.png",   "Black screen"},
  {"P1", "P1.mp4", "Pooja 1 - Sad dramatic (60s)"},
  {"P2", "P2.mp4", "Pooja 2 - Heavenly: angel entry (30s)"},
  {"P3", "P3.mp4", "Pooja 3 - Heavenly angelic (8s)"},
  {"P4", "P4.mp4", "Pooja 4 - Stone breaking SFX"},
  {"P4b","P4b.mp4","Pooja 4 - Stone breaking SFX (take 2)"},
  {"P5", "P5.mp4", "Pooja 5 - Peaceful hopeful (8s)"},
  {"P6", "P6.mp4", "Pooja 6 - Battle preparation (10s)"},
  {"P7", "P7.mp4", "Pooja 7 - Trumpet + victory (15s)"},
  {"P8", "P8.mp4", "Pooja 8 - Narsingha (9s)"},
  {"P8b","P8b.mp4","Pooja 8 - Narsingha (take 2)"},
  {"S1", "S1.mp4", "Skit 2 - 1 Fear / dar (50s)"},
  {"S2", "S2.mp4", "Skit 2 - 2 Grief / dukh (45s)"},
  {"S3", "S3.mp4", "Skit 2 - 3 Hatred / nafrat (35s)"},
  {"S4", "S4.mp4", "Skit 2 - 4 Greed + Pride (55s)"},
  {"S5", "S5.mp4", "Skit 2 - 5 Verses, soft under narrator (80s)"},
  {"S6", "S6.mp4", "Skit 2 - 6 Transformation (60s)"},
  {"S7", "S7.mp4", "Skit 2 - 7 Victory finale (60s)"},
  {"K1", "K1.mp4", "Sisters' song - Charwahe Naache Jhoom Ke (karaoke, 5:10)"},
  {"K2", "K2.mp4", "Kids song (Genesis) - God Gave Me Jesus (1:54)"},
  {"K3", "K3.mp4", "Kids performance (Chhaya) (8:00)"},
  {"K4", "K4.mp4", "Youth performance (Mamta didi) (8:38)"},
}

-- sound effects: play on top of whatever is showing, never change the picture
local SFX = {
  {"ALARM", "ALARM-clock.m4a", "Alarm clock ringing (8s)", "OBS_KEY_DELETE"},
  {"PHONE", "ALARM-phone.m4a", "Phone alarm beeping (8s)", "OBS_KEY_F9"},
}

-- order that Page Down walks through (the "b" takes are only reached with "Jump to cue")
local SEQ = {"STANDBY","P1","P2","P3","P4","P5","P6","P7","P8","STANDBY",
             "S1","S2","S3","S4","S5","S6","S7","STANDBY",
             "K1","STANDBY","K2","STANDBY",
             "K3","STANDBY","K4","STANDBY"}

local pos = 1
local my_settings = nil
local hotkeys = {}

local function src_name(id) return "EC cue " .. id end
local function sfx_name(id) return "EC sfx " .. id end
local function is_sfx(name) return name:sub(1, 7) == "EC sfx " end

local function label_of(id)
  for _, c in ipairs(CUES) do if c[1] == id then return c[3] end end
  return id
end

local function canvas()
  local ovi = obs.obs_video_info()
  obs.obs_get_video_info(ovi)
  return ovi.base_width, ovi.base_height
end

local function fit(item)
  local w, h = canvas()
  local v = obs.vec2()
  v.x = w; v.y = h
  obs.obs_sceneitem_set_bounds_type(item, obs.OBS_BOUNDS_SCALE_INNER)
  obs.obs_sceneitem_set_bounds(item, v)
  local p = obs.vec2()
  p.x = 0; p.y = 0
  obs.obs_sceneitem_set_pos(item, p)
end

local function proj_scene()
  local s = obs.obs_get_source_by_name(PROJ)
  if s == nil then return nil end
  local scene = obs.obs_scene_from_source(s)
  obs.obs_source_release(s)
  return scene
end

local function build()
  local folder = script_path() .. "media/"
  local src = obs.obs_get_source_by_name(PROJ)
  local scene
  if src == nil then
    scene = obs.obs_scene_create(PROJ)
    obs.obs_scene_release(scene)        -- the frontend keeps its own reference
    scene = proj_scene()
  else
    scene = obs.obs_scene_from_source(src)
    obs.obs_source_release(src)
    local items = obs.obs_scene_enum_items(scene)
    if items ~= nil then
      for _, it in ipairs(items) do obs.obs_sceneitem_remove(it) end
      obs.sceneitem_list_release(items)
    end
  end
  if scene == nil then obs.script_log(obs.LOG_WARNING, "Could not create " .. PROJ) return end

  for _, c in ipairs(CUES) do
    local id, file = c[1], c[2]
    local path = folder .. file
    local is_img = file:sub(-4) == ".png"
    local settings = obs.obs_data_create()
    if is_img then
      obs.obs_data_set_string(settings, "file", path)
    else
      obs.obs_data_set_bool(settings, "is_local_file", true)
      obs.obs_data_set_string(settings, "local_file", path)
      obs.obs_data_set_bool(settings, "looping", false)
      obs.obs_data_set_bool(settings, "restart_on_activate", true)
      obs.obs_data_set_bool(settings, "close_when_inactive", false)
      obs.obs_data_set_bool(settings, "clear_on_media_end", false)   -- hold the last picture when the music ends
    end
    local s = obs.obs_get_source_by_name(src_name(id))
    if s ~= nil then
      obs.obs_source_update(s, settings)
    else
      s = obs.obs_source_create(is_img and "image_source" or "ffmpeg_source", src_name(id), settings, nil)
    end
    if not is_img then
      obs.obs_source_set_monitoring_type(s, obs.OBS_MONITORING_TYPE_MONITOR_AND_OUTPUT)
    end
    local item = obs.obs_scene_add(scene, s)
    fit(item)
    obs.obs_sceneitem_set_visible(item, id == "STANDBY")
    obs.obs_source_release(s)
    obs.obs_data_release(settings)
  end
  for _, x in ipairs(SFX) do
    local settings = obs.obs_data_create()
    obs.obs_data_set_bool(settings, "is_local_file", true)
    obs.obs_data_set_string(settings, "local_file", folder .. x[2])
    obs.obs_data_set_bool(settings, "looping", false)
    obs.obs_data_set_bool(settings, "restart_on_activate", true)
    obs.obs_data_set_bool(settings, "close_when_inactive", false)
    local s = obs.obs_get_source_by_name(sfx_name(x[1]))
    if s ~= nil then obs.obs_source_update(s, settings)
    else s = obs.obs_source_create("ffmpeg_source", sfx_name(x[1]), settings, nil) end
    obs.obs_source_set_monitoring_type(s, obs.OBS_MONITORING_TYPE_MONITOR_AND_OUTPUT)
    local item = obs.obs_scene_add(scene, s)
    obs.obs_sceneitem_set_visible(item, false)
    obs.obs_source_release(s)
    obs.obs_data_release(settings)
  end
  pos = 1
  obs.script_log(obs.LOG_INFO, "Built " .. PROJ .. " with " .. #CUES .. " cues from " .. folder)
  return true
end

local function add_behind_all()
  local proj = obs.obs_get_source_by_name(PROJ)
  if proj == nil then obs.script_log(obs.LOG_WARNING, "Build the projector scene first") return true end
  local scenes = obs.obs_frontend_get_scenes()
  local n = 0
  if scenes ~= nil then
    for _, ss in ipairs(scenes) do
      if obs.obs_source_get_name(ss) ~= PROJ then
        local sc = obs.obs_scene_from_source(ss)
        if obs.obs_scene_find_source(sc, PROJ) == nil then
          local item = obs.obs_scene_add(sc, proj)
          fit(item)
          obs.obs_sceneitem_set_order(item, obs.OBS_ORDER_MOVE_BOTTOM)
          n = n + 1
        end
      end
    end
    obs.source_list_release(scenes)
  end
  obs.obs_source_release(proj)
  obs.script_log(obs.LOG_INFO, "Placed " .. PROJ .. " at the back of " .. n .. " scene(s)")
  return true
end

local function show(id)
  local scene = proj_scene()
  if scene == nil then obs.script_log(obs.LOG_WARNING, "Build the projector scene first") return end
  local target = src_name(id)
  local items = obs.obs_scene_enum_items(scene)
  if items == nil then return end
  for _, it in ipairs(items) do
    local s = obs.obs_sceneitem_get_source(it)
    local n = obs.obs_source_get_name(s)
    if n ~= target and not is_sfx(n) then obs.obs_sceneitem_set_visible(it, false) end
  end
  for _, it in ipairs(items) do
    local s = obs.obs_sceneitem_get_source(it)
    if obs.obs_source_get_name(s) == target then
      obs.obs_sceneitem_set_visible(it, true)
      if obs.obs_source_get_id(s) == "ffmpeg_source" then obs.obs_source_media_restart(s) end
    end
  end
  obs.sceneitem_list_release(items)
  obs.script_log(obs.LOG_INFO, "CUE > " .. id .. "  " .. label_of(id))
end

local sfx_off = {}

local function fire(id)
  local scene = proj_scene()
  if scene == nil then obs.script_log(obs.LOG_WARNING, "Build the projector scene first") return end
  local target = sfx_name(id)
  local items = obs.obs_scene_enum_items(scene)
  if items == nil then return end
  for _, it in ipairs(items) do
    local s = obs.obs_sceneitem_get_source(it)
    if obs.obs_source_get_name(s) == target then
      obs.obs_sceneitem_set_visible(it, false)
      obs.obs_sceneitem_set_visible(it, true)
      obs.obs_source_media_restart(s)
    end
  end
  obs.sceneitem_list_release(items)
  obs.script_log(obs.LOG_INFO, "SFX > " .. id)
  -- hide it again after it has finished, so it is ready for the next press
  if sfx_off[id] then obs.timer_remove(sfx_off[id]) end
  sfx_off[id] = function()
    obs.remove_current_callback()
    sfx_off[id] = nil
    local sc = proj_scene()
    if sc == nil then return end
    local its = obs.obs_scene_enum_items(sc)
    if its == nil then return end
    for _, it in ipairs(its) do
      if obs.obs_source_get_name(obs.obs_sceneitem_get_source(it)) == target then obs.obs_sceneitem_set_visible(it, false) end
    end
    obs.sceneitem_list_release(its)
  end
  obs.timer_add(sfx_off[id], 9500)
end

local function go_pos(p)
  if p < 1 then p = 1 end
  if p > #SEQ then p = #SEQ end
  pos = p
  show(SEQ[pos])
end

local function next_cue()  go_pos(pos + 1) end
local function prev_cue()  go_pos(pos - 1) end
local function replay()    show(SEQ[pos]) end

local function jump(id)
  for i, v in ipairs(SEQ) do
    if v == id then pos = i; break end
  end
  show(id)
end

-- OBS script interface ------------------------------------------------------

function script_description()
  return "<b>Elevating CHRIST - Christmas 2026 projector cues</b><br>" ..
    "1) Build the scene, 2) put it behind every scene, 3) right-click EC PROJECTOR &gt; Fullscreen Projector.<br>" ..
    "PgDn next, PgUp previous, Home standby, End black, Insert replay, Delete alarm clock, F9 phone alarm."
end

function script_properties()
  local p = obs.obs_properties_create()
  obs.obs_properties_add_button(p, "b_build", "1. Build EC PROJECTOR scene", function() build() return true end)
  obs.obs_properties_add_button(p, "b_behind", "2. Put EC PROJECTOR behind every scene", function() add_behind_all() return true end)
  obs.obs_properties_add_button(p, "b_next", "NEXT cue  (Page Down)", function() next_cue() return true end)
  obs.obs_properties_add_button(p, "b_prev", "Previous cue  (Page Up)", function() prev_cue() return true end)
  obs.obs_properties_add_button(p, "b_standby", "Standby slide  (Home)", function() jump("STANDBY") return true end)
  obs.obs_properties_add_button(p, "b_alarm", "ALARM clock sound  (Delete)", function() fire("ALARM") return true end)
  obs.obs_properties_add_button(p, "b_phone", "Phone alarm sound  (F9)", function() fire("PHONE") return true end)
  local l = obs.obs_properties_add_list(p, "goto", "Jump to cue", obs.OBS_COMBO_TYPE_LIST, obs.OBS_COMBO_FORMAT_STRING)
  for _, c in ipairs(CUES) do obs.obs_property_list_add_string(l, c[1] .. "  " .. c[3], c[1]) end
  obs.obs_properties_add_button(p, "b_goto", "Play the cue chosen above", function()
    if my_settings ~= nil then jump(obs.obs_data_get_string(my_settings, "goto")) end
    return true
  end)
  return p
end

function script_update(settings) my_settings = settings end

local HK = {
  {"next",    "EC Show: Next cue",      "OBS_KEY_PAGEDOWN", next_cue},
  {"prev",    "EC Show: Previous cue",  "OBS_KEY_PAGEUP",   prev_cue},
  {"standby", "EC Show: Standby slide", "OBS_KEY_HOME",     function() jump("STANDBY") end},
  {"black",   "EC Show: Black screen",  "OBS_KEY_END",      function() show("BLACK") end},
  {"replay",  "EC Show: Replay cue",    "OBS_KEY_INSERT",   replay},
  {"alarm",   "EC Show: Alarm clock sound", "OBS_KEY_DELETE", function() fire("ALARM") end},
  {"phone",   "EC Show: Phone alarm sound", "OBS_KEY_F9",     function() fire("PHONE") end},
}

function script_load(settings)
  my_settings = settings
  for _, h in ipairs(HK) do
    local fn = h[4]
    hotkeys[h[1]] = obs.obs_hotkey_register_frontend("ec_show_" .. h[1], h[2], function(pressed) if pressed then fn() end end)
    local a = obs.obs_data_get_array(settings, "ec_show_" .. h[1])
    if a == nil then a = obs.obs_data_array_create() end
    if obs.obs_data_array_count(a) == 0 then
      local k = obs.obs_data_create_from_json('{"key":"' .. h[3] .. '"}')
      obs.obs_data_array_push_back(a, k)
      obs.obs_data_release(k)
    end
    obs.obs_hotkey_load(hotkeys[h[1]], a)
    obs.obs_data_array_release(a)
  end
end

function script_save(settings)
  for _, h in ipairs(HK) do
    local a = obs.obs_hotkey_save(hotkeys[h[1]])
    obs.obs_data_set_array(settings, "ec_show_" .. h[1], a)
    obs.obs_data_array_release(a)
  end
end
