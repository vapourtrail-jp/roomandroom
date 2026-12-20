// WordPress からのデータ取得を集約するモジュール。
// output: 'export' のビルド時に 1 回だけ取得し、全ページで共有する。
import { freshUrl } from '@/lib/freshUrl';

export interface RoomPhoto {
    id: number;
    title?: string;
    url: string;
    width?: number;
    height?: number;
    alt?: string;
}

export interface RoomPhotoItem {
    caption: string;
    room_photo: RoomPhoto | number;
    tags?: string;
}

export interface Room {
    id: number;
    slug: string;
    title: { rendered: string };
    acf: {
        room_no: string;
        room_by: string;
        photo_by: string;
        room_desc: string;
        sns_instagram: string;
        sns_x: string;
        photo_count: string;
        room_thumbnail: RoomPhoto | number;
        room_photos: RoomPhotoItem[];
        thumbnail_no: string;
    };
}

export interface WpMediaSize {
    source_url: string;
    width: number;
    height: number;
}

export interface WpMedia {
    source_url?: string;
    media_details?: { sizes?: Record<string, WpMediaSize> };
}

export interface Post {
    id: number;
    date: string;
    slug: string;
    title: { rendered: string };
    excerpt: { rendered: string };
    content: { rendered: string };
    featured_media: number;
    // ?_embed=wp:featuredmedia で入るアイキャッチ（未設定なら無い）
    _embedded?: { 'wp:featuredmedia'?: WpMedia[] };
}

export interface TaggedPhoto extends RoomPhotoItem {
    room_no: string;
    room_by: string;
    photo_by: string;
}

const WP_API = 'https://cms.roomandroom.org/w/wp-json/wp/v2';

const FETCH_OPTIONS: RequestInit = {
    headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
    },
    // ビルド中は Next のデータキャッシュに載せ、ワーカー間でも再取得しない
    cache: 'force-cache'
};

async function fetchJson<T>(url: string): Promise<T> {
    const res = await fetch(freshUrl(url), FETCH_OPTIONS);
    if (!res.ok) {
        // 取得失敗時は空サイトを書き出さないよう、ビルドを失敗させる
        throw new Error(`WP API error ${res.status}: ${url}`);
    }
    return res.json() as Promise<T>;
}

/** room_no が空の部屋は、タイトル（room*052）の数字を部屋番号にする。どちらからも取れなければ URL を作れないので null */
function withRoomNo(room: Room): Room | null {
    const acf = (room.acf || {}) as Room['acf'];
    if (acf.room_no) return room;
    const no = room.title?.rendered?.match(/\d+/)?.[0];
    if (!no) {
        console.warn(`部屋番号が無いので出しません: id ${room.id}`);
        return null;
    }
    return { ...room, acf: { ...acf, room_no: no } };
}

function roomNoOf(room: Room): number {
    return parseInt(room.acf?.room_no || '0', 10);
}

// 同一プロセス内では 1 回だけ取得する
let roomsPromise: Promise<Room[]> | null = null;

/** 全部屋を room_no 昇順で返す */
export function getAllRooms(): Promise<Room[]> {
    if (!roomsPromise) {
        roomsPromise = fetchJson<unknown>(`${WP_API}/rooms?acf_format=standard&per_page=100`)
            .then((data) => {
                if (!Array.isArray(data)) {
                    throw new Error('WP API returned non-array for rooms');
                }
                const rooms = (data as Room[]).map(withRoomNo).filter((r): r is Room => r !== null);
                return rooms.sort((a, b) => roomNoOf(a) - roomNoOf(b));
            })
            .catch((err) => {
                roomsPromise = null;
                throw err;
            });
    }
    return roomsPromise;
}

/** 写真アイテムから URL を取り出す（ID のみの場合は空文字） */
export function photoUrlOf(item: RoomPhotoItem | undefined): string {
    if (!item) return '';
    const photo = item.room_photo;
    return (typeof photo === 'object' && photo?.url) || '';
}

/** 写真が 1 枚でもあるか。無い部屋は工事中として出す */
export function hasPhotos(room: Room): boolean {
    const photos = room.acf?.room_photos;
    return Array.isArray(photos) && photos.some((item) => photoUrlOf(item) !== '');
}

/** 写真ページの枚数。写真が無い部屋は、工事中のページ 1 枚だけにする */
export function photoPageCount(room: Room): number {
    return hasPhotos(room) ? room.acf.room_photos.length : 1;
}

/** タグ文字列を配列にする（区切りはカンマまたは空白） */
export function parseTags(tagString: string | undefined): string[] {
    return (tagString || '').split(/[,\s]+/).map((t) => t.trim()).filter((t) => t !== '');
}

/** タグ名 → 該当写真（部屋順・写真順）のマップ */
export function buildTagMap(rooms: Room[]): Map<string, TaggedPhoto[]> {
    const map = new Map<string, TaggedPhoto[]>();
    for (const room of rooms) {
        const photos = room.acf?.room_photos || [];
        for (const photo of photos) {
            for (const tagName of parseTags(photo.tags)) {
                const entry: TaggedPhoto = {
                    ...photo,
                    room_no: room.acf.room_no,
                    room_by: room.acf.room_by,
                    photo_by: room.acf.photo_by
                };
                const list = map.get(tagName);
                if (list) {
                    list.push(entry);
                } else {
                    map.set(tagName, [entry]);
                }
            }
        }
    }
    return map;
}

/** 指定タグの写真一覧 */
export async function getTaggedPhotos(tag: string): Promise<TaggedPhoto[]> {
    const rooms = await getAllRooms();
    return buildTagMap(rooms).get(tag) || [];
}

let postsPromise: Promise<Post[]> | null = null;

/** ブログ記事一覧 */
export function getPosts(): Promise<Post[]> {
    if (!postsPromise) {
        postsPromise = fetchJson<unknown>(`${WP_API}/posts?per_page=100&_embed=wp:featuredmedia`)
            .then((data) => {
                if (!Array.isArray(data)) {
                    throw new Error('WP API returned non-array for posts');
                }
                return data as Post[];
            })
            .catch((err) => {
                postsPromise = null;
                throw err;
            });
    }
    return postsPromise;
}

/** 固定ページの本文（HTML）。公開中のページが無い・本文が空のときは、空のページを書き出さないようビルドを失敗させる */
export async function getPageContent(slug: string): Promise<string> {
    const data = await fetchJson<unknown>(`${WP_API}/pages?slug=${encodeURIComponent(slug)}`);
    if (!Array.isArray(data)) {
        throw new Error('WP API returned non-array for pages');
    }
    const html = (data as { content?: { rendered?: string } }[])[0]?.content?.rendered?.trim();
    if (!html) {
        throw new Error(`WP page not found or empty: ${slug}`);
    }
    return html;
}

/** ブログ記事の URL 要素: /blog/YYYY/MM/DD/NN（NN = その日の公開順、01 始まり） */
export interface BlogPathParts {
    year: string;
    month: string;
    day: string;
    no: string;
}

export function blogPathPartsOf(post: Post, posts: Post[]): BlogPathParts {
    // WP の date はサイトのタイムゾーン（JST）のローカル時刻 "YYYY-MM-DDTHH:MM:SS"
    const ymd = post.date.slice(0, 10);
    const [year, month, day] = ymd.split('-');
    const sameDay = posts
        .filter((p) => p.date.slice(0, 10) === ymd)
        .sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);
    const no = padIndex(sameDay.findIndex((p) => p.id === post.id) + 1);
    return { year, month, day, no };
}

export function blogHrefOf(post: Post, posts: Post[]): string {
    const { year, month, day, no } = blogPathPartsOf(post, posts);
    return `/blog/${year}/${month}/${day}/${no}`;
}

// ---- 記事のメタ情報（title / description / OGP 画像） ----

// WP の rendered 文字列は HTML（タグ入り・& が &#038; などの文字参照）。
// metadata は文字列として扱われ Next が再エスケープするため、素のテキストに戻す
const NAMED_ENTITIES: Record<string, string> = {
    amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0',
    hellip: '…', ndash: '–', mdash: '—', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', copy: '©',
};

export function htmlToText(html: string): string {
    return html
        .replace(/<\/?[^>]+(>|$)/g, '')
        .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, code: string) => {
            if (code[0] === '#') {
                const n = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
                return Number.isFinite(n) ? String.fromCodePoint(n) : m;
            }
            return NAMED_ENTITIES[code.toLowerCase()] ?? m;
        })
        .replace(/\s+/g, ' ')
        .trim();
}

/** 記事タイトル（素のテキスト） */
export function postTitle(post: Post): string {
    return htmlToText(post.title.rendered);
}

/** 記事の説明文: WP の抜粋（自動生成なら末尾が [&hellip;]）を素のテキストにし、長すぎれば切る */
export function postDescription(post: Post, maxLength = 160): string {
    const text = htmlToText(post.excerpt.rendered).replace(/\s*\[…\]\s*$/, '…');
    return text.length > maxLength ? text.slice(0, maxLength - 1).trimEnd() + '…' : text;
}

/** CMS の画像 URL は http で入っていることがあるので https に揃える */
function httpsUrl(url: string): string {
    return url.replace(/^http:\/\//, 'https://');
}

export interface PostImage {
    url: string;
    width?: number;
    height?: number;
}

/** OGP 用の画像: アイキャッチ → 本文の最初の画像 → null（呼び出し側でサイト共通画像にする）。分かれば縦横も返す */
export function postImage(post: Post): PostImage | null {
    const media = post._embedded?.['wp:featuredmedia']?.[0];
    if (media) {
        const sizes = media.media_details?.sizes;
        const pick = sizes?.large || sizes?.full;
        if (pick?.source_url) {
            return { url: httpsUrl(pick.source_url), width: pick.width, height: pick.height };
        }
        if (media.source_url) {
            const d = media.media_details as { width?: number; height?: number } | undefined;
            return { url: httpsUrl(media.source_url), width: d?.width, height: d?.height };
        }
    }
    const m = post.content.rendered.match(/<img\b[^>]*>/i);
    if (!m) return null;
    const tag = m[0];
    const src = tag.match(/\ssrc="([^"]+)"/i)?.[1];
    if (!src) return null;
    const w = Number(tag.match(/\swidth="(\d+)"/i)?.[1]);
    const h = Number(tag.match(/\sheight="(\d+)"/i)?.[1]);
    return { url: httpsUrl(src), width: w || undefined, height: h || undefined };
}

/** 横長（1.5 倍以上）なら大きいカード、正方形や縦長は小さいカード（切り取られないように）。縦横が不明なら大きいカード */
export function twitterCardFor(image: PostImage | null): 'summary' | 'summary_large_image' {
    if (!image || !image.width || !image.height) return 'summary_large_image';
    return image.width / image.height >= 1.5 ? 'summary_large_image' : 'summary';
}

/** ブログ記事 1 件（URL 要素から） */
export async function getPostByPath(parts: BlogPathParts): Promise<Post | null> {
    const posts = await getPosts();
    return posts.find((p) => {
        const q = blogPathPartsOf(p, posts);
        return q.year === parts.year && q.month === parts.month && q.day === parts.day && q.no === parts.no;
    }) || null;
}

/** 2 桁ゼロ埋め */
export function padIndex(idx: number): string {
    return idx.toString().padStart(2, '0');
}

/** 一覧カード用の最小データ */
export interface RoomListItem {
    id: number;
    roomNo: string;
    roomBy: string;
    thumbnailUrl: string;
}

/** Room[] → 一覧カード用データ（サムネイルは thumbnail_no → room_thumbnail → 1 枚目 の順で決める） */
export function toRoomListItems(rooms: Room[]): RoomListItem[] {
    return rooms.map((room) => ({
        id: room.id,
        roomNo: room.acf?.room_no || '',
        roomBy: room.acf?.room_by || '',
        thumbnailUrl: thumbnailUrlOf(room),
    }));
}

/** 部屋のサムネイル画像 URL（thumbnail_no → room_thumbnail → 1 枚目）。一覧と入口で共用 */
export function thumbnailUrlOf(room: Room): string {
    const thumbIdx = parseInt(room.acf?.thumbnail_no || '0', 10) - 1;
    const photos = Array.isArray(room.acf?.room_photos) ? room.acf.room_photos : [];
    return (thumbIdx >= 0 && photoUrlOf(photos[thumbIdx]))
        || (typeof room.acf?.room_thumbnail === 'object' && room.acf.room_thumbnail?.url)
        || photoUrlOf(photos[0])
        || '';
}

/** 部屋のサムネイル写真オブジェクト（URL と縦横サイズ）。thumbnail_no → room_thumbnail → 1 枚目 */
export function thumbnailPhotoOf(room: Room): RoomPhoto | null {
    const thumbIdx = parseInt(room.acf?.thumbnail_no || '0', 10) - 1;
    const photos = Array.isArray(room.acf?.room_photos) ? room.acf.room_photos : [];
    const pick = (item: RoomPhotoItem | undefined) => (item && typeof item.room_photo === 'object' && item.room_photo?.url ? item.room_photo : null);
    return (thumbIdx >= 0 && pick(photos[thumbIdx]))
        || (typeof room.acf?.room_thumbnail === 'object' && room.acf.room_thumbnail?.url ? room.acf.room_thumbnail : null)
        || pick(photos[0]);
}

export interface EntranceSlide {
    url: string;
    roomNo: string;
    roomBy: string;
    photoIndex: string; // その写真の枚目（2 桁）。リンク先 /rooms/{roomNo}/{photoIndex}
}

export interface EntranceImages {
    portrait: EntranceSlide[];  // 縦長（スマホ縦持ち向け）
    landscape: EntranceSlide[]; // 横長（PC・横向き向け）
}

function shuffleInPlace<T>(a: T[]): T[] {
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

/** 入口のスライドショー用: 全部屋のサムネイル写真を縦長・横長に分け、ビルド時にシャッフルして返す。正方形は両方に入れる */
export async function getEntranceImages(): Promise<EntranceImages> {
    const rooms = await getAllRooms();
    const portrait: EntranceSlide[] = [];
    const landscape: EntranceSlide[] = [];
    for (const room of rooms) {
        const p = thumbnailPhotoOf(room);
        if (!p) continue;
        const w = p.width || 0;
        const h = p.height || 0;
        // 何枚目の写真かを探す（room_photos に無ければ 1 枚目へ）
        const photos = Array.isArray(room.acf?.room_photos) ? room.acf.room_photos : [];
        const found = photos.findIndex((item) => photoUrlOf(item) === p.url);
        const slide: EntranceSlide = {
            url: p.url,
            roomNo: room.acf?.room_no || '',
            roomBy: room.acf?.room_by || '',
            photoIndex: padIndex(found >= 0 ? found + 1 : 1),
        };
        if (h >= w) portrait.push(slide);
        if (w >= h) landscape.push(slide);
    }
    // 片方が空なら、もう片方で代用する
    if (portrait.length === 0) portrait.push(...landscape);
    if (landscape.length === 0) landscape.push(...portrait);
    return { portrait: shuffleInPlace(portrait), landscape: shuffleInPlace(landscape) };
}
