import test from 'node:test';
import assert from 'node:assert/strict';
import { blockClass, dress, firstImage, outline, pictureName, readMinutes, summary, toStored, videoFrom, videoSrc, withFaqs } from './blogContent.js';

const t = (text, ...marks) => ({ type: 'text', text, ...(marks.length ? { marks: marks.map((type) => ({ type })) } : {}) });
const p = (text, attrs) => ({ type: 'paragraph', ...(attrs ? { attrs } : {}), ...(text ? { content: [t(text)] } : {}) });
const h = (level, text) => ({ type: 'heading', attrs: { level }, content: [t(text)] });
const list = (type, look) => ({ type, ...(look ? { attrs: { look } } : {}), content: [{ type: 'listItem', content: [p('Item')] }] });
const doc = (...content) => ({ type: 'doc', content });
const classes = (...content) => Array.from(dress(doc(...content)), blockClass);

test('a plain post gets an introduction, ticks and numbered steps', () => {
  assert.deepEqual(classes(p(''), p('Hello'), p('More'), list('bulletList'), list('orderedList')), [undefined, 'blog-lead', undefined, 'blog-ticks', 'blog-steps']);
  assert.deepEqual(classes(h(2, 'Title'), p('Text')), [undefined, undefined]); // no introduction before the first heading
});

test('lists under Pros and Cons, also with an empty line between', () => {
  assert.deepEqual(classes(h(2, 'A'), h(3, 'Pros'), list('bulletList'), p('Cons:'), p(''), list('bulletList'), list('bulletList')),
    [undefined, 'blog-label', 'blog-pros', 'blog-label', undefined, 'blog-cons', 'blog-ticks']);
  assert.deepEqual(classes(h(2, 'Pros'), p('Pros'), p('Text')), [undefined, undefined, undefined]); // a title only with a list under it
});

test('boxes come from the label or from the choice in the editor', () => {
  assert.deepEqual(classes(h(2, 'A'), p('Key features: fast'), p('Weak point: slow'), p('Plain', { box: 'info' }), p('Note: x', { box: 'none' })),
    [undefined, 'blog-info', 'blog-warn', 'blog-info', undefined]);
  assert.deepEqual(classes(list('bulletList', 'cards'), p('Pros'), list('bulletList', 'rows')), ['blog-cards', 'blog-label', 'blog-rows']);
  assert.deepEqual(classes(p('Intro', { box: 'none' })), ['blog-lead']);
});

test('numbered H3 headings are parts of a list post', () => {
  const [, a, b, c, d, e] = dress(doc(h(2, '1. Section'), h(3, '1. HireScop'), { type: 'heading', attrs: { level: 3 }, content: [t('12) ', 'bold'), t('Ashby')] }, h(3, '2027 trends'), h(3, '3.5 stars'), h(4, '1. Detail')));
  assert.deepEqual([a, b, c, d, e].map((x) => x.look), ['rank', 'rank', undefined, undefined, undefined]);
});

test('questions under an FAQ heading become cards', () => {
  assert.deepEqual(classes(h(2, 'Frequently Asked Questions'), h(3, '1. Why?'), p('Because.'), list('bulletList'), h(3, 'How?'), h(2, 'Conclusion'), h(3, 'Why?'), p('Done.')),
    [undefined, 'blog-faq-q', 'blog-faq-a', 'blog-ticks blog-faq-a blog-faq-end', 'blog-faq-q blog-faq-end', undefined, undefined, undefined]);
});

test('heading sizes, alignment and nofollow', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, undefined].map((level) => toStored(h(level, 'A')).attrs.level), [2, 2, 3, 4, 5, 2, 2]);
  assert.deepEqual(toStored({ ...h(4, 'A'), attrs: { level: 4, align: 'center' } }).attrs, { level: 4, align: 'center' });
  assert.deepEqual(toStored(p('A', { box: null, align: 'justify' })), p('A', { align: 'justify' }));
  assert.deepEqual(toStored(p('A', { box: 'info', align: 'left' })), p('A', { box: 'info' }));
  const link = (attrs) => toStored({ ...t('A'), marks: [{ type: 'link', attrs }] }).marks[0].attrs;
  assert.deepEqual(link({ href: '/a', rel: 'noopener nofollow', target: '_blank', class: null }), { href: '/a', rel: 'nofollow' });
  assert.deepEqual([link({ href: '/a', rel: 'noopener noreferrer' }), link({ href: '/a', rel: null })], [{ href: '/a' }, { href: '/a' }]);
  assert.deepEqual(outline(doc(h(2, 'A'), h(3, 'A'), h(5, 'A'))).map(({ id, level }) => [id, level]), [['a', 2], ['a-2', 3], ['a-3', 5]]);
});

test('the FAQs become the last part of the post', () => {
  const post = doc(p('Hello'));
  const out = withFaqs(post, [{ question: ' Free? ', answer: 'Yes.\n\nNo card\nneeded. ' }, { question: 'Half', answer: ' ' }]);
  const br = { type: 'hardBreak' };
  assert.deepEqual(out.content.slice(1), [{ type: 'heading', attrs: { level: 2, faq: true }, content: [t('Frequently Asked Questions')] }, h(3, 'Free?'), p('Yes.'), { type: 'paragraph', content: [t('No card'), br, t('needed.')] }]);
  assert.deepEqual(Array.from(dress(out), blockClass), ['blog-lead', undefined, 'blog-faq-q', 'blog-faq-a', 'blog-faq-a blog-faq-end']);
  assert.equal(out.content.find((b) => b.attrs?.faq).content[0].text, 'Frequently Asked Questions');
  const own = withFaqs(post, [{ question: 'Free?', answer: 'Yes.' }], ' What recruiters ask ');
  assert.deepEqual(own.content.at(-3), { type: 'heading', attrs: { level: 2, faq: true }, content: [{ type: 'text', text: 'What recruiters ask' }] });
  assert.deepEqual(dress(own).slice(-3).map(blockClass), [undefined, 'blog-faq-q', 'blog-faq-a blog-faq-end']); // question cards, as under the usual title
  assert.equal(withFaqs(post, []), post);
  assert.equal(withFaqs(post, undefined), post);
});

test('reading time counts the words of lists, tables and FAQs one by one', () => {
  const cell = { type: 'tableCell', content: [p('one')] };
  const table = { type: 'table', content: Array.from({ length: 67 }, () => ({ type: 'tableRow', content: [cell, cell, cell] })) }; // 201 words
  assert.equal(readMinutes(doc(table)), 2);
  assert.equal(readMinutes(doc(p('word '.repeat(200)))), 1);
  assert.equal(readMinutes(doc(p('word '.repeat(200))), [{ question: 'One', answer: 'two' }]), 2);
});

test('a post without a meta description or cover uses its own first words and picture, as on the server', () => {
  const p = (text) => ({ type: 'paragraph', content: [{ type: 'text', text }] });
  const list = { type: 'bulletList', content: [{ type: 'listItem', content: [p('in a list'), { type: 'image', attrs: { imageId: 'a', alt: 'One' } }] }] };
  const doc = (...content) => ({ type: 'doc', content });
  assert.equal(summary(doc({ type: 'heading', content: [{ type: 'text', text: 'Title' }] }, p('First.'), list, p(' Second  one. '))), 'First. Second one.');
  assert.equal(summary(doc(list)), 'in a list');
  assert.equal(summary(doc(p('Hire well, and fast')), 12), 'Hire well...');
  assert.equal(firstImage(doc(p('x'), list, { type: 'image', attrs: { imageId: 'b' } })).imageId, 'a');
  assert.equal(firstImage(doc(p('x'))), null);
});

test('only known choices are stored', () => {
  assert.deepEqual(toStored(p('A', { box: null })), p('A'));
  assert.deepEqual(toStored(p('A', { box: 'info', class: 'x' })), p('A', { box: 'info' }));
  assert.deepEqual(toStored({ type: 'bulletList', attrs: { look: 'odd' } }), { type: 'bulletList' });
  assert.deepEqual(toStored({ type: 'tableCell', attrs: { colspan: 2, rowspan: 1, colwidth: null }, content: [p('A')] }), { type: 'tableCell', attrs: { colspan: 2 }, content: [p('A')] });
});

test('a list can be plain bullet points', () => {
  assert.deepEqual(classes(p('Pros'), list('bulletList', 'dots')), ['blog-label', 'blog-dots']);
});

test('video links', () => {
  const yt = (id, portrait = false) => ({ provider: 'youtube', id, portrait });
  for (const link of ['https://www.youtube.com/watch?v=M7lc1UVf-VE&t=30s', 'https://youtu.be/M7lc1UVf-VE?si=abc', 'youtube.com/embed/M7lc1UVf-VE', 'https://m.youtube.com/live/M7lc1UVf-VE',
    ' <iframe width="560" src="https://www.youtube.com/embed/M7lc1UVf-VE?si=x" title="x"></iframe>']) assert.deepEqual(videoFrom(link), yt('M7lc1UVf-VE'), link);
  assert.deepEqual(videoFrom('https://www.youtube.com/shorts/M7lc1UVf-VE'), yt('M7lc1UVf-VE', true));
  for (const [link, id] of [['https://vimeo.com/76979871', '76979871'], ['https://vimeo.com/76979871/abc123def4', '76979871/abc123def4'], ['https://player.vimeo.com/video/76979871?h=abc123def4', '76979871/abc123def4'], ['https://vimeo.com/channels/staffpicks/76979871', '76979871']]) {
    assert.deepEqual(videoFrom(link), { provider: 'vimeo', id, portrait: false }, link);
  }
  assert.equal(videoFrom('/ai-resume-screening.mp4').provider, 'file');
  for (const bad of ['', 'hello', 'https://www.youtube.com/@HireScop', 'https://www.youtube.com/watch?v=short', 'https://vimeo.com/about', 'https://example.com/page', 'http://example.com/a.mp4', 'javascript:alert(1)', 'https://notyoutube.com/watch?v=M7lc1UVf-VE']) assert.equal(videoFrom(bad), null, bad);
  assert.equal(videoSrc(yt('M7lc1UVf-VE')), 'https://www.youtube-nocookie.com/embed/M7lc1UVf-VE?rel=0');
  assert.equal(videoSrc({ provider: 'vimeo', id: '76979871/abc123def4' }), 'https://player.vimeo.com/video/76979871?dnt=1&h=abc123def4');
});

test('the address of a picture comes from its ALT tag', () => {
  assert.equal(pictureName('Best AI Resume Screening Software', 'Title'), 'best-ai-resume-screening-software');
  assert.equal(pictureName('', 'My post'), 'my-post');
  assert.equal(pictureName('\u{1F680}', ''), 'picture');
  assert.equal(pictureName('Team', 'Title', 'team-2'), 'team-2'); // another picture has "team"
  assert.equal(pictureName('Team', 'Title', 'team-lead'), 'team');
});
