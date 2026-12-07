<?php
require '/wordpress/wp-load.php';
$rows = [
  ['RBS Joy Elysium', 'Land/ Plots', 'New Booking', 'Chennai', 'Perungavoor', '600052', 2499, '/sq.ft', 1200, 0, 0, 1, ['Gated community', 'Street lights']],
  ['Casagrand Osaka', 'Apartments', 'New Booking', 'Chennai', 'Porur', '600116', 10200000, '', 1350, 3, 3, 1, ['Gym', 'Swimming pool', 'Car parking']],
  ['Lake View Villa', 'Villas', 'Resales', 'Coimbatore', 'Saravanampatty', '641035', 15500000, '', 2100, 4, 4, 0, ['Car parking', 'Garden']],
];
foreach ($rows as $r) {
  $id = wp_insert_post(['post_type' => 'estate_property', 'post_status' => 'publish', 'post_title' => $r[0], 'post_content' => "<p>{$r[0]} in {$r[4]}.</p><p>Second paragraph.</p>"]);
  wp_set_object_terms($id, [$r[1]], 'property_category');
  wp_set_object_terms($id, [$r[2]], 'property_action_category');
  wp_set_object_terms($id, [$r[3]], 'property_city');
  wp_set_object_terms($id, [$r[4]], 'property_area');
  wp_set_object_terms($id, $r[12], 'property_features');
  foreach (['property_zip' => $r[5], 'property_price' => $r[6], 'property_label' => $r[7], 'property_size' => $r[8], 'property_bedrooms' => $r[9], 'property_bathrooms' => $r[10], 'prop_featured' => $r[11]] as $k => $v) update_post_meta($id, $k, $v);
}
echo "seeded " . count($rows);
