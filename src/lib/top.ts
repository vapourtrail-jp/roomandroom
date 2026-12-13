// TOP の OGP（WP の設定画面「TOP」）。仕様書 docs/top-ogp-spec.md
// 窓口: GET https://cms.roomandroom.org/w/wp-json/rar/v1/top/settings

import { freshUrl } from '@/lib/freshUrl';

const TOP_SETTINGS_URL = 'https://cms.roomandroom.org/w/wp-json/rar/v1/top/settings';

export type TopOgpCard = 'summary_large_image' | 'summary';

export interface TopOgpSettings {
    // 未入力は空文字
    title: string;
    description: string;
    card: TopOgpCard;
    // 未選択は null
    image: { url: string; width: number; height: number } | null;
}

const FETCH_OPTIONS: RequestInit = {
    headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
    },
    // ビルド中は Next のデータキャッシュに載せ、ワーカー間でも再取得しない
    cache: 'force-cache'
};

const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

/**
 * TOP の設定を読む。読めないとき・形が違うときは null（呼ぶ側で今の値を使う。ビルドは止めない）
 */
export async function getTopOgpSettings(): Promise<TopOgpSettings | null> {
    try {
        const res = await fetch(freshUrl(TOP_SETTINGS_URL), FETCH_OPTIONS);
        if (!res.ok) return null;
        const json = (await res.json()) as Record<string, unknown>;
        if (!json || typeof json !== 'object') return null;

        const card: TopOgpCard = json.card === 'summary' ? 'summary' : 'summary_large_image';
        const img = json.image as Record<string, unknown> | null | undefined;
        const url = img && typeof img === 'object' ? text(img.url) : '';
        const width = img && typeof img === 'object' ? Number(img.width) : NaN;
        const height = img && typeof img === 'object' ? Number(img.height) : NaN;
        const image =
            url.startsWith('https://') && width > 0 && height > 0 ? { url, width, height } : null;

        return { title: text(json.title), description: text(json.description), card, image };
    } catch {
        return null;
    }
}
