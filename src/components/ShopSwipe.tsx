"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal, flushSync } from "react-dom";
import { ShopPreviewContext } from "@/components/ShopDetail";
import ShopFace from "@/components/ShopFace";
import { SHOP_SWIPE_DATA_URL, type ShopSwipeData } from "@/lib/shop";

type Props = {
    // このページの商品
    slug: string;
    // このページの商品の中身（静的 HTML に書き出す表の面）
    children: ReactNode;
};

type Role = "front" | "prev" | "next" | "both";

// スマホ（フリック）と PC（左右ボタン・カーソルキー）の境目。ハンバーガーメニューが切り替わる幅（仕様書 4.3）
const MOBILE_QUERY = "(max-width: 1024px)";
// 一度フリックしたら案内を出さないための記録
const HINT_KEY = "rar-shop-swipe-hint";
// 案内をタップしたときに消えるまでの長さ（ミリ秒）
const HINT_FADE_MS = 300;
// 指を離してから回り切る（戻る）までの長さ（ミリ秒）
const TURN_MS = 350;
// 縦か横かを決めるまでの動き（px）
const LOCK_PX = 8;
// これだけ回っていれば、指を離したときに回り切る（度）
const COMMIT_DEG = 30;
// 回りが小さくても、これより速く払っていれば回り切る（px/ms）
const COMMIT_SPEED = 0.3;
// layout.tsx の title の template と揃える
const TITLE_SUFFIX = " | room and room.";

// URL のパスから商品のスラッグを読む（/shop/スラッグ、手元の確認では /shop/スラッグ.html）
function slugFromPath(pathname: string): string {
    const last = pathname.replace(/\/+$/, "").split("/").pop() ?? "";
    return decodeURIComponent(last.replace(/\.html$/, ""));
}

function rememberHint() {
    try {
        window.localStorage.setItem(HINT_KEY, "1");
    } catch {
        // 記録できなくても動きには関係しない
    }
}

/**
 * 詳細ページを四角柱の 1 面に見立て、左右のフリックで縦の軸に回して前後の商品に移る。
 * 前後の商品はあらかじめ左右の面に描いておき、回り切ったらその面をそのまま表にして URL だけを書き換える
 * （ページを読み込み直さないので、切り替えの瞬間に描き直しが起きない）。
 */
export default function ShopSwipe({ slug, children }: Props) {
    const wrapRef = useRef<HTMLDivElement>(null);
    const cubeRef = useRef<HTMLDivElement>(null);
    const hintRef = useRef<HTMLDivElement>(null);
    const spotRef = useRef<HTMLSpanElement>(null);
    // 案内のレイヤーの上で始まったフリックも、同じ処理で回すための受け渡し
    // PC の左右ボタン・カーソルキーからも、同じ回転の処理を呼ぶ
    const handlersRef = useRef<{
        onStart: (e: TouchEvent) => void;
        onMove: (e: TouchEvent) => void;
        onEnd: () => void;
        turn: (dir: "prev" | "next") => void;
    } | null>(null);
    const prevButtonRef = useRef<HTMLButtonElement>(null);
    const nextButtonRef = useRef<HTMLButtonElement>(null);

    const [mobile, setMobile] = useState(false);
    const [data, setData] = useState<ShopSwipeData | null>(null);
    // いま表に出している商品
    const [current, setCurrent] = useState(slug);
    const [hint, setHint] = useState(false);

    const items = data?.items ?? [];
    const index = items.findIndex((i) => i.face.slug === current);
    // 前後の商品へ回せるか（スマホはフリック、PC は左右ボタンとカーソルキー）
    const enabled = items.length > 1 && index >= 0;
    const prev = enabled ? items[(index - 1 + items.length) % items.length] : null;
    const next = enabled ? items[(index + 1) % items.length] : null;

    // 触っている間の処理から、いまの前後の商品を読むため
    const navRef = useRef({ prev, next });
    navRef.current = { prev, next };

    useEffect(() => {
        const mq = window.matchMedia(MOBILE_QUERY);
        const update = () => setMobile(mq.matches);
        update();
        mq.addEventListener("change", update);
        return () => mq.removeEventListener("change", update);
    }, []);

    // 前に URL だけを書き換えたページへ、別のページから戻ってきたとき、表の面と URL が食い違うので読み込み直す
    useEffect(() => {
        const urlSlug = slugFromPath(window.location.pathname);
        if (urlSlug && urlSlug !== slug) window.location.reload();
    }, [slug]);

    // 全商品のデータを読む（1 回読めば、ブラウザが覚えておく）
    useEffect(() => {
        if (data) return;
        let cancelled = false;
        fetch(SHOP_SWIPE_DATA_URL)
            .then((res) => (res.ok ? (res.json() as Promise<ShopSwipeData>) : null))
            .then((json) => {
                if (!cancelled && json && Array.isArray(json.items)) setData(json);
            })
            .catch(() => {
                // 読めないときは回さない（普段の詳細ページのまま）
            });
        return () => {
            cancelled = true;
        };
    }, [data]);

    // 初めて詳細ページを開いた人にだけ案内を出す（スマホだけ）
    useEffect(() => {
        if (!enabled || !mobile) {
            setHint(false);
            return;
        }
        let seen = false;
        try {
            seen = window.localStorage.getItem(HINT_KEY) === "1";
        } catch {
            // 記録が使えないブラウザでは毎回出す
        }
        setHint(!seen);
        // 案内を出すかどうかは、ページを開いたときに 1 回だけ決める
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [enabled, mobile]);

    // ブラウザの戻る・進むで、表の面をその URL の商品にする
    useEffect(() => {
        if (!data) return;
        const onPop = () => {
            const found = data.items.find((i) => i.face.slug === slugFromPath(window.location.pathname));
            if (!found) return;
            setCurrent(found.face.slug);
            document.title = `${found.pageTitle}${TITLE_SUFFIX}`;
        };
        window.addEventListener("popstate", onPop);
        return () => window.removeEventListener("popstate", onPop);
    }, [data]);

    useEffect(() => {
        const wrap = wrapRef.current;
        const cube = cubeRef.current;
        if (!enabled || !wrap || !cube) return;

        let startX = 0;
        let startY = 0;
        let lock: "x" | "y" | null = null;
        let width = 1;
        let angle = 0;
        let busy = false;
        let samples: { t: number; x: number }[] = [];
        let timer: ReturnType<typeof setTimeout> | undefined;

        const setAngle = (deg: number, animate: boolean) => {
            angle = deg;
            cube.style.transition = animate ? `transform ${TURN_MS}ms ease-out` : "none";
            cube.style.transform = `translateZ(${-width / 2}px) rotateY(${deg}deg)`;
        };

        const reset = () => {
            wrap.classList.remove("is-turning");
            delete wrap.dataset.dir;
            cube.style.transition = "";
            cube.style.transform = "";
            angle = 0;
        };

        const begin = () => {
            width = wrap.clientWidth || 1;
            const rect = wrap.getBoundingClientRect();
            // 下へ読み進めていても、前後の商品は画面の上端から見えるようにする
            const top = Math.max(0, -rect.top);
            wrap.style.setProperty("--shop-half", `${width / 2}px`);
            wrap.style.setProperty("--shop-side-top", `${top}px`);
            wrap.style.perspectiveOrigin = `50% ${-rect.top + window.innerHeight / 2}px`;
            wrap.classList.add("is-turning");
            setAngle(0, false);
            // 案内の上で始まったフリックが途切れないよう、指を離すまでは見えなくするだけにする
            if (hintRef.current) {
                hintRef.current.style.visibility = "hidden";
                rememberHint();
            }
        };

        // 回り切ったら、その面をそのまま表にして、URL と title だけを書き換える
        const finish = (dir: "prev" | "next") => {
            const target = navRef.current[dir];
            if (!target) {
                reset();
                return;
            }
            const rect = wrap.getBoundingClientRect();
            // 表に来た面が URL の組み合わせを読むので、URL を先に書き換える
            window.history.pushState(null, "", target.url);
            document.title = `${target.pageTitle}${TITLE_SUFFIX}`;
            // 表と裏の入れ替えと 3D の解除を、画面に出る前に一度に済ませる
            flushSync(() => setCurrent(target.face.slug));
            reset();
            // 回してきた面は画面の上端に合わせて描いていたので、表にしてもその位置のままにする
            if (rect.top < 0) window.scrollTo(0, window.scrollY + rect.top);
        };

        const onStart = (e: TouchEvent) => {
            if (busy) return;
            if (e.touches.length > 1) {
                lock = "y";
                return;
            }
            const t = e.touches[0];
            startX = t.clientX;
            startY = t.clientY;
            lock = null;
            samples = [{ t: e.timeStamp, x: t.clientX }];
        };

        const onMove = (e: TouchEvent) => {
            if (busy || lock === "y") return;
            const t = e.touches[0];
            if (!t) return;
            const dx = t.clientX - startX;
            const dy = t.clientY - startY;
            if (lock === null) {
                if (Math.abs(dx) < LOCK_PX && Math.abs(dy) < LOCK_PX) return;
                lock = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
                if (lock === "y") return;
                begin();
            }
            e.preventDefault();
            const deg = Math.max(-90, Math.min(90, (dx / width) * 90));
            // 商品が 2 つだけのときは、左右どちらの面にも同じ商品を置く
            wrap.dataset.dir = deg < 0 ? "next" : "prev";
            setAngle(deg, false);
            samples.push({ t: e.timeStamp, x: t.clientX });
            while (samples.length > 2 && e.timeStamp - samples[0].t > 100) samples.shift();
        };

        const onEnd = () => {
            if (hintRef.current?.style.visibility === "hidden") setHint(false);
            if (busy || lock !== "x") {
                lock = null;
                return;
            }
            lock = null;
            const a = samples[0];
            const b = samples[samples.length - 1];
            const speed = b && a && b.t > a.t ? (b.x - a.x) / (b.t - a.t) : 0;
            // 左へ回す（角度が負）と右の面＝次の商品、右へ回すと左の面＝前の商品
            let target = 0;
            if (angle <= -COMMIT_DEG || (speed < -COMMIT_SPEED && angle < -5)) target = -90;
            else if (angle >= COMMIT_DEG || (speed > COMMIT_SPEED && angle > 5)) target = 90;
            setAngle(target, true);
            busy = true;
            timer = setTimeout(() => {
                if (target === 0) reset();
                else finish(target < 0 ? "next" : "prev");
                busy = false;
            }, TURN_MS);
        };

        // PC の左右ボタン・カーソルキー: 回り切るまで自動で回し、移ったら商品名にフォーカスを移す
        const turn = (dir: "prev" | "next") => {
            if (busy) return;
            busy = true;
            begin();
            wrap.dataset.dir = dir;
            // 角度 0 の状態をブラウザに確定させてから回す（そうしないと、回る動きにならずに一気に変わる）
            void cube.getBoundingClientRect();
            setAngle(dir === "next" ? -90 : 90, true);
            timer = setTimeout(() => {
                finish(dir);
                busy = false;
                wrap.querySelector<HTMLElement>(".shop-swipe__face--front .shop-detail__title")?.focus({
                    preventScroll: true,
                });
            }, TURN_MS);
        };

        handlersRef.current = { onStart, onMove, onEnd, turn };
        if (mobile) {
            wrap.addEventListener("touchstart", onStart, { passive: true });
            wrap.addEventListener("touchmove", onMove, { passive: false });
            wrap.addEventListener("touchend", onEnd);
            wrap.addEventListener("touchcancel", onEnd);
        }
        return () => {
            handlersRef.current = null;
            if (timer) clearTimeout(timer);
            wrap.removeEventListener("touchstart", onStart);
            wrap.removeEventListener("touchmove", onMove);
            wrap.removeEventListener("touchend", onEnd);
            wrap.removeEventListener("touchcancel", onEnd);
            reset();
        };
    }, [enabled, mobile]);

    // PC: 左右のカーソルキーでも切り替える（仕様書 4.3）
    useEffect(() => {
        if (!enabled || mobile) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
            if (e.defaultPrevented || e.altKey || e.metaKey || e.ctrlKey || e.shiftKey) return;
            // フォーム部品（ラジオボタンなど）では、左右キーは部品の操作に使う
            const el = e.target as HTMLElement | null;
            if (el && (el.isContentEditable || /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName))) return;
            // メニューを開いている間は切り替えない
            if (document.body.classList.contains("is-fixed")) return;
            e.preventDefault();
            handlersRef.current?.turn(e.key === "ArrowRight" ? "next" : "prev");
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [enabled, mobile]);

    // PC: 左右ボタンを main の左右の端、商品画像の上下の中央に置く。ボタンは回す面の外にあるので回らない
    useEffect(() => {
        if (!enabled || mobile) return;
        const place = () => {
            const wrap = wrapRef.current;
            const main = wrap?.closest("main");
            const media = wrap?.querySelector<HTMLElement>(".shop-swipe__face--front .shop-detail__media");
            const prevBtn = prevButtonRef.current;
            const nextBtn = nextButtonRef.current;
            if (!wrap || !main || !media || !prevBtn || !nextBtn) return;
            const w = wrap.getBoundingClientRect();
            const m = main.getBoundingClientRect();
            const style = window.getComputedStyle(main);
            const left = m.left + parseFloat(style.paddingLeft) - w.left;
            const right = m.right - parseFloat(style.paddingRight) - w.left;
            // 縦は画面上の位置ではなく、回す箱（cube）の中の位置で測る。
            // 回り切った直後は、まだ 3D の表示が残っていて、画面上の位置で測るとずれるため
            const top = media.offsetTop + media.offsetHeight / 2;
            prevBtn.style.left = `${left}px`;
            nextBtn.style.left = `${right - nextBtn.offsetWidth}px`;
            prevBtn.style.top = nextBtn.style.top = `${top}px`;
        };
        place();
        window.addEventListener("resize", place);
        return () => window.removeEventListener("resize", place);
    }, [enabled, mobile, current]);

    // 案内のレイヤーは指を受け止める（タップで消すため）。その上で始まったフリックも回す
    useEffect(() => {
        const el = hintRef.current;
        if (!hint || !el) return;
        const onStart = (e: TouchEvent) => handlersRef.current?.onStart(e);
        const onMove = (e: TouchEvent) => handlersRef.current?.onMove(e);
        const onEnd = () => handlersRef.current?.onEnd();
        el.addEventListener("touchstart", onStart, { passive: true });
        el.addEventListener("touchmove", onMove, { passive: false });
        el.addEventListener("touchend", onEnd);
        el.addEventListener("touchcancel", onEnd);
        return () => {
            el.removeEventListener("touchstart", onStart);
            el.removeEventListener("touchmove", onMove);
            el.removeEventListener("touchend", onEnd);
            el.removeEventListener("touchcancel", onEnd);
        };
    }, [hint]);

    // 案内のアイコンは商品画像の中央に置く。スクロールしても画像についていく
    useEffect(() => {
        if (!hint) return;
        const place = () => {
            const media = wrapRef.current?.querySelector(".shop-swipe__face--front .shop-detail__media");
            const spot = spotRef.current;
            if (!media || !spot) return;
            const r = media.getBoundingClientRect();
            spot.style.left = `${r.left + r.width / 2}px`;
            spot.style.top = `${r.top + r.height / 2}px`;
        };
        place();
        window.addEventListener("scroll", place, { passive: true });
        window.addEventListener("resize", place);
        return () => {
            window.removeEventListener("scroll", place);
            window.removeEventListener("resize", place);
        };
    }, [hint]);

    // 描く面: 表と、左右の面。どの面も商品のスラッグを key にして、表と裏を入れ替えても要素を作り直さない
    // （静的 HTML の表の面も、データを読み終えたときに作り直さない）
    const faces: { slug: string; role: Role }[] = [];
    if (!enabled || !prev || !next) {
        faces.push({ slug: current, role: "front" });
    } else {
        const roles = new Map<string, Role>([[current, "front"]]);
        if (prev.face.slug === next.face.slug) roles.set(prev.face.slug, "both");
        else {
            roles.set(prev.face.slug, "prev");
            roles.set(next.face.slug, "next");
        }
        for (const item of items) {
            const role = roles.get(item.face.slug);
            if (role) faces.push({ slug: item.face.slug, role });
        }
    }

    return (
        <>
            <div ref={wrapRef} className="shop-swipe">
                <div ref={cubeRef} className="shop-swipe__cube">
                    {faces.map(({ slug: faceSlug, role }) => {
                        const isFront = role === "front";
                        const face = items.find((i) => i.face.slug === faceSlug)?.face;
                        return (
                            <div
                                key={faceSlug}
                                className={`shop-swipe__face shop-swipe__face--${role}`}
                                aria-hidden={isFront ? undefined : true}
                                inert={!isFront}
                            >
                                <ShopPreviewContext.Provider value={!isFront}>
                                    {/* このページの商品は、静的 HTML に書き出した中身をそのまま使う */}
                                    {faceSlug === slug || !face ? children : <ShopFace face={face} notice={data?.notice ?? ""} />}
                                </ShopPreviewContext.Provider>
                            </div>
                        );
                    })}
                </div>

                {enabled && !mobile && (
                    <>
                        <button
                            ref={prevButtonRef}
                            type="button"
                            className="shop-swipe__nav shop-swipe__nav--prev"
                            aria-label="前の商品"
                            onClick={() => handlersRef.current?.turn("prev")}
                        >
                            <span className="material-symbols-rounded">keyboard_double_arrow_left</span>
                        </button>
                        <button
                            ref={nextButtonRef}
                            type="button"
                            className="shop-swipe__nav shop-swipe__nav--next"
                            aria-label="次の商品"
                            onClick={() => handlersRef.current?.turn("next")}
                        >
                            <span className="material-symbols-rounded">keyboard_double_arrow_right</span>
                        </button>
                    </>
                )}
            </div>

            {/* main が重なりの順を区切っているので、ヘッダーの上までおおえるよう body の直下に出す */}
            {hint &&
                createPortal(
                    <div
                        ref={hintRef}
                        className="shop-swipe-hint"
                        aria-hidden="true"
                        onClick={(e) => {
                            rememberHint();
                            // ふわっと消してから取り除く（長さは style.css の .shop-swipe-hint の transition と揃える）
                            e.currentTarget.classList.add("is-leaving");
                            setTimeout(() => setHint(false), HINT_FADE_MS);
                        }}
                    >
                        <span ref={spotRef} className="shop-swipe-hint__spot">
                            <span className="material-symbols-rounded shop-swipe-hint__icon">swipe</span>
                        </span>
                    </div>,
                    document.body
                )}
        </>
    );
}
