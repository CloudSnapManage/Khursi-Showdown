@tool
extends Node3D

const ALTERNATE_CLOTH := {
	&"Charcoal worsted": Color("#304c72"),
	&"Pressed lapels": Color("#405f86"),
	&"Charcoal piping": Color("#607b9d"),
	&"Tailoring shadow": Color("#23364e"),
	&"Striped waistcoat": Color("#eed1bb"),
	&"Waistcoat ribbing": Color("#453733"),
	&"Ivory suruwal": Color("#d1d9d9"),
	&"Pressed linen crease": Color("#b5c2c3"),
}

@onready var _skeleton: Skeleton3D = $Body/WardrobeRig/Skeleton3D
@onready var _body: MeshInstance3D = $Body/WardrobeRig/Skeleton3D/TailoredBody
@onready var _pelvis: Node3D = $Pelvis
@onready var _pelvis_bone: int = _skeleton.find_bone(&"Pelvis")
var _joints: Array[Node3D] = []


func _ready() -> void:
	# The shared fighter clips animate Node3D joints. The tailored cloth spans
	# those joints, so the same pose also drives its imported skin.
	for bone in _skeleton.get_bone_count():
		var joint_name := _skeleton.get_bone_name(bone)
		_joints.append(find_child(String(joint_name), true, false) as Node3D)
	_body.extra_cull_margin = 0.65
	$AnimationPlayer.mixer_applied.connect(_pose_body)
	_pose_body()


func _pose_body() -> void:
	for bone in _joints.size():
		_skeleton.set_bone_pose_rotation(bone, _joints[bone].quaternion)
	_skeleton.set_bone_pose_position(_pelvis_bone, _pelvis.position)


func use_alternate_palette() -> void:
	for surface in _body.mesh.get_surface_count():
		var original := _body.mesh.surface_get_material(surface) as StandardMaterial3D
		if not ALTERNATE_CLOTH.has(original.resource_name):
			continue
		var dyed := original.duplicate() as StandardMaterial3D
		dyed.albedo_color = ALTERNATE_CLOTH[original.resource_name]
		_body.set_surface_override_material(surface, dyed)
