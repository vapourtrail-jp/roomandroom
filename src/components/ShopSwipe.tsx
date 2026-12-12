"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import ShopFace, { type ShopFaceData } from "@/components/ShopFace";

type Neighbor = { url: string; face: ShopFaceData };

type Props = {
    prev: Neighbor | null;
    next: Neighbor | null;
    notice: string;
    // いまの商品（静的 HTML に書き出す表の面）
    children: ReactNode;
};

// フリックで前後の商品に移るのはスマホだけ（仕様書 4.3）
const MOBILE_QUERY = "(max-width: 721px)";
// 一度フリックしたら案内を出さないための記録
const HINT_KEY = "rar-shop-swipe-hint";
// 指を離してから回り切る（戻る）までの長さ（ミリ秒）
const TURN_MS = 350;
// 縦か横かを決めるまでの動き（px）
const LOCK_PX = 8;
// これだけ回っていれば、指を離したときに回り切る（度）
const COMMIT_DEG = 30;
// 回りが小さくても、これより速く払っていれば回り切る（px/ms）
const COMMIT_SPEED = 0.3;

/**
 * 詳細ページを四角柱の 1 面に見立て、左右のフリックで縦の軸に回して前後の商品に移る。
 * 前後の商品はあらかじめ左右の面に置いておき、回り切ったらそのページへ移動する。
 */
export default function ShopSwipe({ prev, next, notice, children }: Props) {
    const router = useRouter();
    const wrapRef = useRef<HTMLDivElement>(null);
    const cubeRef = useRef<HTMLDivElement>(null);
    const [mobile, setMobile] = useState(false);
    const [hint, setHint] = useState(false);
    const enabled = mobile && !!prev && !!next;

    useEffect(() => {
        const mq = window.matchMedia(MOBILE_QUERY);
        const update = () => setMobile(mq.matches);
        update();
        mq.addEventListener("change", update);
        return () => mq.removeEventListener("change", update);
    }, []);

    // 初めて詳細ページを開いた人にだけ案内を出す。前後のページは先に読んでおく
    useEffect(() => {
        if (!enabled || !prev || !next) {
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
        router.prefetch(prev.url);
        router.prefetch(next.url);
    }, [enabled, prev, next, router]);

    useEffect(() => {
        const wrap = wrapRef.current;
        const cube = cubeRef.current;
        if (!enabled || !wrap || !cube || !prev || !next) return;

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
            setHint(false);
            try {
                window.localStorage.setItem(HINT_KEY, "1");
            } catch {
                // 記録できなくても動きには関係しない
            }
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
            setAngle(Math.max(-90, Math.min(90, (dx / width) * 90)), false);
            samples.push({ t: e.timeStamp, x: t.clientX });
            while (samples.length > 2 && e.timeStamp - samples[0].t > 100) samples.shift();
        };

        const onEnd = () => {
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
                if (target === 0) {
                    reset();
                    busy = false;
                    return;
                }
                // 回り切ったまま、移り先のページが出るまで待つ
                router.push(target < 0 ? next.url : prev.url);
            }, TURN_MS);
        };

        wrap.addEventListener("touchstart", onStart, { passive: true });
        wrap.addEventListener("touchmove", onMove, { passive: false });
        wrap.addEventListener("touchend", onEnd);
        wrap.addEventListener("touchcancel", onEnd);
        return () => {
            if (timer) clearTimeout(timer);
            wrap.removeEventListener("touchstart", onStart);
            wrap.removeEventListener("touchmove", onMove);
            wrap.removeEventListener("touchend", onEnd);
            wrap.removeEventListener("touchcancel", onEnd);
            reset();
        };
    }, [enabled, prev, next, router]);

    return (
        <>
            <div ref={wrapRef} className="shop-swipe">
                <div ref={cubeRef} className="shop-swipe__cube">
                    <div className="shop-swipe__face shop-swipe__face--front">{children}</div>
                    {enabled && prev && next && (
                        <>
                            <div className="shop-swipe__face shop-swipe__face--side shop-swipe__face--prev" aria-hidden="true" inert>
                                <ShopFace face={prev.face} notice={notice} preview />
                            </div>
                            <div className="shop-swipe__face shop-swipe__face--side shop-swipe__face--next" aria-hidden="true" inert>
                                <ShopFace face={next.face} notice={notice} preview />
                            </div>
                        </>
                    )}
                </div>
            </div>

            {/* main が重なりの順を区切っているので、ヘッダーの上までおおえるよう body の直下に出す */}
            {hint &&
                createPortal(
                    <div className="shop-swipe-hint" aria-hidden="true">
                        <span className="material-symbols-rounded shop-swipe-hint__icon">swipe</span>
                    </div>,
                    document.body
                )}
        </>
    );
}
