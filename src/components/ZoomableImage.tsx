'use client';

import { useEffect, useState } from 'react';
import { QUERY_CHANGE_EVENT } from '@/lib/useClientSearchParams';

interface ZoomableImageProps {
    src: string;
    alt: string;
    className?: string;
}

// 縮小表示（480px）のとき URL に z=1 を付ける。付いていなければ拡大表示（600px）。
// フッターの前後ボタンと自動再生は URL のクエリを次のページへ渡すので、ページを移っても状態が引き継がれる。
const readIsSmall = () => new URLSearchParams(window.location.search).get('z') === '1';

// 最初の表示（サーバーの HTML と一致させる必要がある）が済んだかどうか。
// 済んだあとのページ遷移では、最初から URL の状態で描く（600px から縮むのを見せない）。
let hydrated = false;

export default function ZoomableImage({ src, alt, className }: ZoomableImageProps) {
    const [isSmall, setIsSmall] = useState(() => (hydrated ? readIsSmall() : false));

    useEffect(() => {
        hydrated = true;
        const sync = () => setIsSmall(readIsSmall());
        sync();
        // 戻る・進むで URL が変わったときも合わせる
        window.addEventListener('popstate', sync);
        return () => window.removeEventListener('popstate', sync);
    }, []);

    const handleToggleZoom = () => {
        const nextSmall = !isSmall;
        setIsSmall(nextSmall);

        const params = new URLSearchParams(window.location.search);
        if (nextSmall) {
            params.set('z', '1');
        } else {
            params.delete('z');
        }
        const query = params.toString();
        const url = query ? `${window.location.pathname}?${query}` : window.location.pathname;
        // ページは移らず URL だけ書き換える。フッター側のクエリも読み直させる
        window.history.replaceState(null, '', url);
        window.dispatchEvent(new Event(QUERY_CHANGE_EVENT));
    };

    const size = isSmall ? '480px' : '600px';
    const maxHeight = isSmall ? '480px' : '600px';

    return (
        <img
            src={src}
            alt={alt}
            className={`${className} ${isSmall ? 'is-small' : 'is-large'}`}
            onClick={handleToggleZoom}
            onContextMenu={(e) => e.preventDefault()}
            onDragStart={(e) => e.preventDefault()}
            style={{
                cursor: isSmall ? 'zoom-in' : 'zoom-out',
                objectFit: 'contain',
                display: 'block',
                margin: '0 auto',
                width: '100%',
                height: '100%',
                maxWidth: size,
                maxHeight: maxHeight,
                minHeight: 0, // Flex内で縮小可能にする
                transition: 'max-width 0.3s ease-in-out, max-height 0.3s ease-in-out'
            }}
        />
    );
}
