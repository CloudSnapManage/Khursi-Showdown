class_name FighterPreview3D
extends SubViewportContainer

var _viewport := SubViewport.new()
var _turntable := Node3D.new()
var _camera := Camera3D.new()
var _definition: FighterDefinition
var _model: Node3D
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
	var player := _model.find_child("AnimationPlayer", true, false) as AnimationPlayer
	if player != null and player.has_animation(&"idle"):
		player.play(&"idle")

	var model_height := fighter.model_scale
	var focus := Vector3(0, 1.14 * model_height, 0) + fighter.model_offset
	_camera.position = focus + Vector3(0, 0.22, 3.5)
	_camera.look_at(focus)
	_camera.size = 1.36 * model_height
	return true


func _process(delta: float) -> void:
	if _model == null or not is_visible_in_tree():
		return
	_time += delta
	_turntable.rotation.y = _facing * 0.45 + sin(_time * 1.7) * 0.12
