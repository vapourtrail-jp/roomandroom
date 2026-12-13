/**
 * ビルドが cms（WP の REST）を読む URL に、ビルドごとに変わる値を付ける。
 *
 * cms の REST は、サーバー側のキャッシュ（応答ヘッダー x-cache: HIT）で、WP で保存してからしばらく前の内容を返す。
 * WP の保存でビルドの合図が送られるため、そのまま読むと保存前のデータでページができることがあった（SHOP の並び順のずれ、2026-12-13）。
 * 値は next.config.ts でビルドの開始時に 1 回だけ決める（RAR_BUILD_ID）。ビルドの中では全ワーカーで同じ値なので、
 * 1 回のビルドの中では同じ URL になり、Next のデータキャッシュで重ねて読まない。
 */
export function freshUrl(url: string): string {
    const id = process.env.RAR_BUILD_ID;
    if (!id) return url;
    return `${url}${url.includes('?') ? '&' : '?'}_build=${id}`;
}
