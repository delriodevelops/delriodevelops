import { getPosts, getPostBySlug as getStoredPost } from './services/firestore-rest';
import { ARTICLES } from '../data/articles';

/**
 * Every note the site has: the Firestore posts (edited in the admin) and the articles that
 * live in this repo (data/articles), newest first. A slug Firestore already has wins, so an
 * article can be taken over from the admin. Without Firestore it is the repo articles alone.
 */
export async function getAllPosts() {
  const stored = await getPosts().catch(() => []);
  const taken = new Set(stored.map((post) => post.slug));
  return [...stored, ...ARTICLES.filter((article) => !taken.has(article.slug))].sort(
    (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
  );
}

/** One note by slug, Firestore first, then the repo articles; null when neither has it. */
export async function getPostBySlug(slug) {
  const stored = await getStoredPost(slug).catch(() => null);
  return stored || ARTICLES.find((article) => article.slug === slug) || null;
}
