import { marked, Renderer } from 'marked';

const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const renderer = new Renderer();
renderer.html = ({ text }) => escape(text); // HTML mentah ditampilkan sebagai teks

export const md = (source = '') => marked.parse(source, { renderer, breaks: true, async: false }) as string;
export const plain = (source = '') =>
  md(source).replace(/<[^>]+>/g, ' ').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
