class_name CritiqueWave3D
extends MeshInstance3D

const SHADER := preload("res://presentation/critique_wave.gdshader")
const FADE_FRAMES := 7

var _material := ShaderMaterial.new()


func _init() -> void:
	name = "CritiqueWave"
	mesh = QuadMesh.new()
	cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	_material.shader = SHADER
	material_override = _material
	hide()


func present(fighter: FighterState, mouth: Vector3, units_to_metres: float) -> void:
	var wave := fighter.active_move as SoundWaveMove
	if wave == null:
		hide()
		return
	# The view receives the state after the just-resolved tick.
	var frame := fighter.attack_frame - 1
	var elapsed := frame - wave.startup_frames
	var fade := clampf(float(elapsed - wave.active_frames + 1) / FADE_FRAMES, 0.0, 1.0)
	if elapsed < 0 or fade >= 1.0:
		hide()
		return

	var facing := fighter.facing
	var reach_scale := fighter.definition.reach_scale
	var from_centre := mouth.x * facing
	var reach := wave.reach * reach_scale * units_to_metres
	var front := wave.front_at(frame, reach_scale) * units_to_metres - from_centre
	var span := Vector2(maxf(0.25, reach - from_centre + 0.28), (0.24 + reach * 0.30) * 2.0)
	position = mouth + Vector3(facing * span.x * 0.5, 0.0, 0.04)
	rotation.y = 0.0 if facing == 1 else PI
	scale = Vector3(span.x, span.y, 1.0)
	_material.set_shader_parameter(&"span", span)
	_material.set_shader_parameter(&"front", front + fade * 0.17)
	_material.set_shader_parameter(&"strength", 1.0 - smoothstep(0.0, 1.0, fade))
	show()
