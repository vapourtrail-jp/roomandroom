import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import ShopDetail from '@/components/ShopDetail';
import { htmlToText } from '@/lib/rooms';
import { getShopItemBySlug, getShopItems, getShopNotice } from '@/lib/shop';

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

    return (
        <div className="shop-detail-container">
            <div className="rooms-header">
                <h1 className="title">SHOP</h1>
            </div>

            <ShopDetail
                slug={item.slug}
                title={item.title}
                typeName={item.typeName}
                priceWithTax={item.priceWithTax}
                discountedPriceWithTax={item.discountedPriceWithTax}
                imageUrl={item.imageUrl}
                fallbackImageUrl={item.fallbackImageUrl}
                suzuriUrl={item.suzuriUrl}
                // アングルの一覧は全部は要らないので、ブラウザへは出すものだけを渡す
                variants={{ ...item.variants, angles: [] }}
                currentPriceApplies={item.currentPriceApplies}
                sizeRestricted={item.sizeRestricted}
                extraAngles={item.extraAngles}
            >
                {/* 説明 → 商品ごとの注意書き → 共通の注意書き。見出しは付けない */}
                {item.descriptionHtml && <div dangerouslySetInnerHTML={{ __html: item.descriptionHtml }} />}
                {item.noticeHtml && <div dangerouslySetInnerHTML={{ __html: item.noticeHtml }} />}
                {notice && <div dangerouslySetInnerHTML={{ __html: notice }} />}
            </ShopDetail>
        </div>
    );
}
