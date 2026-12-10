import {expect, test} from '@playwright/test';
import {spawn, type ChildProcess} from 'node:child_process';
import path from 'node:path';
import {initialWorkspace} from '../../src/storage/model';

const port = Number(process.env.TYPEALOT_TEST_PORT || '30000') + 4;
const origin = `http://127.0.0.1:${port}`;
let server: ChildProcess;

test.beforeAll(async () => {
    server = spawn(process.execPath, ['server/sync-server.mjs'], {
        cwd: process.cwd(),
        env: {...process.env, TYPEALOT_SYNC_PORT: String(port), TYPEALOT_SYNC_DIRECTORY: path.join(process.cwd(), 'test-results', `solo-${Date.now()}`)},
        stdio: ['ignore', 'pipe', 'pipe']
    });
    await new Promise<void>((resolve, reject) => {
        server.stdout!.once('data', () => resolve());
        server.once('error', reject);
        server.once('exit', code => reject(Error(`Server exited: ${code}`)));
    });
});
test.afterAll(() => server?.kill());

test('one user can repeatedly edit a canvas object without a sync conflict', async ({page, request}) => {
    const workspace = initialWorkspace();
    expect((await request.put(`${origin}/workspace`, {headers: {'If-None-Match': '*'}, data: workspace})).ok()).toBe(true);
    await page.goto('/');
    await page.getByRole('navigation').getByRole('button', {name: 'Настройки', exact: true}).click();
    await page.getByLabel('IP или домен сервера').fill(`127.0.0.1:${port}`);
    await expect(page.locator('.sync-settings').getByRole('status')).toHaveText('Синхронизировано');
    await page.getByRole('navigation').getByRole('button', {name: 'Холсты', exact: true}).click();
    await page.getByRole('button', {name: 'Фигура', exact: true}).click();
    const text = page.getByLabel('Текст фигуры');
    await text.click();
    await page.waitForTimeout(1000);
    let delayed = false;
    await page.route(`${origin}/workspace`, async route => {
        if (!delayed && route.request().method() === 'GET') {
            delayed = true;
            await new Promise(resolve => setTimeout(resolve, 900));
        }
        await route.continue();
    });
    for (let index = 0; index < 30; index++) {
        await text.fill(`Canvas edit ${index}`);
        if (index === 2) await page.evaluate(() => window.dispatchEvent(new Event('focus')));
        await page.waitForTimeout(100);
        await expect(page.getByRole('dialog')).toHaveCount(0);
    }
    expect(delayed).toBe(true);
    await expect.poll(async () => JSON.stringify(await (await request.get(`${origin}/workspace`)).json())).toContain('Canvas edit 29');
});
