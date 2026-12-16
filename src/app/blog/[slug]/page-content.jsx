'use client';

import { useRef } from 'react';
import Link from 'next/link';
import {
    GridbreakEnter,
    GridbreakFooter,
    GridbreakNav,
    GridbreakProgress,
    formatDate,
    useGridbreakPage,
} from '../../../components/gridbreak-shell';
import GridbreakChat from '../../../components/gridbreak-chat';
import Markdown from '../../../components/gridbreak-markdown';
import { identity } from '../../../data/profile';
import '../../gridbreak.css';
import '../../gridbreak-pages.css';

const readTimeOf = (post) => {
    if (post.readTime) return post.readTime;
    const words = (post.content || '').split(/\s+/).filter(Boolean).length;
    return `${Math.max(1, Math.round(words / 220))} min read`;
};

// `post` comes from the server (page.jsx), which calls notFound() for unknown slugs
export default function BlogPostContent({ post, slug }) {
    const rootRef = useRef(null);

    const { lenisRef, onEntered } = useGridbreakPage(rootRef);

    // canonical URL, identical on server and client (no hydration mismatch)
    const shareUrl = `${identity.site}/blog/${slug || post.slug}`;

    return (
        <div className="gb" ref={rootRef}>
            <GridbreakEnter onDone={onEntered} tone="bone" />
            <GridbreakProgress />
            <GridbreakNav active="notes" lenisRef={lenisRef} />

            <main id="main">
                <article className="gb-article">
                    <header className="gb-article-hero">
                        <div className="gb-crumbs gb-mono">
                            <Link href="/blog">← Notes</Link>
                            <span style={{ color: 'var(--gb-red)' }}>{post.tag}</span>
                        </div>
                        <h1 className="gb-article-title gb-cx" data-gb-lines data-speed="-0.25">
                            {post.title}
                        </h1>
                        <div className="gb-article-meta gb-mono" data-gb-stagger data-gb-delay="0.2">
                            <span>
                                Published{' '}
                                <strong>
                                    {formatDate(post.date, { day: 'numeric', month: 'long', year: 'numeric' })}
                                </strong>
                            </span>
                            <span>
                                Reading <strong>{readTimeOf(post)}</strong>
                            </span>
                            <span>
                                By <strong>Christian Del Río</strong>
                            </span>
                        </div>
                    </header>

                    {post.image && (
                        <div className="gb-article-cover" data-gb-expand>
                            <img src={post.image} alt="" />
                        </div>
                    )}

                    <div className="gb-article-body" data-wipe>
                        <aside className="gb-article-side gb-mono">
                            <p style={{ margin: '0 0 8px' }}>Filed under</p>
                            <p style={{ margin: '0 0 24px', color: 'var(--gb-ink)' }}>{post.tag}</p>
                            <Link href="/blog">← All notes</Link>
                        </aside>

                        <div>
                            {post.excerpt && (
                                <p className="gb-excerpt" data-gb-lines>
                                    {post.excerpt}
                                </p>
                            )}
                            <Markdown content={post.content} />

                            <div className="gb-share gb-mono">
                                <span style={{ marginRight: 'auto' }}>Thanks for reading — share it:</span>
                                <a
                                    className="gb-btn"
                                    href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(post.title)}&url=${encodeURIComponent(shareUrl)}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                >
                                    X / Twitter ↗
                                </a>
                                <a
                                    className="gb-btn"
                                    href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                >
                                    LinkedIn ↗
                                </a>
                            </div>
                        </div>
                    </div>
                </article>

                <Link href="/blog" className="gb-next">
                    <span className="gb-mono">Keep reading —&gt;</span>
                    <span className="gb-next-name gb-cx">All notes</span>
                </Link>

                <GridbreakFooter lenisRef={lenisRef} />
            </main>
            <GridbreakChat />
        </div>
    );
}
