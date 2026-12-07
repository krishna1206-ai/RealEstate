<?php
/**
 * Plugin Name: India Residential App API
 * Description: REST API for the India Residential mobile app: listings feed, customer requirements, enquiries and site visits, app accounts, and listing submissions. Works with the WP Residence theme's "estate_property" listings.
 * Version: 1.0.0
 * Requires at least: 6.0
 * Requires PHP: 7.4
 * Author: Webnova
 * License: GPL-2.0-or-later
 * Text Domain: ir-app
 */

if (!defined('ABSPATH')) {
	exit;
}

const IR_APP_VERSION = '1.0.0';
const IR_APP_NS = 'ir-app/v1';
const IR_APP_CACHE = 'ir_app_listings_v1';
const IR_APP_PROPERTY = 'estate_property';

/* -------------------------------------------------------------------------
 * Post types for what the app sends in. They show in WP admin, not on the site.
 * ---------------------------------------------------------------------- */

add_action('init', function () {
	$common = [
		'public'             => false,
		'show_ui'            => true,
		'show_in_menu'       => true,
		'show_in_rest'       => false,
		'supports'           => ['title'],
		'capability_type'    => 'post',
		'capabilities'       => ['create_posts' => 'do_not_allow'],
		'map_meta_cap'       => true,
		'menu_position'      => 26,
	];
	register_post_type('ir_requirement', $common + [
		'labels'    => ['name' => 'App requirements', 'singular_name' => 'Requirement', 'menu_name' => 'App requirements', 'all_items' => 'All requirements'],
		'menu_icon' => 'dashicons-filter',
	]);
	register_post_type('ir_enquiry', $common + [
		'labels'    => ['name' => 'App enquiries', 'singular_name' => 'Enquiry', 'menu_name' => 'App enquiries', 'all_items' => 'All enquiries'],
		'menu_icon' => 'dashicons-email-alt',
	]);
});

/* -------------------------------------------------------------------------
 * Helpers
 * ---------------------------------------------------------------------- */

function ir_app_num($v) {
	if (is_numeric($v)) {
		return 0 + $v;
	}
	$clean = preg_replace('/[^\d.]/', '', (string) $v);
	return $clean === '' ? 0 : 0 + $clean;
}

function ir_app_term_names($post_id, $tax) {
	if (!taxonomy_exists($tax)) {
		return [];
	}
	$terms = get_the_terms($post_id, $tax);
	if (!$terms || is_wp_error($terms)) {
		return [];
	}
	return array_values(array_map(function ($t) {
		return html_entity_decode($t->name, ENT_QUOTES, 'UTF-8');
	}, $terms));
}

function ir_app_term_ids($post_id, $tax) {
	if (!taxonomy_exists($tax)) {
		return [];
	}
	$terms = get_the_terms($post_id, $tax);
	if (!$terms || is_wp_error($terms)) {
		return [];
	}
	return array_values(array_map(function ($t) {
		return (int) $t->term_id;
	}, $terms));
}

function ir_app_image_url($attachment_id, $size = 'medium_large') {
	if (!$attachment_id) {
		return '';
	}
	$src = wp_get_attachment_image_src((int) $attachment_id, $size);
	return $src ? $src[0] : '';
}

/** Gallery image ids: WP Residence keeps a comma list in meta on newer versions, attached images on older ones. */
function ir_app_gallery_ids($post_id) {
	$ids = [];
	$thumb = (int) get_post_thumbnail_id($post_id);
	if ($thumb) {
		$ids[] = $thumb;
	}
	foreach (['wpestate_property_gallery', 'image_to_attach'] as $key) {
		$raw = get_post_meta($post_id, $key, true);
		if ($raw) {
			foreach (array_filter(array_map('intval', explode(',', (string) $raw))) as $id) {
				$ids[] = $id;
			}
		}
	}
	if (count($ids) <= 1) {
		$children = get_children([
			'post_parent'    => $post_id,
			'post_type'      => 'attachment',
			'post_mime_type' => 'image',
			'orderby'        => 'menu_order',
			'order'          => 'ASC',
			'fields'         => 'ids',
			'numberposts'    => 20,
		]);
		$ids = array_merge($ids, array_map('intval', (array) $children));
	}
	return array_slice(array_values(array_unique(array_filter($ids))), 0, 20);
}

function ir_app_agent_name($post_id) {
	$agent = (int) get_post_meta($post_id, 'property_agent', true);
	if ($agent && get_post_status($agent) === 'publish') {
		return html_entity_decode(get_the_title($agent), ENT_QUOTES, 'UTF-8');
	}
	return '';
}

/** Compact listing used for the full feed: short keys keep 1,000+ listings small. */
function ir_app_compact($p) {
	$id = $p->ID;
	$m  = get_post_meta($id);
	$g  = function ($k) use ($m) {
		return isset($m[$k][0]) ? $m[$k][0] : '';
	};
	return [
		'id'     => $id,
		't'      => html_entity_decode(get_the_title($p), ENT_QUOTES, 'UTF-8'),
		'cat'    => ir_app_term_names($id, 'property_category'),
		'act'    => ir_app_term_names($id, 'property_action_category'),
		'city'   => implode(', ', ir_app_term_names($id, 'property_city')),
		'area'   => implode(', ', ir_app_term_names($id, 'property_area')),
		'state'  => implode(', ', ir_app_term_names($id, 'property_county_state')),
		'stat'   => ir_app_term_names($id, 'property_status'),
		'f'      => ir_app_term_ids($id, 'property_features'),
		'zip'    => (string) $g('property_zip'),
		'price'  => ir_app_num($g('property_price')),
		'pl'     => trim(wp_strip_all_tags((string) $g('property_label'))),
		'plb'    => trim(wp_strip_all_tags((string) $g('property_label_before'))),
		'size'   => ir_app_num($g('property_size')),
		'lot'    => ir_app_num($g('property_lot_size')),
		'beds'   => (int) ir_app_num($g('property_bedrooms')),
		'baths'  => (int) ir_app_num($g('property_bathrooms')),
		'feat'   => (int) $g('prop_featured') === 1,
		'by'     => ir_app_agent_name($id),
		'img'    => ir_app_image_url(get_post_thumbnail_id($id)),
		'date'   => get_the_date('Y-m-d', $p),
		'mod'    => get_the_modified_date('Y-m-d', $p),
	];
}

function ir_app_features_dict() {
	$out = [];
	if (!taxonomy_exists('property_features')) {
		return $out;
	}
	$terms = get_terms(['taxonomy' => 'property_features', 'hide_empty' => true]);
	if (is_wp_error($terms)) {
		return $out;
	}
	foreach ($terms as $t) {
		$out[(string) $t->term_id] = html_entity_decode($t->name, ENT_QUOTES, 'UTF-8');
	}
	return $out;
}

function ir_app_build_feed() {
	$ids = get_posts([
		'post_type'        => IR_APP_PROPERTY,
		'post_status'      => 'publish',
		'numberposts'      => -1,
		'fields'           => 'ids',
		'orderby'          => 'date',
		'order'            => 'DESC',
		'suppress_filters' => true,
	]);
	$items = [];
	foreach (array_chunk($ids, 200) as $chunk) {
		update_meta_cache('post', $chunk);
		update_object_term_cache($chunk, IR_APP_PROPERTY);
		foreach ($chunk as $id) {
			$p = get_post($id);
			if ($p) {
				$items[] = ir_app_compact($p);
			}
		}
	}
	return [
		'generated' => gmdate('c'),
		'count'     => count($items),
		'features'  => ir_app_features_dict(),
		'items'     => $items,
	];
}

function ir_app_feed() {
	$feed = get_transient(IR_APP_CACHE);
	if (!is_array($feed)) {
		$feed = ir_app_build_feed();
		set_transient(IR_APP_CACHE, $feed, 15 * MINUTE_IN_SECONDS);
	}
	return $feed;
}

function ir_app_flush_feed() {
	delete_transient(IR_APP_CACHE);
}
add_action('save_post_' . IR_APP_PROPERTY, 'ir_app_flush_feed');
add_action('deleted_post', 'ir_app_flush_feed');
add_action('trashed_post', 'ir_app_flush_feed');

function ir_app_text($v, $max = 500) {
	return mb_substr(trim(sanitize_text_field((string) $v)), 0, $max);
}

function ir_app_digits($v) {
	return preg_replace('/\D/', '', (string) $v);
}

function ir_app_client_ip() {
	return isset($_SERVER['REMOTE_ADDR']) ? sanitize_text_field(wp_unslash($_SERVER['REMOTE_ADDR'])) : '0.0.0.0';
}

/** Allows `$limit` submissions per IP per hour for a bucket. */
function ir_app_rate_ok($bucket, $limit) {
	$key   = 'ir_app_rl_' . $bucket . '_' . md5(ir_app_client_ip());
	$count = (int) get_transient($key);
	if ($count >= $limit) {
		return false;
	}
	set_transient($key, $count + 1, HOUR_IN_SECONDS);
	return true;
}

function ir_app_error($code, $message, $status = 400) {
	return new WP_Error($code, $message, ['status' => $status]);
}

/* -------------------------------------------------------------------------
 * App accounts: WordPress users with bearer tokens (hashed in user meta).
 * ---------------------------------------------------------------------- */

function ir_app_token_from_request(WP_REST_Request $req) {
	$h = $req->get_header('x_ir_token');
	if (!$h) {
		$auth = $req->get_header('authorization');
		if ($auth && stripos($auth, 'bearer ') === 0) {
			$h = trim(substr($auth, 7));
		}
	}
	return $h ? preg_replace('/[^A-Za-z0-9]/', '', $h) : '';
}

function ir_app_user(WP_REST_Request $req) {
	$token = ir_app_token_from_request($req);
	if (strlen($token) < 32) {
		return null;
	}
	$hash  = hash('sha256', $token);
	$users = get_users([
		'meta_key'     => 'ir_app_token_' . substr($hash, 0, 12),
		'meta_value'   => $hash,
		'number'       => 1,
		'count_total'  => false,
	]);
	return $users ? $users[0] : null;
}

function ir_app_issue_token($user_id) {
	$token = wp_generate_password(48, false, false);
	$hash  = hash('sha256', $token);
	update_user_meta($user_id, 'ir_app_token_' . substr($hash, 0, 12), $hash);
	// Keep the five newest tokens.
	$keys = get_user_meta($user_id, 'ir_app_token_keys', true);
	$keys = is_array($keys) ? $keys : [];
	$keys[] = 'ir_app_token_' . substr($hash, 0, 12);
	while (count($keys) > 5) {
		delete_user_meta($user_id, array_shift($keys));
	}
	update_user_meta($user_id, 'ir_app_token_keys', $keys);
	return $token;
}

function ir_app_is_staff($user) {
	return $user && (user_can($user, 'edit_others_posts') || get_user_meta($user->ID, 'ir_app_staff', true) === '1');
}

function ir_app_user_json($user) {
	return [
		'id'       => $user->ID,
		'username' => $user->user_login,
		'name'     => $user->display_name,
		'email'    => $user->user_email,
		'mobile'   => (string) get_user_meta($user->ID, 'ir_app_mobile', true),
		'role'     => (string) (get_user_meta($user->ID, 'ir_app_role', true) ?: 'Buyer'),
		'staff'    => ir_app_is_staff($user),
		'admin'    => user_can($user, 'manage_options'),
	];
}

/* -------------------------------------------------------------------------
 * Routes
 * ---------------------------------------------------------------------- */

add_action('rest_api_init', function () {
	$public = '__return_true';
	$signed = function (WP_REST_Request $r) {
		return ir_app_user($r) ? true : ir_app_error('ir_auth', 'Please sign in.', 401);
	};
	$staff = function (WP_REST_Request $r) {
		$u = ir_app_user($r);
		if (!$u) {
			return ir_app_error('ir_auth', 'Please sign in.', 401);
		}
		return ir_app_is_staff($u) ? true : ir_app_error('ir_forbidden', 'Staff accounts only.', 403);
	};

	register_rest_route(IR_APP_NS, '/ping', ['methods' => 'GET', 'permission_callback' => $public, 'callback' => function () {
		return ['ok' => true, 'version' => IR_APP_VERSION, 'listings' => post_type_exists(IR_APP_PROPERTY)];
	}]);

	register_rest_route(IR_APP_NS, '/listings', [
		[
			'methods' => 'GET', 'permission_callback' => $public,
			'callback' => function () {
				$res = new WP_REST_Response(ir_app_feed());
				$res->header('Cache-Control', 'public, max-age=300');
				return $res;
			},
		],
		['methods' => 'POST', 'permission_callback' => $signed, 'callback' => 'ir_app_submit_listing'],
	]);

	register_rest_route(IR_APP_NS, '/listings/(?P<id>\d+)', ['methods' => 'GET', 'permission_callback' => $public, 'callback' => 'ir_app_listing_detail']);
	register_rest_route(IR_APP_NS, '/requirements', ['methods' => 'POST', 'permission_callback' => $public, 'callback' => 'ir_app_submit_requirement']);
	register_rest_route(IR_APP_NS, '/enquiries', ['methods' => 'POST', 'permission_callback' => $public, 'callback' => 'ir_app_submit_enquiry']);
	register_rest_route(IR_APP_NS, '/auth/register', ['methods' => 'POST', 'permission_callback' => $public, 'callback' => 'ir_app_register']);
	register_rest_route(IR_APP_NS, '/auth/login', ['methods' => 'POST', 'permission_callback' => $public, 'callback' => 'ir_app_login']);
	register_rest_route(IR_APP_NS, '/auth/logout', ['methods' => 'POST', 'permission_callback' => $signed, 'callback' => 'ir_app_logout']);
	register_rest_route(IR_APP_NS, '/me', ['methods' => 'GET', 'permission_callback' => $signed, 'callback' => function (WP_REST_Request $r) {
		return ir_app_user_json(ir_app_user($r));
	}]);
	register_rest_route(IR_APP_NS, '/media', ['methods' => 'POST', 'permission_callback' => $signed, 'callback' => 'ir_app_upload']);
	register_rest_route(IR_APP_NS, '/leads', ['methods' => 'GET', 'permission_callback' => $staff, 'callback' => 'ir_app_leads']);
});

/* CORS: the app sends tokens in a header, never cookies, so any origin may call these routes. */
add_filter('rest_pre_serve_request', function ($served, $result, $request) {
	if (strpos($request->get_route(), '/' . IR_APP_NS) === 0) {
		header('Access-Control-Allow-Origin: *');
		header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
		header('Access-Control-Allow-Headers: Content-Type, Authorization, X-IR-Token');
		header('Access-Control-Expose-Headers: Content-Length');
	}
	return $served;
}, 20, 3);

function ir_app_listing_detail(WP_REST_Request $req) {
	$p = get_post((int) $req['id']);
	if (!$p || $p->post_type !== IR_APP_PROPERTY || $p->post_status !== 'publish') {
		return ir_app_error('ir_not_found', 'Listing not found.', 404);
	}
	$out = ir_app_compact($p);
	$content = apply_filters('the_content', $p->post_content);
	$content = preg_replace('/<(br|\/p|\/li|\/h\d)[^>]*>/i', "\n", $content);
	$text = trim(preg_replace("/\n{3,}/", "\n\n", html_entity_decode(wp_strip_all_tags($content), ENT_QUOTES, 'UTF-8')));
	$out['desc']     = $text;
	$out['address']  = trim(wp_strip_all_tags((string) get_post_meta($p->ID, 'property_address', true)));
	$out['features'] = ir_app_term_names($p->ID, 'property_features');
	$out['gallery']  = array_values(array_filter(array_map(function ($id) {
		return ir_app_image_url($id, 'large');
	}, ir_app_gallery_ids($p->ID))));
	$out['link']     = get_permalink($p);
	$out['rooms']    = (int) ir_app_num(get_post_meta($p->ID, 'property_rooms', true));
	$out['year']     = (string) get_post_meta($p->ID, 'property_year', true);
	return $out;
}

function ir_app_notify($subject, $lines) {
	$to = get_option('ir_app_notify_email') ?: get_option('admin_email');
	$body = implode("\n", array_map(function ($k, $v) {
		return $k . ': ' . (is_array($v) ? implode(', ', $v) : $v);
	}, array_keys($lines), $lines));
	wp_mail($to, '[India Residential app] ' . $subject, $body . "\n\nSee all in WP admin.");
}

function ir_app_check_human(WP_REST_Request $req, $bucket, $limit) {
	if (trim((string) $req->get_param('website')) !== '') {
		return ir_app_error('ir_spam', 'Rejected.', 400); // honeypot field the app never fills
	}
	if (!ir_app_rate_ok($bucket, $limit)) {
		return ir_app_error('ir_rate', 'Too many submissions. Please call us instead.', 429);
	}
	return true;
}

function ir_app_submit_requirement(WP_REST_Request $req) {
	$ok = ir_app_check_human($req, 'req', 10);
	if (is_wp_error($ok)) {
		return $ok;
	}
	$d = [
		'name'    => ir_app_text($req['name'], 80),
		'phone'   => ir_app_text($req['phone'], 20),
		'email'   => sanitize_email((string) $req['email']),
		'city'    => ir_app_text($req['city'], 60),
		'areas'   => array_slice(array_map(function ($a) { return ir_app_text($a, 60); }, (array) $req['areas']), 0, 20),
		'min'     => ir_app_num($req['min']),
		'max'     => ir_app_num($req['max']),
		'bhk'     => ir_app_text($req['bhk'], 3),
		'type'    => ir_app_text($req['type'], 40),
		'listing' => ir_app_text($req['listing'], 40),
		'sqft'    => ir_app_num($req['sqft']),
		'poss'    => ir_app_text($req['poss'], 20),
		'amen'    => array_slice(array_map(function ($a) { return ir_app_text($a, 60); }, (array) $req['amen']), 0, 30),
		'matches' => array_slice(array_map('intval', (array) $req['matches']), 0, 10),
	];
	if (mb_strlen($d['name']) < 2 || strlen(ir_app_digits($d['phone'])) < 10 || !$d['city']) {
		return ir_app_error('ir_invalid', 'Name, a 10-digit mobile number and city are required.');
	}
	$user = ir_app_user($req);
	$need = trim(($d['bhk'] ? $d['bhk'] . ' BHK ' : '') . ($d['type'] && $d['type'] !== 'Any' ? $d['type'] : 'home') . ' in ' . ($d['areas'] ? implode(', ', $d['areas']) : $d['city']));
	$id = wp_insert_post([
		'post_type'   => 'ir_requirement',
		'post_status' => 'publish',
		'post_title'  => $d['name'] . ' · ' . $need,
		'post_author' => $user ? $user->ID : 0,
	], true);
	if (is_wp_error($id)) {
		return ir_app_error('ir_save', 'Could not save. Please try again.', 500);
	}
	update_post_meta($id, 'ir_data', $d);
	update_post_meta($id, 'ir_status', 'New');
	ir_app_notify('New requirement from ' . $d['name'], [
		'Name' => $d['name'], 'Mobile' => $d['phone'], 'Email' => $d['email'], 'Needs' => $need,
		'Budget (lakh)' => ($d['min'] ?: 'any') . ' to ' . ($d['max'] ?: 'any'), 'Min. size (sq ft)' => $d['sqft'] ?: 'any',
		'Possession' => $d['poss'], 'Listing type' => $d['listing'], 'Amenities' => $d['amen'],
		'Best matches' => array_map(function ($pid) { return get_the_title($pid) . ' ' . get_permalink($pid); }, $d['matches']),
	]);
	return ['id' => $id, 'ok' => true];
}

function ir_app_submit_enquiry(WP_REST_Request $req) {
	$ok = ir_app_check_human($req, 'enq', 20);
	if (is_wp_error($ok)) {
		return $ok;
	}
	$kinds = ['Enquiry', 'Site visit', 'Contact'];
	$d = [
		'kind'  => in_array($req['kind'], $kinds, true) ? $req['kind'] : 'Enquiry',
		'name'  => ir_app_text($req['name'], 80),
		'phone' => ir_app_text($req['phone'], 20),
		'email' => sanitize_email((string) $req['email']),
		'pid'   => (int) $req['pid'],
		'day'   => ir_app_text($req['day'], 40),
		'time'  => ir_app_text($req['time'], 20),
		'msg'   => mb_substr(sanitize_textarea_field((string) $req['msg']), 0, 2000),
	];
	if (mb_strlen($d['name']) < 2 || strlen(ir_app_digits($d['phone'])) < 10) {
		return ir_app_error('ir_invalid', 'Name and a 10-digit mobile number are required.');
	}
	$prop = $d['pid'] ? get_post($d['pid']) : null;
	if ($prop && $prop->post_type !== IR_APP_PROPERTY) {
		$prop = null;
		$d['pid'] = 0;
	}
	$user = ir_app_user($req);
	$id = wp_insert_post([
		'post_type'   => 'ir_enquiry',
		'post_status' => 'publish',
		'post_title'  => $d['kind'] . ' · ' . $d['name'] . ($prop ? ' · ' . get_the_title($prop) : ''),
		'post_author' => $user ? $user->ID : 0,
	], true);
	if (is_wp_error($id)) {
		return ir_app_error('ir_save', 'Could not save. Please try again.', 500);
	}
	update_post_meta($id, 'ir_data', $d);
	update_post_meta($id, 'ir_status', 'New');
	ir_app_notify($d['kind'] . ' from ' . $d['name'], [
		'Type' => $d['kind'], 'Name' => $d['name'], 'Mobile' => $d['phone'], 'Email' => $d['email'],
		'Property' => $prop ? get_the_title($prop) . ' ' . get_permalink($prop) : 'General',
		'Day' => $d['day'], 'Time' => $d['time'], 'Message' => $d['msg'],
	]);
	return ['id' => $id, 'ok' => true];
}

function ir_app_register(WP_REST_Request $req) {
	if (!ir_app_rate_ok('reg', 5)) {
		return ir_app_error('ir_rate', 'Too many attempts. Try again later.', 429);
	}
	$username = sanitize_user((string) $req['username'], true);
	$email    = sanitize_email((string) $req['email']);
	$mobile   = ir_app_text($req['mobile'], 20);
	$password = (string) $req['password'];
	$roles    = ['Buyer', 'Owner', 'Agent', 'Builder'];
	$role     = in_array($req['role'], $roles, true) ? $req['role'] : 'Buyer';
	if (strlen($username) < 3) {
		return ir_app_error('ir_invalid', 'Username needs at least 3 letters or numbers.');
	}
	if (!is_email($email)) {
		return ir_app_error('ir_invalid', 'Enter a valid email address.');
	}
	if (strlen(ir_app_digits($mobile)) < 10) {
		return ir_app_error('ir_invalid', 'Enter a 10-digit mobile number.');
	}
	if (strlen($password) < 6) {
		return ir_app_error('ir_invalid', 'Password needs at least 6 characters.');
	}
	if (username_exists($username)) {
		return ir_app_error('ir_taken', 'That username is taken.', 409);
	}
	if (email_exists($email)) {
		return ir_app_error('ir_taken', 'An account with that email already exists. Log in instead.', 409);
	}
	$id = wp_insert_user([
		'user_login' => $username,
		'user_email' => $email,
		'user_pass'  => $password,
		'role'       => get_option('default_role', 'subscriber'),
	]);
	if (is_wp_error($id)) {
		return ir_app_error('ir_save', $id->get_error_message(), 400);
	}
	update_user_meta($id, 'ir_app_mobile', $mobile);
	update_user_meta($id, 'ir_app_role', $role);
	if ($role === 'Agent' || $role === 'Builder') {
		ir_app_notify('New ' . $role . ' account: ' . $username, ['Username' => $username, 'Email' => $email, 'Mobile' => $mobile,
			'Action' => 'To give this account the agent desk, tick "App staff" on their user profile in WP admin.']);
	}
	$user = get_user_by('id', $id);
	return ['token' => ir_app_issue_token($id), 'user' => ir_app_user_json($user)];
}

function ir_app_login(WP_REST_Request $req) {
	if (!ir_app_rate_ok('login', 20)) {
		return ir_app_error('ir_rate', 'Too many attempts. Try again later.', 429);
	}
	$login = trim((string) $req['login']);
	if (is_email($login)) {
		$u = get_user_by('email', $login);
		$login = $u ? $u->user_login : $login;
	}
	$user = wp_authenticate($login, (string) $req['password']);
	if (is_wp_error($user)) {
		return ir_app_error('ir_login', 'Username or password is incorrect.', 401);
	}
	return ['token' => ir_app_issue_token($user->ID), 'user' => ir_app_user_json($user)];
}

function ir_app_logout(WP_REST_Request $req) {
	$user = ir_app_user($req);
	$hash = hash('sha256', ir_app_token_from_request($req));
	delete_user_meta($user->ID, 'ir_app_token_' . substr($hash, 0, 12));
	return ['ok' => true];
}

function ir_app_upload(WP_REST_Request $req) {
	if (!ir_app_rate_ok('upload', 60)) {
		return ir_app_error('ir_rate', 'Too many uploads. Try again later.', 429);
	}
	$files = $req->get_file_params();
	if (empty($files['file'])) {
		return ir_app_error('ir_invalid', 'No file received.');
	}
	$f = $files['file'];
	if ($f['size'] > 8 * MB_IN_BYTES) {
		return ir_app_error('ir_invalid', 'Each photo must be under 8 MB.');
	}
	$type = wp_check_filetype_and_ext($f['tmp_name'], $f['name']);
	if (!in_array($type['type'], ['image/jpeg', 'image/png', 'image/webp'], true)) {
		return ir_app_error('ir_invalid', 'Photos must be JPEG, PNG or WebP.');
	}
	require_once ABSPATH . 'wp-admin/includes/file.php';
	require_once ABSPATH . 'wp-admin/includes/media.php';
	require_once ABSPATH . 'wp-admin/includes/image.php';
	$user = ir_app_user($req);
	wp_set_current_user($user->ID);
	$_FILES = ['file' => $f];
	$id = media_handle_upload('file', 0, [], ['test_form' => false, 'action' => 'ir_app_upload']);
	if (is_wp_error($id)) {
		return ir_app_error('ir_upload', $id->get_error_message(), 400);
	}
	update_post_meta($id, 'ir_app_uploaded_by', $user->ID);
	return ['id' => $id, 'url' => ir_app_image_url($id, 'large')];
}

function ir_app_set_terms($post_id, $tax, $names) {
	if (!taxonomy_exists($tax)) {
		return;
	}
	$names = array_filter(array_map('trim', (array) $names));
	if ($names) {
		wp_set_object_terms($post_id, $names, $tax, false);
	}
}

function ir_app_submit_listing(WP_REST_Request $req) {
	if (!post_type_exists(IR_APP_PROPERTY)) {
		return ir_app_error('ir_unavailable', 'Listings are not available on this site.', 503);
	}
	if (!ir_app_rate_ok('listing', 10)) {
		return ir_app_error('ir_rate', 'Too many listings today. Please contact us.', 429);
	}
	$user  = ir_app_user($req);
	$title = ir_app_text($req['title'], 150);
	$price = ir_app_num($req['price']);
	$size  = ir_app_num($req['size']);
	if (mb_strlen($title) < 3 || !$price || !$size) {
		return ir_app_error('ir_invalid', 'Title, price and size are required.');
	}
	$photos = array_values(array_filter(array_map('intval', (array) $req['photos']), function ($pid) use ($user) {
		return get_post_type($pid) === 'attachment' && (int) get_post_meta($pid, 'ir_app_uploaded_by', true) === $user->ID;
	}));
	$id = wp_insert_post([
		'post_type'    => IR_APP_PROPERTY,
		'post_status'  => 'pending', // the client reviews and publishes it in WP admin
		'post_title'   => $title,
		'post_content' => sanitize_textarea_field((string) $req['description']),
		'post_author'  => $user->ID,
	], true);
	if (is_wp_error($id)) {
		return ir_app_error('ir_save', 'Could not save the listing.', 500);
	}
	update_post_meta($id, 'property_price', $price);
	update_post_meta($id, 'property_size', $size);
	update_post_meta($id, 'property_bedrooms', (int) $req['beds']);
	update_post_meta($id, 'property_bathrooms', (int) $req['baths']);
	update_post_meta($id, 'property_address', ir_app_text($req['address'], 200));
	update_post_meta($id, 'property_zip', ir_app_text($req['zip'], 10));
	update_post_meta($id, 'ir_app_submitted', ['by' => $user->user_login, 'builder' => ir_app_text($req['builder'], 100), 'status' => ir_app_text($req['status'], 20)]);
	ir_app_set_terms($id, 'property_category', [ir_app_text($req['category'], 60)]);
	ir_app_set_terms($id, 'property_action_category', [ir_app_text($req['listing'], 60)]);
	ir_app_set_terms($id, 'property_city', [ir_app_text($req['city'], 60)]);
	ir_app_set_terms($id, 'property_area', [ir_app_text($req['area'], 60)]);
	ir_app_set_terms($id, 'property_features', array_map(function ($a) { return ir_app_text($a, 60); }, array_slice((array) $req['features'], 0, 30)));
	if ($photos) {
		set_post_thumbnail($id, $photos[0]);
		foreach ($photos as $pid) {
			wp_update_post(['ID' => $pid, 'post_parent' => $id]);
		}
		update_post_meta($id, 'wpestate_property_gallery', implode(',', $photos));
	}
	ir_app_notify('New listing submitted: ' . $title, [
		'By' => $user->user_login, 'Mobile' => get_user_meta($user->ID, 'ir_app_mobile', true), 'Price' => $price, 'Size' => $size,
		'Review' => admin_url('post.php?post=' . $id . '&action=edit'),
	]);
	return ['id' => $id, 'status' => 'pending'];
}

function ir_app_leads(WP_REST_Request $req) {
	$map = function ($type) {
		return array_map(function ($p) {
			$d = get_post_meta($p->ID, 'ir_data', true);
			return array_merge(is_array($d) ? $d : [], [
				'id'     => $p->ID,
				'at'     => get_the_date('Y-m-d', $p),
				'status' => (string) (get_post_meta($p->ID, 'ir_status', true) ?: 'New'),
			]);
		}, get_posts(['post_type' => $type, 'post_status' => 'publish', 'numberposts' => 300, 'orderby' => 'date', 'order' => 'DESC']));
	};
	return ['requirements' => $map('ir_requirement'), 'enquiries' => $map('ir_enquiry')];
}

/* -------------------------------------------------------------------------
 * WP admin: readable list columns, a details box, lead status, staff flag.
 * ---------------------------------------------------------------------- */

foreach (['ir_requirement', 'ir_enquiry'] as $ir_type) {
	add_filter("manage_{$ir_type}_posts_columns", function () {
		return ['cb' => '<input type="checkbox" />', 'title' => 'Lead', 'ir_phone' => 'Mobile', 'ir_status' => 'Status', 'date' => 'Received'];
	});
	add_action("manage_{$ir_type}_posts_custom_column", function ($col, $post_id) {
		$d = get_post_meta($post_id, 'ir_data', true);
		if ($col === 'ir_phone' && is_array($d)) {
			$tel = ir_app_digits($d['phone'] ?? '');
			echo '<a href="tel:' . esc_attr($tel) . '">' . esc_html($d['phone'] ?? '') . '</a>';
		}
		if ($col === 'ir_status') {
			echo esc_html(get_post_meta($post_id, 'ir_status', true) ?: 'New');
		}
	}, 10, 2);
}

add_action('add_meta_boxes', function () {
	foreach (['ir_requirement', 'ir_enquiry'] as $type) {
		add_meta_box('ir_app_details', 'Details from the app', 'ir_app_details_box', $type, 'normal', 'high');
	}
});

function ir_app_details_box($post) {
	$d = get_post_meta($post->ID, 'ir_data', true);
	$status = get_post_meta($post->ID, 'ir_status', true) ?: 'New';
	wp_nonce_field('ir_app_status', 'ir_app_status_nonce');
	echo '<p><label><strong>Status</strong> <select name="ir_status">';
	foreach (['New', 'Called', 'Site visit booked', 'Closed'] as $s) {
		echo '<option' . selected($status, $s, false) . '>' . esc_html($s) . '</option>';
	}
	echo '</select></label></p><table class="widefat striped"><tbody>';
	foreach ((array) $d as $k => $v) {
		if ($k === 'matches') {
			$v = implode('<br>', array_map(function ($pid) {
				return '<a href="' . esc_url(get_permalink($pid)) . '" target="_blank">' . esc_html(get_the_title($pid)) . '</a>';
			}, (array) $v));
			echo '<tr><th>Best matches when sent</th><td>' . wp_kses_post($v) . '</td></tr>';
			continue;
		}
		if ($k === 'pid' && $v) {
			echo '<tr><th>Property</th><td><a href="' . esc_url(get_permalink($v)) . '" target="_blank">' . esc_html(get_the_title($v)) . '</a></td></tr>';
			continue;
		}
		echo '<tr><th style="width:180px">' . esc_html(ucfirst($k)) . '</th><td>' . esc_html(is_array($v) ? implode(', ', $v) : (string) $v) . '</td></tr>';
	}
	echo '</tbody></table>';
}

add_action('save_post', function ($post_id) {
	if (!isset($_POST['ir_app_status_nonce']) || !wp_verify_nonce(sanitize_text_field(wp_unslash($_POST['ir_app_status_nonce'])), 'ir_app_status')) {
		return;
	}
	if (!current_user_can('edit_post', $post_id) || !isset($_POST['ir_status'])) {
		return;
	}
	update_post_meta($post_id, 'ir_status', sanitize_text_field(wp_unslash($_POST['ir_status'])));
});

$ir_staff_field = function ($user) {
	if (!current_user_can('edit_users')) {
		return;
	}
	$on = get_user_meta($user->ID, 'ir_app_staff', true) === '1';
	echo '<h2>India Residential app</h2><table class="form-table"><tr><th>App staff</th><td><label><input type="checkbox" name="ir_app_staff" value="1"' . checked($on, true, false) . '> Can open the agent desk in the app</label>';
	echo '<p class="description">App role: ' . esc_html(get_user_meta($user->ID, 'ir_app_role', true) ?: '—') . ' · Mobile: ' . esc_html(get_user_meta($user->ID, 'ir_app_mobile', true) ?: '—') . '</p></td></tr></table>';
};
add_action('show_user_profile', $ir_staff_field);
add_action('edit_user_profile', $ir_staff_field);
$ir_staff_save = function ($user_id) {
	if (!current_user_can('edit_users')) {
		return;
	}
	update_user_meta($user_id, 'ir_app_staff', empty($_POST['ir_app_staff']) ? '0' : '1');
};
add_action('personal_options_update', $ir_staff_save);
add_action('edit_user_profile_update', $ir_staff_save);

/* -------------------------------------------------------------------------
 * Settings > General: where lead emails go
 * ---------------------------------------------------------------------- */

add_action('admin_init', function () {
	register_setting('general', 'ir_app_notify_email', ['type' => 'string', 'sanitize_callback' => 'sanitize_email', 'default' => '']);
	add_settings_field('ir_app_notify_email', 'App leads email', function () {
		printf(
			'<input type="email" class="regular-text" id="ir_app_notify_email" name="ir_app_notify_email" value="%s" placeholder="%s"><p class="description">Requirements, enquiries, new listings and agent sign-ups from the app are emailed here. Leave empty to use the administration email address.</p>',
			esc_attr(get_option('ir_app_notify_email')),
			esc_attr(get_option('admin_email'))
		);
	}, 'general', 'default', ['label_for' => 'ir_app_notify_email']);
});

/* -------------------------------------------------------------------------
 * Admin side of the app: lead status, listing review, users
 * ---------------------------------------------------------------------- */

const IR_APP_STATUSES = ['New', 'Called', 'Site visit booked', 'Closed'];

function ir_app_perm_staff(WP_REST_Request $r) {
	$u = ir_app_user($r);
	if (!$u) {
		return ir_app_error('ir_auth', 'Please sign in.', 401);
	}
	return ir_app_is_staff($u) ? true : ir_app_error('ir_forbidden', 'Staff accounts only.', 403);
}

function ir_app_perm_admin(WP_REST_Request $r) {
	$u = ir_app_user($r);
	if (!$u) {
		return ir_app_error('ir_auth', 'Please sign in.', 401);
	}
	return user_can($u, 'manage_options') ? true : ir_app_error('ir_forbidden', 'Administrators only.', 403);
}

add_action('rest_api_init', function () {
	register_rest_route(IR_APP_NS, '/leads/(?P<id>\d+)', ['methods' => 'POST', 'permission_callback' => 'ir_app_perm_staff', 'callback' => 'ir_app_lead_status']);
	register_rest_route(IR_APP_NS, '/pending', ['methods' => 'GET', 'permission_callback' => 'ir_app_perm_staff', 'callback' => 'ir_app_pending']);
	register_rest_route(IR_APP_NS, '/pending/(?P<id>\d+)', ['methods' => 'POST', 'permission_callback' => 'ir_app_perm_staff', 'callback' => 'ir_app_review']);
	register_rest_route(IR_APP_NS, '/users', ['methods' => 'GET', 'permission_callback' => 'ir_app_perm_staff', 'callback' => 'ir_app_users']);
	register_rest_route(IR_APP_NS, '/users/(?P<id>\d+)', ['methods' => 'POST', 'permission_callback' => 'ir_app_perm_admin', 'callback' => 'ir_app_set_staff']);
});

function ir_app_lead_status(WP_REST_Request $req) {
	$p = get_post((int) $req['id']);
	if (!$p || !in_array($p->post_type, ['ir_requirement', 'ir_enquiry'], true)) {
		return ir_app_error('ir_not_found', 'Lead not found.', 404);
	}
	$status = (string) $req['status'];
	if (!in_array($status, IR_APP_STATUSES, true)) {
		return ir_app_error('ir_invalid', 'Unknown status.');
	}
	update_post_meta($p->ID, 'ir_status', $status);
	return ['id' => $p->ID, 'status' => $status];
}

function ir_app_pending() {
	if (!post_type_exists(IR_APP_PROPERTY)) {
		return [];
	}
	$posts = get_posts(['post_type' => IR_APP_PROPERTY, 'post_status' => 'pending', 'numberposts' => 100, 'orderby' => 'date', 'order' => 'DESC']);
	return array_map(function ($p) {
		$out  = ir_app_compact($p);
		$sub  = get_post_meta($p->ID, 'ir_app_submitted', true);
		$user = get_user_by('id', $p->post_author);
		$out['desc']    = wp_strip_all_tags($p->post_content);
		$out['address'] = (string) get_post_meta($p->ID, 'property_address', true);
		$out['gallery'] = array_values(array_filter(array_map(function ($id) {
			return ir_app_image_url($id, 'large');
		}, ir_app_gallery_ids($p->ID))));
		$out['sub']     = [
			'username' => $user ? $user->user_login : '',
			'mobile'   => $user ? (string) get_user_meta($user->ID, 'ir_app_mobile', true) : '',
			'email'    => $user ? $user->user_email : '',
			'builder'  => is_array($sub) ? (string) ($sub['builder'] ?? '') : '',
			'status'   => is_array($sub) ? (string) ($sub['status'] ?? '') : '',
		];
		return $out;
	}, $posts);
}

function ir_app_review(WP_REST_Request $req) {
	$p = get_post((int) $req['id']);
	if (!$p || $p->post_type !== IR_APP_PROPERTY || $p->post_status !== 'pending') {
		return ir_app_error('ir_not_found', 'No pending listing with that id.', 404);
	}
	$action = (string) $req['action'];
	if ($action === 'publish') {
		wp_update_post(['ID' => $p->ID, 'post_status' => 'publish']);
	} elseif ($action === 'reject') {
		wp_trash_post($p->ID); // recoverable from Trash in WP admin
	} else {
		return ir_app_error('ir_invalid', 'Action must be publish or reject.');
	}
	ir_app_flush_feed();
	return ['id' => $p->ID, 'status' => $action === 'publish' ? 'publish' : 'trash'];
}

function ir_app_users() {
	$users = get_users(['number' => 300, 'orderby' => 'registered', 'order' => 'DESC']);
	return array_map(function ($u) {
		return array_merge(ir_app_user_json($u), ['registered' => mysql2date('Y-m-d', $u->user_registered)]);
	}, $users);
}

function ir_app_set_staff(WP_REST_Request $req) {
	$u = get_user_by('id', (int) $req['id']);
	if (!$u) {
		return ir_app_error('ir_not_found', 'User not found.', 404);
	}
	update_user_meta($u->ID, 'ir_app_staff', $req['staff'] ? '1' : '0');
	return ir_app_user_json(get_user_by('id', $u->ID));
}
