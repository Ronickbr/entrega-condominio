import { test, expect } from '@playwright/test';

test.describe('Autenticação', () => {
  test('página de login carrega', async ({ page }) => {
    await page.goto('/login');
    await page.waitForTimeout(3000);
    await expect(page.locator('input[type="email"]')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('input[type="password"]')).toBeVisible();
    await expect(page.locator('button[type="submit"]')).toBeVisible();
  });

  test('login com credenciais inválidas mantém na tela de login', async ({ page }) => {
    await page.goto('/login');
    await page.waitForTimeout(3000);
    await expect(page.locator('input[type="email"]')).toBeVisible({ timeout: 15000 });
    await page.fill('input[type="email"]', 'invalido@teste.com');
    await page.fill('input[type="password"]', 'senhaerrada');
    await page.click('button[type="submit"]');
    await page.waitForTimeout(3000);
    // Deve permanecer na página de login (não navegar para /portaria)
    await expect(page).toHaveURL(/\/login/);
  });

  test('login com credenciais válidas redireciona para portaria', async ({ page }) => {
    await page.goto('/login');
    await page.waitForTimeout(3000);
    await expect(page.locator('input[type="email"]')).toBeVisible({ timeout: 15000 });
    await page.fill('input[type="email"]', 'portaria@parquedasflores.com.br');
    await page.fill('input[type="password"]', 'portaria123');
    await page.click('button[type="submit"]');
    await page.waitForURL(/\/portaria/, { timeout: 15000 });
    await expect(page).toHaveURL(/\/portaria/);
  });
});