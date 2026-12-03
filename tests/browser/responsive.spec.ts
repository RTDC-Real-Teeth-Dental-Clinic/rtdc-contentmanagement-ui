import { expect, test, type Page, type Locator } from '@playwright/test';
import { editorPath, mockCms } from './cms-fixture';

async function noPageOverflow(page: Page) {
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
}
async function inViewport(control: Locator) {
    await expect(control).toBeVisible();
    await expect(control).toBeInViewport({ ratio: 1 });
}

test('editor uses the available width and keeps publishing actions reachable', async ({ page }) => {
    await mockCms(page); await page.goto(editorPath);
    const title = page.getByRole('textbox', { name: /title$/i });
    await expect(title).toHaveValue('English visitor guide');
    await noPageOverflow(page);
    const box = await title.boundingBox();
    expect(box!.width).toBeGreaterThan(200);
    if (page.viewportSize()!.width < 768) {
        const actions = page.getByRole('region', { name: 'Publishing actions' });
        await inViewport(actions.getByRole('button', { name: 'Update', exact: true }));
        await inViewport(actions.getByRole('button', { name: 'Unpublish', exact: true }));
        await page.getByRole('textbox', { name: /^body$/i }).scrollIntoViewIfNeeded();
        await inViewport(actions.getByRole('button', { name: 'Update', exact: true }));
    }
});

test('navigation becomes a closable drawer on narrow screens and stays inline on desktop', async ({ page }) => {
    await mockCms(page); await page.goto(editorPath);
    await expect(page.getByRole('textbox', { name: /title$/i })).toBeVisible();
    if (page.viewportSize()!.width < 1024) {
        const trigger = page.getByRole('button', { name: 'Website menu' });
        await trigger.click();
        const drawer = page.getByRole('dialog', { name: 'Website navigation' });
        await expect(drawer).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(drawer).not.toBeVisible();
        await expect(trigger).toBeFocused();
        await trigger.click();
        await drawer.getByRole('button', { name: /Media Library$/ }).click();
        await expect(drawer).not.toBeVisible();
    } else {
        await expect(page.getByRole('button', { name: 'Website menu' })).toHaveCount(0);
        await page.getByRole('complementary', { name: 'Website navigation' }).getByRole('button', { name: /Media Library$/ }).click();
    }
    await expect(page).toHaveURL(/\/media$/);
    await expect(page.getByRole('heading', { name: 'All Media', exact: true })).toBeVisible();
    await noPageOverflow(page);
});

test('wide content tables scroll inside their card and expose row actions', async ({ page }) => {
    await mockCms(page); await page.goto('/websites/site/schemas/articles');
    await expect(page.getByRole('cell', { name: 'English visitor guide', exact: true })).toBeVisible();
    await noPageOverflow(page);
    const scroll = page.locator('.ant-table-content');
    expect(await scroll.evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(true);
    await scroll.evaluate((element) => { element.scrollLeft = element.scrollWidth; });
    await page.getByRole('button', { name: 'Edit', exact: true }).last().click();
    await expect(page).toHaveURL(/\/entries\/french$/);
    await expect(page.getByRole('textbox', { name: /title$/i })).toHaveValue('French visitor guide');
    await noPageOverflow(page);
});

test('publishing the selected language works from the mobile action bar and confirmation', async ({ page }) => {
    const { entries, writes } = await mockCms(page); await page.goto(editorPath);
    await page.getByRole('tab', { name: /French/ }).click();
    await expect(page.getByRole('textbox', { name: /title$/i })).toHaveValue('French visitor guide');
    await page.getByRole('button', { name: 'Publish', exact: true }).filter({ visible: true }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('Publish French (FR)?');
    await inViewport(dialog.getByRole('button', { name: 'Publish', exact: true }));
    await dialog.getByRole('button', { name: 'Publish', exact: true }).click();
    await expect(dialog).not.toBeVisible();
    expect(writes.filter((write) => write.method === 'PUT').map((write) => write.path)).toEqual(['/api/admin/content/site/articles/french']);
    expect(entries.find((entry) => entry.id === 'english')!.status).toBe('published');
    expect(entries.find((entry) => entry.id === 'french')!.status).toBe('published');
});

test('schema fields wrap into usable controls instead of a fixed-width row', async ({ page }) => {
    await mockCms(page); await page.goto('/websites/site/schemas/articles/edit');
    const field = page.getByRole('textbox', { name: 'Field 1 name', exact: true });
    await expect(field).toHaveValue('title'); await field.scrollIntoViewIfNeeded();
    expect((await field.boundingBox())!.width).toBeGreaterThan(100);
    const displayField = page.getByRole('textbox', { name: /Display field/ });
    await displayField.scrollIntoViewIfNeeded();
    expect((await displayField.boundingBox())!.width).toBeGreaterThan(140);
    await noPageOverflow(page);
    await expect(page.getByRole('button', { name: /Save Changes$/ })).toBeVisible();
});

test('media folders and action controls remain usable on touch screens', async ({ page }) => {
    await mockCms(page); await page.goto('/websites/site/media');
    await expect(page.getByText('regional-visitor-photography.png', { exact: true })).toBeVisible();
    await noPageOverflow(page);
    if (page.viewportSize()!.width < 1024) {
        await page.getByRole('button', { name: 'Browse folders' }).click();
        const drawer = page.getByRole('dialog', { name: 'Media folders' });
        await drawer.getByRole('button', { name: 'Open folder Visitor photography and regional galleries' }).click();
        await expect(drawer).not.toBeVisible();
    } else {
        await page.getByRole('complementary', { name: 'Media folders' }).getByRole('button', { name: 'Open folder Visitor photography and regional galleries' }).click();
    }
    await expect(page.getByRole('heading', { name: 'Visitor photography and regional galleries' })).toBeVisible();
    await page.getByRole('button', { name: 'Move to folder' }).scrollIntoViewIfNeeded();
    if (page.viewportSize()!.width < 1024) {
        const button = page.getByRole('button', { name: 'Move to folder' });
        expect(await button.evaluate((element) => Number(getComputedStyle(element.closest('[class*="opacity"]') ?? element).opacity))).toBe(1);
    }
    await noPageOverflow(page);
});

test('tall dialogs keep their footer visible in a short phone viewport', async ({ page }) => {
    test.skip(page.viewportSize()!.width >= 640, 'Phone-specific dialog layout');
    await mockCms(page); await page.setViewportSize({ width: page.viewportSize()!.width, height: 440 });
    await page.goto('/roles'); await page.getByRole('tab', { name: /Admin Users/ }).click();
    await page.getByRole('button', { name: /New Admin User/ }).click();
    const dialog = page.getByRole('dialog', { name: 'Create Admin User' });
    await expect(dialog).toBeVisible();
    await inViewport(dialog.getByRole('button', { name: 'Create', exact: true }));
    const body = dialog.locator('.ant-modal-body');
    expect(await body.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true);
    await body.evaluate((element) => { element.scrollTop = element.scrollHeight; });
    await inViewport(dialog.getByRole('button', { name: 'Cancel', exact: true }));
    await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(dialog).not.toBeVisible(); await noPageOverflow(page);
});

test('resizing navigation does not reset unsaved editor values or reopen a drawer', async ({ page }) => {
    await mockCms(page); await page.setViewportSize({ width: 390, height: 844 }); await page.goto(editorPath);
    const title = page.getByRole('textbox', { name: /title$/i });
    await title.fill('Keep this unsaved title');
    await page.getByRole('button', { name: 'Website menu' }).click();
    await page.setViewportSize({ width: 1280, height: 900 });
    await expect(page.getByRole('complementary', { name: 'Website navigation' })).toBeVisible();
    await expect(title).toHaveValue('Keep this unsaved title');
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.getByRole('dialog', { name: 'Website navigation' })).not.toBeVisible();
    await expect(title).toHaveValue('Keep this unsaved title'); await noPageOverflow(page);
});

test('management tables and filters stay inside the viewport', async ({ page }) => {
    await mockCms(page);
    for (const path of ['/roles', '/translations', '/audit-logs', '/roles/editor/edit']) {
        await page.goto(path); await expect(page.locator('h2').first()).toBeVisible();
        await expect(page.locator('table')).toBeVisible(); await noPageOverflow(page);
        if (path.includes('/roles/editor/') && page.viewportSize()!.width < 1024) {
            expect(await page.locator('.ant-table-content').evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(true);
        }
    }
});

test('API endpoint navigation leaves room for the request editor', async ({ page }) => {
    await mockCms(page); await page.goto('/websites/site/api-explorer');
    await expect(page.getByRole('heading', { name: 'API Explorer', exact: true })).toBeVisible();
    if (page.viewportSize()!.width < 1024) {
        await page.getByRole('button', { name: 'Choose endpoint' }).click();
        const drawer = page.getByRole('dialog', { name: 'API endpoints' });
        await drawer.getByRole('button', { name: /List Articles and visitor information$/ }).click();
        await expect(drawer).not.toBeVisible();
    } else {
        await page.getByRole('complementary', { name: 'API endpoints' }).getByRole('button', { name: /List Articles and visitor information$/ }).click();
    }
    await expect(page.getByRole('button', { name: /Send/ })).toBeVisible();
    await noPageOverflow(page);
});

test('the media dialog fits the screen while its footer remains usable', async ({ page }) => {
    await mockCms(page); await page.goto(editorPath);
    await page.getByRole('button', { name: 'Insert Image', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: /Insert Image from Media Library/ });
    await expect(dialog).toBeVisible(); await noPageOverflow(page);
    const box = await dialog.boundingBox();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(page.viewportSize()!.width + 1);
    await dialog.getByRole('button', { name: 'Select regional-visitor-photography.png' }).click();
    await dialog.getByRole('textbox', { name: 'Image alternative text' }).fill('Regional visitor photograph');
    await inViewport(dialog.getByRole('button', { name: 'Insert Image', exact: true }));
    await dialog.getByRole('button', { name: 'Insert Image', exact: true }).click();
    await expect(dialog).not.toBeVisible();
    await expect(page.getByRole('textbox', { name: /^body$/i }).locator('img')).toHaveAttribute('alt', 'Regional visitor photograph');
    await noPageOverflow(page);
});
