class_name SoundWaveMove
extends MoveDefinition

@export var release_cue: StringName
@export_range(0.0, 100.0) var mouth_forward: float = 24.0


func front_at(attack_frame: int, reach_scale: float) -> float:
	var elapsed := attack_frame - startup_frames + 1
	var progress := clampf(float(elapsed) / maxi(1, active_frames), 0.0, 1.0)
	return lerpf(mouth_forward, reach, progress) * reach_scale


func arrival_frame(distance: float, reach_scale: float) -> int:
	return startup_frames + maxi(0, ceili(_travel_fraction(distance, reach_scale) * active_frames) - 1)


func height_band(distance: float, reach_scale: float, body_height: float) -> Vector2:
	var spread := _travel_fraction(distance, reach_scale)
	var mouth_height := body_height * 0.94
	return Vector2(lerpf(mouth_height - 8.0, hit_bottom, spread),
		lerpf(mouth_height + 8.0, hit_top, spread))


func _travel_fraction(distance: float, reach_scale: float) -> float:
	return clampf((distance / reach_scale - mouth_forward) / maxf(1.0, reach - mouth_forward), 0.0, 1.0)
