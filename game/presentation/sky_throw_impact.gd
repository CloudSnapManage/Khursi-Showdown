class_name SkyThrowImpact3D
extends Node3D

const RING_DURATION := 0.36

@onready var _dust: CPUParticles3D = $Dust
@onready var _ring: MeshInstance3D = $Shockwave
@onready var _ring_material := _ring.material_override as StandardMaterial3D

var _ring_age := RING_DURATION


func burst(at: Vector3) -> void:
	global_position = at
	_dust.show()
	_dust.restart()
	_dust.emitting = true
	_ring_age = 0.0
	_ring.show()
	present(0.0)


func clear() -> void:
	_dust.emitting = false
	_dust.hide()
	_ring.hide()
	_ring_age = RING_DURATION


func present(delta: float) -> void:
	if _ring_age >= RING_DURATION:
		return
	_ring_age = minf(_ring_age + delta, RING_DURATION)
	var progress := _ring_age / RING_DURATION
	var radius := lerpf(0.19, 1.65, ease(progress, 0.45))
	_ring.scale = Vector3(radius, 0.22, radius)
	_ring_material.albedo_color.a = 0.8 * pow(1.0 - progress, 1.5)
	_ring.visible = progress < 1.0
