class_name FighterView3D
extends Node3D

const TICK_SECONDS := 1.0 / 60.0
const LANDING_FRAMES := 14

@export_range(55.0, 90.0, 1.0) var facing_angle_degrees := 68.0
@export var shared_animations: AnimationLibrary = preload("res://presentation/animations/fighter_animations.tres")

class ClipBinding:
	var player: AnimationPlayer
	var key: StringName


var _definition: FighterDefinition
var _mount: Node3D
var _model: Node3D
var _clips: Dictionary[StringName, ClipBinding] = {}
var _current_clip: ClipBinding
var _landing_frames: int
var _followup_cross: bool
var _sparks: CPUParticles3D
var _spark_material: StandardMaterial3D
var _critique_wave: CritiqueWave3D
var _shout_origin: Marker3D


func configure(definition: FighterDefinition, alternate_side: bool = false) -> void:
	_definition = definition
	_shout_origin = null
	if _critique_wave != null:
		_critique_wave.hide()
	_clips.clear()
	_current_clip = null
	_landing_frames = 0
	_followup_cross = false
	if _mount == null:
		_mount = Node3D.new()
		_mount.name = "ModelMount"
		add_child(_mount)
	if is_instance_valid(_model):
		_mount.remove_child(_model)
		_model.queue_free()
		_model = null
	if is_instance_valid(_sparks):
		_sparks.emitting = false
		_sparks.visible = false
	if definition.model_scene == null:
		push_warning("No 3D model set for " + definition.display_name)
		return
	var instance := definition.model_scene.instantiate()
	_model = instance as Node3D
	if _model == null:
		instance.free()
		push_warning("The model for " + definition.display_name + " needs a Node3D root.")
		return
	_mount.add_child(_model)
	_model.position += definition.model_offset
	_model.scale *= definition.model_scale
	if alternate_side and _model.has_method(&"use_alternate_palette"):
		_model.call(&"use_alternate_palette")
	if definition.moves.get(&"super") is SoundWaveMove:
		_shout_origin = _model.find_child("ShoutOrigin", true, false) as Marker3D
		if _critique_wave == null:
			_critique_wave = CritiqueWave3D.new()
			add_child(_critique_wave)
	for child in _model.find_children("*", "AnimationPlayer", true, false):
		_bind_clips(child as AnimationPlayer)
	if _needs_shared_player():
		var player := AnimationPlayer.new()
		player.name = "SharedFighterAnimations"
		_model.add_child(player)
		player.add_animation_library(&"", shared_animations)
		_bind_clips(player)


func present(fighter: FighterState, origin: Vector3, units_to_metres: float) -> void:
	position = origin + Vector3(fighter.x, fighter.height, 0.0) * units_to_metres
	if _mount == null:
		return
	_mount.rotation_degrees.y = fighter.facing * facing_angle_degrees
	var pose := _pose_name(fighter)
	var clip := _clips.get(pose) as ClipBinding
	if clip == null and pose != fighter.pose:
		clip = _clips.get(fighter.pose) as ClipBinding
	if clip == null:
		clip = _clips.get(_throw_fallback(pose)) as ClipBinding
	var scrub_pose := clip != null and (fighter.active_move != null or fighter.special_pose != &"")
	if clip == null:
		clip = _clips.get(&"idle") as ClipBinding
	if clip == null:
		return
	if _current_clip != clip:
		if _current_clip != null and _current_clip.player != clip.player:
			_current_clip.player.stop(true)
		var blend := 0.0 if scrub_pose else 0.06
		clip.player.play(clip.key, blend)
		_current_clip = clip
	if scrub_pose:
		var animation := clip.player.get_animation(clip.key)
		var progress := fighter.special_pose_progress if fighter.special_pose != &"" else fighter.attack_progress
		clip.player.seek(animation.length * progress, true, true)
	else:
		# Let the knees compress and straighten during the interruptible landing.
		var speed := 3.4 if clip.key == &"library_Jump_Land" else 1.0
		clip.player.advance(TICK_SECONDS * speed)

	if _critique_wave != null:
		var mouth := Vector3(fighter.facing * 0.24, fighter.definition.body_height * units_to_metres, 0.12)
		if _shout_origin != null:
			mouth = to_local(_shout_origin.global_position)
		_critique_wave.present(fighter, mouth, units_to_metres)


func play_feedback(cue: StringName, facing: int) -> void:
	var color: Color
	match cue:
		&"hit": color = Color("#ffc46b")
		&"block", &"guard": color = Color("#7dddfc")
		&"parry": color = Color("#ffeabb")
		&"super", &"sky_throw_launch": color = _definition.accent_color if _definition != null else Color.GOLD
		_: return
	if _sparks == null:
		_create_sparks()
	_spark_material.albedo_color = color
	if cue == &"sky_throw_launch":
		_sparks.position = Vector3(facing * 0.35, 1.73, 0.16)
		_sparks.direction = Vector3(facing * 0.28, 1.0, 0.2).normalized()
	else:
		_sparks.position = Vector3(facing * 0.26, 1.04, 0.16)
		_sparks.direction = Vector3(facing * 0.44, 0.36, 1.0).normalized()
	_sparks.visible = true
	_sparks.restart()
	_sparks.emitting = true


func _pose_name(fighter: FighterState) -> StringName:
	if fighter.active_move == null:
		if fighter.pose == &"jump" and not fighter.grounded():
			_landing_frames = LANDING_FRAMES
			if fighter.velocity_y > fighter.definition.jump_speed * 0.35:
				return &"library_Jump_Start"
			return &"jump"
		if _landing_frames > 0 and fighter.grounded() and fighter.pose in [&"idle", &"walk", &"jump"]:
			_landing_frames -= 1
			return &"library_Jump_Land"
		_landing_frames = 0
		return fighter.pose
	_landing_frames = 0
	if fighter.move_key == &"super" and _definition != null and _clips.has(_definition.super_animation):
		return _definition.super_animation
	if fighter.pose == &"punch" and fighter.move_key in [&"air_punch", &"crouch_punch", &"forward_punch"]:
		return fighter.move_key
	if fighter.pose == &"punch" and fighter.move_key == &"punch":
		# Lock the jab or cross at startup so the hit cannot change the active clip.
		if fighter.attack_frame <= 1:
			_followup_cross = fighter.combo % 2 == 1
		if _followup_cross:
			return &"forward_punch"
	if fighter.pose == &"kick" and fighter.move_key == &"air_kick":
		return fighter.move_key
	return fighter.pose


func _throw_fallback(pose: StringName) -> StringName:
	match pose:
		&"sky_throw_lift", &"sky_throw_release", &"sky_throw_whiff": return &"grab"
		&"carried", &"airborne_thrown": return &"hurt"
		&"knockdown", &"sky_throw_ko": return &"ko"
	return &""


func _bind_clips(player: AnimationPlayer) -> void:
	player.callback_mode_process = AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
	player.stop()
	for key in player.get_animation_list():
		var short_name := StringName(key.get_file())
		if short_name == &"RESET" or _clips.has(short_name):
			continue
		var binding := ClipBinding.new()
		binding.player = player
		binding.key = StringName(key)
		_clips[short_name] = binding


func _needs_shared_player() -> bool:
	if shared_animations == null or not shared_animations.has_animation(&"idle"):
		return false
	var missing := false
	for key in shared_animations.get_animation_list():
		if key != &"RESET" and not _clips.has(key):
			missing = true
			break
	if not missing:
		return false
	var idle := shared_animations.get_animation(&"idle")
	for index in idle.get_track_count():
		var path := idle.track_get_path(index).get_concatenated_names()
		if not _model.has_node(NodePath(path)):
			return false
	return true


func _create_sparks() -> void:
	_spark_material = StandardMaterial3D.new()
	_spark_material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	var shard := BoxMesh.new()
	shard.size = Vector3(0.035, 0.082, 0.035)
	shard.material = _spark_material
	_sparks = CPUParticles3D.new()
	_sparks.name = "StrikeSparks"
	_sparks.mesh = shard
	_sparks.emitting = false
	_sparks.amount = 11
	_sparks.lifetime = 0.23
	_sparks.one_shot = true
	_sparks.explosiveness = 1.0
	_sparks.initial_velocity_min = 1.5
	_sparks.initial_velocity_max = 3.4
	_sparks.spread = 73.0
	_sparks.gravity = Vector3(0.0, -5.0, 0.0)
	_sparks.scale_amount_min = 0.48
	_sparks.scale_amount_max = 1.18
	_sparks.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(_sparks)
