class_name HumanoidModel3D
extends Node3D

@export_group("Palette")
@export var outfit_material: StandardMaterial3D
@export var trim_material: StandardMaterial3D
@export var accent_material: StandardMaterial3D
@export var alternate_outfit: Color
@export var alternate_trim: Color
@export var alternate_accent: Color


func use_alternate_palette() -> void:
	if outfit_material != null:
		outfit_material.albedo_color = alternate_outfit
	if trim_material != null:
		trim_material.albedo_color = alternate_trim
	if accent_material != null:
		accent_material.albedo_color = alternate_accent
