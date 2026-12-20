'use client';

import { useId, useEffect, useRef, useState, type ReactNode } from 'react';
import anime from 'animejs';

interface WobblyThumbnailProps {
    src?: string;
    alt?: string;
    children?: ReactNode; // 画像の代わりに出す中身（写真がまだ無い部屋）。渡すと src は使わない
    uid: string;
    initialDelay?: number;
    onLoaded?: () => void; // 画像の読み込みが終わった（失敗も含む）ときに 1 回呼ぶ
    waveIndex?: number; // 一覧の中での順番（0 始まり）。渡すと、一定間隔でこの順にグニョグニョが伝わる
}

// 一定間隔で、一覧の上から順にグニョグニョを伝える（ROOMS 一覧）
const WAVE = {
    periodMs: 9000,  // 何ミリ秒おきに走らせるか
    stepMs: 60,       // 隣のアイコンへ伝わるまでの時間差
    inMs: 250,        // グニョグニョになるまで
    holdMs: 1050,     // グニョグニョのまま保つ時間
    outMs: 800,       // 四角に戻るまで
    wobbleScale: 1.2, // ゆれの大きさ（ロールオーバー時と同じ）
};

export default function WobblyThumbnail({ src, alt = '', children, uid, initialDelay = 0, onLoaded, waveIndex }: WobblyThumbnailProps) {
    const pathRef = useRef<SVGPathElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const imgRef = useRef<HTMLImageElement>(null);
    const loadedNotified = useRef(false);

    const notifyLoaded = () => {
        if (loadedNotified.current) return;
        loadedNotified.current = true;
        onLoaded?.();
    };

    // キャッシュ済み等で、イベントが付く前に読み込みが終わっている場合にも通知する
    useEffect(() => {
        // 画像が無いときは、読み込むものが無いのですぐ通知する
        if (!imgRef.current || imgRef.current.complete) notifyLoaded();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    const id = uid.replace(/[^a-zA-Z0-9]/g, '-');

    const state = useRef({
        progress: 0,
        wobbleScale: 1.1,
        time: Math.random() * 100
    });


    useEffect(() => {
        if (!pathRef.current || !containerRef.current || !id) return;

        const card = containerRef.current.closest('.room-card');
        const CONFIG = {
            baseRadius: 46,
            wobbleAmount: 3.5,
            wobbleSpeed: 3.5,
            numPoints: 8
        };

        const points = Array.from({ length: CONFIG.numPoints }, (_, i) => ({
            angle: (i / CONFIG.numPoints) * Math.PI * 2,
            phase: Math.random() * Math.PI * 2,
            indivSpeed: 0.8 + Math.random() * 1.5
        }));

        const squareTargets = [
            { x: 100, y: 50 }, { x: 100, y: 100 }, { x: 50, y: 100 }, { x: 0, y: 100 },
            { x: 0, y: 50 }, { x: 0, y: 0 }, { x: 50, y: 0 }, { x: 100, y: 0 }
        ];

        let animationFrameId = 0;
        let running = false;

        // 形が動いている間だけ描画ループを回す。四角に落ち着いたら止めて CPU を使わない
        // busyUntil: 伝播の 1 回分が終わる時刻。それまでは（まだ形が動き出していなくても）ループを止めない
        let busyUntil = 0;
        let revealed = false; // 最初の登場（円 → 四角）が終わったか
        let hovering = false; // カーソルが乗っている〜余韻が終わるまで
        const isSettled = () => !hovering && performance.now() >= busyUntil && state.current.progress >= 0.999 && state.current.wobbleScale <= 0.001;
        const ensureRunning = () => {
            if (running) return;
            running = true;
            animationFrameId = requestAnimationFrame(update);
        };

        // いまの形を 1 回描く
        function draw() {
            const s = state.current;
            s.time += 0.016;
            const t = s.time;
            const currentPoints = points.map((p, i) => {
                const wave = (Math.sin(t * CONFIG.wobbleSpeed * p.indivSpeed + p.phase) * CONFIG.wobbleAmount) * s.wobbleScale;
                const r = CONFIG.baseRadius + wave;
                const bx = 50 + Math.cos(p.angle) * r;
                const by = 50 + Math.sin(p.angle) * r;
                const tx = squareTargets[i].x;
                const ty = squareTargets[i].y;
                return {
                    x: bx + (tx - bx) * s.progress,
                    y: by + (ty - by) * s.progress
                };
            });

            const tension = 0.23 * (1 - s.progress);
            let d = `M ${currentPoints[0].x},${currentPoints[0].y}`;
            for (let i = 0; i < CONFIG.numPoints; i++) {
                const i1 = (i + 1) % CONFIG.numPoints;
                const p0 = currentPoints[i];
                const p1 = currentPoints[i1];
                if (s.progress >= 0.99) {
                    d += ` L ${p1.x},${p1.y}`;
                } else {
                    const iPrev = (i - 1 + CONFIG.numPoints) % CONFIG.numPoints;
                    const iNext = (i + 2) % CONFIG.numPoints;
                    const prev = currentPoints[iPrev];
                    const next = currentPoints[iNext];
                    const cp1x = p0.x + (p1.x - prev.x) * tension;
                    const cp1y = p0.y + (p1.y - prev.y) * tension;
                    const cp2x = p1.x - (next.x - p0.x) * tension;
                    const cp2y = p1.y - (next.y - p0.y) * tension;
                    d += ` C ${cp1x},${cp1y} ${cp2x},${cp2y} ${p1.x},${p1.y}`;
                }
            }
            d += " Z";

            if (pathRef.current) {
                pathRef.current.setAttribute('d', d);
                pathRef.current.setAttribute('transform', 'scale(0.01)');
            }
        }

        function update() {
            draw();
            if (isSettled()) {
                running = false;
                return;
            }
            animationFrameId = requestAnimationFrame(update);
        }

        // カーソルが一瞬通っただけでも反応が見えるように、乗ってから最低 HOVER_MIN_MS はグニョグニョを続ける
        const HOVER_MIN_MS = 600;
        // 余韻: カーソルが外れたあとも、この時間はグニョグニョを続けてから四角に戻る
        const HOVER_AFTERGLOW_MS = 500;
        let enteredAt = 0;
        let leaveTimer = 0;

        const handleMouseEnter = () => {
            window.clearTimeout(leaveTimer);
            enteredAt = performance.now();
            // 乗っている間（と余韻の間）は、形がまだ四角のままでも描画ループを止めない
            hovering = true;
            anime.remove(state.current);
            ensureRunning();
            anime({
                targets: state.current,
                progress: 0,
                wobbleScale: 1.2,
                duration: 600,
                easing: 'easeOutQuad'
            });
        };

        const handleMouseLeave = () => {
            window.clearTimeout(leaveTimer);
            // 乗ってからの最低時間と、外れてからの余韻のうち、長い方だけ待ってから四角に戻す
            const wait = Math.max(HOVER_AFTERGLOW_MS, HOVER_MIN_MS - (performance.now() - enteredAt));
            leaveTimer = window.setTimeout(settle, wait);
        };

        const settle = () => {
            hovering = false;
            anime.remove(state.current);
            ensureRunning();
            anime({
                targets: state.current,
                progress: 1,
                wobbleScale: 0,
                duration: 800,
                easing: 'easeOutExpo'
            });
        };

        // カードは自分の順番（initialDelay）まで透明なので、それまでは最初の形を描いておくだけにして、
        // 描画ループは順番が来てから回す（全部のサムネイルが一斉に動くと、スマホでは重くてタップが効きにくくなる）
        draw();
        const startTimer = window.setTimeout(ensureRunning, initialDelay * 1000);
        const isMouse = window.matchMedia('(pointer: fine)').matches;
        if (isMouse && card) {
            card.addEventListener('mouseenter', handleMouseEnter);
            card.addEventListener('mouseleave', handleMouseLeave);
        }

        anime({
            targets: state.current,
            progress: 1,
            wobbleScale: 0,
            duration: 800,
            delay: initialDelay * 1000 + 800,
            easing: 'easeOutExpo',
            complete: () => { revealed = true; }
        });

        // 一定間隔の伝播: 全アイコンが同じ時計（ページを開いてからの経過時間）で periodMs ごとに区切り、
        // 自分の順番 × stepMs だけ遅れて 1 回グニョッとして戻る。カーソルが乗っている間と、登場の途中は何もしない
        let waveTimer = 0;
        if (waveIndex !== undefined && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            const pulse = () => {
                const hovered = () => !!card && card.matches(':hover');
                if (document.hidden || hovered() || !revealed || state.current.progress < 0.99) return;
                busyUntil = performance.now() + WAVE.inMs + WAVE.holdMs + WAVE.outMs + 200;
                anime.remove(state.current);
                ensureRunning();
                anime({
                    targets: state.current,
                    progress: 0,
                    wobbleScale: WAVE.wobbleScale,
                    duration: WAVE.inMs,
                    easing: 'easeOutQuad',
                    complete: () => {
                        if (hovered()) return;
                        anime({
                            targets: state.current,
                            progress: 1,
                            wobbleScale: 0,
                            duration: WAVE.outMs,
                            delay: WAVE.holdMs,
                            easing: 'easeOutExpo'
                        });
                    }
                });
            };
            const schedule = () => {
                const now = performance.now();
                const offset = waveIndex * WAVE.stepMs;
                const next = (Math.floor((now - offset) / WAVE.periodMs) + 1) * WAVE.periodMs + offset;
                waveTimer = window.setTimeout(() => {
                    pulse();
                    schedule();
                }, next - now);
            };
            schedule();
        }

        return () => {
            cancelAnimationFrame(animationFrameId);
            window.clearTimeout(startTimer);
            window.clearTimeout(waveTimer);
            window.clearTimeout(leaveTimer);
            anime.remove(state.current);
            if (card) {
                card.removeEventListener('mouseenter', handleMouseEnter);
                card.removeEventListener('mouseleave', handleMouseLeave);
            }
        };
    }, [initialDelay, id, waveIndex]);

    return (
        <div
            ref={containerRef}
            style={{ position: 'relative', width: '80px', height: '80px', background: 'transparent' }}
        >
            <svg width="0" height="0" style={{ position: 'absolute' }}>
                <defs>
                    <clipPath id={`wobble-${id}`} clipPathUnits="objectBoundingBox">
                        <path ref={pathRef} />
                    </clipPath>
                </defs>
            </svg>
            {children ? (
                <div
                    style={{
                        width: '100%',
                        height: '100%',
                        clipPath: `url(#wobble-${id})`,
                        WebkitClipPath: `url(#wobble-${id})`
                    }}
                >
                    {children}
                </div>
            ) : (
                <img
                    ref={imgRef}
                    src={src}
                    alt={alt}
                    onLoad={notifyLoaded}
                    onError={notifyLoaded}
                    style={{
                        width: '100%',
                        height: '100%',
                        objectFit: 'cover',
                        clipPath: `url(#wobble-${id})`,
                        WebkitClipPath: `url(#wobble-${id})`,
                        display: 'block'
                    }}
                />
            )}
        </div>
    );
}
