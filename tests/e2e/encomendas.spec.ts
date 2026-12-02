import { test, expect } from '@playwright/test';

test.describe('Encomendas — fluxo de entrada e consulta', () => {
  test.beforeEach(async ({ page }) => {
    // Login como porteiro
    await page.goto('/login');
    await page.waitForTimeout(2000);
    await page.fill('input[type="email"]', 'portaria@parquedasflores.com.br');
    await page.fill('input[type="password"]', 'portaria123');
    await page.click('button[type="submit"]');
    await page.waitForURL(/\/portaria/, { timeout: 15000 });
  });

  test('ver resumo de quantas encomendas chegaram', async ({ page }) => {
    await page.goto('/portaria');
    await page.waitForTimeout(2000);
    // Deve mostrar cards de resumo com números
    await expect(page.locator('text=/Recebida|Notificada|Retirada|Devolvida|Extraviada/')).toBeVisible({ timeout: 10000 });
  });

  test('cadastrar nova encomenda na portaria', async ({ page }) => {
    await page.goto('/encomendas');
    await page.waitForTimeout(2000);

    // Clicar em nova encomenda
    await page.click('text=/nova encomenda|+|adicionar/i', { timeout: 10000 });

    // Preencher formulário
    await page.fill('input[name="codigoRastreamento"], input[placeholder*="rastreio"], input[placeholder*="Rastreamento"]', 'TEST123456');
    await page.fill('input[name="observacoes"], textarea[name="observacoes"]', 'Encomenda de teste E2E');

    // Salvar
    await page.click('button[type="submit"], text=/salvar|cadastrar|registrar/i');

    // Deve aparecer na lista ou mostrar sucesso
    await page.waitForTimeout(2000);
    await expect(page.locator('text=/TEST123456|sucesso|cadastrada|registrada/i')).toBeVisible({ timeout: 10000 });
  });

  test('filtrar encomendas por status', async ({ page }) => {
    await page.goto('/encomendas');
    await page.waitForTimeout(2000);

    // Selecionar filtro de status
    await page.click('select[name="status"], [role="combobox"]', { timeout: 10000 });
    await page.selectOption('select[name="status"]', 'RECEBIDA');
    await page.waitForTimeout(1000);

    // Deve mostrar apenas recebidas
    await expect(page.locator('text=RECEBIDA')).toBeVisible({ timeout: 5000 });
  });
});