'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { EntranceImages, EntranceSlide } from '@/lib/rooms';

// ============================================================
// 入口の設定（ここを1か所直せば全体に効く。CSS は変数だけを参照）
// ============================================================
export const ENTRANCE_CONFIG = {
    // 背景: 'slideshow'（サムネイル写真を順に切替） | 'video'
    media: 'slideshow' as 'slideshow' | 'video',
    videoSrc: '/home.mp4',      // media が 'video' のとき
    videoPoster: '/home.jpg',   // 動画読み込み前の静止画

    // 写真の収め方: 'cover'=画面を埋める（はみ出しは切り抜き） / 'contain'=収まる最大サイズ（余白は黒） / 'fill'=contain + 余白を同じ写真のぼかしで埋める
    fit: 'cover' as 'cover' | 'contain' | 'fill',
    backdropBlur: 24,           // fit='fill' の余白ぼかしの強さ px
    backdropDim: 0.5,           // fit='fill' の余白の明るさ（1=そのまま）

    // 画面の向きで写真を出し分ける: 縦持ち → 縦長写真、横向き → 横長写真
    matchOrientation: true,

    slideHoldMs: 3000,          // 1 枚の表示時間
    slideFadeMs: 1200,          // 切替のクロスフェード時間

    // 写真をごくわずかに動かす（表示中にゆっくり寄る）。スマホは描画負荷のため既定で静止
    motion: true,
    motionScale: 1.03,          // 表示の終わりまでに何倍まで寄るか
    motionOnTouch: true,

    // 画像の上に重ねる柄: 'none' | 'lines'（走査線） | 'squares'（正方形） | 'mesh'（網目）
    pattern: 'lines' as 'none' | 'lines' | 'squares' | 'mesh',
    patternGap: 3,              // 間隔 px
    patternThickness: 1.5,      // 線の太さ / 正方形の一辺 px
    patternGray: 0,             // 柄の明るさ 0(黒)〜255(白)
    patternOpacity: 0.25,       // 柄の濃さ 0〜1
    patternBlend: 'overlay' as 'normal' | 'multiply' | 'screen' | 'overlay',

    darken: 0.1,                // 全体の暗さ（黒のベタ層）0〜1
    blur: 1,                    // 元画像のぼかし px
    colorShift: 1,              // 赤・青の左右ずれ px（0 で無効。動画では無効）
    colorShiftOnTouch: false,   // タッチ端末（スマホ・タブレット）でも色ずれを使うか。SVG フィルタが重いので既定は無効
    grain: 0.08,                // 粒子の濃さ 0〜1（0 で無効）

    // 写真のキャプション（room*001 by 名前）をタイプライター表示
    caption: true,
    captionCharMs: 40,          // 1 文字あたりの表示間隔
    captionCursor: true,        // 末尾の点滅カーソル
    captionCursorHoldMs: 0,     // 打ち終わってからカーソルを消すまで（0 = 即座に消す）
    captionArrow: '>>>',        // 打ち終わった後に出す印（リンクの手がかり）。文字数分の chevron_right アイコンを順に点灯。空なら出さない
    captionArrowIcon: 'chevron_right', // Material Symbols Outlined のアイコン名
    captionArrowCycleMs: 1000,  // 「>XX → X>X → XX> → XXX（全消灯）」の 1 周の長さ（4 等分。タイミングは CSS の captionChevron1〜3 に固定）
    captionGapPx: 7,            // コピーライトとの間隔 px（コピーライト内の改行の間隔 .copyright__rights と同じ値にする）

    // 画面最上部のプログレスバー（1 枚の表示サイクルで左から右へ）
    progress: true,
    progressPx: 1,              // 太さ px
    progressOpacity: 0.7,       // 白の不透明度

    enterFadeMs: 3000,          // 入口が現れる時間（白飛び・無彩色の状態から色調が戻る）
    // 現れ方のイージング。'cubic-bezier(0.16, 1, 0.3, 1)' = 最初に一気に進み、最後にゆっくり落ち着く（ブワッ）
    //   ほかの例: 'ease'（標準） / 'ease-in-out'（ゆっくり→速く→ゆっくり） / 'cubic-bezier(0.7, 0, 0.3, 1)'（溜めてから一気に）
    enterEasing: 'cubic-bezier(0.16, 1, 0.3, 1)',
    leaveMs: 800,               // ENTER 後に暗転して消えるまでの時間
    notice: '',                 // NEWS の文言（空なら表示しない）

    // 画面左上（ロゴの下）のお知らせ（ブログ最新記事の日付とタイトル）。白く塗った横長の枠の輪郭が雲のようにゆらぎ続ける
    news: true,
    newsGapPx: 7,               // ヘッダー（ロゴの帯、高さ 56px）との間隔 px
    newsWobblePx: 1.5,          // 輪郭がゆらぐ幅 px
    newsWobbleSpeed: 0.9,       // ゆらぎの速さ（ROOMS のサムネイル枠は 3.5）
    newsPointGapPx: 64,         // 輪郭の点の間隔 px（小さいほど細かくモコモコする）
    newsBulgePx: 0,             // 四辺のふくらみ px（各辺の中央がこれだけ外へ出る）
    newsGlassBlurPx: 12,        // すりガラスのぼかし px
    newsGlassWhite: 0.55,       // すりガラスの白さ 0（透明）〜1（真っ白）
    newsCornerInsetPx: 20,      // 四隅の丸み px（角の手前この距離で辺を止め、曲線でつなぐ）
    newsMarqueePxPerSec: 40,    // タイトルが枠に収まらないときに横へ流す速さ（px/秒）
    newsMarqueeGapPx: 14,    // 流れるタイトルの終わりと次の頭のあいだ px
};

const GRAIN_SVG = "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.6 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>\")";

type Phase = 'shown' | 'leaving' | 'hidden';
type Orientation = 'portrait' | 'landscape';

interface HomeEntranceProps {
    images: EntranceImages; // ビルド時にシャッフル済み
    news?: { date: string; title: string; href: string } | null; // ブログ最新記事（ビルド時に取得）
}

function shuffled<T>(list: T[]): T[] {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

export default function HomeEntrance({ images, news = null }: HomeEntranceProps) {
    const c = ENTRANCE_CONFIG;
    const pathname = usePathname();
    const router = useRouter();

    // / にいる間は入口を出す（HOME・ロゴで / に戻れば再び入口）
    const [phase, setPhase] = useState<Phase>(() => (pathname === '/' ? 'shown' : 'hidden'));

    // ---- 入口の表示制御 ----
    useEffect(() => {
        if (pathname === '/') {
            if (phase === 'hidden') {
                setShownAt(performance.now());
                setPhase('shown');
            }
        } else if (phase === 'shown') {
            // 入口表示中にナビで別ページへ移動した
            setPhase('hidden');
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [pathname]);

    // 入口表示中は body にクラス（ヘッダー透明・フッター非表示）。/rooms を先読み。
    useEffect(() => {
        const active = phase !== 'hidden';
        document.body.classList.toggle('is-gate', active);
        if (phase === 'shown') router.prefetch('/rooms');
        return () => {
            document.body.classList.remove('is-gate');
        };
    }, [phase, router]);

    // 暗転しながら遷移（ENTER は /rooms、キャプションはその写真へ）
    const leaveTo = (href: string) => {
        if (phase !== 'shown') return;
        setPhase('leaving');
        router.push(href);
        window.setTimeout(() => setPhase('hidden'), c.leaveMs);
    };
    const enter = () => leaveTo('/rooms');

    // 入口が現れた時刻。最初のキャプションは現れ切ってから打ち始める（phase を shown にするのと同時に記録する）
    const [shownAt, setShownAt] = useState(() => (pathname === '/' ? performance.now() : 0));

    // タッチ端末かどうか（マウント後に判定）。色ずれの有無に使う
    const [isTouch, setIsTouch] = useState(false);
    useEffect(() => {
        setIsTouch(window.matchMedia('(pointer: coarse)').matches);
    }, []);

    // ---- 画面の向き（マウント後に判定。サーバーでは null）----
    const [orientation, setOrientation] = useState<Orientation | null>(null);
    useEffect(() => {
        if (!c.matchOrientation) {
            setOrientation('landscape');
            return;
        }
        const mq = window.matchMedia('(orientation: portrait)');
        const apply = () => setOrientation(mq.matches ? 'portrait' : 'landscape');
        apply();
        mq.addEventListener('change', apply);
        return () => mq.removeEventListener('change', apply);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // キャプションをコピーライトの真上に置くため、フッターの高さを測る（スマホでは 2 行になる）
    const [footerH, setFooterH] = useState(58);
    useEffect(() => {
        if (phase === 'hidden') return;
        const footer = document.querySelector<HTMLElement>('.l-footer');
        if (!footer) return;
        const measure = () => {
            // スマホメニューを開いている間（body.is-fixed）はフッターが一時的に高くなるので測らない（キャプションが動かないように）
            if (document.body.classList.contains('is-fixed')) return;
            setFooterH(footer.getBoundingClientRect().height);
        };
        measure();
        const ro = new ResizeObserver(measure);
        ro.observe(footer);
        return () => ro.disconnect();
    }, [phase]);

    const poolOf = (o: Orientation) => (c.matchOrientation ? images[o] : images.landscape);

    // ---- スライドショー ----
    // 先頭はビルド時の順（HTML と一致）。2 枚目以降はマウント後にシャッフルし直す。
    const orderRef = useRef<EntranceSlide[]>([]);
    const posRef = useRef(0);
    const [slides, setSlides] = useState<{ a: EntranceSlide | null; b: EntranceSlide | null; active: 'a' | 'b' }>({ a: null, b: null, active: 'a' });
    const [slideSeq, setSlideSeq] = useState(0);

    useEffect(() => {
        if (phase !== 'shown' || c.media !== 'slideshow' || !orientation) return;
        const pool = poolOf(orientation);
        if (pool.length === 0) return;

        // 向きが決まった（または変わった）: 先頭を表示し、以降はシャッフル
        orderRef.current = [pool[0], ...shuffled(pool.slice(1))];
        posRef.current = 0;
        setSlides({ a: pool[0], b: null, active: 'a' });
        setSlideSeq((n) => n + 1);
        if (pool.length < 2) return;

        let cancelled = false;
        let timer = 0;
        const advance = () => {
            posRef.current = (posRef.current + 1) % orderRef.current.length;
            if (posRef.current === 0) {
                // 一周したら次の周も順を変える（直前の 1 枚が連続しないよう先頭に固定）
                const last = orderRef.current[orderRef.current.length - 1];
                orderRef.current = [last, ...shuffled(orderRef.current.slice(0, -1))];
                posRef.current = 1;
            }
            const next = orderRef.current[posRef.current];
            const img = new Image();
            img.onload = img.onerror = () => {
                if (cancelled) return;
                setSlides((s) => (s.active === 'a' ? { ...s, b: next, active: 'b' } : { ...s, a: next, active: 'a' }));
                setSlideSeq((n) => n + 1);
                timer = window.setTimeout(advance, c.slideHoldMs + c.slideFadeMs);
            };
            img.src = next.url;
        };
        // 最初の 1 枚は、入口が現れ切ってから（enterFadeMs 後）表示時間を数え始める
        timer = window.setTimeout(advance, c.enterFadeMs + c.slideHoldMs + c.slideFadeMs);
        return () => {
            cancelled = true;
            window.clearTimeout(timer);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [phase, orientation]);

    if (phase === 'hidden') return null;

    const useShift = c.media === 'slideshow' && c.colorShift > 0 && (c.colorShiftOnTouch || !isTouch);
    const vars = {
        '--gate-fit': c.fit === 'cover' ? 'cover' : 'contain',
        '--gate-backdrop-blur': `${c.backdropBlur}px`,
        '--gate-backdrop-dim': String(c.backdropDim),
        '--gate-fade': `${c.slideFadeMs}ms`,
        '--gate-leave': `${c.leaveMs}ms`,
        '--gate-enter': `${c.enterFadeMs}ms`,
        '--gate-enter-ease': c.enterEasing,
        '--gate-gap': `${c.patternGap}px`,
        '--gate-thick': `${c.patternThickness}px`,
        '--gate-rgb': `${c.patternGray}, ${c.patternGray}, ${c.patternGray}`,
        '--gate-ink': String(c.patternOpacity),
        '--gate-blend': c.patternBlend,
        '--gate-dark': String(c.darken),
        '--gate-blur': `${c.blur}px`,
        '--gate-shift': `${c.colorShift}px`,
        '--gate-grain': String(c.grain),
        '--gate-footer-h': `${footerH}px`,
        '--gate-cycle': `${c.slideHoldMs + c.slideFadeMs}ms`,
        '--gate-cycle-delay': `${slideSeq <= 1 ? c.enterFadeMs : 0}ms`,
        '--gate-motion-scale': String(c.motionScale),
        // 出ていく側はフェードアウト中も同じ速さで寄り続ける（上限を超えて進む）
        '--gate-motion-scale-out': String(1 + (c.motionScale - 1) * (1 + c.slideFadeMs / (c.slideHoldMs + c.slideFadeMs))),
        '--gate-motion-dur': `${c.slideHoldMs + c.slideFadeMs + (slideSeq <= 1 ? c.enterFadeMs : 0)}ms`,
        '--gate-progress-px': `${c.progressPx}px`,
        '--gate-progress-opacity': String(c.progressOpacity),
        '--gate-caption-gap': `${c.captionGapPx}px`,
        '--gate-news-gap': `${c.newsGapPx}px`,
        '--gate-news-blur': `${c.newsGlassBlurPx}px`,
        '--gate-news-white': String(c.newsGlassWhite),
    } as CSSProperties;

    const renderImages = (src: string) => (
        <>
            {c.fit === 'fill' && <img className="entrance__backdrop" src={src} alt="" />}
            {useShift ? (
                <>
                    <img className="entrance__img entrance__img--g" src={src} alt="" />
                    <img className="entrance__img entrance__img--r" src={src} alt="" />
                    <img className="entrance__img entrance__img--b" src={src} alt="" />
                </>
            ) : (
                <img className="entrance__img" src={src} alt="" />
            )}
        </>
    );

    const renderSlide = (slide: EntranceSlide | null, key: 'a' | 'b', extraClass = '', active = slides.active === key) => (
        <div key={key} className={`entrance__slide ${extraClass} ${active ? 'is-active' : ''}`} aria-hidden="true">
            {slide && renderImages(slide.url)}
        </div>
    );

    // 表示中のスライド（キャプション用）。向きが決まる前は空
    const activeSlide = orientation === null ? null : (slides.active === 'a' ? slides.a : slides.b);
    const captionText = activeSlide ? `room*${activeSlide.roomNo}${activeSlide.roomBy ? ` by ${activeSlide.roomBy}` : ''}` : '';
    // キャプションのリンク先はその部屋の 1 枚目（表示中の写真ではなく部屋の先頭へ）
    const captionHref = activeSlide ? `/rooms/${activeSlide.roomNo}/01` : '/rooms';

    return (
        <div className={`entrance ${phase === 'leaving' ? 'is-leaving' : ''} ${c.motion && (c.motionOnTouch || !isTouch) ? 'entrance--motion' : ''}`} style={vars}>
            {c.media === 'video' ? (
                <video className="entrance__img" autoPlay muted loop playsInline preload="auto" poster={c.videoPoster}>
                    <source src={c.videoSrc} type="video/mp4" />
                </video>
            ) : orientation === null ? (
                // 向きが分かる前（サーバー HTML・水和直後）: 縦・横の先頭を両方入れ、CSS の orientation で片方だけ見せる
                <>
                    {renderSlide(images.landscape[0] || null, 'a', 'entrance__slide--landscape', true)}
                    {renderSlide(images.portrait[0] || null, 'b', 'entrance__slide--portrait', true)}
                </>
            ) : (
                <>
                    {renderSlide(slides.a, 'a')}
                    {renderSlide(slides.b, 'b')}
                </>
            )}

            {c.progress && c.media === 'slideshow' && orientation !== null && (
                <div key={slideSeq} className="entrance__progress" aria-hidden="true" />
            )}

            <div className="entrance__dark" />
            {c.pattern !== 'none' && <div className={`entrance__pattern entrance__pattern--${c.pattern}`} />}
            {c.grain > 0 && <div className="entrance__grain" style={{ backgroundImage: GRAIN_SVG }} />}

            {c.caption && c.media === 'slideshow' && (
                <Typewriter text={captionText} href={captionHref} onNavigate={leaveTo} charMs={c.captionCharMs} cursor={c.captionCursor} cursorHoldMs={c.captionCursorHoldMs} notBefore={shownAt + c.enterFadeMs} arrow={c.captionArrow} arrowCycleMs={c.captionArrowCycleMs} arrowIcon={c.captionArrowIcon} />
            )}

            <div className="entrance__content">
                {c.notice && <p className="entrance__notice">{c.notice}</p>}
                <div className="entrance__enter-wrap">
                    <button type="button" className="entrance__enter" onClick={enter}>
                        ENTER
                    </button>
                </div>
                {/* お知らせは画面の左上（ロゴの下）に置く */}
                {c.news && news && (
                    <CloudNews date={news.date} title={news.title} href={news.href} onNavigate={leaveTo} wobblePx={c.newsWobblePx} speed={c.newsWobbleSpeed} pointGapPx={c.newsPointGapPx} bulgePx={c.newsBulgePx} cornerInsetPx={c.newsCornerInsetPx} marqueePxPerSec={c.newsMarqueePxPerSec} marqueeGapPx={c.newsMarqueeGapPx} arrow={c.captionArrow} arrowCycleMs={c.captionArrowCycleMs} arrowIcon={c.captionArrowIcon} />
                )}
            </div>

            {useShift && (
                <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
                    <filter id="gate-only-r"><feColorMatrix type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" /></filter>
                    <filter id="gate-only-g"><feColorMatrix type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" /></filter>
                    <filter id="gate-only-b"><feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" /></filter>
                </svg>
            )}
        </div>
    );
}

// すりガラスの層を枠の外へ広げる量 px（style.css の .entrance__news-glass の inset と同じ値にする）
const GLASS_PAD = 16;
// ゆらぎの効き具合（長辺を 1 として）。四隅と短辺（左右）は控えめにして、凹みが深く見えないようにする
const CORNER_AMP = 0.25;
const SHORT_SIDE_AMP = 0.8;
// マウスを乗せたとき四角に固まる速さ / 離したときゆらぎに戻る速さ（大きいほど速い）
const SETTLE_IN_RATE = 14;
const SETTLE_OUT_RATE = 5;

// ---- お知らせ: 白く塗った横長の枠。輪郭が雲のようにゆらぎ続ける（ROOMS のサムネイル枠と同じ波の作り） ----
function CloudNews({ date, title, href, onNavigate, wobblePx, speed, pointGapPx, bulgePx, cornerInsetPx, marqueePxPerSec, marqueeGapPx, arrow, arrowCycleMs, arrowIcon }: { marqueePxPerSec: number; marqueeGapPx: number; arrow: string; arrowCycleMs: number; arrowIcon: string; bulgePx: number; cornerInsetPx: number; date: string; title: string; href: string; onNavigate: (href: string) => void; wobblePx: number; speed: number; pointGapPx: number }) {
    const boxRef = useRef<HTMLAnchorElement>(null);
    const glassRef = useRef<HTMLSpanElement>(null);
    const viewRef = useRef<HTMLSpanElement>(null);
    const copyRef = useRef<HTMLSpanElement>(null);
    // タイトルが枠に収まらないときだけ横へ流す。shift = 1 周で動く距離（タイトル 1 本分 + 間隔）。0 なら流さない
    const [shift, setShift] = useState(0);

    useEffect(() => {
        const view = viewRef.current;
        const copy = copyRef.current;
        if (!view || !copy) return;
        const measure = () => {
            const w = copy.offsetWidth;
            setShift(w > view.clientWidth + 0.5 ? w + marqueeGapPx : 0);
        };
        measure();
        const ro = new ResizeObserver(measure);
        ro.observe(view);
        ro.observe(copy);
        return () => ro.disconnect();
    }, [title, marqueeGapPx]);

    useEffect(() => {
        const box = boxRef.current;
        const glass = glassRef.current;
        if (!box || !glass) return;
        // すりガラスの層は枠より GLASS_PAD だけ外へ広げてある（ふくらみ・ゆらぎの分）。輪郭の座標もその分ずらす
        const o = GLASS_PAD;

        type P = { x: number; y: number; nx: number; ny: number; phase: number; indivSpeed: number; amp: number; end: boolean; sx: number; sy: number };
        let pts: P[] = [];

        // 枠の外周に点を並べる（時計回り）。各点は辺に垂直な方向にゆれる。
        // 四隅には点を置かず、角の手前 cornerInsetPx の位置で辺を止めて、隣の辺へ曲線でつなぐ（角が丸くなり、とがらない）
        const build = () => {
            const w = box.offsetWidth;
            const h = box.offsetHeight;
            const r = Math.min(cornerInsetPx, w / 2, h / 2);
            const nx = Math.max(2, Math.round((w - 2 * r) / pointGapPx));
            // 短辺にも中間の点を最低 1 つ置く（置かないと短辺がほぼ動かない）
            const ny = Math.max(2, Math.round((h - 2 * r) / pointGapPx));
            const next: P[] = [];
            // sx, sy: マウスを乗せたときに落ち着く位置（まっすぐな四角の辺の上。辺の端の点は四隅へ集まり、角がとがる）
            const add = (x: number, y: number, nxv: number, nyv: number, amp: number, isEnd: boolean, sx: number, sy: number) => {
                const old = pts[next.length];
                next.push({ x, y, nx: nxv, ny: nyv, amp, end: isEnd, sx, sy, phase: old ? old.phase : Math.random() * Math.PI * 2, indivSpeed: old ? old.indivSpeed : 0.8 + Math.random() * 1.5 });
            };
            // 四辺の中央を外へふくらませる量（bulgePx が 0 なら直線）
            const bulge = (i: number, n: number) => bulgePx * Math.sin((Math.PI * i) / n);
            const end = (i: number, n: number) => i === 0 || i === n;
            // 辺の上の位置を、端なら四隅（lo / hi）へ寄せる
            const snap = (i: number, n: number, v: number, lo: number, hi: number) => (i === 0 ? lo : i === n ? hi : v);
            for (let i = 0; i <= nx; i++) {
                const x = r + ((w - 2 * r) * i) / nx;
                add(x, -bulge(i, nx), 0, -1, end(i, nx) ? CORNER_AMP : 1, end(i, nx), snap(i, nx, x, 0, w), 0);
            }
            for (let i = 0; i <= ny; i++) {
                const y = r + ((h - 2 * r) * i) / ny;
                add(w + bulge(i, ny), y, 1, 0, end(i, ny) ? CORNER_AMP : SHORT_SIDE_AMP, end(i, ny), w, snap(i, ny, y, 0, h));
            }
            for (let i = 0; i <= nx; i++) {
                const x = w - r - ((w - 2 * r) * i) / nx;
                add(x, h + bulge(i, nx), 0, 1, end(i, nx) ? CORNER_AMP : 1, end(i, nx), snap(i, nx, x, w, 0), h);
            }
            for (let i = 0; i <= ny; i++) {
                const y = h - r - ((h - 2 * r) * i) / ny;
                add(-bulge(i, ny), y, -1, 0, end(i, ny) ? CORNER_AMP : SHORT_SIDE_AMP, end(i, ny), 0, snap(i, ny, y, h, 0));
            }
            pts = next;
        };

        const draw = (t: number) => {
            const n = pts.length;
            const cur = pts.map((p) => {
                const wave = Math.sin(t * speed * p.indivSpeed + p.phase) * wobblePx * p.amp;
                const x = p.x + p.nx * wave;
                const y = p.y + p.ny * wave;
                // settle: 0 = ゆらぐ形、1 = まっすぐな四角
                return { x: x + (p.sx - x) * settle, y: y + (p.sy - y) * settle };
            });
            // 曲線の張り。制御点の長さは「その区間の長さ」に比例させる（点の間隔が不ぞろいでも、短い区間で行き過ぎて耳や凹みができない）
            const tension = 0.33;
            const dir = (ax: number, ay: number, bx: number, by: number, len: number) => {
                const m = Math.hypot(bx - ax, by - ay) || 1;
                return { x: ((bx - ax) / m) * len, y: ((by - ay) / m) * len };
            };
            let d = `M ${(cur[0].x + o).toFixed(2)},${(cur[0].y + o).toFixed(2)}`;
            for (let i = 0; i < n; i++) {
                const p0 = cur[i];
                const p1 = cur[(i + 1) % n];
                const prev = cur[(i - 1 + n) % n];
                const nextP = cur[(i + 2) % n];
                const a = pts[i];
                const b = pts[(i + 1) % n];
                // 辺の端（角の手前）の点では、曲線の向きを辺の向きに固定する。
                // 角は円弧に近い形になり、辺の側へ食い込まない（食い込むと短辺が凹んで見える）
                const corner = a.end && b.end;
                const seg = Math.hypot(p1.x - p0.x, p1.y - p0.y) * (corner ? 0.39 : tension);
                const t1 = a.end ? { x: -a.ny * seg, y: a.nx * seg } : dir(prev.x, prev.y, p1.x, p1.y, seg);
                const t2 = b.end ? { x: -b.ny * seg, y: b.nx * seg } : dir(p0.x, p0.y, nextP.x, nextP.y, seg);
                const c1x = p0.x + t1.x;
                const c1y = p0.y + t1.y;
                const c2x = p1.x - t2.x;
                const c2y = p1.y - t2.y;
                d += ` C ${(c1x + o).toFixed(2)},${(c1y + o).toFixed(2)} ${(c2x + o).toFixed(2)},${(c2y + o).toFixed(2)} ${(p1.x + o).toFixed(2)},${(p1.y + o).toFixed(2)}`;
            }
            const clip = `path('${d} Z')`;
            glass.style.clipPath = clip;
            glass.style.setProperty('-webkit-clip-path', clip);
        };

        // マウスを乗せている間は、ゆらぎを止めてまっすぐな四角に固定する（離すとゆらぎに戻る）。マウスのある端末だけ
        let settle = 0;
        let settleTarget = 0;
        const onEnter = () => { settleTarget = 1; };
        const onLeave = () => { settleTarget = 0; };
        const isMouse = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
        if (isMouse) {
            box.addEventListener('mouseenter', onEnter);
            box.addEventListener('mouseleave', onLeave);
        }

        build();
        const ro = new ResizeObserver(build);
        ro.observe(box);

        let frame = 0;
        let time = Math.random() * 100;
        let last = performance.now();
        // 「視差効果を減らす」設定では、ゆらぎは止める（マウスを乗せたときの四角への変化だけ行う）
        const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const tick = (now: number) => {
            const dt = Math.min(0.1, (now - last) / 1000);
            last = now;
            if (!still) time += dt;
            // 四角へは素早く（しゃきっと）、ゆらぎへはゆっくり戻る
            const rate = settleTarget > settle ? SETTLE_IN_RATE : SETTLE_OUT_RATE;
            settle += (settleTarget - settle) * (1 - Math.exp(-dt * rate));
            if (Math.abs(settleTarget - settle) < 0.001) settle = settleTarget;
            draw(time);
            frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
        return () => {
            cancelAnimationFrame(frame);
            ro.disconnect();
            box.removeEventListener('mouseenter', onEnter);
            box.removeEventListener('mouseleave', onLeave);
        };
    }, [wobblePx, speed, pointGapPx, bulgePx, cornerInsetPx]);

    return (
        <Link
            ref={boxRef}
            href={href}
            className="entrance__news"
            onClick={(e) => {
                e.preventDefault();
                onNavigate(href);
            }}
        >
            <span ref={glassRef} className="entrance__news-glass" aria-hidden="true" />
            <time className="entrance__news-date">{date}</time>
            <span className="entrance__news-line">
                <span ref={viewRef} className={shift ? 'entrance__news-title is-scrolling' : 'entrance__news-title'}>
                    <span
                        className="entrance__news-track"
                        style={{ '--news-shift': `${shift}px`, '--news-gap': `${marqueeGapPx}px`, '--news-dur': `${shift / marqueePxPerSec}s` } as CSSProperties}
                    >
                        <span ref={copyRef} className="entrance__news-copy">{title}</span>
                        {/* 途切れず回すための 2 本目（1 本目が流れ切る位置で頭がそろう） */}
                        {shift > 0 && <span className="entrance__news-copy" aria-hidden="true">{title}</span>}
                    </span>
                </span>
                {/* 押せる手がかり: 左下の写真キャプションと同じ、順に点灯する「>>>」 */}
                {arrow && (
                    <span className="entrance__caption-arrow" aria-hidden="true" style={{ '--arrow-cycle': `${arrowCycleMs}ms` } as CSSProperties}>
                        {arrow.split('').map((_, i) => (
                            <span key={i} className={`entrance__caption-chevron entrance__caption-chevron--${i + 1} material-symbols-outlined`}>{arrowIcon}</span>
                        ))}
                    </span>
                )}
            </span>
        </Link>
    );
}

// ---- タイプライター表示のキャプション ----
function Typewriter({ text, href, onNavigate, charMs, cursor, cursorHoldMs, notBefore, arrow, arrowCycleMs, arrowIcon }: { text: string; href: string; onNavigate: (href: string) => void; charMs: number; cursor: boolean; cursorHoldMs: number; notBefore: number; arrow: string; arrowCycleMs: number; arrowIcon: string }) {
    const [shown, setShown] = useState('');
    const [showCursor, setShowCursor] = useState(false);
    const [done, setDone] = useState(false);

    useEffect(() => {
        setShown('');
        setDone(false);
        if (!text) {
            setShowCursor(false);
            return;
        }
        setShowCursor(cursor);

        // タイマー（setInterval）はスマホで遅延してまとめて実行され「一気に出る」ことがあるため、
        // 描画フレームごとの経過時間で文字数を決める。1 フレームの経過は最大 100ms に抑え、
        // 画面が止まっていた分は数えない（復帰後も 1 文字ずつ続く）。
        let frame = 0;
        let hold = 0;
        let last = performance.now();
        // notBefore（入口が現れ切る時刻）まではマイナスから数え始めて待つ
        let elapsed = -Math.max(0, notBefore - last);
        let shownCount = 0;
        const tick = (now: number) => {
            // 1 フレームで進むのは最大 1 文字分（フレームが飛んでもまとめて出ない）
            elapsed += Math.min(charMs, now - last);
            last = now;
            // 待ち時間中（elapsed < 0）は 0 文字に固定する（負の値を slice に渡すと末尾が欠けた文字列になる）
            const count = Math.max(0, Math.min(text.length, Math.floor(elapsed / charMs)));
            if (count !== shownCount) {
                shownCount = count;
                setShown(text.slice(0, count));
            }
            if (count < text.length) {
                frame = requestAnimationFrame(tick);
            } else {
                setDone(true);
                hold = window.setTimeout(() => setShowCursor(false), cursorHoldMs);
            }
        };
        frame = requestAnimationFrame(tick);
        return () => {
            cancelAnimationFrame(frame);
            window.clearTimeout(hold);
        };
    }, [text, charMs, cursor, cursorHoldMs, notBefore]);

    if (!text) return null;
    return (
        <p className="entrance__caption">
            <Link
                href={href}
                aria-label={text}
                onClick={(e) => {
                    e.preventDefault();
                    onNavigate(href);
                }}
            >
                <span>{shown}</span>
                {showCursor && <span className="entrance__caption-cursor">_</span>}
                {done && arrow && (
                    <span className="entrance__caption-arrow" aria-hidden="true" style={{ '--arrow-cycle': `${arrowCycleMs}ms` } as CSSProperties}>
                        {arrow.split('').map((_, i) => (
                            <span key={i} className={`entrance__caption-chevron entrance__caption-chevron--${i + 1} material-symbols-outlined`}>{arrowIcon}</span>
                        ))}
                    </span>
                )}
            </Link>
        </p>
    );
}
