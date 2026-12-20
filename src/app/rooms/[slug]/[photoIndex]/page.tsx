import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import ZoomableImage from '@/components/ZoomableImage';
import LocalPhotoContainer from '@/components/LocalPhotoContainer';
import { getAllRooms, hasPhotos, padIndex, photoPageCount, photoUrlOf, thumbnailPhotoOf } from '@/lib/rooms';

// ビルド時に全部屋 × 全写真（00 = PROFILE を含む）を書き出す
export const dynamicParams = false;

export async function generateStaticParams() {
    const rooms = await getAllRooms();
    const params: { slug: string; photoIndex: string }[] = [];
    for (const room of rooms) {
        const total = photoPageCount(room);
        for (let i = 0; i <= total; i++) {
            params.push({ slug: room.acf.room_no, photoIndex: padIndex(i) });
        }
    }
    return params;
}

// title と共有カード（OGP / X）。カードは小さい正方形サムネイル（summary）
export async function generateMetadata(
    { params }: { params: Promise<{ slug: string; photoIndex: string }> }
): Promise<Metadata> {
    const { slug, photoIndex } = await params;
    const room = (await getAllRooms()).find(r => r.acf.room_no === slug);

    if (!room) return {};

    // 例: room*001 - 01 room by tanaka（主の名前が無ければ room*001 - 01）
    const roomBy = room.acf.room_by?.trim();
    // 00（PROFILE）は番号を付けない: room*001 room by tanaka
    const pageNo = parseInt(photoIndex, 10) > 0 ? ` - ${photoIndex}` : '';
    const title = `room*${room.acf.room_no}${pageNo}${roomBy ? ` room by ${roomBy}` : ''}`;

    // 説明文: room の説明欄（room_desc）が入っていればそれを使う（160 字まで）。空ならサイト共通の文のまま
    const desc = (room.acf.room_desc || '').replace(/\s+/g, ' ').trim();
    const description = desc ? (desc.length > 160 ? desc.slice(0, 159).trimEnd() + '…' : desc) : undefined;

    // そのページの写真。00（PROFILE）は一覧と同じサムネイル写真。取れなければサイト共通の画像
    const currentIndex = parseInt(photoIndex, 10);
    const item = currentIndex > 0 ? room.acf.room_photos?.[currentIndex - 1] : undefined;
    const photo = item
        ? (typeof item.room_photo === 'object' && item.room_photo?.url ? item.room_photo : null)
        : thumbnailPhotoOf(room);
    const imageUrl = photo?.url.replace(/^http:\/\//, 'https://');
    const ogImages = imageUrl ? [{ url: imageUrl, width: photo?.width, height: photo?.height }] : [{ url: '/opengraph-image.jpg' }];
    const twitterImages = imageUrl ? [imageUrl] : ['/twitter-image.jpg'];

    return {
        title,
        ...(description ? { description } : {}),
        openGraph: {
            type: 'website',
            // ?ap=1 / ?z=1 付きで共有されても、このページの URL として扱わせる
            url: `/rooms/${room.acf.room_no}/${photoIndex}`,
            title,
            siteName: 'room and room.',
            images: ogImages,
        },
        twitter: {
            card: 'summary',
            title,
            images: twitterImages,
        },
    };
}

export default async function RoomPhotoPage({ params }: { params: Promise<{ slug: string; photoIndex: string }> }) {
    const { slug, photoIndex } = await params;
    const allRooms = await getAllRooms();
    const room = allRooms.find(r => r.acf.room_no === slug);

    if (!room) notFound();

    const currentIndex = parseInt(photoIndex, 10);
    const photos = room.acf.room_photos || [];
    const currentPhotoItem = currentIndex > 0 ? photos[currentIndex - 1] : null;
    const currentPhotoUrl = photoUrlOf(currentPhotoItem || undefined);

    return (
        <div className="room-photo-page__main">
            <LocalPhotoContainer>
                {currentIndex === 0 ? (
                    <div className="profile-image-placeholder" style={{ width: '100%', flex: 1, minHeight: '400px', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 40px', boxSizing: 'border-box' }}>
                        <div style={{ fontSize: '15px', lineHeight: '1.8', textAlign: 'center', whiteSpace: 'pre-wrap', maxWidth: '600px', color: '#333' }}>
                            {room.acf.room_desc}
                        </div>
                    </div>
                ) : (
                    <>
                        {!hasPhotos(room) && (
                            <div className="room-photo-page__construction">
                                <p>sorry, under construction.<br />coming soon.</p>
                                {currentPhotoItem?.caption && <p className="photo-caption">{currentPhotoItem.caption}</p>}
                            </div>
                        )}
                        {currentPhotoUrl && (
                            <ZoomableImage
                                src={currentPhotoUrl}
                                alt={currentPhotoItem?.caption || `${room.acf.room_no} - ${photoIndex}`}
                                className="main-photo"
                            />
                        )}
                        {hasPhotos(room) && currentPhotoItem?.caption && <p className="photo-caption">{currentPhotoItem.caption}</p>}
                    </>
                )}
            </LocalPhotoContainer>
        </div>
    );
}
