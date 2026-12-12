import type { Metadata } from 'next';
import { getTopOgpSettings } from '@/lib/top';

// TOP の OGP は WP の設定画面「TOP」で指定する（仕様書 docs/top-ogp-spec.md）。
// <title> と description はレイアウトのまま変えない。
// openGraph と twitter を指定すると、サイト共通の opengraph-image / twitter-image を受け継がないので、
// 画像が未選択のとき・窓口が読めないときは、その画像を明示する
const DEFAULT_OG_IMAGE = { url: '/opengraph-image.jpg', width: 1200, height: 630, type: 'image/jpeg' };
const DEFAULT_TWITTER_IMAGE = { url: '/twitter-image.jpg', width: 1200, height: 630, type: 'image/jpeg' };

export async function generateMetadata(): Promise<Metadata> {
    const top = await getTopOgpSettings();
    if (!top) return {};

    // 未入力の欄は渡さない（Next はそのとき <title> と description の値を入れる）
    const title = top.title || undefined;
    const description = top.description || undefined;
    const card = top.image ? top.card : 'summary_large_image';

    return {
        openGraph: {
            title,
            description,
            images: [top.image ?? DEFAULT_OG_IMAGE],
        },
        twitter: {
            card,
            title,
            description,
            images: [top.image ?? DEFAULT_TWITTER_IMAGE],
        },
    };
}

// 入口（画像スライドショー + NEWS + ENTER）はレイアウト側の HomeEntrance が描画する。
// ここは JS 無効時の導線だけを出す。
export default function Home() {
    return (
        <noscript>
            <a href="/rooms">ROOMS</a>
        </noscript>
    );
}
