// Line-based markdown → Gridbreak elements, for the notes (blog posts). Every block carries
// data-gb-rise. Headings, lists, quotes, images, rules, pipe tables, and inline bold, italic,
// code and links; anything else is plain text.

const formatItalic = (text, keyBase) =>
    text.split(/\*(.+?)\*/g).map((part, k) => (k % 2 === 1 ? <em key={`${keyBase}-i${k}`}>{part}</em> : part));

const formatEmphasis = (text, keyBase) =>
    text.split(/\*\*(.*?)\*\*/g).map((part, j) =>
        j % 2 === 1 ? (
            <strong key={`${keyBase}-b${j}`} className="gb-md-strong">
                {part}
            </strong>
        ) : (
            formatItalic(part, `${keyBase}-${j}`)
        ),
    );

// [text](href): site-relative or http(s) only, so a post can never carry a javascript: link
const LINK = /\[([^\]]+)\]\(((?:https?:\/\/|\/)[^)\s]*)\)/g;

function formatLinks(text, keyBase) {
    const out = [];
    let last = 0;
    for (const match of text.matchAll(LINK)) {
        if (match.index > last) out.push(...formatEmphasis(text.slice(last, match.index), `${keyBase}-t${last}`));
        const [, label, href] = match;
        const external = !href.startsWith('/');
        out.push(
            <a
                key={`${keyBase}-a${match.index}`}
                href={href}
                {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
            >
                {formatEmphasis(label, `${keyBase}-l${match.index}`)}
            </a>,
        );
        last = match.index + match[0].length;
    }
    if (last < text.length) out.push(...formatEmphasis(text.slice(last), `${keyBase}-t${last}`));
    return out;
}

// Inline code first (its content is never formatted), then links, bold and italic
function formatInline(text, keyBase) {
    return text.split(/(`[^`]+`)/g).flatMap((chunk, i) => {
        if (chunk.startsWith('`') && chunk.endsWith('`') && chunk.length > 1) {
            return (
                <code key={`${keyBase}-c${i}`} className="gb-md-code">
                    {chunk.slice(1, -1)}
                </code>
            );
        }
        return formatLinks(chunk, `${keyBase}-${i}`);
    });
}

const cells = (line) =>
    line
        .trim()
        .replace(/^\|/, '')
        .replace(/\|$/, '')
        .split('|')
        .map((cell) => cell.trim());

const isSeparator = (line) => /^\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/.test(line.trim());

export default function GridbreakMarkdown({ content }) {
    if (!content) return null;

    const blocks = [];
    let list = null;
    let table = null;

    const flushList = (key) => {
        if (!list) return;
        const Tag = list.type;
        blocks.push(
            <Tag key={`list-${key}`} className="gb-md-list" data-gb-rise>
                {list.items}
            </Tag>,
        );
        list = null;
    };

    const flushTable = (key) => {
        if (!table) return;
        const [head, ...rows] = table;
        blocks.push(
            <div key={`table-${key}`} className="gb-md-table-wrap" data-gb-rise>
                <table className="gb-md-table">
                    <thead>
                        <tr>
                            {head.map((cell, c) => (
                                <th key={c}>{formatInline(cell, `th-${key}-${c}`)}</th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map((row, r) => (
                            <tr key={r}>
                                {row.map((cell, c) => (
                                    <td key={c}>{formatInline(cell, `td-${key}-${r}-${c}`)}</td>
                                ))}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>,
        );
        table = null;
    };

    const pushItem = (type, text, key) => {
        if (list && list.type !== type) flushList(key);
        if (!list) list = { type, items: [] };
        list.items.push(<li key={key}>{formatInline(text, key)}</li>);
    };

    content.split('\n').forEach((line, i) => {
        if (line.trim().startsWith('|')) {
            flushList(i);
            if (!table) table = [];
            if (!isSeparator(line)) table.push(cells(line));
            return;
        }
        flushTable(i);

        if (line.startsWith('- ')) return pushItem('ul', line.slice(2), i);
        if (/^\d+\. /.test(line)) return pushItem('ol', line.replace(/^\d+\. /, ''), i);
        flushList(i);

        if (line.startsWith('### ')) {
            blocks.push(
                <h3 key={i} className="gb-md-h3" data-gb-rise>
                    {line.slice(4)}
                </h3>,
            );
        } else if (line.startsWith('## ')) {
            blocks.push(
                <h2 key={i} className="gb-md-h2" data-gb-rise data-skew>
                    {line.slice(3)}
                </h2>,
            );
        } else if (line.startsWith('# ')) {
            blocks.push(
                <h2 key={i} className="gb-md-h1" data-gb-rise>
                    {line.slice(2)}
                </h2>,
            );
        } else if (line.startsWith('![')) {
            const match = line.match(/!\[(.*?)\]\((.*?)\)/);
            if (match) {
                blocks.push(
                    <figure key={i} className="gb-md-figure">
                        <div data-gb-clip>
                            <img src={match[2]} alt={match[1]} loading="lazy" />
                        </div>
                        {match[1] && <figcaption className="gb-mono">{match[1]}</figcaption>}
                    </figure>,
                );
            }
        } else if (line.trim() === '---') {
            blocks.push(<hr key={i} className="gb-md-hr" data-gb-rule />);
        } else if (line.startsWith('> ')) {
            blocks.push(
                <blockquote key={i} className="gb-md-quote" data-gb-rise>
                    {formatInline(line.slice(2), i)}
                </blockquote>,
            );
        } else if (line.trim()) {
            blocks.push(
                <p key={i} className="gb-md-p" data-gb-rise>
                    {formatInline(line, i)}
                </p>,
            );
        }
    });
    flushList('end');
    flushTable('end');

    return <div className="gb-md">{blocks}</div>;
}
