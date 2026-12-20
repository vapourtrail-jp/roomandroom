"use client";

import { createContext, useContext, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { ShopPrice, useShopCurrent } from "@/components/ShopList";
import {
    angleImageUrl,
    colorImageUrl,
    sampleSelection,
    variantImageUrl,
    variantSuzuriUrl,
    type ShopItem,
} from "@/lib/shop";

type Props = Pick<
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
    | "soldOut"
    | "soldOutSizeLabel"
    | "extraAngles"
> & {
    // 購入ボタンの下に続ける内容（説明・注意書き）
    children?: ReactNode;
};

/**
 * フリックで回す四角柱の、裏の面（前後の商品）に置かれているか（ShopSwipe.tsx が渡す）。
 * 裏の面では URL を読み書きせず、窓口の価格も取りに行かない。裏に回ったら代表の組み合わせに戻す
 */
export const ShopPreviewContext = createContext(false);

// 画像を切り替えるときのフェードの長さ（ミリ秒）。style.css の .shop-detail__image の transition と揃える
const FADE_MS = 200;

function pad(n: number): string {
    return String(n).padStart(2, "0");
}

export default function ShopDetail({ children, ...item }: Props) {
    const preview = useContext(ShopPreviewContext);
    const { colors, sizes, combos, hasSizeOptions, hasColorOptions } = item.variants;
    // 画像の枚数。1 枚目は正面、2 枚目以降は「サイトに出す画像」で選んだアングル
    const imageCount = 1 + item.extraAngles.length;
    const current = useShopCurrent(!preview);
    // 前後の商品も同じページに置くので、ラジオボタンの name が重ならないようにする
    const radioId = useId();

    const sample = useMemo(() => sampleSelection(item.suzuriUrl), [item.suzuriUrl]);
    // 在庫切れのときは選べる組み合わせが無いので、代表の色・サイズの画像を出す
    const first =
        combos.find((c) => c.color === sample.color && c.size === sample.size) ??
        combos[0] ??
        (item.soldOut ? sample : undefined);

    const [color, setColor] = useState(first?.color ?? "");
    const [size, setSize] = useState(first?.size ?? "");
    // 何枚目の画像（アングル）を出しているか
    const [angleIndex, setAngleIndex] = useState(0);

    // 選んだカラーで販売しているサイズだけを選べるようにする
    const sizesForColor = useMemo(
        () => sizes.filter((s) => combos.some((c) => c.color === color && c.size === s.name)),
        [sizes, combos, color]
    );

    // 色・サイズの固定リンク: /shop/スラッグ?color=…&size=…（値は SUZURI の name）。
    // 選択肢の無い商品（hasColorOptions / hasSizeOptions が false）では、その部分を付けない
    const useColorParam = hasColorOptions !== false;
    const useSizeParam = hasSizeOptions !== false;

    // 選んだ組み合わせを URL に書く。履歴には積まず、ページの再読み込みもしない
    const writeUrl = (nextColor: string, nextSize: string) => {
        if (preview) return;
        const params = new URLSearchParams(window.location.search);
        params.delete("color");
        params.delete("size");
        if (useColorParam && nextColor) params.set("color", nextColor);
        if (useSizeParam && nextSize) params.set("size", nextSize);
        const query = params.toString();
        const next = `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`;
        if (next !== `${window.location.pathname}${window.location.search}${window.location.hash}`) {
            window.history.replaceState(window.history.state, "", next);
        }
    };

    // ページを開いたとき（フリックや戻る・進むで表の面に来たときも）、URL の組み合わせを選ぶ。
    // 存在しない・販売していない組み合わせなら無視して代表のまま
    useEffect(() => {
        if (preview) return;
        const params = new URLSearchParams(window.location.search);
        if (!params.has("color") && !params.has("size")) return;
        const wantColor = params.get("color") ?? first?.color ?? "";
        const wantSize = params.get("size") ?? first?.size ?? "";
        // カラーだけ・サイズだけの指定なら、残りはそのカラー（サイズ）で販売している最初のものにする
        const found =
            combos.find((c) => c.color === wantColor && c.size === wantSize) ??
            (params.has("size") ? undefined : combos.find((c) => c.color === wantColor)) ??
            (params.has("color") ? undefined : combos.find((c) => c.size === wantSize));
        const chosen = found ?? first;
        if (!chosen) return;
        setColor(chosen.color);
        setSize(chosen.size);
        // 無効な値が付いていたら、選んだ組み合わせの URL に直す
        writeUrl(chosen.color, chosen.size);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [preview]);

    // 裏の面に回ったら、代表の組み合わせと正面の画像に戻す（次に表へ来たとき、代表で開くように）
    useEffect(() => {
        if (!preview) return;
        setColor(first?.color ?? "");
        setSize(first?.size ?? "");
        setAngleIndex(0);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [preview]);

    const chooseColor = (next: string) => {
        setColor(next);
        let nextSize = size;
        if (!combos.some((c) => c.color === next && c.size === size)) {
            nextSize = combos.find((c) => c.color === next)?.size ?? "";
            setSize(nextSize);
        }
        writeUrl(next, nextSize);
    };

    const chooseSize = (next: string) => {
        setSize(next);
        writeUrl(color, next);
    };

    const combo = combos.find((c) => c.color === color && c.size === size);
    const colorLabel = colors.find((c) => c.name === color)?.displayName ?? "";

    // 選んだカラー・サイズ・アングルの画像。読み込めないときは、カラーごとの正面の画像（代表サイズ）に戻す
    const fallbackImage = colorImageUrl(item.variants, color) || item.fallbackImageUrl || item.imageUrl;
    const frontImage = variantImageUrl(item.variants, color, size) || fallbackImage;
    const extraAngle = angleIndex > 0 ? item.extraAngles[angleIndex - 1] : undefined;
    const wantedImage = (extraAngle && angleImageUrl(extraAngle, color, size)) || frontImage;

    // 画像の切り替え: いまの画像をふわっと消し、次の画像を読み込んでからふわっと出す
    const [shownImage, setShownImage] = useState(wantedImage);
    const [fading, setFading] = useState(false);
    // 画像が消えきっても次の画像がまだ読み込めていない間は、読み込み中のアイコンを出す
    const [waiting, setWaiting] = useState(false);
    // ページを開いたときの最初の画像が、まだ読み込めていない間も同じアイコンを出す
    const [firstWaiting, setFirstWaiting] = useState(false);
    const imageRef = useRef<HTMLImageElement>(null);
    const shownRef = useRef(wantedImage);

    useEffect(() => {
        const img = imageRef.current;
        // ブラウザで動き出した時点で読み込み済み（失敗も含む）なら出さない
        if (!img || img.complete) return;
        let finished = false;
        const finish = () => {
            finished = true;
            setFirstWaiting(false);
        };
        // すぐ読み込める画像では出さないよう、切り替え時と同じだけ待ってから出す
        const timer = setTimeout(() => {
            if (!finished && !img.complete) setFirstWaiting(true);
        }, FADE_MS);
        img.addEventListener("load", finish);
        img.addEventListener("error", finish);
        return () => {
            clearTimeout(timer);
            img.removeEventListener("load", finish);
            img.removeEventListener("error", finish);
        };
    }, []);

    useEffect(() => {
        if (wantedImage === shownRef.current) {
            setFading(false);
            setWaiting(false);
            return;
        }
        let cancelled = false;
        let loaded = false;
        let timer: ReturnType<typeof setTimeout> | undefined;
        const started = Date.now();
        setFading(true);
        // 消えきった時点でまだ読み込めていなければ、アイコンを出す（すぐ読み込める画像では出さない）
        const waitTimer = setTimeout(() => {
            if (!cancelled && !loaded) setWaiting(true);
        }, FADE_MS);
        const put = (url: string) => {
            if (cancelled) return;
            loaded = true;
            // 消えきってから差し替える
            timer = setTimeout(() => {
                if (cancelled) return;
                shownRef.current = url;
                setShownImage(url);
                setFading(false);
                setWaiting(false);
            }, Math.max(0, FADE_MS - (Date.now() - started)));
        };
        const pre = new Image();
        pre.onload = () => put(wantedImage);
        pre.onerror = () => put(fallbackImage);
        pre.src = wantedImage;
        return () => {
            cancelled = true;
            clearTimeout(waitTimer);
            if (timer) clearTimeout(timer);
        };
    }, [wantedImage, fallbackImage]);

    const step = (delta: number) => setAngleIndex((i) => (i + delta + imageCount) % imageCount);

    // 窓口の値（代表の組み合わせの現在の価格）
    const now = current?.get(item.slug);
    const available = current ? now?.available === true : true;
    // ビルド時の値と違っていれば、ページの価格が古い（cms が取り込み直してビルドするまでの間）
    // 代表のサイズを選べなくしている商品は、窓口の価格と比べられないので対象外
    const usable = item.currentPriceApplies ? now : undefined;
    const outdated =
        !!usable &&
        (usable.priceWithTax !== item.priceWithTax || usable.discountedPriceWithTax !== item.discountedPriceWithTax);

    const isSample = color === sample.color && size === sample.size;
    const price =
        usable && (isSample || !combo)
            ? { priceWithTax: usable.priceWithTax, discountedPriceWithTax: usable.discountedPriceWithTax }
            : combo ?? { priceWithTax: item.priceWithTax, discountedPriceWithTax: item.discountedPriceWithTax };

    const buyUrl = variantSuzuriUrl(item.variants, color, size) || item.suzuriUrl;

    // サイズの行を出すか（仕様書 3.10）。SUZURI にサイズ選択が無い商品は出さない。
    // cms が hasSizeOptions を返すまでの間は、選べるサイズが 1 つのとき「サイズを絞った商品」だけサイズ名を出す
    const showSingleSize =
        sizesForColor.length === 1 && (hasSizeOptions === undefined ? item.sizeRestricted : hasSizeOptions);
    const showSizeOptions = sizesForColor.length > 1 && hasSizeOptions !== false;

    // カラーの行を出すか（仕様書 3.13）。SUZURI にカラー選択が無い商品は出さない。
    // カラー選択がある商品で、販売停止で 1 色だけ残ったときは色名だけを出す
    const showSingleColor = colors.length === 1 && hasColorOptions === true;
    const showColorOptions = colors.length > 1 && hasColorOptions !== false;

    return (
        <article className="shop-detail">
            <div className="shop-detail__media">
                <img
                    ref={imageRef}
                    className="shop-detail__image"
                    src={shownImage}
                    width={500}
                    height={500}
                    alt={colorLabel ? `${item.title}（${colorLabel}）` : item.title}
                    style={{ opacity: fading ? 0 : 1 }}
                    onError={() => {
                        if (shownImage !== fallbackImage) {
                            shownRef.current = fallbackImage;
                            setShownImage(fallbackImage);
                        }
                    }}
                />
                {(waiting || firstWaiting) && (
                    <div className="shop-detail__loading" role="status" aria-label="画像を読み込み中">
                        <span className="material-symbols-rounded shop-detail__loading-icon">progress_activity</span>
                    </div>
                )}
            </div>

            {imageCount > 1 && (
                <div className="shop-detail__pager">
                    <button type="button" className="shop-detail__pager-button" aria-label="前の画像" onClick={() => step(-1)}>
                        <span className="material-symbols-rounded">arrow_circle_left</span>
                    </button>
                    <p className="shop-detail__pager-count">
                        {pad(angleIndex + 1)} / {pad(imageCount)}
                    </p>
                    <button type="button" className="shop-detail__pager-button" aria-label="次の画像" onClick={() => step(1)}>
                        <span className="material-symbols-rounded">arrow_circle_right</span>
                    </button>
                </div>
            )}

            <div className="shop-detail__body">
                <header className="shop-detail__header">
                    {/* tabIndex: PC で前後の商品に移ったとき、ここにフォーカスを移す（ShopSwipe.tsx） */}
                    <h1 className="shop-detail__title" tabIndex={-1}>
                        {item.title}
                    </h1>
                    <p className="shop-detail__meta">
                        {item.typeName && `${item.typeName} / `}
                        {!available ? (
                            "現在販売していません"
                        ) : item.soldOut && !item.currentPriceApplies ? (
                            // 在庫切れで、このページのサイズの価格が分からない（代表が別のサイズ）
                            "在庫切れ"
                        ) : (
                            <>
                                <ShopPrice priceWithTax={price.priceWithTax} discountedPriceWithTax={price.discountedPriceWithTax} tax />
                                {item.soldOut && " 在庫切れ"}
                            </>
                        )}
                    </p>
                </header>

                <div className="content">
                    {available && outdated && <p>価格が更新されています。最新の価格は SUZURI のページでご確認ください。</p>}

                    {showSingleColor && <p>カラー：{colors[0].displayName}</p>}

                    {showColorOptions && (
                        <p>
                            カラー
                            <br />
                            {colors.map((c) => (
                                <label key={c.name} className="shop-detail__option">
                                    <input
                                        type="radio"
                                        name={`shop-color${radioId}`}
                                        value={c.name}
                                        checked={c.name === color}
                                        onChange={() => chooseColor(c.name)}
                                    />{" "}
                                    {c.displayName}
                                </label>
                            ))}
                        </p>
                    )}

                    {showSingleSize && <p>サイズ：{sizesForColor[0].displayName}</p>}

                    {/* 在庫切れ: 選べるサイズが無いので、このページのサイズの名前だけを出す */}
                    {item.soldOut && item.soldOutSizeLabel && hasSizeOptions !== false && <p>サイズ：{item.soldOutSizeLabel}</p>}

                    {showSizeOptions && (
                        <p>
                            サイズ
                            <br />
                            {sizesForColor.map((s) => (
                                <label key={s.name} className="shop-detail__option">
                                    <input
                                        type="radio"
                                        name={`shop-size${radioId}`}
                                        value={s.name}
                                        checked={s.name === size}
                                        onChange={() => chooseSize(s.name)}
                                    />{" "}
                                    {s.displayName}
                                </label>
                            ))}
                        </p>
                    )}

                    {available && !item.soldOut && (
                        <p>
                            <a href={buyUrl} className="m-button m-button--primary" target="_blank" rel="noopener noreferrer">
                                SUZURIで購入する
                            </a>
                        </p>
                    )}

                    {/* 在庫切れ: 購入ボタンと同じ体裁で、押せないグレーのボタン */}
                    {available && item.soldOut && (
                        <p>
                            <button type="button" className="m-button m-button--soldout" disabled>
                                ただいま在庫切れ中です
                            </button>
                        </p>
                    )}

                    {children}
                </div>            </div>
        </article>
    );
}
