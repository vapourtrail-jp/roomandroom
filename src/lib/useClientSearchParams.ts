'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

/**
 * 静的書き出しでも使えるクエリ取得フック。
 * next/navigation の useSearchParams は静的ページで CSR フォールバックを強制し
 * 初期 HTML から要素が消えるため、マウント後に window.location から読む。
 * 初期値は空（サーバー HTML と一致させる）。パス変更・戻る進むで再読込する。
 * ページを移らずに URL のクエリだけ書き換えたとき（写真の拡大縮小 z=1）は、
 * 書き換えた側が QUERY_CHANGE_EVENT を window に投げて再読込させる。
 */
export const QUERY_CHANGE_EVENT = 'rr:querychange';

export function useClientSearchParams(): URLSearchParams {
    const pathname = usePathname();
    const [params, setParams] = useState<URLSearchParams>(() => new URLSearchParams());

    useEffect(() => {
        const read = () => setParams(new URLSearchParams(window.location.search));
        read();
        window.addEventListener('popstate', read);
        window.addEventListener(QUERY_CHANGE_EVENT, read);
        return () => {
            window.removeEventListener('popstate', read);
            window.removeEventListener(QUERY_CHANGE_EVENT, read);
        };
    }, [pathname]);

    return params;
}
