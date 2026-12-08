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

var _moves: Dictionary
var _phase_frames: int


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
				_integrate(fighter)
			_phase_frames -= 1
			if _phase_frames <= 0:
				_after_round()


func move_for(fighter: FighterState, move_key: StringName) -> MoveDefinition:
	var override_move := fighter.definition.moves.get(move_key) as MoveDefinition
	if override_move != null:
		return override_move
	return _moves.get(move_key) as MoveDefinition


func _start_round() -> void:
	round_number += 1
	round_winner = -1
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
	_prepare_fighter(left, left_input, 0, right.x)
	_prepare_fighter(right, right_input, 1, left.x)
	_integrate(left)
	_integrate(right)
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

	timer_frames -= 1
	if left.health <= 0.0 or right.health <= 0.0 or timer_frames <= 0:
		_finish_round()


func _prepare_fighter(fighter: FighterState, input: Dictionary, index: int, opponent_x: float) -> void:
	if fighter.active_move != null and fighter.attack_frame >= fighter.attack_length():
		fighter.clear_attack()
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


func _requested_move(
	fighter: FighterState, input: Dictionary, direction: int, crouch: bool
) -> StringName:
	if bool(input.get(&"super", false)):
		var super_move := move_for(fighter, &"super")
		if super_move != null and fighter.meter >= super_move.meter_cost:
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
	if move == null or fighter.meter < move.meter_cost or (move_key == &"grab" and not fighter.grounded()):
		return
	fighter.meter = clampf(fighter.meter - move.meter_cost, 0.0, rules.meter_max)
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
	var active_frame := attacker.attack_frame - move.startup_frames
	if active_frame < 0 or active_frame >= move.active_frames:
		return null
	if not target.grounded() and (attacker.move_key == &"grab" or target.air_hits >= MAX_AIR_HITS):
		return null
	var distance := (target.x - attacker.x) * attacker.facing
	if distance < 0.0 or not attacker.strike_reaches(move, target, distance):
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


func _finish_round() -> void:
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
		fighter.clear_attack()
		fighter.velocity_x = 0.0
		fighter.velocity_y = minf(0.0, fighter.velocity_y)
		if fighter.health <= 0.0:
			fighter.pose = &"ko"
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
