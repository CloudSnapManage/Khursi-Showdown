class_name ArenaView3D
extends Node3D

var _scene: PackedScene
var _stage: Node3D


func configure(definition: ArenaDefinition) -> void:
	var next_scene := definition.arena_scene if definition != null else null
	if next_scene == _scene and is_instance_valid(_stage):
		_stage.position.y = definition.floor_height
		return

	if is_instance_valid(_stage):
		remove_child(_stage)
		_stage.queue_free()
	_stage = null
	_scene = next_scene

	if _scene == null:
		return
	var instance := _scene.instantiate()
	_stage = instance as Node3D
	if _stage == null:
		instance.free()
		push_error("Arena scenes need a Node3D root.")
		return
	_stage.position.y = definition.floor_height
	add_child(_stage)
