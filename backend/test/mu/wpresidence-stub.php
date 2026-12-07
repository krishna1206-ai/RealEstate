<?php
// Test stand-in for WP Residence: same post type, taxonomies and meta keys.
add_action('init', function () {
	register_post_type('estate_property', ['public' => true, 'label' => 'Properties', 'supports' => ['title', 'editor', 'thumbnail']]);
	foreach (['property_category', 'property_action_category', 'property_city', 'property_area', 'property_county_state', 'property_features', 'property_status'] as $t) {
		register_taxonomy($t, 'estate_property', ['public' => true, 'label' => $t]);
	}
}, 0);
