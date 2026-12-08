extends Node3D

const DRIVER_PELVIS_HEIGHT := 0.78
const DRIVER_PATHS: Array[NodePath] = [
	^"Pelvis",
	^"Pelvis/Torso",
	^"Pelvis/Torso/Head",
	^"Pelvis/Torso/UpperArmL",
	^"Pelvis/Torso/UpperArmL/ForearmL",
	^"Pelvis/Torso/UpperArmR",
	^"Pelvis/Torso/UpperArmR/ForearmR",
	^"Pelvis/ThighL",
	^"Pelvis/ThighL/ShinL",
	^"Pelvis/ThighR",
	^"Pelvis/ThighR/ShinR",
]
# Sole samples in foot bone space, measured from the source mesh.
const SOLE_POINTS: Array[Vector3] = [
	Vector3(0.002, -0.093, -0.066),
	Vector3(-0.015, -0.094, -0.063),
	Vector3(-0.014, -0.095, -0.021),
	Vector3(-0.011, -0.087, 0.136),
	Vector3(-0.021, -0.078, 0.166),
	Vector3(-0.036, -0.069, 0.183),
]
const DRUM_BACK: Array[Vector3] = [
	Vector3(-0.131, 0.185, -0.193),
	Vector3(0.131, 0.185, -0.193),
]
const VEST_BACK: Array[Vector3] = [
	Vector3(-0.129, -0.027, -0.174),
	Vector3(0.129, -0.027, -0.174),
]
const AIR_POSES: Array[StringName] = [
	&"jump", &"air_kick", &"air_punch", &"carried", &"library_Jump_Start", &"library_Jump_Loop",
	&"library_Roll", &"library_Roll_RM", &"library_Swim_Fwd_Loop", &"library_Swim_Idle_Loop",
]
const FALL_POSES: Array[StringName] = [&"ko", &"knockdown", &"sky_throw_ko", &"airborne_thrown", &"library_Death01"]

@onready var _rig: Skeleton3D = $Model/ShahModel/Skeleton3D
@onready var _mesh: MeshInstance3D = $Model/ShahModel/Skeleton3D/ShahMesh
@onready var _pelvis: Node3D = $Pelvis
@onready var _player: AnimationPlayer = $AnimationPlayer

var _drivers: Dictionary[int, Node3D] = {}
var _pelvis_bone: int
var _torso_bone: int
var _left_foot: int
var _right_foot: int
var _left_fingers: int
var _right_fingers: int
var _pelvis_origin: Vector3


func _ready() -> void:
	for path in DRIVER_PATHS:
		var joint := get_node(path) as Node3D
		_drivers[_rig.find_bone(joint.name)] = joint
	_pelvis_bone = _rig.find_bone(&"Pelvis")
	_torso_bone = _rig.find_bone(&"Torso")
	_left_foot = _rig.find_bone(&"FootL")
	_right_foot = _rig.find_bone(&"FootR")
	_left_fingers = _rig.find_bone(&"FingersL")
	_right_fingers = _rig.find_bone(&"FingersR")
	_pelvis_origin = _rig.get_bone_rest(_pelvis_bone).origin
	_mesh.extra_cull_margin = 0.45
	_player.mixer_applied.connect(_apply_pose)
	_player.play(&"idle")
	_player.advance(0.0)


func use_alternate_palette() -> void:
	var material := _mesh.get_active_material(0).duplicate() as StandardMaterial3D
	material.albedo_color = Color(0.71, 0.88, 1.0)
	_mesh.material_override = material


func _apply_pose() -> void:
	# The shared clips pose an arms-down driver. The imported skin keeps its T-pose
	# bind matrices, while its animated local rotations follow the driver joints.
	for bone in _drivers:
		_rig.set_bone_pose_rotation(bone, _drivers[bone].quaternion)

	var pose := StringName(_player.assigned_animation.get_file())
	var curl := _finger_curl(pose)
	_rig.set_bone_pose_rotation(_left_fingers, Quaternion(Vector3.BACK, curl))
	_rig.set_bone_pose_rotation(_right_fingers, Quaternion(Vector3.BACK, -curl))

	var hips := _pelvis.position + _pelvis_origin - Vector3.UP * DRIVER_PELVIS_HEIGHT
	_rig.set_bone_pose_position(_pelvis_bone, hips)
	if pose in AIR_POSES:
		return

	# Replant the lowest sole after retargeting to Shah's leg lengths.
	# On a fall, the drum and back of the vest can touch down before the shoes.
	var ground := minf(
		_contact_height(_left_foot, SOLE_POINTS), _contact_height(_right_foot, SOLE_POINTS, -1.0)
	)
	if pose in FALL_POSES:
		ground = minf(ground, _contact_height(_pelvis_bone, DRUM_BACK))
		ground = minf(ground, _contact_height(_torso_bone, VEST_BACK))
		ground = minf(ground, 0.0)
		if pose == &"airborne_thrown":
			var progress := _player.current_animation_position / _player.current_animation_length
			ground *= smoothstep(0.84, 1.0, progress)
	hips.y -= ground
	_rig.set_bone_pose_position(_pelvis_bone, hips)


func _contact_height(bone: int, points: Array[Vector3], side: float = 1.0) -> float:
	var transform := _rig.get_bone_global_pose(bone)
	var height := INF
	for point in points:
		var sample := transform * Vector3(point.x * side, point.y, point.z)
		height = minf(height, sample.y)
	return height


func _finger_curl(pose: StringName) -> float:
	match pose:
		&"punch", &"air_punch", &"forward_punch", &"crouch_punch", &"library_Punch_Jab", &"library_Punch_Cross":
			return 1.05
		&"sky_throw_lift":
			return 0.25 + 0.32 * sin(_player.current_animation_position * PI / 0.45)
		&"sky_throw_release", &"sky_throw_whiff", &"grab":
			return 0.20
		_:
			return 0.63
