import { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import ShopFace from '@/components/ShopFace';
import ShopSwipe from '@/components/ShopSwipe';
import { htmlToText } from '@/lib/rooms';
import { getShopItemBySlug, getShopItems, getShopNotice, shopPageTitle, toShopFaceData } from '@/lib/shop';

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

    const title = shopPageTitle(item);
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

    // スマホでは左右のフリックで前後の商品へ回す（仕様書 4.3）。前後の商品は /shop/items.json から読む
    // 見出しの「SHOP」と BACK TO SHOP は回さないので、回す部分（ShopSwipe）の外に置く
    return (
        <div className="shop-detail-container">
            <div className="rooms-header">
                <h1 className="title">SHOP</h1>
            </div>

            <ShopSwipe slug={item.slug}>
                <ShopFace face={toShopFaceData(item)} notice={notice} />
            </ShopSwipe>

            <footer className="shop-detail__footer">
                <Link href="/shop" className="back-link">&lt; BACK TO SHOP</Link>
            </footer>
        </div>
    );
}
