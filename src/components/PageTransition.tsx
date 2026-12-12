"use client";

import { usePathname } from "next/navigation";
import { ReactNode, useMemo } from "react";

export default function PageTransition({ children }: { children: ReactNode }) {
    const pathname = usePathname();

    // 部屋が切り替わる時（slugが異なる時）や、 rooms 一覧、about など他ページへの遷移時のみ
    // 全体のフェードを発生させるためのキーを生成。
    // SHOP の詳細どうし（スマホのフリックで URL だけを書き換えて移る）でもフェードさせない。
    // 作り直すと、回り切った直後に画面が一度白くなり、ページも読み込み直してしまう（ShopSwipe.tsx）
    const transitionKey = useMemo(() => {
        if (/^\/shop\/[^\/]+$/.test(pathname)) return "/shop/item";
        const match = pathname.match(/^(\/(rooms|tags)\/[^\/]+)\/\d+$/);
        return match ? match[1] : pathname;
    }, [pathname]);

    return (
        <div
            key={transitionKey}
            className="animate-fade-in"
            style={{ width: "100%" }}
        >
            {children}
        </div>
    );
}
