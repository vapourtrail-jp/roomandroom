// SHOP（SUZURI の商品）のデータ取得。
// 商品は cms（WordPress）に取り込み済みのものを、ビルド時に 1 回だけ読む。
// フロントとビルドは SUZURI の API を直接呼ばない（API キーは cms にだけある）。
import { htmlToText } from '@/lib/rooms';
import { freshUrl } from '@/lib/freshUrl';

export interface ShopColor {
    name: string;
    displayName: string;
    rgb: string;
    // そのカラーの商品画像。SUZURI の画像サーバーの URL をそのまま使う（加工・保存しない）
    imageUrl: string;
}

export interface ShopSize {
    name: string;
    displayName: string;
}

// 販売中のカラー × サイズの組み合わせ。価格は組み合わせごとに違うことがある
export interface ShopCombo {
    color: string;
    size: string;
    priceWithTax: number;
    discountedPriceWithTax: number | null;
}

// 商品画像のアングル（正面、着用など）。SUZURI がアイテム種別ごとに持っている
export interface ShopAngle {
    name: string;
    // 例「男性モデル: 180cm」。無ければ空文字
    description: string;
    // {size} と {color} を置き換えると、このアングルの商品画像になる（大きさとアングルは埋め済み）
    imageUrlTemplate: string;
}

export interface ShopVariants {
    colors: ShopColor[];
    sizes: ShopSize[];
    combos: ShopCombo[];
    // {size} と {color} を置き換えると、その組み合わせの SUZURI 商品ページになる
    urlTemplate: string;
    // {size} と {color} を置き換えると、その組み合わせの商品画像（代表のアングル＝正面）になる。作れない商品では空文字
    imageUrlTemplate: string;
    // SUZURI でサイズ選択がある商品か（仕様書 3.10）。古いデータでは undefined
    hasSizeOptions?: boolean;
    // SUZURI でカラー選択がある商品か（仕様書 3.13）。古いデータでは undefined
    hasColorOptions?: boolean;
    // その商品で使えるアングルの一覧（仕様書 3.12）。SUZURI の並び順。古いデータでは空
    angles: ShopAngle[];
}

function fillTemplate(template: string, size: string, color: string): string {
    return template.replace('{size}', encodeURIComponent(size)).replace('{color}', encodeURIComponent(color));
}

/** 選んだカラー・サイズの、あるアングルの商品画像。作れないときは空文字 */
export function angleImageUrl(angle: ShopAngle, color: string, size: string): string {
    return angle.imageUrlTemplate && color && size ? fillTemplate(angle.imageUrlTemplate, size, color) : '';
}

/** カラーごとの商品画像（代表サイズ）。読み込み失敗時の戻し先にも使う */
export function colorImageUrl(variants: ShopVariants, color: string): string {
    return variants.colors.find((c) => c.name === color)?.imageUrl ?? '';
}

/** 選んだカラー・サイズの商品画像。ひな形が無い商品はカラーごとの画像 */
export function variantImageUrl(variants: ShopVariants, color: string, size: string): string {
    if (variants.imageUrlTemplate && color && size) return fillTemplate(variants.imageUrlTemplate, size, color);
    return colorImageUrl(variants, color);
}

/** 選んだカラー・サイズの SUZURI 商品ページ */
export function variantSuzuriUrl(variants: ShopVariants, color: string, size: string): string {
    return variants.urlTemplate && color && size ? fillTemplate(variants.urlTemplate, size, color) : '';
}

// SUZURI の商品ページ URL は …/{size}/{color} で終わる。代表の組み合わせをそこから読む
export function sampleSelection(suzuriUrl: string): { size: string; color: string } {
    const parts = suzuriUrl.split("?")[0].split("/").filter(Boolean);
    return { size: parts[parts.length - 2] ?? "", color: parts[parts.length - 1] ?? "" };
}

/** 代表の組み合わせで開く詳細ページの URL（/shop/スラッグ?color=…&size=…。選択肢の無いほうは付けない） */
export function shopItemUrl(item: { slug: string; suzuriUrl: string; variants: ShopVariants }): string {
    const { combos, hasColorOptions, hasSizeOptions } = item.variants;
    const sample = sampleSelection(item.suzuriUrl);
    const first = combos.find((c) => c.color === sample.color && c.size === sample.size) ?? combos[0];
    const params = new URLSearchParams();
    if (first && hasColorOptions !== false && first.color) params.set("color", first.color);
    if (first && hasSizeOptions !== false && first.size) params.set("size", first.size);
    const query = params.toString();
    return `/shop/${item.slug}${query ? `?${query}` : ""}`;
}

export interface ShopItem {
    slug: string;
    // SUZURI の商品名そのまま
    title: string;
    // アイテム種別（例: ビッグショルダーバッグ）
    typeName: string;
    order: number;
    publishedAt: string;
    // 代表の組み合わせの税込価格（SUZURI の一覧表示と同じ）
    priceWithTax: number;
    discountedPriceWithTax: number | null;
    imageUrl: string;
    // imageUrl の読み込みに失敗したときの戻し先（代表サイズの画像）
    fallbackImageUrl: string;
    suzuriUrl: string;
    // WP で書いた説明・注意書き（HTML）。SUZURI の説明文はサイトに出さない（仕様書 3.11）
    descriptionHtml: string;
    noticeHtml: string;
    variants: ShopVariants;
    // 「サイトで選べるサイズ」でサイズを絞った商品か
    sizeRestricted: boolean;
    // このページで選べる組み合わせが、全部在庫切れか（仕様書 3.9）。在庫切れの組み合わせは variants から消えている
    soldOut: boolean;
    // 在庫切れのときに「サイズ：」に出す、このページのサイズ（例「44mm」）。サイズの指定が無い商品と、在庫切れでないときは空文字
    soldOutSizeLabel: string;
    // 詳細ページで、正面の画像のあとに続けて出すアングル（仕様書 3.12）。未選択なら空で、画像は正面の 1 枚だけ
    extraAngles: ShopAngle[];
    // 価格の窓口（SUZURI の代表の組み合わせの現在の価格）で、このページの価格を上書きしてよいか。
    // 「サイトで選べるサイズ」で代表のサイズを外した商品は false（販売状況だけ反映する）
    currentPriceApplies: boolean;
}

// 価格の窓口（cms）。表示時にブラウザから呼び、価格・セール・販売状況を上書きする
export const SHOP_CURRENT_URL = 'https://cms.roomandroom.org/w/wp-json/rar/v1/products/current';

export interface ShopCurrentItem {
    slug: string;
    priceWithTax: number;
    discountedPriceWithTax: number | null;
    available: boolean;
}

export interface ShopCurrent {
    fetchedAt: string;
    stale: boolean;
    items: ShopCurrentItem[];
}

const WP_JSON = 'https://cms.roomandroom.org/w/wp-json';

const FETCH_OPTIONS: RequestInit = {
    headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
    },
    // ビルド中は Next のデータキャッシュに載せ、ワーカー間でも再取得しない
    cache: 'force-cache'
};

async function fetchJson<T>(url: string): Promise<T> {
    const res = await fetch(freshUrl(url), FETCH_OPTIONS);
    if (!res.ok) {
        // 取得失敗時は空のページを書き出さないよう、ビルドを失敗させる
        throw new Error(`WP API error ${res.status}: ${url}`);
    }
    return res.json() as Promise<T>;
}

interface WpShopPost {
    slug: string;
    title: { rendered: string };
    menu_order: number;
    acf: {
        // 説明（旧 comment）。cms が改名するまでは無いので、説明は空になる
        rar_description?: string;
        notice?: string;
        suzuri_available?: boolean;
        suzuri_published_at?: string;
        price_with_tax?: string | number;
        discounted_price_with_tax?: string | number;
        sample_image_url?: string;
        sample_url?: string;
        suzuri_description?: string;
        variants?: string | ShopVariants;
        // サイトで選べるサイズ（variants.sizes の name）。"m,l" のような文字列か、文字列の配列。未入力なら全サイズ
        site_sizes?: string | string[];
        // サイトに出す画像（variants.angles の name）。未入力なら正面だけ
        site_angles?: string | string[];
    };
    _embedded?: { 'wp:term'?: { name: string }[][] };
}

function toNumber(value: string | number | undefined): number | null {
    if (value === undefined || value === '') return null;
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
}

const EMPTY_VARIANTS: ShopVariants = { colors: [], sizes: [], combos: [], urlTemplate: '', imageUrlTemplate: '', angles: [] };

function parseVariants(raw: string | ShopVariants | undefined): ShopVariants {
    if (!raw) return EMPTY_VARIANTS;
    const v = typeof raw === 'string' ? (JSON.parse(raw) as Partial<ShopVariants>) : raw;
    return {
        colors: v.colors ?? [],
        sizes: v.sizes ?? [],
        combos: v.combos ?? [],
        urlTemplate: v.urlTemplate ?? '',
        imageUrlTemplate: v.imageUrlTemplate ?? '',
        hasSizeOptions: typeof v.hasSizeOptions === 'boolean' ? v.hasSizeOptions : undefined,
        hasColorOptions: typeof v.hasColorOptions === 'boolean' ? v.hasColorOptions : undefined,
        angles: Array.isArray(v.angles)
            ? v.angles
                  .filter((a) => a && typeof a.name === 'string' && a.name)
                  .map((a) => ({
                      name: a.name,
                      description: a.description ?? '',
                      imageUrlTemplate: a.imageUrlTemplate ?? '',
                  }))
            : [],
    };
}

function parseNames(raw: string | string[] | undefined): string[] {
    if (!raw) return [];
    const list = Array.isArray(raw) ? raw : String(raw).split(/[\s,、]+/);
    return list.map((s) => String(s).trim()).filter(Boolean);
}

/**
 * 詳細ページで、正面の画像のあとに続けて出すアングル。
 * 「サイトに出す画像」で選んだものを、SUZURI の並び順（variants.angles の順）で返す。
 * 正面（代表のアングル。1 枚目に必ず出す）と、ひな形の無いもの、一覧から消えたものは除く。
 */
function pickExtraAngles(variants: ShopVariants, siteAngles: string[]): ShopAngle[] {
    return variants.angles.filter(
        (a) => siteAngles.includes(a.name) && a.imageUrlTemplate && a.imageUrlTemplate !== variants.imageUrlTemplate
    );
}

function parseSiteSizes(raw: string | string[] | undefined): string[] {
    if (!raw) return [];
    const list = Array.isArray(raw) ? raw : String(raw).split(/[\s,、]+/);
    return list.map((s) => String(s).trim().toLowerCase()).filter(Boolean);
}

/**
 * 「サイトで選べるサイズ」の指定があれば、そのサイズで販売中の組み合わせだけに絞る。
 * 指定したサイズがどれも販売中でないときは、選べる組み合わせを空にする（在庫切れ。指定外のサイズは出さない）。
 */
function restrictToSiteSizes(variants: ShopVariants, siteSizes: string[]): ShopVariants {
    if (siteSizes.length === 0) return variants;
    const combos = variants.combos.filter((c) => siteSizes.includes(c.size.toLowerCase()));
    return {
        ...variants,
        combos,
        sizes: variants.sizes.filter((s) => combos.some((c) => c.size === s.name)),
        colors: variants.colors.filter((color) => combos.some((c) => c.color === color.name)),
    };
}

/**
 * 在庫切れのサイズの表示名。cms は販売中のサイズの表示名しか持っていないので、無ければ name から作る（xl → XL、44mm はそのまま）
 */
function sizeLabel(variants: ShopVariants, size: string): string {
    const known = variants.sizes.find((s) => s.name.toLowerCase() === size)?.displayName;
    return known || (/^\d/.test(size) ? size : size.toUpperCase());
}

// SUZURI の商品ページ URL は …/{size}/{color} で終わる
function selectionOf(suzuriUrl: string): { size: string; color: string } {
    const parts = suzuriUrl.split('?')[0].split('/').filter(Boolean);
    return { size: parts[parts.length - 2] ?? '', color: parts[parts.length - 1] ?? '' };
}

function toShopItem(post: WpShopPost): ShopItem | null {
    const acf = post.acf ?? {};
    const samplePrice = toNumber(acf.price_with_tax);
    // SUZURI で非公開・削除になった商品、価格の無い商品は出さない
    if (!acf.suzuri_available || samplePrice === null) return null;

    const allVariants = parseVariants(acf.variants);
    const siteSizes = parseSiteSizes(acf.site_sizes);
    const variants = restrictToSiteSizes(allVariants, siteSizes);
    // サイズを絞った商品か
    const restricted = variants !== allVariants;

    // 代表の組み合わせ（SUZURI の一覧に出るもの）。サイズの指定で選べなくなっていたら、選べる最初の組み合わせを代表にする
    const sample = selectionOf(acf.sample_url ?? '');
    // 在庫切れ: 商品のデータはあるのに、選べる組み合わせが 1 つも残っていない
    const soldOut = variants.combos.length === 0 && allVariants.urlTemplate !== '';
    // 在庫切れのときは、代表のサイズがこのページのサイズなら、代表の価格と画像をそのまま使う
    const sampleSelectable =
        variants.combos.length === 0
            ? siteSizes.length === 0 || siteSizes.includes(sample.size.toLowerCase())
            : variants.combos.some((c) => c.size === sample.size && c.color === sample.color);
    const lead = sampleSelectable ? null : variants.combos[0] ?? null;

    const price = lead ? lead.priceWithTax : samplePrice;
    const discountedPrice = lead ? lead.discountedPriceWithTax : toNumber(acf.discounted_price_with_tax);
    // 最初に見せる組み合わせ
    const shown =
        lead ??
        (soldOut
            ? { color: sample.color, size: sampleSelectable ? sample.size : siteSizes[0] }
            : variants.combos.length > 0
              ? sample
              : null);
    const fallbackImageUrl = (shown && colorImageUrl(variants, shown.color)) || acf.sample_image_url || '';
    // サイズを絞った商品は、絞ったサイズの画像を最初に出す（サイズで絵柄の比率が変わるため）
    const imageUrl =
        restricted && shown
            ? variantImageUrl(variants, shown.color, shown.size) || fallbackImageUrl
            : lead
              ? fallbackImageUrl
              : acf.sample_image_url ?? '';
    const suzuriUrl =
        (shown && !sampleSelectable && variantSuzuriUrl(variants, shown.color, shown.size)) || acf.sample_url || '';

    return {
        slug: post.slug,
        title: htmlToText(post.title.rendered),
        typeName: post._embedded?.['wp:term']?.[0]?.[0]?.name ?? '',
        order: post.menu_order ?? 0,
        publishedAt: acf.suzuri_published_at ?? '',
        priceWithTax: price,
        discountedPriceWithTax: discountedPrice,
        imageUrl,
        fallbackImageUrl,
        suzuriUrl,
        descriptionHtml: acf.rar_description ?? '',
        noticeHtml: acf.notice ?? '',
        variants,
        sizeRestricted: restricted,
        soldOut,
        soldOutSizeLabel: soldOut ? siteSizes.map((s) => sizeLabel(allVariants, s)).join('、') : '',
        extraAngles: pickExtraAngles(variants, parseNames(acf.site_angles)),
        currentPriceApplies: sampleSelectable,
    };
}

// 同一プロセス内では 1 回だけ取得する
let itemsPromise: Promise<ShopItem[]> | null = null;

/** SHOP に出す商品を、WP の並び順（同じなら SUZURI での公開が新しい順）で返す */
export function getShopItems(): Promise<ShopItem[]> {
    if (!itemsPromise) {
        itemsPromise = fetchJson<WpShopPost[]>(
            `${WP_JSON}/wp/v2/products?per_page=100&acf_format=standard&_embed=wp:term`
        ).then((posts) =>
            posts
                .map(toShopItem)
                .filter((item): item is ShopItem => item !== null)
                // WP の並び順の小さい順。同じ並び順の中は SUZURI での公開日時の古い順
                .sort((a, b) => a.order - b.order || a.publishedAt.localeCompare(b.publishedAt))
        );
    }
    return itemsPromise;
}

export async function getShopItemBySlug(slug: string): Promise<ShopItem | null> {
    const items = await getShopItems();
    return items.find((item) => item.slug === slug) ?? null;
}

let noticePromise: Promise<string> | null = null;

/** 全商品共通の注意書き（HTML。未入力なら空文字） */
export function getShopNotice(): Promise<string> {
    if (!noticePromise) {
        noticePromise = fetchJson<{ notice?: string }>(`${WP_JSON}/rar/v1/products/settings`).then(
            (settings) => settings.notice ?? ''
        );
    }
    return noticePromise;
}

/** 表示用の価格（セール中は値引き後） */
export function effectivePrice(price: { priceWithTax: number; discountedPriceWithTax: number | null }): number {
    return price.discountedPriceWithTax ?? price.priceWithTax;
}

/** 詳細ページの title（「%s | room and room.」の %s の部分。generateMetadata と同じ） */
export function shopPageTitle(item: { title: string; typeName: string }): string {
    return item.typeName ? `${item.title} / ${item.typeName}` : item.title;
}

// 詳細ページ 1 枚分に要るもの。フリックで回す前後の商品にも使う
export type ShopFaceData = Pick<
    ShopItem,
    | 'slug'
    | 'title'
    | 'typeName'
    | 'priceWithTax'
    | 'discountedPriceWithTax'
    | 'imageUrl'
    | 'fallbackImageUrl'
    | 'suzuriUrl'
    | 'variants'
    | 'currentPriceApplies'
    | 'sizeRestricted'
    | 'soldOut'
    | 'soldOutSizeLabel'
    | 'extraAngles'
    | 'descriptionHtml'
    | 'noticeHtml'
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
        soldOut: item.soldOut,
        soldOutSizeLabel: item.soldOutSizeLabel,
        extraAngles: item.extraAngles,
        descriptionHtml: item.descriptionHtml,
        noticeHtml: item.noticeHtml,
    };
}

/** /shop/items.json の中身。スマホの詳細ページが、フリックで回す前後の商品をここから読む */
export interface ShopSwipeData {
    notice: string;
    items: { url: string; pageTitle: string; face: ShopFaceData }[];
}

export const SHOP_SWIPE_DATA_URL = '/shop/items.json';
