import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { ARTICLES } from '../articles';

vi.mock('../../lib/services/firestore-rest', () => ({
  getPosts: async () => [],
  getPostBySlug: async () => null,
  getProjects: async () => [],
}));

const SITE = 'https://www.iamdelrio.com';
const links = (content: string) => [...content.matchAll(/\[[^\]]+\]\(([^)\s]+)\)/g)].map((match) => match[1]);

describe('articles', () => {
  it('has unique slugs and real dates', () => {
    expect(new Set(ARTICLES.map((article) => article.slug)).size).toBe(ARTICLES.length);
    for (const article of ARTICLES) {
      expect(article.slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      expect(Number.isNaN(Date.parse(article.createdAt))).toBe(false);
      expect(Date.parse(article.updatedAt)).toBeGreaterThanOrEqual(Date.parse(article.createdAt));
    }
  });

  it('fits search snippets: a 30–60 character title tag and a 70–160 character description', () => {
    for (const article of ARTICLES) {
      expect(article.seoTitle.length, article.slug).toBeGreaterThanOrEqual(30);
      expect(article.seoTitle.length, article.slug).toBeLessThanOrEqual(60);
      expect(article.excerpt.length, article.slug).toBeGreaterThanOrEqual(70);
      expect(article.excerpt.length, article.slug).toBeLessThanOrEqual(160);
    }
  });

  it('cites sources and links to the site and to the other articles', () => {
    const slugs = new Set(ARTICLES.map((article) => article.slug));
    for (const article of ARTICLES) {
      const all = links(article.content);
      expect(all.filter((href) => href.startsWith('https://')).length, article.slug).toBeGreaterThanOrEqual(4);
      const internal = all.filter((href) => href.startsWith('/'));
      const related = internal.filter((href) => href.startsWith('/blog/')).map((href) => href.slice('/blog/'.length));
      expect(new Set(related.filter((slug) => slug !== article.slug)).size, article.slug).toBeGreaterThanOrEqual(2);
      for (const slug of related) expect(slugs.has(slug), `${article.slug} → ${slug}`).toBe(true);
      expect(internal.some((href) => !href.startsWith('/blog/')), article.slug).toBe(true);
    }
  });

  it('answer first, under question headings', () => {
    for (const article of ARTICLES) {
      expect(article.content.startsWith('**Short answer:**'), article.slug).toBe(true);
      const headings = article.content.split('\n').filter((line) => line.startsWith('## '));
      expect(headings.length, article.slug).toBeGreaterThanOrEqual(4);
      for (const heading of headings) expect(heading.endsWith('?'), heading).toBe(true);
    }
  });

  it('cover the December 2026 notes: Firestore on Workers and AI crawlers', () => {
    const slugs = ARTICLES.map((article) => article.slug);
    expect(slugs).toContain('firestore-nextjs-server-components-cloudflare-workers');
    expect(slugs).toContain('make-website-visible-chatgpt-claude-perplexity');
  });

  it('are in the sitemap with their own lastmod', async () => {
    const { default: sitemap } = await import('../../app/sitemap');
    const entries = await sitemap();
    for (const article of ARTICLES) {
      const entry = entries.find((item) => item.url === `${SITE}/blog/${article.slug}`);
      expect(entry, article.slug).toBeDefined();
      expect(new Date(entry!.lastModified as Date).toISOString()).toBe(new Date(article.updatedAt).toISOString());
    }
  });

  it('are listed in llms.txt', () => {
    const llms = readFileSync(join(process.cwd(), 'public', 'llms.txt'), 'utf8');
    expect(llms.startsWith('# ')).toBe(true);
    for (const article of ARTICLES) expect(llms, article.slug).toContain(`${SITE}/blog/${article.slug}`);
  });
});
