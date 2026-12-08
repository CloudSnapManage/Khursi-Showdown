class_name FighterState
extends RefCounted

var definition: FighterDefinition
var x: float
var height: float
var facing: int = 1
var health: float
var meter: float
var pose: StringName = &"idle"
var active_move: MoveDefinition
var combo: int
var attack_progress: float:
	get:
		if active_move == null:
			return 0.0
		return clampf(float(attack_frame) / float(attack_length()), 0.0, 1.0)

var velocity_x: float
var velocity_y: float
var crouching: bool
var guarding: bool
var hitstun: int
var blockstun: int
var parry_frames: int
var parry_recovery: int
var move_key: StringName
var attack_frame: int
var attack_connected: bool
var attack_confirmed: bool
var buffered_move: StringName
var buffer_frames: int
var combo_frames: int
var air_hits: int
var special_cooldown_frames: int
var special_cooldown_total_frames: int
var special_pose: StringName
var special_pose_progress: float:
	get:
		if _special_pose_duration == 0:
			return 0.0
		return 1.0 - float(_special_pose_frames) / float(_special_pose_duration)
var max_height_reached: float

var _special_pose_duration: int
var _special_pose_frames: int


func _init(fighter_definition: FighterDefinition) -> void:
	definition = fighter_definition


func reset_round(spawn_x: float, spawn_facing: int) -> void:
	x = spawn_x
	height = 0.0
	facing = spawn_facing
	health = definition.max_health
	pose = &"intro"
	velocity_x = 0.0
	velocity_y = 0.0
	crouching = false
	guarding = false
	hitstun = 0
	blockstun = 0
	parry_frames = 0
	parry_recovery = 0
	combo = 0
	combo_frames = 0
	air_hits = 0
	special_cooldown_frames = 0
	special_cooldown_total_frames = 0
	max_height_reached = 0.0
	clear_special_pose()
	clear_attack()
	clear_buffer()


func grounded() -> bool:
	return height <= 0.0 and velocity_y <= 0.0


func can_act() -> bool:
	return (
		health > 0.0 and active_move == null and special_pose == &""
		and hitstun == 0 and blockstun == 0 and parry_recovery == 0
	)


func move_is_ready(move: MoveDefinition) -> bool:
	return (move != null and meter >= move.meter_cost
		and (move.cooldown_frames == 0 or special_cooldown_frames == 0))


func has_sky_throw() -> bool:
	return definition.has_sky_throw()


func play_special_pose(animation: StringName, frames: int) -> void:
	special_pose = animation
	pose = animation
	_special_pose_duration = frames
	_special_pose_frames = frames


func clear_special_pose() -> void:
	special_pose = &""
	_special_pose_duration = 0
	_special_pose_frames = 0


func advance_special_frame() -> void:
	special_cooldown_frames = maxi(0, special_cooldown_frames - 1)
	_special_pose_frames = maxi(0, _special_pose_frames - 1)
	var recovery := special_pose in [&"sky_throw_release", &"sky_throw_whiff", &"knockdown"]
	if _special_pose_frames == 0 and recovery:
		clear_special_pose()


func hurt_height() -> float:
	return definition.body_height * (0.65 if crouching else 1.0)


func strike_range(move: MoveDefinition, target: FighterState) -> float:
	if move == null:
		return 0.0
	return move.reach * definition.reach_scale + target.definition.body_width * 0.5


func strike_reaches(move: MoveDefinition, target: FighterState, distance: float) -> bool:
	if move == null or distance > strike_range(move, target):
		return false
	var band := Vector2(move.hit_bottom, move.hit_top)
	var wave := move as SoundWaveMove
	if wave != null:
		band = wave.height_band(distance, definition.reach_scale, definition.body_height)
	return height + band.x < target.height + target.hurt_height() and height + band.y > target.height


func attack_length() -> int:
	return maxi(1, active_move.startup_frames + active_move.active_frames + active_move.recovery_frames)


func clear_attack() -> void:
	active_move = null
	move_key = &""
	attack_frame = 0
	attack_connected = false
	attack_confirmed = false


func clear_buffer() -> void:
	buffered_move = &""
	buffer_frames = 0


func advance_frame() -> void:
	if active_move != null:
		attack_frame += 1
	hitstun = maxi(0, hitstun - 1)
	blockstun = maxi(0, blockstun - 1)
	parry_frames = maxi(0, parry_frames - 1)
	parry_recovery = maxi(0, parry_recovery - 1)
	buffer_frames = maxi(0, buffer_frames - 1)
	if buffer_frames == 0:
		buffered_move = &""
	combo_frames = maxi(0, combo_frames - 1)
	if combo_frames == 0:
		combo = 0
