class_name FighterPreview3D
extends SubViewportContainer

const LIBRARY_PREFIX := "library_"

var _viewport := SubViewport.new()
var _turntable := Node3D.new()
var _camera := Camera3D.new()
var _definition: FighterDefinition
var _model: Node3D
var _player: AnimationPlayer
var _pelvis: Node3D
var _preview_clip: StringName
var _facing := 1
var _time := 0.0


func _ready() -> void:
	mouse_filter = MOUSE_FILTER_IGNORE
	stretch = true
	_viewport.transparent_bg = true
	_viewport.own_world_3d = true
	_viewport.render_target_update_mode = SubViewport.UPDATE_WHEN_VISIBLE
	_viewport.msaa_3d = Viewport.MSAA_2X
	add_child(_viewport)
	_viewport.add_child(_turntable)

	var profile := Environment.new()
	profile.background_mode = Environment.BG_CLEAR_COLOR
	profile.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	profile.ambient_light_color = Color("#cad9ff")
	profile.ambient_light_energy = 0.48
	var environment := WorldEnvironment.new()
	environment.environment = profile
	_viewport.add_child(environment)

	var key := DirectionalLight3D.new()
	key.rotation_degrees = Vector3(-35, -35, 0)
	key.light_color = Color("#fff1d2")
	key.light_energy = 1.25
	_viewport.add_child(key)
	var rim := DirectionalLight3D.new()
	rim.rotation_degrees = Vector3(-25, 140, 0)
	rim.light_color = Color("#8ebdff")
	rim.light_energy = 0.72
	_viewport.add_child(rim)

	_camera.projection = Camera3D.PROJECTION_ORTHOGONAL
	_camera.current = true
	_viewport.add_child(_camera)


func show_fighter(fighter: FighterDefinition, facing: int) -> bool:
	if _definition == fighter:
		return _model != null
	_definition = fighter
	_facing = facing
	_player = null
	_pelvis = null
	_preview_clip = &""
	if _model != null:
		_turntable.remove_child(_model)
		_model.queue_free()
		_model = null
	if fighter.model_scene == null:
		return false
	var model := fighter.model_scene.instantiate()
	if not model is Node3D:
		model.free()
		return false
	_model = model as Node3D
	_turntable.add_child(_model)
	_model.scale *= fighter.model_scale
	_model.position += fighter.model_offset
	_turntable.rotation.y = _facing * 0.45
	_player = _model.find_child("AnimationPlayer", true, false) as AnimationPlayer
	_pelvis = _model.get_node_or_null(^"Pelvis") as Node3D
	if _player != null:
		_player.animation_finished.connect(_on_preview_finished)
		if _player.has_animation(&"idle"):
			_player.play(&"idle")
	_frame_model()
	return true


func available_library_clips() -> PackedStringArray:
	var clips := PackedStringArray()
	if _player != null:
		for key in _player.get_animation_list():
			if key.begins_with(LIBRARY_PREFIX):
				clips.append(key.trim_prefix(LIBRARY_PREFIX))
	return clips


func play_library_clip(clip: StringName) -> void:
	if _player == null or (clip == &"" and _preview_clip == &""):
		return
	var key := &"idle" if clip == &"" else StringName(LIBRARY_PREFIX + String(clip))
	if not _player.has_animation(key):
		return
	_preview_clip = clip
	_player.play(key)
	_player.seek(0.0, true)
	_frame_model()


func _on_preview_finished(key: StringName) -> void:
	if _preview_clip != &"" and key == StringName(LIBRARY_PREFIX + String(_preview_clip)):
		_player.play(key)


func _frame_model() -> void:
	var scale_factor := _definition.model_scale
	var full_body := _preview_clip != &""
	var focus := _definition.model_offset + Vector3.UP * (0.92 if full_body else 1.14) * scale_factor
	# The source's root-motion variants travel several metres on a single play.
	if _pelvis != null and _preview_clip.ends_with("_RM"):
		focus.x = _pelvis.global_position.x
		focus.z = _pelvis.global_position.z
	_camera.position = focus + Vector3(0, 0.22, 3.5)
	_camera.look_at(focus)
	_camera.size = (2.18 if full_body else 1.36) * scale_factor


func _process(delta: float) -> void:
	if _model == null or not is_visible_in_tree():
		return
	_time += delta
	_turntable.rotation.y = _facing * 0.45 + sin(_time * 1.7) * 0.12
	if _preview_clip.ends_with("_RM"):
		_frame_model()
