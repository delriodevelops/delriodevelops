import { describe, expect, it, vi, beforeEach } from 'vitest';

const stored = vi.hoisted(() => ({ posts: [] as Record<string, unknown>[] }));

vi.mock('../services/firestore-rest', () => ({
  getPosts: async () => stored.posts,
  getPostBySlug: async (slug: string) => stored.posts.find((post) => post.slug === slug) || null,
}));

const { getAllPosts, getPostBySlug } = await import('../posts');
const titleOf = async (slug: string) => ((await getPostBySlug(slug)) as { title?: string } | null)?.title;
const { ARTICLES } = await import('../../data/articles');

describe('posts', () => {
  beforeEach(() => {
    stored.posts = [];
  });

  it('lists the repo articles when Firestore has no posts', async () => {
    const posts = await getAllPosts();
    expect(posts.map((post) => post.slug).sort()).toEqual(ARTICLES.map((article) => article.slug).sort());
  });

  it('merges Firestore posts with the repo articles, newest first, without listing a slug twice', async () => {
    const first = ARTICLES[0];
    stored.posts = [
      { slug: 'older-note', title: 'Older', createdAt: '2025-01-01T00:00:00.000Z' },
      { slug: first.slug, title: 'Edited in the admin', createdAt: first.createdAt },
    ];
    const posts = await getAllPosts();
    expect(posts.filter((post) => post.slug === first.slug)).toHaveLength(1);
    expect(posts.find((post) => post.slug === first.slug)?.title).toBe('Edited in the admin');
    expect(posts.at(-1)?.slug).toBe('older-note');
    const dates = posts.map((post) => Date.parse(String(post.createdAt)));
    expect(dates).toEqual([...dates].sort((a, b) => b - a));
  });

  it('finds a repo article by slug, and Firestore posts first', async () => {
    const article = ARTICLES[1];
    expect(await titleOf(article.slug)).toBe(article.title);
    stored.posts = [{ slug: 'from-admin', title: 'From the admin' }];
    expect(await titleOf('from-admin')).toBe('From the admin');
    expect(await getPostBySlug('missing')).toBeNull();
  });
});
