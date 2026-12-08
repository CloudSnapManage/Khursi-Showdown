class_name FightCamera3D
extends Camera3D

const VIEW_PITCH := 6.0
const BODY_MARGIN := 2.1
const MIN_HALF_HEIGHT := 2.48
const STANDING_HEADROOM := 2.02
const IMPACT_SHAKE_SECONDS := 0.34

var _floor_height := 0.0
var _focus := Vector3.ZERO
var _distance: float = 0.0
var _shake_time: float


func _ready() -> void:
	projection = PROJECTION_PERSPECTIVE
	keep_aspect = KEEP_HEIGHT
	fov = 38.0
	near = 0.08
	far = 160.0
	show_overview()


func show_overview(floor_height: float = 0.0) -> void:
	_floor_height = floor_height
	_focus = Vector3(0.0, floor_height + 2.55, 0.0)
	_distance = 15.4
	_shake_time = 0.0
	_place_camera()


func frame_fight(
	left_position: Vector3, right_position: Vector3, delta: float, immediate: bool = false,
	thrown_slot: int = -1
) -> void:
	var view_size := get_viewport().get_visible_rect().size
	var aspect := maxf(0.1, view_size.x / maxf(1.0, view_size.y))
	var center_x := (left_position.x + right_position.x) * 0.5
	if thrown_slot >= 0:
		var thrown_x := left_position.x if thrown_slot == 0 else right_position.x
		center_x = lerpf(center_x, thrown_x, 0.7)
	var half_spread := maxf(absf(right_position.x - center_x), absf(left_position.x - center_x))
	var highest_head := maxf(left_position.y, right_position.y) + STANDING_HEADROOM
	var half_height := maxf(MIN_HALF_HEIGHT, (half_spread + BODY_MARGIN) / aspect)
	# Keep foot and HUD clearance by widening the crop if a jump needs both.
	half_height = maxf(half_height, (highest_head - _floor_height) / 1.37)
	if thrown_slot >= 0:
		half_height *= 1.14
	var distance := half_height / tan(deg_to_rad(fov * 0.5))
	var center_y := maxf(_floor_height + half_height * 0.65, highest_head - half_height * 0.55)
	var focus := Vector3(center_x, center_y, 0.0)
	if immediate:
		_focus = focus
		_distance = distance
	else:
		_focus.x = lerpf(_focus.x, focus.x, 1.0 - exp(-8.0 * delta))
		var lift_rate := 15.0 if focus.y > _focus.y else 6.0
		_focus.y = lerpf(_focus.y, focus.y, 1.0 - exp(-lift_rate * delta))
		var zoom_rate := 14.0 if distance > _distance else 4.0
		_distance = lerpf(_distance, distance, 1.0 - exp(-zoom_rate * delta))
	_place_camera()
	_shake_time = maxf(0.0, _shake_time - delta)


func shake_impact() -> void:
	_shake_time = IMPACT_SHAKE_SECONDS


func _place_camera() -> void:
	var tilt := deg_to_rad(VIEW_PITCH)
	var aim := _focus
	if _shake_time > 0.0:
		var elapsed := IMPACT_SHAKE_SECONDS - _shake_time
		var strength := pow(_shake_time / IMPACT_SHAKE_SECONDS, 2.0)
		aim += Vector3(sin(elapsed * 103.0) * 0.13, cos(elapsed * 91.0) * 0.11, 0.0) * strength
	global_position = aim + Vector3(0.0, sin(tilt), cos(tilt)) * _distance
	look_at(aim, Vector3.UP)
