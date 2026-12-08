extends Node3D

const SHOUT := &"tamang/critique_shout"
const GARNET_WEAVE := preload("res://characters/tamang_miss/visuals/garnet_weave.png")
const ALTERNATE_DYES := {
	"Ivory pallu": Color("#f7bf62"),
	"Ivory pleats": Color("#dfaa4d"),
	"Indigo silk": Color("#76324e"),
	"Lapis silk": Color("#a5425e"),
}
@onready var _wrap: Skeleton3D = $Pelvis/Sari/ClothRig/Skeleton3D
@onready var _leg_joints: Array[Node3D] = [
	$Pelvis/ThighL, $Pelvis/ThighL/ShinL, $Pelvis/ThighR, $Pelvis/ThighR/ShinR,
]
var _wrap_bones: PackedInt32Array

@onready var _face: MeshInstance3D = $Pelvis/Torso/Head
@onready var _voice: MeshInstance3D = $Pelvis/Torso/Head/Mouth
@onready var _index: Node3D = $Pelvis/Torso/UpperArmR/ForearmR/HandR/Index
@onready var _pallu: Node3D = $Pelvis/Torso/PalluTail


func _ready() -> void:
	for joint in _leg_joints:
		_wrap_bones.append(_wrap.find_bone("Wrap" + String(joint.name)))
	$AnimationPlayer.mixer_applied.connect(_pose_wrap)
	$AnimationPlayer.animation_started.connect(_reset_expression)


func _pose_wrap() -> void:
	for i in _leg_joints.size():
		_wrap.set_bone_pose_rotation(_wrap_bones[i], _leg_joints[i].quaternion)


func _reset_expression(clip: StringName) -> void:
	# A hit or round transition can interrupt the shout before its recovery keys.
	if clip != SHOUT:
		_face.set_blend_shape_value(0, 0.0)
		_voice.set_blend_shape_value(0, 0.0)
		_index.rotation_degrees = Vector3(-98, 0, 0)
		_pallu.rotation = Vector3.ZERO


func use_alternate_palette() -> void:
	var dyed: Dictionary[StandardMaterial3D, StandardMaterial3D] = {}
	for child in find_children("*", "MeshInstance3D", true, false):
		var piece := child as MeshInstance3D
		for surface in piece.mesh.get_surface_count():
			var cloth := piece.mesh.surface_get_material(surface) as StandardMaterial3D
			if cloth.resource_name != "Woven Dhaka" and not ALTERNATE_DYES.has(cloth.resource_name):
				continue
			if not dyed.has(cloth):
				var alternate := cloth.duplicate() as StandardMaterial3D
				if cloth.resource_name == "Woven Dhaka":
					alternate.albedo_texture = GARNET_WEAVE
				else:
					alternate.albedo_color = ALTERNATE_DYES[cloth.resource_name]
				dyed[cloth] = alternate
			piece.set_surface_override_material(surface, dyed[cloth])
