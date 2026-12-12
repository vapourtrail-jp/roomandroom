import { getShopItems, getShopNotice, shopItemUrl, shopPageTitle, toShopFaceData, type ShopSwipeData } from '@/lib/shop';

// ビルド時に /shop/items.json として書き出す。スマホの詳細ページが、フリックで回す前後の商品をここから読む（仕様書 4.3）
export const dynamic = 'force-static';

export async function GET() {
    const [items, notice] = await Promise.all([getShopItems(), getShopNotice()]);
    const data: ShopSwipeData = {
        notice,
        items: items.map((item) => ({
            url: shopItemUrl(item),
            pageTitle: shopPageTitle(item),
            face: toShopFaceData(item),
        })),
    };
    return Response.json(data);
}
