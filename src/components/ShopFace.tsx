import ShopDetail from "@/components/ShopDetail";
import type { ShopFaceData } from "@/lib/shop";

/** 詳細ページの中身（見出し・商品・説明・注意書き）。フリックで回す前後の商品にも使う */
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
        <div className="shop-detail-container">
            <div className="rooms-header">
                <h1 className="title">SHOP</h1>
            </div>

            <ShopDetail {...item}>
                {/* 説明 → 商品ごとの注意書き → 共通の注意書き。見出しは付けない */}
                {descriptionHtml && <div dangerouslySetInnerHTML={{ __html: descriptionHtml }} />}
                {noticeHtml && <div dangerouslySetInnerHTML={{ __html: noticeHtml }} />}
                {notice && <div dangerouslySetInnerHTML={{ __html: notice }} />}
            </ShopDetail>
        </div>
    );
}
