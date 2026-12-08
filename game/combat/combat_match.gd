class_name CombatMatch
extends RefCounted

signal combat_event(cue: StringName, actor: int, target: int)

const TICKS_PER_SECOND := 60
const TICK_SECONDS := 1.0 / TICKS_PER_SECOND
const PARRY_WINDOW := 3
const PARRY_RECOVERY := 18
const INPUT_BUFFER := 8
const COMBO_WINDOW := 72
const MAX_AIR_HITS := 3

const SKY_THROW_LIFT_FRAMES := 27
const SKY_THROW_RELEASE_FRAMES := 15
const SKY_THROW_WHIFF_FRAMES := 19
const SKY_THROW_KNOCKDOWN_FRAMES := 32
const SKY_THROW_COOLDOWN_FRAMES := 6 * TICKS_PER_SECOND
const SKY_THROW_WHIFF_COOLDOWN_FRAMES := 48
const SKY_THROW_REACH := 72.0
const SKY_THROW_GRAB_HEIGHT := 46.0
const SKY_THROW_ANCHOR_FORWARD := 35.0
const SKY_THROW_ANCHOR_OVERHEAD := 16.0
const SKY_THROW_RISE := 370.0
const SKY_THROW_DRIFT_SPEED := 142.0
const SKY_THROW_MIN_GRAVITY := 1000.0
const SKY_THROW_DAMAGE_PER_UNIT := 0.41

class Strike:
	var move: MoveDefinition
	var outcome: StringName
	var damage: float


var fighters: Array[FighterState] = []
var round_number: int
var round_wins: Array[int] = [0, 0]
var timer_frames: int
var phase: StringName = &"finished"
var round_winner: int = -1
var winner: int = -1
var rules: MatchRules
var sky_throw_target: int:
	get:
		if _sky_throw_actor < 0:
			return -1
		var target := 1 - _sky_throw_actor
		return target if fighters[target].special_pose == &"airborne_thrown" else -1

var _moves: Dictionary
var _phase_frames: int
var _sky_throw_actor: int = -1
var _sky_throw_start: Vector2


func setup(
	left: FighterDefinition, right: FighterDefinition, match_rules: MatchRules, moves: Dictionary
) -> void:
	rules = match_rules
	_moves = moves
	fighters = [FighterState.new(left), FighterState.new(right)]
	round_number = 0
	round_wins = [0, 0]
	winner = -1
	_start_round()


func step(left: Dictionary, right: Dictionary) -> void:
	match phase:
		&"intro":
			_phase_frames -= 1
			if _phase_frames <= 0:
				_start_fighting()
		&"fighting":
			_step_fighting(left, right)
		&"round_over":
			for fighter in fighters:
				fighter.velocity_x = move_toward(fighter.velocity_x, 0.0, 18.0)
				_integrate(fighter)
			_phase_frames -= 1
			if _phase_frames <= 0:
				_after_round()


func move_for(fighter: FighterState, move_key: StringName) -> MoveDefinition:
	var override_move := fighter.definition.moves.get(move_key) as MoveDefinition
	if override_move != null:
		return override_move
	var shared_move := _moves.get(move_key) as MoveDefinition
	if shared_move == null and move_key in [&"forward_punch", &"crouch_punch"]:
		return move_for(fighter, &"punch")
	return shared_move


func can_start_sky_throw(fighter: FighterState) -> bool:
	return (fighter.has_sky_throw() and fighter.special_cooldown_frames == 0
		and fighter.grounded() and fighter.can_act())


func sky_throw_reaches(attacker: FighterState, target: FighterState) -> bool:
	var distance := (target.x - attacker.x) * attacker.facing
	var reach := SKY_THROW_REACH * attacker.definition.reach_scale + target.definition.body_width * 0.5
	return (_sky_throw_actor < 0 and target.health > 0.0 and target.special_pose != &"knockdown"
		and target.height <= SKY_THROW_GRAB_HEIGHT and distance >= 0.0 and distance <= reach)


func _start_round() -> void:
	round_number += 1
	round_winner = -1
	_sky_throw_actor = -1
	timer_frames = maxi(1, rules.round_seconds * TICKS_PER_SECOND)
	phase = &"intro"
	_phase_frames = rules.intro_frames
	var spacing := clampf(rules.spawn_spacing, 0.0, rules.arena_width)
	var center := rules.arena_width * 0.5
	for i in 2:
		var facing := 1 - i * 2
		var fighter := fighters[i]
		fighter.meter = minf(fighter.meter, rules.meter_max * 0.55)
		fighter.reset_round(center - facing * spacing * 0.5, facing)
	for i in 2:
		combat_event.emit(&"intro", i, -1)
	if _phase_frames <= 0:
		_start_fighting()


func _start_fighting() -> void:
	phase = &"fighting"
	for fighter in fighters:
		fighter.pose = &"idle"
	combat_event.emit(&"round_start", -1, -1)


func _step_fighting(left_input: Dictionary, right_input: Dictionary) -> void:
	var left := fighters[0]
	var right := fighters[1]
	var left_was_first := left.x <= right.x
	for fighter in fighters:
		fighter.advance_special_frame()
		if fighter.active_move != null and fighter.attack_frame >= fighter.attack_length():
			fighter.clear_attack()
	_start_requested_sky_throws(left_input, right_input)
	_prepare_fighter(left, left_input, 0, right.x)
	_prepare_fighter(right, right_input, 1, left.x)
	for i in 2:
		if _sky_throw_actor < 0 or i == _sky_throw_actor:
			_integrate(fighters[i])
	var impact_actor := _advance_sky_throw()
	if _sky_throw_actor < 0:
		_separate_bodies(left_was_first)

	# Determine both contacts before applying either, so a same-frame trade is symmetric.
	var strikes: Array[Strike] = [_strike(left, right), _strike(right, left)]
	for i in 2:
		if strikes[i] != null:
			fighters[i].attack_connected = true
			fighters[i].attack_confirmed = strikes[i].outcome == &"hit"
	for fighter in fighters:
		fighter.advance_frame()
	for i in 2:
		if strikes[i] != null:
			_apply_strike(strikes[i], i, strikes[1 - i])
	for i in 2:
		if strikes[i] != null:
			_emit_strike(strikes[i], i)
	if impact_actor >= 0:
		combat_event.emit(&"sky_throw_impact", impact_actor, 1 - impact_actor)

	timer_frames = maxi(0, timer_frames - 1)
	# A confirmed throw resolves before a timeout can decide the round.
	if left.health <= 0.0 or right.health <= 0.0 or (timer_frames == 0 and _sky_throw_actor < 0):
		_finish_round(strikes)


func _prepare_fighter(fighter: FighterState, input: Dictionary, index: int, opponent_x: float) -> void:
	if fighter.special_pose != &"":
		return
	var grounded := fighter.grounded()
	if grounded and fighter.can_act() and not is_equal_approx(fighter.x, opponent_x):
		fighter.facing = 1 if opponent_x > fighter.x else -1
	var direction := clampi(int(input.get(&"direction", 0)), -1, 1)
	var crouch := bool(input.get(&"crouch", false))
	var requested := _requested_move(fighter, input, direction, crouch)
	if fighter.active_move != null:
		_buffer_attack(fighter, requested, index)
	elif fighter.can_act():
		var wants_jump := bool(input.get(&"jump", false)) and fighter.definition.jump_speed > 0.0
		if requested != &"super" and grounded and bool(input.get(&"parry", false)):
			fighter.parry_frames = PARRY_WINDOW
			fighter.parry_recovery = PARRY_RECOVERY
			fighter.clear_buffer()
		elif requested != &"super" and grounded and wants_jump:
			fighter.velocity_y = fighter.definition.jump_speed
			fighter.velocity_x = direction * fighter.definition.walk_speed
			combat_event.emit(&"jump", index, -1)
			requested = _requested_move(fighter, input, direction, crouch)
		if fighter.can_act():
			if requested == &"":
				requested = fighter.buffered_move
			if requested != &"":
				_start_attack(fighter, requested, index)
	_update_pose_and_speed(fighter, direction, crouch)
	var wave := fighter.active_move as SoundWaveMove
	if wave != null and fighter.attack_frame == wave.startup_frames:
		combat_event.emit(wave.release_cue, index, -1)


func _requested_move(
	fighter: FighterState, input: Dictionary, direction: int, crouch: bool
) -> StringName:
	if bool(input.get(&"super", false)) and not fighter.has_sky_throw():
		var super_move := move_for(fighter, &"super")
		if fighter.move_is_ready(super_move):
			return &"super"
	if fighter.grounded() and bool(input.get(&"grab", false)):
		return &"grab"
	var base := &""
	var alternate := &""
	if bool(input.get(&"punch", false)):
		base = &"punch"
		if not fighter.grounded():
			alternate = &"air_punch"
		elif crouch:
			alternate = &"crouch_punch"
		elif direction == fighter.facing:
			alternate = &"forward_punch"
	elif bool(input.get(&"kick", false)):
		base = &"kick"
		if not fighter.grounded():
			alternate = &"air_kick"
		elif crouch:
			alternate = &"sweep"
		elif direction == fighter.facing:
			alternate = &"launcher"
	if alternate != &"" and move_for(fighter, alternate) != null:
		return alternate
	return base


func _buffer_attack(fighter: FighterState, requested: StringName, index: int) -> void:
	var remaining := fighter.attack_length() - fighter.attack_frame
	if requested != &"" and (fighter.attack_confirmed or remaining <= INPUT_BUFFER):
		fighter.buffered_move = requested
		fighter.buffer_frames = INPUT_BUFFER + 1
	var punch := fighter.move_key in [&"punch", &"crouch_punch", &"forward_punch"]
	var can_chain := fighter.attack_confirmed and fighter.combo < 3 and punch
	var in_recovery := remaining <= fighter.active_move.recovery_frames
	if can_chain and in_recovery and fighter.buffered_move != &"" and fighter.buffered_move != &"grab":
		_start_attack(fighter, fighter.buffered_move, index)


func _start_attack(fighter: FighterState, move_key: StringName, index: int) -> void:
	var move := move_for(fighter, move_key)
	if not fighter.move_is_ready(move) or (move_key == &"grab" and not fighter.grounded()):
		return
	fighter.meter = clampf(fighter.meter - move.meter_cost, 0.0, rules.meter_max)
	if move.cooldown_frames > 0:
		fighter.special_cooldown_frames = move.cooldown_frames
		fighter.special_cooldown_total_frames = move.cooldown_frames
	fighter.clear_attack()
	fighter.clear_buffer()
	fighter.active_move = move
	fighter.move_key = move_key
	var lunge := fighter.facing * move.lunge_speed
	if fighter.grounded():
		fighter.velocity_x = lunge
	else:
		fighter.velocity_x += lunge
	var cue := move.sound
	if cue == &"":
		cue = &"kick" if move_key in [&"sweep", &"launcher"] else _default_move_pose(move_key)
	combat_event.emit(cue, index, -1)


func _update_pose_and_speed(fighter: FighterState, direction: int, crouch: bool) -> void:
	fighter.crouching = false
	fighter.guarding = false
	var grounded := fighter.grounded()
	if fighter.active_move != null:
		fighter.crouching = grounded and fighter.move_key in [&"sweep", &"crouch_punch"]
		var animation := fighter.active_move.animation
		fighter.pose = animation if animation != &"" else _default_move_pose(fighter.move_key)
		if fighter.attack_frame > 0 and grounded:
			fighter.velocity_x = move_toward(fighter.velocity_x, 0.0, 12.0)
	elif fighter.hitstun > 0:
		fighter.pose = &"hurt"
		fighter.velocity_x = move_toward(fighter.velocity_x, 0.0, 18.0)
	elif fighter.blockstun > 0:
		fighter.pose = &"block"
		fighter.guarding = grounded
		fighter.crouching = grounded and crouch
		fighter.velocity_x = move_toward(fighter.velocity_x, 0.0, 12.0)
	elif fighter.parry_recovery > 0:
		fighter.pose = &"parry"
		fighter.velocity_x = 0.0
	elif not grounded:
		fighter.pose = &"jump"
		var speed := fighter.definition.walk_speed * 1.05
		if direction != 0:
			fighter.velocity_x = move_toward(fighter.velocity_x, direction * speed, 20.0)
	else:
		fighter.guarding = direction == -fighter.facing
		fighter.crouching = crouch
		var speed_scale := 0.25 if fighter.guarding else 1.0
		fighter.velocity_x = 0.0 if crouch else direction * fighter.definition.walk_speed * speed_scale
		if fighter.guarding:
			fighter.pose = &"block"
		elif crouch:
			fighter.pose = &"crouch"
		else:
			fighter.pose = &"idle" if direction == 0 else &"walk"


func _default_move_pose(move_key: StringName) -> StringName:
	match move_key:
		&"air_punch", &"crouch_punch", &"forward_punch":
			return &"punch"
		&"air_kick":
			return &"kick"
	return move_key


func _start_requested_sky_throws(left_input: Dictionary, right_input: Dictionary) -> void:
	var left := fighters[0]
	var right := fighters[1]
	var left_ready := bool(left_input.get(&"super", false)) and can_start_sky_throw(left)
	var right_ready := bool(right_input.get(&"super", false)) and can_start_sky_throw(right)
	var left_grab := left_ready and sky_throw_reaches(left, right)
	var right_grab := right_ready and sky_throw_reaches(right, left)
	if left_grab != right_grab:
		_start_sky_throw(0 if left_grab else 1, true)
		return
	# Simultaneous grabs clash. Resolve both with the same recovery regardless of slot.
	if left_ready:
		_start_sky_throw(0, false)
	if right_ready:
		_start_sky_throw(1, false)


func _start_sky_throw(index: int, grabbed: bool) -> void:
	var attacker := fighters[index]
	attacker.clear_buffer()
	attacker.velocity_x = 0.0
	attacker.crouching = false
	attacker.guarding = false
	var cooldown := SKY_THROW_COOLDOWN_FRAMES if grabbed else SKY_THROW_WHIFF_COOLDOWN_FRAMES
	attacker.special_cooldown_total_frames = cooldown
	attacker.special_cooldown_frames = cooldown
	if not grabbed:
		attacker.play_special_pose(&"sky_throw_whiff", SKY_THROW_WHIFF_FRAMES)
		combat_event.emit(&"sky_throw_whiff", index, -1)
		return

	var target := fighters[1 - index]
	_sky_throw_actor = index
	_sky_throw_start = Vector2(target.x, target.height)
	_interrupt(target, 0)
	target.velocity_x = 0.0
	target.velocity_y = 0.0
	target.air_hits = 0
	target.max_height_reached = 0.0
	target.facing = -attacker.facing
	attacker.play_special_pose(&"sky_throw_lift", SKY_THROW_LIFT_FRAMES)
	target.play_special_pose(&"carried", SKY_THROW_LIFT_FRAMES)
	combat_event.emit(&"sky_throw_grab", index, 1 - index)


func _advance_sky_throw() -> int:
	var index := _sky_throw_actor
	if index < 0:
		return -1
	var attacker := fighters[index]
	var target := fighters[1 - index]
	var gravity := maxf(rules.gravity, SKY_THROW_MIN_GRAVITY)
	if target.special_pose == &"carried":
		var progress := attacker.special_pose_progress
		var lift := smoothstep(0.0, 0.78, progress)
		var carry_x := attacker.x + attacker.facing * SKY_THROW_ANCHOR_FORWARD
		var anchor_x := clampf(carry_x, 0.0, rules.arena_width)
		var anchor_height := attacker.definition.body_height + SKY_THROW_ANCHOR_OVERHEAD
		target.x = lerpf(_sky_throw_start.x, anchor_x, lift)
		target.height = lerpf(_sky_throw_start.y, anchor_height, lift)
		if progress >= 1.0:
			target.velocity_y = sqrt(2.0 * gravity * SKY_THROW_RISE)
			target.max_height_reached = target.height
			var impact_speed := sqrt(target.velocity_y * target.velocity_y + 2.0 * gravity * target.height)
			var flight_time := (target.velocity_y + impact_speed) / gravity
			var wall_distance := rules.arena_width - target.x if attacker.facing > 0 else target.x
			var drift_speed := minf(SKY_THROW_DRIFT_SPEED, wall_distance / flight_time)
			target.velocity_x = attacker.facing * drift_speed
			attacker.play_special_pose(&"sky_throw_release", SKY_THROW_RELEASE_FRAMES)
			target.play_special_pose(&"airborne_thrown", ceili(flight_time / TICK_SECONDS))
			combat_event.emit(&"sky_throw_launch", index, 1 - index)
		return -1

	var next_x := target.x + target.velocity_x * TICK_SECONDS
	target.x = clampf(next_x, 0.0, rules.arena_width)
	if next_x != target.x:
		target.velocity_x = 0.0
	var next_vy := target.velocity_y - gravity * TICK_SECONDS
	target.height += (target.velocity_y + next_vy) * 0.5 * TICK_SECONDS
	target.velocity_y = next_vy
	target.max_height_reached = maxf(target.max_height_reached, target.height)
	if target.height > 0.0:
		return -1

	target.height = 0.0
	target.velocity_x = 0.0
	target.velocity_y = 0.0
	target.health = maxf(0.0, target.health - target.max_height_reached * SKY_THROW_DAMAGE_PER_UNIT)
	_interrupt(target, SKY_THROW_KNOCKDOWN_FRAMES)
	target.play_special_pose(&"knockdown", SKY_THROW_KNOCKDOWN_FRAMES)
	_sky_throw_actor = -1
	return index


func _integrate(fighter: FighterState) -> void:
	fighter.x = clampf(fighter.x + fighter.velocity_x * TICK_SECONDS, 0.0, rules.arena_width)
	if fighter.grounded():
		return
	fighter.height += fighter.velocity_y * TICK_SECONDS
	if fighter.height <= 0.0:
		fighter.height = 0.0
		fighter.velocity_y = 0.0
		fighter.air_hits = 0
	else:
		fighter.velocity_y -= rules.gravity * TICK_SECONDS


func _separate_bodies(left_was_first: bool) -> void:
	var left := fighters[0] if left_was_first else fighters[1]
	var right := fighters[1] if left_was_first else fighters[0]
	var left_top := left.height + left.hurt_height()
	var right_top := right.height + right.hurt_height()
	if left.height >= right_top or right.height >= left_top:
		return
	var gap := minf((left.definition.body_width + right.definition.body_width) * 0.5, rules.arena_width)
	if right.x - left.x >= gap:
		return
	var middle := (left.x + right.x) * 0.5
	left.x = clampf(middle - gap * 0.5, 0.0, rules.arena_width - gap)
	right.x = left.x + gap


func _strike(attacker: FighterState, target: FighterState) -> Strike:
	var move := attacker.active_move
	if move == null or attacker.attack_connected:
		return null
	if target.special_pose in [&"carried", &"airborne_thrown", &"knockdown"]:
		return null
	var active_frame := attacker.attack_frame - move.startup_frames
	if active_frame < 0 or active_frame >= move.active_frames:
		return null
	if not target.grounded() and (attacker.move_key == &"grab" or target.air_hits >= MAX_AIR_HITS):
		return null
	var distance := (target.x - attacker.x) * attacker.facing
	if distance < 0.0 or not attacker.strike_reaches(move, target, distance):
		return null
	var wave := move as SoundWaveMove
	if wave != null:
		var radius := target.definition.body_width * 0.5
		var reach_scale := attacker.definition.reach_scale
		# Sweep the leading edge across this tick, including the target's near side.
		if distance - radius > wave.front_at(attacker.attack_frame, reach_scale):
			return null
		if distance + radius < wave.front_at(attacker.attack_frame - 1, reach_scale):
			return null

	var strike := Strike.new()
	strike.move = move
	var damage := move.damage * attacker.definition.power_scale
	if not move.unblockable and target.parry_frames > 0:
		strike.outcome = &"parry"
	elif not move.unblockable and target.guarding and target.grounded():
		strike.outcome = &"block"
		strike.damage = damage * clampf(rules.block_chip_fraction * move.chip_scale, 0.0, 1.0)
	else:
		strike.outcome = &"hit"
		strike.damage = damage * maxf(0.35, pow(0.86, attacker.combo))
	return strike


func _apply_strike(strike: Strike, index: int, incoming: Strike) -> void:
	var attacker := fighters[index]
	var target := fighters[1 - index]
	var move := strike.move
	match strike.outcome:
		&"parry":
			target.parry_frames = 0
			target.parry_recovery = 5
			_add_meter(target, rules.meter_max * 0.16)
			_interrupt(attacker, maxi(18, move.hitstun_frames))
			attacker.velocity_x = -attacker.facing * 130.0
		&"block":
			target.blockstun = move.blockstun_frames
			target.velocity_x = attacker.facing * move.knockback * 0.27
			target.health = maxf(0.0, target.health - strike.damage)
			_add_meter(attacker, move.meter_gain * 0.3)
			_add_meter(target, move.meter_gain * 0.65)
		&"hit":
			if not target.grounded():
				target.air_hits += 1
			target.health = maxf(0.0, target.health - strike.damage)
			_interrupt(target, move.hitstun_frames)
			target.velocity_x = attacker.facing * move.knockback / maxf(target.definition.weight, 0.1)
			if move.launch_speed > 0.0:
				target.velocity_y = move.launch_speed
			elif not target.grounded():
				target.velocity_y = maxf(target.velocity_y, 80.0)
			_add_meter(attacker, move.meter_gain)
			_add_meter(target, move.meter_gain * 0.62)
			if incoming == null or incoming.outcome != &"hit":
				attacker.combo += 1
				attacker.combo_frames = COMBO_WINDOW


func _interrupt(fighter: FighterState, stun_frames: int) -> void:
	fighter.clear_special_pose()
	fighter.clear_attack()
	fighter.clear_buffer()
	fighter.hitstun = stun_frames
	fighter.blockstun = 0
	fighter.parry_frames = 0
	fighter.parry_recovery = 0
	fighter.combo = 0
	fighter.combo_frames = 0
	fighter.guarding = false
	fighter.crouching = false
	fighter.pose = &"hurt"


func _add_meter(fighter: FighterState, amount: float) -> void:
	fighter.meter = clampf(fighter.meter + amount, 0.0, rules.meter_max)


func _emit_strike(strike: Strike, index: int) -> void:
	if strike.outcome == &"hit":
		combat_event.emit(&"hit", index, 1 - index)
		combat_event.emit(&"hurt", 1 - index, index)
	else:
		combat_event.emit(strike.outcome, 1 - index, index)


func _finish_round(strikes: Array[Strike]) -> void:
	_sky_throw_actor = -1
	var left_health := fighters[0].health / fighters[0].definition.max_health
	var right_health := fighters[1].health / fighters[1].definition.max_health
	if not is_equal_approx(left_health, right_health):
		round_winner = 0 if left_health > right_health else 1
		round_wins[round_winner] += 1
		if round_wins[round_winner] >= maxi(1, rules.rounds_to_win):
			winner = round_winner
	phase = &"round_over"
	_phase_frames = rules.round_end_frames
	for i in 2:
		var fighter := fighters[i]
		var landed_from_throw := fighter.special_pose == &"knockdown"
		var impact := strikes[1 - i]
		var pushed_to_ko := fighter.health <= 0.0 and impact != null and impact.move is SoundWaveMove
		fighter.clear_special_pose()
		fighter.clear_attack()
		if not pushed_to_ko:
			fighter.velocity_x = 0.0
			fighter.velocity_y = minf(0.0, fighter.velocity_y)
		if fighter.health <= 0.0:
			fighter.pose = &"sky_throw_ko" if landed_from_throw else &"ko"
			combat_event.emit(&"ko", i, -1)
		else:
			fighter.pose = &"win" if i == round_winner else &"idle"
	combat_event.emit(&"round_end", round_winner, -1)
	if _phase_frames <= 0:
		_after_round()


func _after_round() -> void:
	if winner < 0:
		_start_round()
	else:
		phase = &"finished"
		combat_event.emit(&"win", winner, -1)
