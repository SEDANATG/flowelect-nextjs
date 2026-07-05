import { test, expect } from '@playwright/test';

test.describe('Homepage', () => {
  test('loads successfully and shows HCTE branding', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/HCTE|FlowElect/i);
    await expect(page.locator('h1')).toContainText(/Haut Conseil|Togolais/i);
  });

  test('has working navigation links', async ({ page }) => {
    await page.goto('/');
    const nav = page.locator('nav');
    await expect(nav).toBeVisible();
  });
});

test.describe('Auth page', () => {
  test('loads the OTP auth page', async ({ page }) => {
    await page.goto('/auth');
    await expect(page.locator('text=Connexion')).toBeVisible();
  });
});
