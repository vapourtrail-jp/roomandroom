'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useClientSearchParams } from '@/lib/useClientSearchParams';
import { useArrowKeyNav } from '@/lib/useArrowKeyNav';
import { useState, useEffect, useCallback } from 'react';

interface RoomPhotoFooterProps {
    roomNo: string;
    photoBy: string;
    roomBy: string;
    totalPhotos: number;
    nextRoomNo: string | null;
    prevRoomNo: string | null;
    prevRoomTotalPhotos: number;
    // 自動再生中の移り先（写真の無い部屋を飛ばした前後の部屋）
    autoNextRoomNo: string | null;
    autoPrevRoomNo: string | null;
    autoPrevRoomTotalPhotos: number;
}

export default function RoomPhotoFooter({
    roomNo,
    photoBy,
    roomBy,
    totalPhotos,
    nextRoomNo,
    prevRoomNo,
    prevRoomTotalPhotos,
    autoNextRoomNo,
    autoPrevRoomNo,
    autoPrevRoomTotalPhotos
}: RoomPhotoFooterProps) {
    const params = useParams();
    const router = useRouter();
    const searchParams = useClientSearchParams();
    const slug = params?.slug as string;
    const photoIndexStr = params?.photoIndex as string;

    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        setMounted(true);
    }, []);

    const currentIndex = parseInt(photoIndexStr, 10) || 0;
    const isAutoplay = searchParams.get('ap') === '1';
    const [localAutoplay, setLocalAutoplay] = useState(isAutoplay);

    // URLのパラメータが変わったらローカルの状態も同期させる
    useEffect(() => {
        setLocalAutoplay(isAutoplay);
    }, [isAutoplay]);


    const getPaths = useCallback(() => {
        const padIndexLocal = (idx: number) => idx.toString().padStart(2, '0');
        // 遷移先には自動再生の状態（ap=1）を引き継ぐ。URL 由来のクエリはそのまま保持する。
        const currentParams = new URLSearchParams(searchParams.toString());
        if (localAutoplay) {
            currentParams.set('ap', '1');
        } else {
            currentParams.delete('ap');
        }
        const queryString = currentParams.toString();
        const query = (mounted && queryString) ? `?${queryString}` : '';

        // 自動再生中は、写真の無い部屋を飛ばす
        const toPrevRoomNo = localAutoplay ? autoPrevRoomNo : prevRoomNo;
        const toPrevRoomTotal = localAutoplay ? autoPrevRoomTotalPhotos : prevRoomTotalPhotos;
        const toNextRoomNo = localAutoplay ? autoNextRoomNo : nextRoomNo;

        let prev = '/rooms';
        let next = '/rooms';

        // Prev
        if (currentIndex > 1) {
            prev = `/rooms/${slug}/${padIndexLocal(currentIndex - 1)}`;
        } else if (toPrevRoomNo) {
            prev = `/rooms/${toPrevRoomNo}/${padIndexLocal(toPrevRoomTotal)}`;
        }

        // Next
        if (currentIndex < totalPhotos) {
            next = `/rooms/${slug}/${padIndexLocal(currentIndex + 1)}`;
        } else if (toNextRoomNo) {
            next = `/rooms/${toNextRoomNo}/01`;
        }

        return {
            prev: (prev === '/rooms' || !mounted) ? prev : `${prev}${query}`,
            next: (next === '/rooms' || !mounted) ? next : `${next}${query}`
        };
    }, [currentIndex, slug, totalPhotos, nextRoomNo, prevRoomNo, prevRoomTotalPhotos, autoNextRoomNo, autoPrevRoomNo, autoPrevRoomTotalPhotos, mounted, searchParams, localAutoplay]);

    const { prev: prevPath, next: nextPath } = getPaths();

    // 左右のカーソルキーでも、左右のボタンと同じ先へ移る（自動再生中は ap=1 を引き継ぐ）
    useArrowKeyNav(
        () => router.push(prevPath),
        () => router.push(nextPath)
    );

    const handleAutoNext = useCallback(() => {
        if (localAutoplay && mounted) {
            router.push(nextPath);
        }
    }, [localAutoplay, mounted, nextPath]);

    useEffect(() => {
        let timer: NodeJS.Timeout;
        if (localAutoplay && mounted) {
            timer = setTimeout(handleAutoNext, 3000);
        }
        return () => {
            if (timer) clearTimeout(timer);
        };
    }, [localAutoplay, mounted, handleAutoNext]);

    const startAutoplay = () => {
        if (localAutoplay) return;
        setLocalAutoplay(true);
        const currentParams = new URLSearchParams(searchParams.toString());
        currentParams.set('ap', '1');
        router.replace(`${window.location.pathname}?${currentParams.toString()}`);
    };

    const stopAutoplay = () => {
        setLocalAutoplay(false);
        const currentParams = new URLSearchParams(searchParams.toString());
        currentParams.delete('ap');
        router.replace(`${window.location.pathname}?${currentParams.toString()}`);
    };

    const autoplayActive = mounted && localAutoplay;

    return (
        <div className="room-photo-page__footer">
            <div className="footer-title-row">
                <Link href={prevPath} className="footer-nav-button footer-nav-button--prev">
                    <span className="material-symbols-rounded">arrow_circle_left</span>
                </Link>

                <h1 className="title">
                    room*{roomNo}
                </h1>

                <Link href={nextPath} className="footer-nav-button footer-nav-button--next">
                    <span className="material-symbols-rounded">arrow_circle_right</span>
                </Link>
            </div>

            <div className="room-info">
                {photoBy === roomBy ? (
                    photoBy && <span className="meta-item">room and photo by {photoBy}</span>
                ) : (
                    <>
                        {roomBy && <span className="meta-item">room by {roomBy}</span>}
                        {photoBy && roomBy && <span className="meta-separator">/</span>}
                        {photoBy && <span className="meta-item">photo by {photoBy}</span>}
                    </>
                )}
            </div>

            <div style={{ marginTop: '12px' }}>
                <p className="photo-counter">
                    {currentIndex === 0 ? 'PROFILE' : `${mounted ? padIndex(currentIndex) : '01'} / ${padIndex(totalPhotos)}`}
                </p>

                <div className="autoplay-controls" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '20px' }}>
                    <button
                        onClick={startAutoplay}
                        style={{
                            background: 'none',
                            border: 'none',
                            cursor: 'pointer',
                            padding: '0px 10px',
                            color: '#000',
                            transition: 'opacity 0.3s'
                        }}
                    >
                        <span
                            className={`material-symbols-rounded ${mounted && localAutoplay ? 'is-filled' : ''}`}
                            style={{ fontSize: '20px', display: 'block' }}
                        >
                            play_arrow
                        </span>
                    </button>

                    <button
                        onClick={stopAutoplay}
                        style={{
                            background: 'none',
                            border: 'none',
                            cursor: 'pointer',
                            padding: '0px 10px',
                            color: '#000',
                            transition: 'opacity 0.3s'
                        }}
                    >
                        <span
                            className={`material-symbols-outlined ${mounted && !localAutoplay ? 'is-filled' : ''}`}
                            style={{ fontSize: '20px', display: 'block' }}
                        >
                            pause
                        </span>
                    </button>
                </div>

                <div className="autoplay-progress-bar" style={{ visibility: autoplayActive ? 'visible' : 'hidden' }}>
                    <div
                        key={mounted ? `${roomNo}-${currentIndex}` : 'initial'}
                        className={`autoplay-progress-fill ${autoplayActive ? 'is-active' : ''}`}
                    />
                </div>
            </div>
        </div>
    );
}

function padIndex(idx: number) {
    return idx.toString().padStart(2, '0');
}
