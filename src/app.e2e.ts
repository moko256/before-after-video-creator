import { expect, test } from '@playwright/test';

test('screenshots the app', async ({ page }) => {
	await page.goto('/');
	await expect(page.getByRole('button', { name: '生成' })).toBeVisible();
	const image = await page.screenshot();
	expect(image.byteLength).toBeGreaterThan(1000);
});
