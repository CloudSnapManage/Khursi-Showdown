class_name CombatCpu
extends RefCounted

const THINK_MIN := [15, 7, 3]
const THINK_MAX := [23, 12, 6]
const GUARD_CHANCE := [0.17, 0.49, 0.77]
const ATTACK_CHANCE := [0.53, 0.74, 0.89]

var _difficulty: int = 1
var _random := RandomNumberGenerator.new()
var _think_frames: int
var _direction: int


func setup(difficulty: int, seed_value: int = -1) -> void:
	_difficulty = clampi(difficulty, 0, 2)
	if seed_value < 0:
		_random.randomize()
	else:
		_random.seed = seed_value
	_think_frames = 0
	_direction = 0


func choose_input(match_state: CombatMatch, actor_index: int = 1) -> Dictionary:
	if match_state.phase != &"fighting" or actor_index < 0 or actor_index > 1:
		_think_frames = 0
		return _controls(0)
	if _think_frames > 0:
		_think_frames -= 1
		return {&"direction": _direction}
	_think_frames = _random.randi_range(THINK_MIN[_difficulty], THINK_MAX[_difficulty]) - 1
	var fighter := match_state.fighters[actor_index]
	var opponent := match_state.fighters[1 - actor_index]
	var toward := 1 if opponent.x > fighter.x else -1
	var distance := absf(opponent.x - fighter.x)
	var punch := match_state.move_for(fighter, &"punch" if fighter.grounded() else &"air_punch")
	var kick := match_state.move_for(fighter, &"kick" if fighter.grounded() else &"air_kick")
	var punch_range := fighter.strike_range(punch, opponent)
	var kick_range := fighter.strike_range(kick, opponent)

	if not fighter.can_act():
		var can_chain := fighter.attack_confirmed and fighter.move_key in [&"punch", &"forward_punch", &"crouch_punch"]
		if _difficulty > 0 and can_chain and distance <= kick_range:
			return _controls(0, &"kick" if fighter.combo >= 2 else &"punch")
		return _controls(_direction)
	if opponent.special_pose in [&"carried", &"airborne_thrown", &"knockdown"]:
		return _controls(0)

	var opposing_move := opponent.active_move
	var until_contact := _frames_until_threat(fighter, opponent, distance)
	if fighter.grounded() and until_contact <= 8 and _random.randf() < GUARD_CHANCE[_difficulty]:
		_think_frames = maxi(2, opposing_move.startup_frames + opposing_move.active_frames - opponent.attack_frame)
		if opposing_move.unblockable:
			return _controls(-toward, &"jump")
		if _difficulty == 2 and until_contact <= 2 and _random.randf() < 0.4:
			return _controls(0, &"parry")
		return _controls(-toward)

	var can_use_super: bool
	if fighter.has_sky_throw():
		can_use_super = (match_state.can_start_sky_throw(fighter)
			and match_state.sky_throw_reaches(fighter, opponent))
	else:
		var super_move := match_state.move_for(fighter, &"super")
		can_use_super = (fighter.move_is_ready(super_move)
			and fighter.strike_reaches(super_move, opponent, distance))
	if can_use_super and _random.randf() < ATTACK_CHANCE[_difficulty]:
		return _controls(0, &"super")
	var grab := match_state.move_for(fighter, &"grab")
	if (
		fighter.grounded() and opponent.grounded() and opponent.guarding
		and fighter.strike_reaches(grab, opponent, distance)
		and _random.randf() < ATTACK_CHANCE[_difficulty]
	):
		return _controls(0, &"grab")
	if _random.randf() < ATTACK_CHANCE[_difficulty]:
		if fighter.strike_reaches(punch, opponent, distance) and (distance > kick_range or _random.randf() < 0.66):
			return _controls(0, &"punch")
		if fighter.strike_reaches(kick, opponent, distance):
			if fighter.grounded() and _difficulty > 0 and _random.randf() < 0.2:
				return _controls(toward, &"kick")
			return _controls(0, &"kick")
	if fighter.grounded() and not opponent.grounded() and distance <= maxf(kick_range, punch_range) * 1.5:
		return _controls(toward, &"jump" if _difficulty > 0 else &"")
	if distance <= punch_range and _random.randf() < 0.38:
		return _controls(0)
	return _controls(toward)


func _controls(direction: int, button: StringName = &"") -> Dictionary:
	_direction = direction
	var input := {&"direction": direction}
	if button != &"":
		input[button] = true
	return input


func _frames_until_threat(fighter: FighterState, opponent: FighterState, distance: float) -> float:
	var move := opponent.active_move
	if move == null or opponent.attack_connected or (fighter.x - opponent.x) * opponent.facing < 0.0:
		return INF
	if (opponent.attack_frame >= move.startup_frames + move.active_frames
		or not opponent.strike_reaches(move, fighter, distance)):
		return INF
	var wave := move as SoundWaveMove
	if wave != null:
		var radius := fighter.definition.body_width * 0.5
		var reach_scale := opponent.definition.reach_scale
		if distance + radius < wave.front_at(opponent.attack_frame - 1, reach_scale):
			return INF
		return wave.arrival_frame(distance - radius, reach_scale) - opponent.attack_frame
	return move.startup_frames - opponent.attack_frame
