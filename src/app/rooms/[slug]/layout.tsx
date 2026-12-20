import { notFound } from 'next/navigation';
import RoomPhotoFooter from '@/components/RoomPhotoFooter';
import { getAllRooms, hasPhotos, photoPageCount } from '@/lib/rooms';

export default async function RoomLayout({
    children,
    params,
}: {
    children: React.ReactNode;
    params: Promise<{ slug: string }>;
}) {
    const { slug } = await params;
    const allRooms = await getAllRooms();

    const currentRoomIdx = allRooms.findIndex(r => r.acf.room_no === slug);
    const room = allRooms[currentRoomIdx];

    if (!room) {
        notFound();
    }

    const prevRoom = allRooms[currentRoomIdx - 1];
    const prevRoomNo = prevRoom?.acf?.room_no || null;
    const prevRoomTotalPhotos = prevRoom ? photoPageCount(prevRoom) : 0;
    const nextRoomNo = allRooms[currentRoomIdx + 1]?.acf?.room_no || null;

    // 自動再生中の移り先: 写真の無い（工事中の）部屋を飛ばした、いちばん近い部屋
    const autoPrevRoom = allRooms.slice(0, currentRoomIdx).reverse().find(hasPhotos);
    const autoNextRoom = allRooms.slice(currentRoomIdx + 1).find(hasPhotos);

    return (
        <div className="room-photo-page">
            {children}

            <RoomPhotoFooter
                roomNo={room.acf.room_no}
                photoBy={room.acf.photo_by}
                roomBy={room.acf.room_by}
                totalPhotos={photoPageCount(room)}
                nextRoomNo={nextRoomNo}
                prevRoomNo={prevRoomNo}
                prevRoomTotalPhotos={prevRoomTotalPhotos}
                autoNextRoomNo={autoNextRoom?.acf.room_no || null}
                autoPrevRoomNo={autoPrevRoom?.acf.room_no || null}
                autoPrevRoomTotalPhotos={autoPrevRoom ? photoPageCount(autoPrevRoom) : 0}
            />
        </div>
    );
}
