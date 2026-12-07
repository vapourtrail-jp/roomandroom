import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { blogPathPartsOf, getPostByPath, getPosts, type BlogPathParts } from '@/lib/rooms';

export const dynamicParams = false;

// URL は /blog/YYYY/MM/DD/NN（NN = その日の公開順、01 始まり）。ビルド時に全記事分を書き出す
export async function generateStaticParams(): Promise<BlogPathParts[]> {
    const posts = await getPosts();
    return posts.map((post) => blogPathPartsOf(post, posts));
}

export async function generateMetadata(
    { params }: { params: Promise<BlogPathParts> }
): Promise<Metadata> {
    const post = await getPostByPath(await params);

    if (!post) return {};

    return {
        title: plainTitle(post.title.rendered),
    };
}

// WP の title.rendered は HTML（タグ入り・& が &#038; などの文字参照）。
// metadata の title は文字列として扱われ Next が再エスケープするため、ここで素のテキストに戻す
const NAMED_ENTITIES: Record<string, string> = {
    amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
    hellip: '…', ndash: '–', mdash: '—', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', copy: '©',
};

function plainTitle(html: string): string {
    return html
        .replace(/<\/?[^>]+(>|$)/g, '')
        .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, code: string) => {
            if (code[0] === '#') {
                const n = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
                return Number.isFinite(n) ? String.fromCodePoint(n) : m;
            }
            return NAMED_ENTITIES[code.toLowerCase()] ?? m;
        })
        .trim();
}

export default async function BlogPostPage({ params }: { params: Promise<BlogPathParts> }) {
    const post = await getPostByPath(await params);

    if (!post) notFound();

    return (
        <div className="blog-detail-container">
            <article className="blog-post">
                <header className="blog-post__header">
                    <time className="blog-post__date">
                        {new Date(post.date).toLocaleDateString('ja-JP', {
                            year: 'numeric',
                            month: '2-digit',
                            day: '2-digit'
                        }).replace(/\//g, '.')}
                    </time>
                    <h1 className="blog-post__title" dangerouslySetInnerHTML={{ __html: post.title.rendered }} />
                </header>
                <div className="blog-post__content content" dangerouslySetInnerHTML={{ __html: post.content.rendered }} />
                <footer className="blog-post__footer">
                    <Link href="/blog" className="back-link">&lt; BACK TO BLOG</Link>
                </footer>
            </article>
        </div>
    );
}
