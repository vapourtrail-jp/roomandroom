"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { SHOP_CURRENT_URL, type ShopCurrent, type ShopCurrentItem, type ShopItem } from "@/lib/shop";

/**
 * 価格の窓口（cms）から、現在の価格・セール・販売状況を取る。
 * 取れるまで、または失敗したときは null（ビルド時の値のまま表示する）。
 */
export function useShopCurrent(enabled = true): Map<string, ShopCurrentItem> | null {
    const [current, setCurrent] = useState<Map<string, ShopCurrentItem> | null>(null);

    useEffect(() => {
        if (!enabled) return;
        let cancelled = false;
        fetch(SHOP_CURRENT_URL)
            .then((res) => (res.ok ? (res.json() as Promise<ShopCurrent>) : null))
            .then((data) => {
                if (cancelled || !data || !Array.isArray(data.items)) return;
                setCurrent(new Map(data.items.map((item) => [item.slug, item])));
            })
            .catch(() => {
                // 窓口に届かないときは、ビルド時の値のまま
            });
        return () => {
            cancelled = true;
        };
    }, [enabled]);

    return current;
}

function yen(value: number): string {
    return `¥${value.toLocaleString("ja-JP")}`;
}

/** 税込価格の文字。セール中は値引き前（取り消し線）と値引き後を並べる */
export function ShopPrice({
    priceWithTax,
    discountedPriceWithTax,
    tax = false,
}: {
    priceWithTax: number;
    discountedPriceWithTax: number | null;
    // 「（税込）」を付けるか
    tax?: boolean;
}) {
    const onSale = discountedPriceWithTax !== null && discountedPriceWithTax < priceWithTax;
    return (
        <>
            {onSale ? (
                <>
                    <s>{yen(priceWithTax)}</s> {yen(discountedPriceWithTax)}
                </>
            ) : (
                yen(priceWithTax)
            )}
            {tax && "（税込）"}
        </>
    );
}

export type ShopListItem = Pick<
    ShopItem,
    "slug" | "title" | "priceWithTax" | "discountedPriceWithTax" | "imageUrl" | "fallbackImageUrl" | "currentPriceApplies" | "soldOut"
>;

export default function ShopList({ items }: { items: ShopListItem[] }) {
    const current = useShopCurrent();

    // 窓口の値で価格と販売状況を上書きする。窓口の応答に無い商品は、販売していない扱い
    const shown = useMemo(
        () =>
            items.map((item) => {
                if (!current) return { ...item, available: true };
                const now = current.get(item.slug);
                if (!now) return { ...item, available: false };
                // 代表のサイズを選べなくしている商品は、窓口の価格を使わず販売状況だけ反映する
                if (!item.currentPriceApplies) return { ...item, available: now.available };
                return {
                    ...item,
                    priceWithTax: now.priceWithTax,
                    discountedPriceWithTax: now.discountedPriceWithTax,
                    available: now.available,
                };
            }),
        [items, current]
    );

    return (
        <ul className="shop-list">
            {shown.map((item, index) => (
                <li key={item.slug} className="shop-list__item" style={{ animationDelay: `${index * 0.1}s` }}>
                    <Link href={`/shop/${item.slug}`} className="shop-card">
                        <div className="shop-card__thumbnail">
                            <img
                                className="shop-card__image"
                                src={item.imageUrl}
                                width={500}
                                height={500}
                                alt={item.title}
                                loading="lazy"
                                onError={(e) => {
                                    // SUZURI の画像が一時的に取れないときは、代表サイズの画像に戻す（1 回だけ）
                                    const img = e.currentTarget;
                                    if (item.fallbackImageUrl && img.dataset.fallback !== "1") {
                                        img.dataset.fallback = "1";
                                        img.src = item.fallbackImageUrl;
                                    }
                                }}
                            />
                        </div>
                        <div className="shop-card__body">
                            <p className="shop-card__title">{item.title}</p>
                            <p className="shop-card__price">
                                {!item.available ? (
                                    "現在販売していません"
                                ) : item.soldOut && !item.currentPriceApplies ? (
                                    // 在庫切れで、このページのサイズの価格が分からない（代表が別のサイズ）
                                    "在庫切れ"
                                ) : (
                                    <>
                                        <ShopPrice priceWithTax={item.priceWithTax} discountedPriceWithTax={item.discountedPriceWithTax} tax />
                                        {item.soldOut && " 在庫切れ"}
                                    </>
                                )}
                            </p>
                        </div>
                    </Link>
                </li>
            ))}
        </ul>
    );
}
