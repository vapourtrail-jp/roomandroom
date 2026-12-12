import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import ShopFace, { toShopFaceData } from '@/components/ShopFace';
import ShopSwipe from '@/components/ShopSwipe';
import { htmlToText } from '@/lib/rooms';
import { getShopItemBySlug, getShopItems, getShopNotice, shopItemUrl } from '@/lib/shop';

export const dynamicParams = false;

type Params = { slug: string };

// 商品が 0 件のときに書き出す、中身の無いスラッグ（output: 'export' は空の一覧を受け付けないため）
const EMPTY_SLUG = '_';

// URL は /shop/スラッグ（WP で商品ごとに決めた固定の文字列）。ビルド時に全商品分を書き出す
export async function generateStaticParams(): Promise<Params[]> {
    const items = await getShopItems();
    return items.length > 0 ? items.map((item) => ({ slug: item.slug })) : [{ slug: EMPTY_SLUG }];
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
    const item = await getShopItemBySlug((await params).slug);

    if (!item) return {};

    const title = item.typeName ? `${item.title} / ${item.typeName}` : item.title;
    const description = htmlToText(item.descriptionHtml).slice(0, 160) || undefined;
    const url = `/shop/${item.slug}`;

    // SHOP の下では OGP に画像を出さない（SUZURI の画像も、サイト共通の画像も）。
    // openGraph と twitter を指定すると、サイト共通の opengraph-image / twitter-image を受け継がない
    // 色・サイズの ?color=…&size=… が付いていても、正規 URL は ? の無い /shop/スラッグ
    return {
        title,
        description,
        alternates: { canonical: url },
        openGraph: {
            type: 'website',
            url,
            title,
            description,
            siteName: 'room and room.',
        },
        twitter: {
            card: 'summary',
            title,
            description,
        },
    };
}

export default async function ShopItemPage({ params }: { params: Promise<Params> }) {
    const item = await getShopItemBySlug((await params).slug);

    if (!item) notFound();

    // 全商品共通の注意書き
    const notice = await getShopNotice();

    // フリックで移る前後の商品。順番は一覧と同じで、端からは反対の端へ回り込む（仕様書 4.3）
    const items = await getShopItems();
    const index = items.findIndex((i) => i.slug === item.slug);
    const neighbor = (offset: number) => {
        const it = items[(index + offset + items.length) % items.length];
        return { url: shopItemUrl(it), face: toShopFaceData(it) };
    };
    const hasNeighbors = items.length > 1 && index >= 0;

    return (
        <ShopSwipe prev={hasNeighbors ? neighbor(-1) : null} next={hasNeighbors ? neighbor(1) : null} notice={notice}>
            <ShopFace face={toShopFaceData(item)} notice={notice} />
        </ShopSwipe>
    );
}
