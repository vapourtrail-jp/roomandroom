import ShopDetail from "@/components/ShopDetail";
import type { ShopFaceData } from "@/lib/shop";

/**
 * 詳細ページの商品の部分（商品・説明・注意書き）。フリックで回す前後の商品にも使う。
 * 見出しの「SHOP」は回さないので、ここには入れない（page.tsx が面の外に置く）
 */
export default function ShopFace({
    face,
    notice,
}: {
    face: ShopFaceData;
    // 全商品共通の注意書き
    notice: string;
}) {
    const { descriptionHtml, noticeHtml, ...item } = face;
    return (
        <ShopDetail {...item}>
            {/* 説明 → 商品ごとの注意書き → 共通の注意書き。見出しは付けない */}
            {descriptionHtml && <div dangerouslySetInnerHTML={{ __html: descriptionHtml }} />}
            {noticeHtml && <div dangerouslySetInnerHTML={{ __html: noticeHtml }} />}
            {notice && <div dangerouslySetInnerHTML={{ __html: notice }} />}
        </ShopDetail>
    );
}
