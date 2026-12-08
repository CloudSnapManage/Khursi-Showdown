shader_type spatial;
render_mode unshaded, cull_disabled, fog_disabled, shadows_disabled;

uniform vec4 shore_blue : source_color = vec4(0.22, 0.43, 0.47, 1.0);
uniform vec4 distance_blue : source_color = vec4(0.46, 0.61, 0.65, 1.0);
uniform vec4 ripple_blue : source_color = vec4(0.54, 0.73, 0.71, 1.0);
uniform vec4 sunlight : source_color = vec4(0.95, 0.75, 0.53, 1.0);

varying vec2 lake_position;

void vertex() {
	lake_position = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xz;
}

void fragment() {
	float water_depth = max(0.0, -lake_position.y - 2.0);
	float far_water = 1.0 - exp(-water_depth * 0.048);
	float time = TIME * 0.36;
	float long_ripple = sin(lake_position.y * 11.0 + sin(lake_position.x * 0.79 + time) * 2.1 - time);
	float short_ripple = sin(lake_position.y * 21.0 - lake_position.x * 2.6 + sin(lake_position.x + time) * 1.1);
	float sheet = sin(lake_position.x * 0.47 + lake_position.y * 0.68) * 0.5 + 0.5;
	float crests = smoothstep(0.62, 0.97, long_ripple * 0.68 + short_ripple * 0.32);
	float glare_width = 1.1 + water_depth * 0.21;
	float reflected_sun = exp(-pow((lake_position.x - (4.1 + water_depth * 0.23)) / glare_width, 2.0));
	vec3 water = mix(shore_blue.rgb, distance_blue.rgb, far_water);
	water = mix(water, ripple_blue.rgb, (0.05 + sheet * 0.31) * crests * (1.0 - 0.52 * far_water));
	water = mix(water, sunlight.rgb, reflected_sun * (0.08 + 0.26 * crests));
	ALBEDO = water;
}
