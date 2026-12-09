import { asset, resolve } from '$app/paths';
import * as m from '#lib/paraglide/messages.js';
import { baseLocale, locales } from '#lib/paraglide/runtime.js';

const data = {
	name: m.app_title({}, { locale: baseLocale }),
	description: m.app_description({}, { locale: baseLocale }),
	description_localized: Object.fromEntries(
		locales.map((locale) => [locale, m.app_description({}, { locale })])
	),
	categories: ['video', 'photo'],
	start_url: resolve('/'),
	theme_color: '#ffffff',
	background_color: '#ffffff',
	display: 'standalone',
	display_override: ['standalone'],
	icons: [
		{
			src: asset('icons/icon-192.png'),
			type: 'image/png',
			sizes: '192x192'
		},
		{
			src: asset('icons/icon-512-mask.png'),
			type: 'image/png',
			sizes: '512x512',
			purpose: 'maskable'
		},
		{
			src: asset('icons/icon-512.png'),
			type: 'image/png',
			sizes: '512x512'
		}
	],
	screenshots: [
		{
			src: asset('screenshots/screenshot-narrow.png'),
			sizes: '390x945',
			type: 'image/png',
			form_factor: 'narrow'
		},
		{
			src: asset('screenshots/screenshot-wide.png'),
			sizes: '1280x720',
			type: 'image/png',
			form_factor: 'wide'
		}
	]
};

export const prerender = true;

export function GET() {
	return new Response(JSON.stringify(data), {
		headers: {
			'Content-Type': 'application/manifest+json'
		}
	});
}
