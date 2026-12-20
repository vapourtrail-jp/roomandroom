'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import WobblyThumbnail from '@/components/WobblyThumbnail';
import RevealProgress from '@/components/RevealProgress';
import type { RoomListItem } from '@/lib/rooms';

export type { RoomListItem };

interface RoomsListProps {
    rooms: RoomListItem[]; // room_no 昇順
    basePath?: string; // 並び替え時に書き換える URL のパス（'/' または '/rooms'）
}

// 進み具合を受け取って、バーだけを描き直す
function ProgressBar({ subscribe }: { subscribe: (fn: (p: number) => void) => () => void }) {
    const [progress, setProgress] = useState(0);
    useEffect(() => subscribe(setProgress), [subscribe]);
    return <RevealProgress progress={progress} />;
}

export default function RoomsList({ rooms, basePath = '/rooms' }: RoomsListProps) {
    // 初期表示は昇順（静的 HTML と一致）。?sort=desc はマウント後に反映する。
    const [isAsc, setIsAsc] = useState(true);

    useEffect(() => {
        const read = () => setIsAsc(new URLSearchParams(window.location.search).get('sort') !== 'desc');
        read();
        window.addEventListener('popstate', read);
        return () => window.removeEventListener('popstate', read);
    }, []);

    const sorted = [...rooms].sort((a, b) => {
        const noA = parseInt(a.roomNo || '0', 10);
        const noB = parseInt(b.roomNo || '0', 10);
        return isAsc ? noA - noB : noB - noA;
    });

    // プログレス: 画像の読み込み完了数と、登場アニメーションの完了数を別々に数え、遅い方をバーに出す。
    // 数えるたびに一覧全体を描き直すと、スマホでは重くてタップが効きにくくなるので、
    // 数は ref に持ち、バー（ProgressBar）だけを描き直す
    const total = sorted.length;
    const totalRef = useRef(total);
    totalRef.current = total;
    const loadedRef = useRef<Set<number>>(new Set());
    const revealedRef = useRef<Set<number>>(new Set());
    const listenerRef = useRef<((p: number) => void) | null>(null);
    const currentProgress = () =>
        totalRef.current === 0 ? 1 : Math.min(loadedRef.current.size, revealedRef.current.size) / totalRef.current;
    const report = useCallback(() => listenerRef.current?.(currentProgress()), []);
    const subscribe = useCallback((fn: (p: number) => void) => {
        listenerRef.current = fn;
        fn(currentProgress());
        return () => {
            if (listenerRef.current === fn) listenerRef.current = null;
        };
    }, []);
    const markLoaded = useCallback((id: number) => {
        if (loadedRef.current.has(id)) return;
        loadedRef.current.add(id);
        report();
    }, [report]);
    const markRevealed = useCallback((id: number) => {
        if (revealedRef.current.has(id)) return;
        revealedRef.current.add(id);
        report();
    }, [report]);

    const handleToggle = (e: React.MouseEvent<HTMLAnchorElement>) => {
        e.preventDefault();
        const next = !isAsc;
        setIsAsc(next);
        loadedRef.current = new Set();
        revealedRef.current = new Set();
        report();
        window.history.pushState(null, '', `${basePath}?sort=${next ? 'asc' : 'desc'}`);
    };

    return (
        <div className="rooms-container">
            {/* 並び替えでサムネイルが出直すので、そのたびにバーも最初から */}
            <ProgressBar subscribe={subscribe} />
            <div className="rooms-header">
                <h1 className="title">ROOMS</h1>
                <a
                    href={`${basePath}?sort=${isAsc ? 'desc' : 'asc'}`}
                    onClick={handleToggle}
                    className={`sort-toggle ${!isAsc ? 'is-desc' : ''}`}
                    title={isAsc ? '新しい順に並び替え' : '古い順に並び替え'}
                >
                    <span className="material-symbols-rounded">expand_more</span>
                </a>
            </div>
            {sorted.length === 0 ? (
                <p className="no-data">現在表示できるデータがありません。</p>
            ) : (
                <ul className="l-list">
                    {sorted.map((room, index) => (
                        <li
                            key={`${room.id}-${index}`}
                            className="l-list__item room-card-wrapper"
                            style={{ animationDelay: `${index * 0.1}s` }}
                            onAnimationEnd={() => markRevealed(room.id)}
                        >
                            <Link href={`/rooms/${room.roomNo}/01`} className="room-card">
                                <div className="room-card__thumbnail">
                                    {room.thumbnailUrl ? (
                                        <WobblyThumbnail src={room.thumbnailUrl} alt={room.roomNo} uid={`room-${room.id}`} initialDelay={index * 0.1} waveIndex={index} onLoaded={() => markLoaded(room.id)} />
                                    ) : (
                                        <WobblyThumbnail uid={`room-${room.id}`} initialDelay={index * 0.1} waveIndex={index} onLoaded={() => markLoaded(room.id)}>
                                            <div className="room-card__no-image"><span>under<br />construction</span></div>
                                        </WobblyThumbnail>
                                    )}
                                </div>
                                <div className="room-card__body">
                                    <p className="room-card__no">room*{room.roomNo}</p>
                                    <dl className="room-card__meta">
                                        {room.roomBy && (
                                            <div className="room-card__owner">
                                                <dt className="room-card__label">room by</dt>
                                                <dd className="room-card__value">{room.roomBy}</dd>
                                            </div>
                                        )}
                                    </dl>
                                </div>
                            </Link>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
