"use client";

import { useEffect, useRef } from "react";

/**
 * ROOM・TAGS の写真ページ: 左右のカーソルキーで前後の写真へ移る（タイトルの左右のボタンと同じ動き）。
 * 画面幅には関係なく効かせる（キーボードを付けたタブレットでも使えるように）。
 * 次のときは反応しない:
 * - Alt・Cmd・Ctrl・Shift を押しているとき（ブラウザの戻る・進むなどの操作）
 * - フォーム部品にフォーカスがあるとき（左右キーは部品の操作に使う）
 * - メニューを開いているとき（body.is-fixed）
 */
export function useArrowKeyNav(onPrev: () => void, onNext: () => void) {
    // 移り先は毎回変わるので、最新の処理を ref から呼ぶ（キーの登録はし直さない）
    const handlersRef = useRef({ onPrev, onNext });
    handlersRef.current = { onPrev, onNext };

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
            if (e.defaultPrevented || e.repeat || e.altKey || e.metaKey || e.ctrlKey || e.shiftKey) return;
            const el = e.target as HTMLElement | null;
            if (el && (el.isContentEditable || /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName))) return;
            if (document.body.classList.contains("is-fixed")) return;
            e.preventDefault();
            if (e.key === "ArrowLeft") handlersRef.current.onPrev();
            else handlersRef.current.onNext();
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, []);
}
