class_name FighterView2D
extends Node2D

var _definition: FighterDefinition
var _sprite := AnimatedSprite2D.new()
var _pose: StringName
var _height: float
var _facing: int = 1


func _init() -> void:
	_sprite.name = "FighterSprite"
	add_child(_sprite)


func configure(definition: FighterDefinition) -> void:
	_definition = definition
	_sprite.stop()
	_sprite.sprite_frames = definition.sprite_frames
	_sprite.scale = Vector2.ONE * definition.sprite_scale
	_pose = &""
	queue_redraw()


func present(fighter: FighterState, origin: Vector2) -> void:
	position = origin + Vector2(fighter.x, -fighter.height)
	var pose_changed := _pose != fighter.pose
	var redraw_needed := pose_changed or _height != fighter.height or _facing != fighter.facing
	_pose = fighter.pose
	_height = fighter.height
	_facing = fighter.facing
	_sprite.flip_h = _facing < 0
	var offset := _definition.sprite_offset
	_sprite.position = Vector2(offset.x * _facing, offset.y) * _definition.sprite_scale

	var clip := _pose if _has_animation(_pose) else &"idle"
	var has_sprite := _has_animation(clip)
	if redraw_needed or _sprite.visible != has_sprite:
		queue_redraw()
	_sprite.visible = has_sprite
	if not has_sprite:
		return

	if fighter.active_move != null and clip == _pose:
		if _sprite.animation != clip or _sprite.is_playing():
			_sprite.stop()
			_sprite.animation = clip
		var last_frame := _sprite.sprite_frames.get_frame_count(clip) - 1
		var frame := mini(floori(fighter.attack_progress * (last_frame + 1)), last_frame)
		_sprite.set_frame_and_progress(frame, 0.0)
	elif pose_changed or _sprite.animation != clip:
		_sprite.play(clip)


func _has_animation(clip: StringName) -> bool:
	var frames := _sprite.sprite_frames
	return frames != null and frames.has_animation(clip) and frames.get_frame_count(clip) > 0


func _draw() -> void:
	if _definition == null:
		return

	var shadow_size := maxf(14.0, _definition.body_width * 0.63)
	var distance_scale := 1.0 / (1.0 + maxf(0.0, _height) / 325.0)
	draw_set_transform(Vector2(0.0, _height + 4.0), 0.0, Vector2(1.0, 0.22) * distance_scale)
	draw_circle(Vector2.ZERO, shadow_size, Color(0.02, 0.01, 0.02, 0.18), true, -1.0, true)
	draw_circle(Vector2.ZERO, shadow_size * 0.8, Color(0.02, 0.01, 0.02, 0.22), true, -1.0, true)
	draw_set_transform(Vector2.ZERO)

	if _pose == &"block" or _pose == &"parry":
		var angle := 0.0 if _facing > 0 else PI
		var color := Color("#acd9ff") if _pose == &"block" else Color("#ffdf89")
		var center := Vector2(_definition.body_width * 0.36 * _facing, -_definition.body_height * 0.58)
		draw_arc(center, shadow_size, angle - 0.86, angle + 0.86, 24, color, 3.0, true)

	if not _sprite.visible:
		var body_width := _definition.body_width
		var body_height := _definition.body_height
		if _pose == &"crouch":
			body_height *= 0.68
		elif _pose == &"ko":
			draw_rect(Rect2(-body_height / 2.0, -body_width / 2.0, body_height, body_width / 2.0), _definition.primary_color)
			return
		var body_rect := Rect2(-body_width * 0.42, -body_height * 0.74, body_width * 0.84, body_height * 0.74)
		draw_rect(body_rect, _definition.primary_color)
		draw_rect(Rect2(body_rect.position, Vector2(body_rect.size.x, 6.0)), _definition.accent_color)
		draw_circle(Vector2(0.0, -body_height * 0.83), body_width * 0.27, _definition.accent_color, true, -1.0, true)
