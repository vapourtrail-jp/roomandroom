import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { blogHrefOf, blogPathPartsOf, getPostByPath, getPosts, postDescription, postImageUrl, postTitle, type BlogPathParts } from '@/lib/rooms';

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

    const posts = await getPosts();
    const title = postTitle(post);
    const description = postDescription(post) || undefined;
    const url = blogHrefOf(post, posts);
    // アイキャッチ → 本文の最初の画像。どちらも無ければ画像タグ自体を出さない（サイト共通のロゴ画像にはしない）
    const image = postImageUrl(post);

    const openGraph: NonNullable<Metadata['openGraph']> = {
        type: 'article',
        url,
        title,
        description,
        siteName: 'room and room.',
        publishedTime: post.date,
    };
    const twitter: NonNullable<Metadata['twitter']> = {
        card: image ? 'summary_large_image' : 'summary',
        title,
        description,
    };
    if (image) {
        openGraph.images = [{ url: image }];
        twitter.images = [image];
    } else {
        // 空配列で、app/opengraph-image.jpg / twitter-image.jpg による自動追加を抑止する
        openGraph.images = [];
        twitter.images = [];
    }

    return {
        title,
        description,
        alternates: { canonical: url },
        openGraph,
        twitter,
    };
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
