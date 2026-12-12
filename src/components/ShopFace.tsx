import ShopDetail from "@/components/ShopDetail";
import type { ShopItem } from "@/lib/shop";

// 詳細ページ 1 枚分に要るもの。前後の商品を裏の面に出すときにも使う
export type ShopFaceData = Pick<
    ShopItem,
    | "slug"
    | "title"
    | "typeName"
    | "priceWithTax"
    | "discountedPriceWithTax"
    | "imageUrl"
    | "fallbackImageUrl"
    | "suzuriUrl"
    | "variants"
    | "currentPriceApplies"
    | "sizeRestricted"
    | "extraAngles"
    | "descriptionHtml"
    | "noticeHtml"
>;

export function toShopFaceData(item: ShopItem): ShopFaceData {
    return {
        slug: item.slug,
        title: item.title,
        typeName: item.typeName,
        priceWithTax: item.priceWithTax,
        discountedPriceWithTax: item.discountedPriceWithTax,
        imageUrl: item.imageUrl,
        fallbackImageUrl: item.fallbackImageUrl,
        suzuriUrl: item.suzuriUrl,
        // アングルの一覧は全部は要らないので、ブラウザへは出すものだけを渡す
        variants: { ...item.variants, angles: [] },
        currentPriceApplies: item.currentPriceApplies,
        sizeRestricted: item.sizeRestricted,
        extraAngles: item.extraAngles,
        descriptionHtml: item.descriptionHtml,
        noticeHtml: item.noticeHtml,
    };
}

/** 詳細ページの中身（見出し・商品・説明・注意書き） */
export default function ShopFace({
    face,
    notice,
    preview = false,
}: {
    face: ShopFaceData;
    // 全商品共通の注意書き
    notice: string;
    preview?: boolean;
}) {
    const { descriptionHtml, noticeHtml, ...item } = face;
    return (
        <div className="shop-detail-container">
            <div className="rooms-header">
                <h1 className="title">SHOP</h1>
            </div>

            <ShopDetail {...item} preview={preview}>
                {/* 説明 → 商品ごとの注意書き → 共通の注意書き。見出しは付けない */}
                {descriptionHtml && <div dangerouslySetInnerHTML={{ __html: descriptionHtml }} />}
                {noticeHtml && <div dangerouslySetInnerHTML={{ __html: noticeHtml }} />}
                {notice && <div dangerouslySetInnerHTML={{ __html: notice }} />}
            </ShopDetail>
        </div>
    );
}
