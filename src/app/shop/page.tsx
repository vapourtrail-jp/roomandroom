import { Metadata } from 'next';
import ShopList, { type ShopListItem } from '@/components/ShopList';
import { getShopItems } from '@/lib/shop';

// SHOP の下では OGP に画像を出さない。openGraph と twitter を指定して、サイト共通の画像を受け継がないようにする
export const metadata: Metadata = {
    title: 'SHOP',
    alternates: { canonical: '/shop' },
    openGraph: {
        type: 'website',
        url: '/shop',
        title: 'SHOP',
        siteName: 'room and room.',
    },
    twitter: {
        card: 'summary',
        title: 'SHOP',
    },
};

export default async function ShopPage() {
    const items = await getShopItems();

    // 一覧に要る項目だけをブラウザへ渡す
    const listItems: ShopListItem[] = items.map((item) => ({
        slug: item.slug,
        title: item.title,
        priceWithTax: item.priceWithTax,
        discountedPriceWithTax: item.discountedPriceWithTax,
        imageUrl: item.imageUrl,
        fallbackImageUrl: item.fallbackImageUrl,
        currentPriceApplies: item.currentPriceApplies,
    }));

    return (
        <div className="shop-container">
            <div className="rooms-header">
                <h1 className="title">SHOP</h1>
            </div>

            <p className="shop-lead">
                「Sunday &amp; Coffee &amp; Internet &amp; My room.」は、
                <a href="https://suzuri.jp/roomandroom/products" target="_blank" rel="noopener noreferrer">
                    SUZURI
                </a>
                で購入できます。下の商品画面の「SUZURIで購入する」ボタンから詳細画面に遷移します。
            </p>

            {listItems.length === 0 ? (
                <p className="no-data">現在表示できる商品がありません。</p>
            ) : (
                <ShopList items={listItems} />
            )}
        </div>
    );
}
