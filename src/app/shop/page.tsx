import { Metadata } from 'next';
import ShopList, { type ShopListItem } from '@/components/ShopList';
import { getShopItems } from '@/lib/shop';

export const metadata: Metadata = {
    title: 'SHOP',
    alternates: { canonical: '/shop' },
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

            {listItems.length === 0 ? (
                <p className="no-data">現在表示できる商品がありません。</p>
            ) : (
                <ShopList items={listItems} />
            )}
        </div>
    );
}
