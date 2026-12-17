import { Metadata } from 'next';
import { getPageContent } from '@/lib/rooms';

export const metadata: Metadata = {
    title: 'ABOUT',
};

// 本文は cms の固定ページ（スラッグ: about）
export default async function About() {
    const html = await getPageContent('about');

    return (
        <div className="about-container">
            <div className="title">ABOUT</div>
            <div className="content" dangerouslySetInnerHTML={{ __html: html }} />
        </div>
    );
}
