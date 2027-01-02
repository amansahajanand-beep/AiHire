/* The body of a blog post is the editor's block tree (JSON), never HTML. The rules live on the server: backend/app/blog_content.py. */

export const EMPTY_DOC = { type: 'doc', content: [] };

/** "Top 10 AI Tools, 2027!" -> "top-10-ai-tools-2027" (the same result as slugify on the server). */
export const slugify = (text) => text.normalize('NFKD').replace(/[^\x20-\x7e’]/g, '').toLowerCase().replace(/['’]/g, '')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 100).replace(/-+$/, '');

/** The name in a picture's address (/images/<name>) once its post is published: made from the ALT tag, like _label in backend/app/routers/blog.py.
    `saved`: the name it has now. That one stays if it came from the same words ("-2" is added when another picture has the name). */
export function pictureName(alt, title, saved = '') {
  const name = slugify(alt) || slugify(title) || 'picture';
  return saved.startsWith(name) && /^(-\d+)?$/.test(saved.slice(name.length)) ? saved : name;
}

/** A link address as it will be stored: adds https:// to "example.com"; '' when it is not a usable address. */
export function linkAddress(value) {
  const href = value.trim();
  if (!href || /[\s\\]/.test(href)) return '';
  if (/^#./.test(href) || /^\/(?!\/)/.test(href) || /^(https?:\/\/[^/]|mailto:.|tel:.)/i.test(href)) return href;
  if (/^[a-z][a-z0-9+.-]*:(?!\d)/i.test(href) || href.startsWith('/')) return '';
  if (/^[^@/]+@[^@/]+\.[a-z]{2,}$/i.test(href)) return `mailto:${href}`;
  return /^[^/]+\.[a-z]{2,}([/:?#]|$)/i.test(href) ? `https://${href}` : '';
}

const VIDEO_FILE = /\.(mp4|webm)$/i;

/**
 * The video that a link, or the "Embed" code YouTube and Vimeo offer, points to: { provider, id, portrait }. null: not one the blog can
 * show. A private Vimeo video needs its key too, so its id is "123456789/abcdef1234". For a video file the id is its address.
 */
export function videoFrom(value) {
  const link = linkAddress(/<iframe[^>]*\ssrc=["']([^"']+)/i.exec(value)?.[1] || value);
  if (!link) return null;
  let url;
  try { url = new URL(link, 'https://hirescop.com'); } catch { return null; }
  const host = url.hostname.replace(/^(www|m|music|player)\./, '');
  if (/^(youtu\.be|youtube\.com|youtube-nocookie\.com)$/.test(host)) {
    const [, id] = (host === 'youtu.be' ? /^\/([^/]+)/ : /^\/(?:embed|shorts|live|v)\/([^/]+)/).exec(url.pathname) || [];
    const video = id || url.searchParams.get('v') || '';
    return /^[\w-]{11}$/.test(video) ? { provider: 'youtube', id: video, portrait: url.pathname.startsWith('/shorts/') } : null;
  }
  if (host === 'vimeo.com') {
    const [, id, key = url.searchParams.get('h')] = /\/(\d{5,12})(?:\/([0-9a-z]{6,20}))?\/?$/.exec(url.pathname) || [];
    return id ? { provider: 'vimeo', id: key ? `${id}/${key}` : id, portrait: false } : null;
  }
  return VIDEO_FILE.test(url.pathname) && /^(https:\/\/|\/)/i.test(link) ? { provider: 'file', id: link, portrait: false } : null;
}

/** The address the player loads. YouTube's no-cookie address: nothing is stored on a visitor's device before they press play. */
export function videoSrc({ provider, id }) {
  if (provider === 'youtube') return `https://www.youtube-nocookie.com/embed/${id}?rel=0`;
  if (provider !== 'vimeo') return id;
  const [video, key] = id.split('/');
  return `https://player.vimeo.com/video/${video}?dnt=1${key ? `&h=${key}` : ''}`;
}

const isBlank = (node) => node.type === 'paragraph' && !node.content?.length;

/** What can be chosen in the editor. Without a choice, `dress` picks the design from the words. "none": a plain paragraph after all. */
export const BOXES = ['info', 'warn', 'none'];
export const LIST_LOOKS = ['dots', 'ticks', 'pros', 'cons', 'cards', 'rows'];
export const ALIGNS = ['center', 'right', 'justify']; // left is what a text has without one
export const LEVELS = [2, 3, 4, 5]; // the post's title is the only H1
const oneOf = (allowed, value) => (allowed.includes(value) ? value : null);
const levelOf = (node) => oneOf(LEVELS, node.attrs?.level) || 2;
const set = (attrs) => Object.fromEntries(Object.entries(attrs).filter(([, value]) => value));
const spans = ({ colspan, rowspan } = {}) => ({ ...(colspan > 1 ? { colspan } : {}), ...(rowspan > 1 ? { rowspan } : {}) });

/** Only what the server stores. The editor adds details of its own (link targets, an empty last line) that are not changes to the post. */
export function toStored(node) {
  const out = { type: node.type };
  if (node.type === 'text') out.text = node.text;
  const align = oneOf(ALIGNS, node.attrs?.align);
  if (node.type === 'heading') out.attrs = { level: levelOf(node), ...set({ align }) };
  if (node.type === 'paragraph' && (align || oneOf(BOXES, node.attrs?.box))) out.attrs = set({ box: oneOf(BOXES, node.attrs.box), align });
  if (node.type === 'bulletList' && oneOf(LIST_LOOKS, node.attrs?.look)) out.attrs = { look: node.attrs.look };
  if (/^table(Cell|Header)$/.test(node.type) && Object.keys(spans(node.attrs)).length) out.attrs = spans(node.attrs);
  if (node.type === 'orderedList') out.attrs = { start: node.attrs?.start || 1 };
  if (node.type === 'image') {
    const { imageId, alt, width, height } = node.attrs;
    out.attrs = { imageId, alt: alt || '', width: width ?? null, height: height ?? null };
  }
  if (node.type === 'video') {
    const { provider, id, title, portrait } = node.attrs;
    out.attrs = { provider, id, title: title || '', ...(portrait ? { portrait: true } : {}) };
  }
  if (node.marks?.length) out.marks = node.marks.map(({ type, attrs }) => (type === 'link' ? { type, attrs: { href: attrs.href, ...(/\bnofollow\b/.test(attrs.rel) ? { rel: 'nofollow' } : {}) } } : { type }));
  if (node.content?.length) out.content = node.content.map(toStored);
  if (node.type === 'doc') {
    out.content = out.content || [];
    while (out.content.length && isBlank(out.content.at(-1))) out.content.pop();
  }
  return out;
}

export const textOf = (node) => node.text ?? (node.content || []).map(textOf).join(node.type === 'doc' ? ' ' : '');

/** The post's headings with the id each one gets on the page: [{ index, id, text, level }], index = position in doc.content. */
export function outline(doc) {
  const used = new Set(['root', 'main-content']); // ids the page itself uses
  return (doc?.content || []).flatMap((node, index) => {
    const text = node.type === 'heading' ? textOf(node).trim() : '';
    if (!text) return [];
    const base = slugify(text) || 'section';
    let id = base;
    for (let n = 2; used.has(id); n += 1) id = `${base}-${n}`;
    used.add(id);
    return [{ index, id, text, level: levelOf(node) }];
  });
}

export const FAQS_TITLE = 'Frequently Asked Questions'; // when the post has no title of its own for them

/** The questions that have an answer: only those are shown. */
export const completeFaqs = (faqs) => (faqs || []).map((f) => ({ question: f.question.trim(), answer: f.answer.trim() })).filter((f) => f.question && f.answer);

/** The post with its questions and answers (written below the text in the Admin Panel) as its last part. A half-written one is left out. */
export function withFaqs(doc, faqs, title) {
  const line = (text) => text.split('\n').flatMap((part, i) => [...(i ? [{ type: 'hardBreak' }] : []), ...(part ? [{ type: 'text', text: part }] : [])]);
  const heading = (level, text, attrs) => ({ type: 'heading', attrs: { level, ...attrs }, content: line(text) });
  const items = completeFaqs(faqs);
  if (!items.length) return doc;
  return { ...doc, content: [...doc.content, heading(2, title?.trim() || FAQS_TITLE, { faq: true }), ...items.flatMap(({ question, answer }) => [
    heading(3, question), ...answer.split(/\n\s*\n/).map((text) => ({ type: 'paragraph', content: line(text) })),
  ])] };
}

const RANK = /^\d{1,2}[.)]\s+\S/; // "3. Workable"
const FAQ = /^(faqs?|frequently asked questions)\b/i;
const PROS_CONS = /^(pros|cons)\s*:?$/i;
const BOX_LABELS = [[/^(key (features?|takeaways?|points?)|note|tip|important)\s*:/i, 'info'], [/^(weak points?|warning|caution)\s*:/i, 'warn']];

/**
 * The design of every block, as an array beside doc.content. It comes from the words themselves, so a post typed or pasted as plain text gets it too:
 *   first paragraph           lead          "Key features: ..." / "Weak point: ..."   info / warn box
 *   bullet list               ticks (or as chosen: dots, cards, ...)
 *                                           a list under "Pros" / "Cons"              pros / cons (the title above it: label)
 *   numbered list             steps         H3 heading "1. Name"                      rank (a line above it)
 *   small headings under a "Frequently Asked Questions" heading: cards ({ card: 'q' | 'a', end }), that heading has { faq }
 *   (the heading of `withFaqs` is one whatever its words)
 * `blockClass` turns an entry into the class names that .blog-prose in index.css styles, for the page and for the editor.
 */
export function dress(doc) {
  const out = [];
  const blocks = (doc?.content || []).map((node, i) => ({ node, i, text: textOf(node).trim() })).filter(({ node, text }) => text || !/^(paragraph|heading)$/.test(node.type));
  let faq = false;
  let card = null; // the last block of the open question card
  let listLook = null; // for the list that follows a "Pros" or "Cons" title
  blocks.forEach(({ node, i, text }, n) => {
    const { type, attrs } = node;
    const small = type === 'heading' && levelOf(node) > 2;
    const d = {};
    out[i] = d;
    if (type === 'heading' && !small) { faq = Boolean(attrs?.faq) || FAQ.test(text); d.faq = faq; }

    const box = type === 'paragraph' ? oneOf(BOXES, attrs?.box) : null;
    if (faq && small) d.card = 'q';
    else if (card && !(box && box !== 'none') && /^(paragraph|bulletList|orderedList)$/.test(type)) { d.card = 'a'; card.end = false; }
    card = d.card ? d : null;
    if (card) d.end = true;

    const title = PROS_CONS.exec(text);
    if (title && (type === 'paragraph' || small) && !d.card && blocks[n + 1]?.node.type === 'bulletList') { d.look = 'label'; listLook = title[1].toLowerCase(); return; }
    if (type === 'bulletList') d.look = oneOf(LIST_LOOKS, attrs?.look) || listLook || 'ticks';
    if (type === 'orderedList') d.look = 'steps';
    if (small && !d.card && levelOf(node) === 3 && RANK.test(text)) d.look = 'rank';
    if (type === 'paragraph' && !d.card) d.look = box || BOX_LABELS.find(([label]) => label.test(text))?.[1] || (n === 0 ? 'lead' : undefined);
    if (d.look === 'none') d.look = n === 0 ? 'lead' : undefined;
    listLook = null;
  });
  return out;
}

export const blockClass = (d) => [d?.look && `blog-${d.look}`, d?.card && `blog-faq-${d.card}`, d?.end && 'blog-faq-end'].filter(Boolean).join(' ') || undefined;

const words = (node) => (/^(paragraph|heading|hardBreak|image|video)$/.test(node.type) ? ' ' : '') + (node.text ?? (node.content || []).map(words).join(''));
const plainText = (doc) => words(doc).split(/\s+/).filter(Boolean).join(' ');

/** As summary in backend/app/blog_content.py: the start of the post, for one without a meta description. */
export function summary(doc, limit = 155) {
  const text = plainText({ content: (doc.content || []).filter((node) => node.type === 'paragraph') }) || plainText(doc);
  return text.length <= limit ? text : `${text.slice(0, limit).replace(/ [^ ]*$/, '').replace(/[ ,.;:-]+$/, '')}...`;
}

/** As first_image in backend/app/blog_content.py: { imageId, alt, width, height } of the first picture in the text. */
export function firstImage(node) {
  if (node.type === 'image') return node.attrs;
  for (const child of node.content || []) { const found = firstImage(child); if (found) return found; }
  return null;
}

/** As read_minutes in backend/app/blog_content.py: blocks are separate words, also inside lists and tables. */
export function readMinutes(doc, faqs = []) {
  const text = [words(doc), ...faqs.map((f) => `${f.question} ${f.answer}`)].join(' ');
  return Math.max(1, Math.ceil(text.split(/\s+/).filter(Boolean).length / 200));
}
