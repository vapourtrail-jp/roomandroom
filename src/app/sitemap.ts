import { MetadataRoute } from 'next'
import { blogHrefOf, getAllRooms, getPosts } from '@/lib/rooms'
import { getShopItems } from '@/lib/shop'

// output: 'export' ではメタデータルートも静的化を明示する
export const dynamic = 'force-static'

const BASE_URL = 'https://www.roomandroom.org'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
    const rooms = await getAllRooms();
    const posts = await getPosts();

    const roomPaths = rooms.map((room) => `/rooms/${room.acf.room_no}/01`);
    const blogPaths = posts.map((post) => blogHrefOf(post, posts));
    const shopItems = await getShopItems();
    const shopPaths = shopItems.map((item) => `/shop/${item.slug}`);

    const staticPaths = [
        '',
        '/rooms',
        '/about',
        '/blog',
        '/shop',
        '/tags',
    ];

    const allPaths = [...staticPaths, ...roomPaths, ...blogPaths, ...shopPaths];

    return allPaths.map((path) => ({
        url: `${BASE_URL}${path}`,
        lastModified: new Date(),
        changeFrequency: path.startsWith('/blog/') || path.startsWith('/rooms/') ? 'monthly' : 'weekly',
        priority: path === '' ? 1.0 : 0.8,
    }));
}
