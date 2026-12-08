class_name ContentCatalog
extends RefCounted

const CHARACTER_ROOT := "res://characters"
const ARENA_ROOT := "res://arenas"
const MOVE_ROOT := "res://moves"
const REQUIRED_MOVES: Array[StringName] = [
	&"punch", &"kick", &"grab", &"sweep", &"launcher", &"air_punch", &"air_kick", &"super",
]


static func fighters() -> Array[FighterDefinition]:
	var roster: Array[FighterDefinition] = []
	var ids: Dictionary[StringName, bool] = {}
	for path in _pack_paths(CHARACTER_ROOT, "fighter.tres"):
		var fighter := load(path) as FighterDefinition
		if fighter == null or fighter.id.is_empty() or ids.has(fighter.id):
			push_warning("Skipping invalid or duplicate fighter at " + path)
			continue
		ids[fighter.id] = true
		roster.append(fighter)
	roster.sort_custom(func(a: FighterDefinition, b: FighterDefinition) -> bool:
		if a.sort_order == b.sort_order:
			return String(a.id) < String(b.id)
		return a.sort_order < b.sort_order
	)
	return roster


static func arenas() -> Array[ArenaDefinition]:
	var stages: Array[ArenaDefinition] = []
	var ids: Dictionary[StringName, bool] = {}
	for path in _pack_paths(ARENA_ROOT, "arena.tres"):
		var arena := load(path) as ArenaDefinition
		if arena == null or arena.id.is_empty() or ids.has(arena.id):
			push_warning("Skipping invalid or duplicate arena at " + path)
			continue
		ids[arena.id] = true
		stages.append(arena)
	stages.sort_custom(func(a: ArenaDefinition, b: ArenaDefinition) -> bool:
		if a.sort_order == b.sort_order:
			return String(a.id) < String(b.id)
		return a.sort_order < b.sort_order
	)
	return stages


static func moves() -> Dictionary[StringName, MoveDefinition]:
	var defaults: Dictionary[StringName, MoveDefinition] = {}
	var files := ResourceLoader.list_directory(MOVE_ROOT)
	files.sort()
	for file in files:
		if file.get_extension() != "tres":
			continue
		var path := MOVE_ROOT.path_join(file)
		var move := load(path) as MoveDefinition
		if move == null or move.id.is_empty() or defaults.has(move.id):
			push_warning("Skipping invalid or duplicate move at " + path)
			continue
		defaults[move.id] = move
	return defaults


static func _pack_paths(root: String, filename: String) -> PackedStringArray:
	var paths := PackedStringArray()
	for entry in ResourceLoader.list_directory(root):
		if entry.ends_with("/"):
			var path := root.path_join(entry).path_join(filename)
			if ResourceLoader.exists(path):
				paths.append(path)
	paths.sort()
	return paths
