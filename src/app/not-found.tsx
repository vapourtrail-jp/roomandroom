import type { Metadata } from 'next';

export const metadata: Metadata = {
    title: { absolute: '404: This page could not be found.' },
};

// 書体は Next.js 標準の 404 ページと同じ並び
const FONT_FAMILY = 'system-ui, "Segoe UI", Roboto, Helvetica, Arial, sans-serif, "Apple Color Emoji", "Segoe UI Emoji"';

// 画面に固定して中央に置く。ヘッダー・フッター・main の余白に影響されず、ページの高さも増やさない。
// 画面全体を覆うので、下にあるヘッダーやフッターのリンクを押せるように pointerEvents を切る
export default function NotFound() {
    return (
        <div
            style={{
                position: 'fixed',
                inset: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontFamily: FONT_FAMILY,
                color: '#000',
                pointerEvents: 'none',
            }}
        >
            <div style={{ display: 'flex', alignItems: 'center', pointerEvents: 'auto' }}>
                <h1
                    style={{
                        margin: '0 20px 0 0',
                        padding: '0 23px 0 0',
                        borderRight: '1px solid rgba(0, 0, 0, 0.3)',
                        fontSize: 24,
                        fontWeight: 500,
                        lineHeight: '49px',
                    }}
                >
                    404
                </h1>
                <h2 style={{ margin: 0, fontSize: 14, fontWeight: 400, lineHeight: '49px' }}>
                    This page could not be found.
                </h2>
            </div>
        </div>
    );
}
