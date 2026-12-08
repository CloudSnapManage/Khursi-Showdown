extends SceneTree

var failures: PackedStringArray = []


func _initialize() -> void:
	check_game.call_deferred()


func check_game() -> void:
	var roster := ContentCatalog.fighters()
	var arenas := ContentCatalog.arenas()
	var moves := ContentCatalog.moves()
	var reporter: FighterDefinition
	var satta: FighterDefinition
	for fighter in roster:
		if fighter.portrait == null or fighter.model_scene == null:
			failures.append("Missing portrait or model for " + fighter.display_name)
		match fighter.id:
			&"tamang_miss": reporter = fighter
			&"satta": satta = fighter
	if arenas.is_empty():
		failures.append("No arenas loaded")
	for key in ContentCatalog.REQUIRED_MOVES:
		if not moves.has(key):
			failures.append("Missing move: " + String(key))
	if reporter == null or satta == null:
		failures.append("The roster is missing Tamang Miss or Satta Saab")
	var rules := load("res://rules/default.tres") as MatchRules
	if rules == null:
		failures.append("Match rules could not load")

	if failures.is_empty():
		var main := load("res://main.tscn") as PackedScene
		if main == null:
			failures.append("The main scene could not load")
		else:
			var game := main.instantiate()
			root.add_child(game)
			game.queue_free()
		var fight := CombatMatch.new()
		fight.setup(reporter, satta, rules, moves)
		for tick in rules.intro_frames:
			fight.step({}, {})
		var opponent := fight.fighters[1]
		var health_before := opponent.health
		var x_before := opponent.x
		fight.step({&"super": true}, {})
		for tick in 75:
			fight.step({}, {})
		if opponent.health >= health_before or opponent.x <= x_before:
			failures.append("Fact Check did not damage and push back Satta Saab")

	await process_frame
	for failure in failures:
		push_error(failure)
	if failures.is_empty():
		print("Game smoke test passed: ", roster.size(), " fighters, ", arenas.size(), " arenas and a landed Fact Check.")
	quit(0 if failures.is_empty() else 1)
