/**
 * End-to-end smoke test against the production build (vite preview).
 * Usage: npm run build && npm run test:e2e
 * Requires Playwright + Chromium available on the machine.
 */
const { spawn } = require('node:child_process');
const { chromium } = require('playwright');

const PORT = 4179;
const URL = `http://localhost:${PORT}/`;
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

(async () => {
  const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 2500));
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'America/Fortaleza', locale: 'pt-BR' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('dialog', (d) => d.accept());
  const go = async (r) => { await page.goto(`${URL}#${r}`); await page.waitForTimeout(600); };
  try {
    await page.goto(URL);
    await page.getByRole('button', { name: 'Continuar' }).click();
    await page.getByRole('button', { name: 'Começar' }).click();
    await page.waitForTimeout(600);
    check('onboarding completes', await page.getByLabel('Minha recuperação hoje').isVisible());
    check('recovery shows no score on first run', (await page.getByRole('img', { name: 'Recuperação: sem dados' }).count()) > 0);

    // Food logging
    await go('/nutricao');
    await page.getByRole('button', { name: 'Adicionar' }).nth(2).click(); // Almoço
    await page.getByLabel('Buscar alimento').fill('frango peito grelhado');
    await page.waitForTimeout(500);
    await page.getByText('Frango, peito, sem pele, grelhado').first().click();
    await page.locator('dialog[open]').getByRole('button', { name: 'Adicionar', exact: true }).click();
    await page.waitForTimeout(400);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
    check('food log appears in diary', await page.getByText('Frango, peito, sem pele, grelhado').first().isVisible());
    const kcal = await page.locator('text=/de 2\\.450 kcal/').first().locator('..').textContent();
    check('daily energy updates from TACO value (159 kcal)', /159/.test(kcal ?? ''), kcal ?? '');

    // Hydration
    await go('/hidratacao');
    await page.getByRole('button', { name: '+500' }).click();
    await page.waitForTimeout(300);
    check('water quick-add', (await page.locator('main').textContent()).includes('500'));

    // Check-in
    await go('/recuperacao/checkin');
    for (const group of ['Quão descansado você acordou?', 'Energia física', 'Energia mental', 'Estresse', 'Motivação para treinar', 'Sonolência durante o dia']) {
      await page.getByRole('radiogroup', { name: group }).getByRole('radio', { name: group === 'Estresse' || group === 'Sonolência durante o dia' ? '2' : '4' }).click();
    }
    await page.getByRole('button', { name: 'Salvar check-in' }).click();
    await page.waitForTimeout(600);
    check('check-in saved and sleep diary opened', page.url().includes('/sono/registro'));

    // Sleep diary (defaults 22:00/22:15 → 06:30)
    await page.getByRole('radiogroup', { name: 'Qualidade do sono' }).getByRole('radio', { name: '4' }).click();
    await page.getByRole('button', { name: 'Salvar' }).click();
    await page.waitForTimeout(600);
    // defaults from the 23:30 schedule: in bed 23:15, try 23:30 → wake 07:30; 15 min latency → 7 h 45 asleep, 8 h 15 in bed
    const sleepTxt = await page.locator('main').textContent();
    check('sleep log saved across midnight (23:30 → 07:30, 7 h 45 asleep)', sleepTxt.includes('7h45') && sleepTxt.includes('8h15') && sleepTxt.includes('23:30–07:30'));

    await go('/');
    const ring = await page.getByRole('img', { name: /Recuperação \d+ de 100/ }).count();
    check('recovery estimate computed once check-in + sleep exist', ring > 0);

    // Training
    await go('/treino');
    // training days show "Iniciar <code>"; recovery days offer manual session buttons
    const start = page.getByRole('button', { name: /^Iniciar / });
    if (await start.count()) await start.first().click();
    else await page.getByRole('button', { name: 'Upper A', exact: true }).click();
    await page.waitForTimeout(600);
    const inputs = page.locator('main input[inputmode="decimal"]');
    await inputs.nth(0).fill('40');
    await page.getByRole('button', { name: 'Registrar série' }).first().click();
    await page.waitForTimeout(400);
    check('working set logged + rest timer shown', await page.getByRole('timer').isVisible());
    await page.getByRole('button', { name: /Pular|Fechar/ }).click();
    await page.getByRole('button', { name: 'Concluir' }).first().click();
    await page.locator('dialog[open]').getByRole('button', { name: 'Concluir' }).click();
    await page.waitForTimeout(600);
    check('session completed', (await page.locator('main').textContent()).includes('Concluído hoje'));

    // Supplements: creatine + duplicate prevention
    await go('/suplementos/creatina');
    await page.getByRole('button', { name: 'Registrar' }).first().click();
    await page.waitForTimeout(400);
    check('creatine intake registered', await page.getByText('Tomado').first().isVisible());

    // Persistence across reload
    await page.reload();
    await page.waitForTimeout(1000);
    await go('/nutricao');
    check('data persists after reload (IndexedDB)', await page.getByText('Frango, peito, sem pele, grelhado').first().isVisible());

    // Every route renders without errors
    for (const r of ['/sono', '/sono/nao-reparador', '/relatorios', '/nutricao/micros', '/nutricao/adaptativa', '/corpo', '/config']) {
      await go(r);
    }
    check('no runtime/console errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  } catch (e) {
    check('unexpected exception', false, String(e).slice(0, 300));
  } finally {
    await browser.close();
    server.kill();
  }
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - failed}/${results.length} checks passed`);
  process.exit(failed ? 1 : 0);
})();
