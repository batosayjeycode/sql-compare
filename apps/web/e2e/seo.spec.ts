import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

const SITE = 'https://sql-compare.allofcode.com';
const dist = new URL('../dist/', import.meta.url);

test('ships canonical, social and structured metadata', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `${SITE}/`);
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', `${SITE}/`);
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
    'content',
    `${SITE}/og-image.png`,
  );
  await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute(
    'content',
    'summary_large_image',
  );
  const jsonLd = JSON.parse(
    (await page.locator('script[type="application/ld+json"]').textContent()) ?? '{}',
  );
  expect(jsonLd['@type']).toBe('WebApplication');
  expect(jsonLd.url).toBe(`${SITE}/`);

  // PNG IHDR: width and height are big-endian uint32s at bytes 16 and 20.
  const png = readFileSync(new URL('og-image.png', dist));
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
});

test('crawlers without JavaScript get a summary of the tool', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('SQL Compare');
  await expect(page.getByText(/potentially semantic/)).toBeVisible();
  await expect(page.getByRole('link', { name: 'How SQL Compare works' })).toHaveAttribute(
    'href',
    'https://allofcode.com/tools/sql-compare/',
  );
  await context.close();
});

test('the app replaces the summary and links to its AllOfCode page', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByLabel('Right SQL')).toBeVisible();
  await expect(page.locator('.boot-about')).toHaveCount(0);
  const about = page.getByRole('link', { name: 'About' });
  await expect(about).toHaveAttribute('href', 'https://allofcode.com/tools/sql-compare/');
  await expect(about).toHaveAttribute('target', '_blank');
});

test('robots.txt and sitemap.xml point at the canonical origin', () => {
  const robots = readFileSync(new URL('robots.txt', dist), 'utf8');
  expect(robots).toMatch(/^Allow: \/$/m);
  expect(robots).toContain(`Sitemap: ${SITE}/sitemap.xml`);
  const sitemap = readFileSync(new URL('sitemap.xml', dist), 'utf8');
  expect(sitemap).toContain(`<loc>${SITE}/</loc>`);
});

test('unknown paths have a noindex 404 page and previews are noindex', () => {
  const notFound = readFileSync(new URL('404.html', dist), 'utf8');
  expect(notFound).toContain('<meta name="robots" content="noindex" />');
  const headers = readFileSync(new URL('_headers', dist), 'utf8');
  expect(headers).toMatch(/https:\/\/:version\.:project\.pages\.dev\/\*\s+X-Robots-Tag: noindex/);
});
