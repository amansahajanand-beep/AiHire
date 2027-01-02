import { useEffect, useRef, useState } from 'react';
import { EditorContent, Extension, Node, useEditor, useEditorState } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { TableKit } from '@tiptap/extension-table';
import { NodeSelection, Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import {
  AlignCenter, AlignJustify, AlignLeft, AlignRight, Bold, Heading2, Heading3, Heading4, Heading5, ImagePlus, Italic, Lightbulb, Link2, List, ListOrdered, Loader2, Minus, Pilcrow, Quote, Redo2, Strikethrough, Table, Trash2, TriangleAlert, Underline, Undo2, Video,
} from 'lucide-react';
import { blogImageUrl, uploadBlogImage } from '../../api/blog';
import { IMAGE_TYPES } from '../../utils/shrinkImage';
import { ALIGNS, BOXES, LEVELS, LIST_LOOKS, blockClass, dress, linkAddress, videoFrom } from '../../utils/blogContent';

/* The writing area of a blog post. It works on the block tree that the server stores (see utils/blogContent.js), not on HTML. */

// A picture is known by the id of its upload. Only a picture with such an id is accepted, so one inside pasted text is left out.
const BlogImage = Node.create({
  name: 'image',
  group: 'block',
  draggable: true,
  addAttributes() {
    const number = (name) => ({ default: null, parseHTML: (el) => Number(el.getAttribute(name)) || null });
    return {
      imageId: { default: null, parseHTML: (el) => el.getAttribute('data-image-id'), renderHTML: ({ imageId }) => ({ 'data-image-id': imageId, src: blogImageUrl(imageId) }) },
      alt: { default: '' },
      width: number('width'),
      height: number('height'),
    };
  },
  parseHTML: () => [{ tag: 'img[data-image-id]' }],
  renderHTML: ({ HTMLAttributes }) => ['img', HTMLAttributes],
});

const PROVIDERS = { youtube: 'YouTube video', vimeo: 'Vimeo video', file: 'Video' };
const BlogVideo = Node.create({
  name: 'video',
  group: 'block',
  atom: true,
  draggable: true,
  addAttributes() {
    const kept = (name) => ({ default: '', parseHTML: (el) => el.getAttribute(`data-${name}`) || '', renderHTML: (attrs) => ({ [`data-${name}`]: attrs[name] }) });
    return {
      provider: kept('provider'), id: kept('id'), title: kept('title'),
      portrait: { default: false, parseHTML: (el) => el.hasAttribute('data-portrait'), renderHTML: ({ portrait }) => (portrait ? { 'data-portrait': '' } : {}) },
    };
  },
  parseHTML: () => [{ tag: 'div[data-provider][data-id]' }],
  renderHTML: ({ node: { attrs: { provider, id, portrait } }, HTMLAttributes }) => ['div', {
    ...HTMLAttributes,
    class: `blog-video${portrait ? ' blog-video-tall' : ''}`,
    ...(provider === 'youtube' ? { style: `background-image: url(https://i.ytimg.com/vi/${encodeURIComponent(id)}/hqdefault.jpg)` } : {}),
  }, ['span', {}, PROVIDERS[provider] || 'Video']],
});

// The post's design while you write: the same class names as on the page, put on the blocks without storing them. What is stored is
// only a choice made with the buttons (a paragraph's box, a list's look, the alignment of a text).
const designKey = new PluginKey('blogDesign');
function design(doc) {
  const blocks = dress(doc.toJSON());
  const decorations = [];
  doc.forEach((node, offset, i) => {
    const className = blockClass(blocks[i]);
    if (className) decorations.push(Decoration.node(offset, offset + node.nodeSize, { class: className }));
  });
  return { blocks, decorations: DecorationSet.create(doc, decorations) };
}
const choice = (name, allowed) => ({
  default: null,
  keepOnSplit: false, // Enter after a box starts a normal paragraph
  parseHTML: (el) => { const value = el.getAttribute(`data-${name}`); return allowed.includes(value) ? value : null; },
  renderHTML: (attrs) => (attrs[name] ? { [`data-${name}`]: attrs[name] } : {}),
});
// Enter after a centred line gives another centred line. Word and Google Docs write the alignment as a style.
const align = { ...choice('align', ALIGNS), keepOnSplit: true, parseHTML: (el) => [el.getAttribute('data-align'), el.style.textAlign].find((value) => ALIGNS.includes(value)) || null };
const BlogDesign = Extension.create({
  name: 'blogDesign',
  addGlobalAttributes: () => [
    { types: ['paragraph'], attributes: { box: choice('box', BOXES) } },
    { types: ['bulletList'], attributes: { look: choice('look', LIST_LOOKS) } },
    { types: ['paragraph', 'heading'], attributes: { align } },
  ],
  addProseMirrorPlugins: () => [new Plugin({
    key: designKey,
    state: { init: (_, { doc }) => design(doc), apply: (tr, before) => (tr.docChanged ? design(tr.doc) : before) },
    props: { decorations: (state) => designKey.getState(state).decorations },
  })],
});

const EXTENSIONS = [
  // A link's `rel` is empty, or "nofollow" when that was ticked for it. No `autolink`: a link is only where it was set, so a name like
  // "monday.com" stays text, and what is typed after a link is not part of it.
  StarterKit.configure({ heading: { levels: LEVELS }, code: false, codeBlock: false, link: { openOnClick: false, autolink: false, defaultProtocol: 'https', HTMLAttributes: { target: null, rel: null } } }),
  BlogImage,
  BlogVideo,
  TableKit.configure({ table: { renderWrapper: true } }),
  BlogDesign,
];

const picturesIn = (data) => [...(data?.files || [])].filter((f) => f.type.startsWith('image/'));

/** Text copied from Word, Google Docs or a website: its headings fitted to H2 to H5, a table's first row made its title row, another website's
    settings taken off the links, and Google's wrapper that makes everything bold removed. */
function tidyPasted(html, onPicturesLeftOut) {
  const body = new DOMParser().parseFromString(html, 'text/html').body;
  body.querySelectorAll('b[style*="font-weight:normal"], b[style*="font-weight: normal"]').forEach((b) => b.replaceWith(...b.childNodes));
  body.querySelectorAll('h1, h6').forEach((h) => {
    const to = document.createElement(h.tagName === 'H1' ? 'h2' : 'h5');
    to.style.textAlign = h.style.textAlign;
    to.append(...h.childNodes);
    h.replaceWith(to);
  });
  if (!body.querySelector('[data-pm-slice]')) body.querySelectorAll('a[rel]').forEach((a) => a.removeAttribute('rel')); // (that one: copied in this editor)
  body.querySelectorAll('table').forEach((table) => {
    if (table.querySelector('th')) return;
    table.querySelectorAll('tr:first-child > td').forEach((td) => {
      if (td.parentElement !== table.querySelector('tr')) return;
      const th = document.createElement('th');
      for (const name of ['colspan', 'rowspan']) if (td.hasAttribute(name)) th.setAttribute(name, td.getAttribute(name));
      th.append(...td.childNodes);
      td.replaceWith(th);
    });
  });
  if (body.querySelector('img:not([data-image-id])')) onPicturesLeftOut();
  return body.innerHTML;
}

function Tool({ icon: Icon, label, active, ...rest }) {
  return (
    <button
      type="button" title={label} aria-label={label} aria-pressed={active}
      onMouseDown={(e) => e.preventDefault()} // keep the cursor in the text
      className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors disabled:cursor-not-allowed disabled:opacity-35 ${active ? 'bg-indigo-100 text-indigo-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'}`}
      {...rest}
    >
      <Icon className="h-[18px] w-[18px]" strokeWidth={2} aria-hidden="true" />
    </button>
  );
}

const Divider = () => <span aria-hidden="true" className="mx-1 h-5 w-px shrink-0 bg-slate-200" />;
const barInput = 'h-9 min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 text-ui text-slate-900 placeholder:text-slate-500';
const barButton = 'h-9 rounded-lg px-3 text-ui font-semibold text-indigo-700 hover:bg-indigo-100';

/** One line to type an address in. `onApply` gets it and returns what is wrong with it, or nothing when it was used. */
function AddressBar({ editor, label, placeholder, button, start = '', option, onApply, onClose, children }) {
  const [value, setValue] = useState(start);
  const [error, setError] = useState('');
  const apply = () => {
    const problem = onApply(value);
    if (problem) setError(problem);
    else onClose();
  };
  const onKeyDown = (e) => {
    if (e.key === 'Enter') { e.preventDefault(); apply(); }
    if (e.key === 'Escape') { onClose(); editor.commands.focus(); }
  };
  return (
    <div className="border-t border-slate-200 bg-indigo-50/60 px-3 py-2">
      <div className="flex flex-wrap items-center gap-2">
        <input autoFocus aria-label={label} aria-invalid={Boolean(error)} value={value} onChange={(e) => { setValue(e.target.value); setError(''); }} onKeyDown={onKeyDown} placeholder={placeholder} className={barInput} />
        {option}
        <button type="button" onClick={apply} className={barButton}>{button}</button>
        {children}
        <button type="button" onClick={() => { onClose(); editor.commands.focus(); }} className={barButton}>Cancel</button>
      </div>
      {error && <p role="alert" className="mt-1.5 text-meta text-red-700">{error}</p>}
    </div>
  );
}

function LinkBar({ editor, onClose }) {
  const had = editor.isActive('link');
  const [nofollow, setNofollow] = useState(/\bnofollow\b/.test(editor.getAttributes('link').rel));
  const apply = (value) => {
    const href = linkAddress(value);
    if (!href) return 'Enter a web address, for example https://hirescop.com or /pricing';
    const attrs = { href, rel: nofollow ? 'nofollow' : null };
    const chain = editor.chain().focus();
    if (had) chain.extendMarkRange('link').setLink(attrs).run();
    else if (editor.state.selection.empty) chain.insertContent({ type: 'text', text: value.trim(), marks: [{ type: 'link', attrs }] }).run();
    else chain.setLink(attrs).run();
    return '';
  };
  return (
    <AddressBar editor={editor} label="Link address" placeholder="Paste a link, or a page like /pricing" button="Apply" start={editor.getAttributes('link').href} onApply={apply} onClose={onClose}
      option={<label title="Tells Google not to count this link as a recommendation" className="flex h-9 cursor-pointer items-center gap-2 px-1 text-ui font-semibold text-slate-700"><input type="checkbox" checked={nofollow} onChange={(e) => setNofollow(e.target.checked)} className="h-4 w-4 accent-indigo-600" />No follow</label>}>
      {had && <button type="button" onClick={() => { editor.chain().focus().extendMarkRange('link').unsetLink().run(); onClose(); }} className={barButton}>Remove link</button>}
    </AddressBar>
  );
}

function VideoBar({ editor, onAdd, onClose }) {
  const apply = (value) => {
    const video = videoFrom(value);
    if (!video) return 'This is not a video link the blog can show. Open the video on YouTube or Vimeo, press Share and copy the link.';
    onAdd(video);
    return '';
  };
  return <AddressBar editor={editor} label="Video link" placeholder="Paste a YouTube or Vimeo link" button="Add" onApply={apply} onClose={onClose} />;
}

/** The selected picture or video: a line to describe it (its `attr`), and a button to remove it. */
function MediaBar({ editor, kind, label, attr, text }) {
  // An attribute step, not a new picture, so the picture stays selected while its description is typed.
  const setText = (value) => editor.view.dispatch(editor.state.tr.setNodeAttribute(editor.state.selection.from, attr, value));
  return (
    <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 bg-indigo-50/60 px-3 py-2">
      <label htmlFor={`blog-${kind}-${attr}`} className="text-meta font-semibold text-slate-700">{label}</label>
      <input id={`blog-${kind}-${attr}`} value={text} maxLength={300} onChange={(e) => setText(e.target.value)} placeholder="For Google and for people who cannot see it" className={barInput} />
      <button type="button" onClick={() => editor.chain().focus().deleteSelection().run()} className={`${barButton} inline-flex items-center gap-1.5 !text-red-700 hover:!bg-red-100`}><Trash2 className="h-4 w-4" aria-hidden="true" />Remove {kind}</button>
    </div>
  );
}

const HEADING_ICONS = { 2: Heading2, 3: Heading3, 4: Heading4, 5: Heading5 };
const ALIGN_TOOLS = [[null, AlignLeft, 'Align left'], ['center', AlignCenter, 'Align center'], ['right', AlignRight, 'Align right'], ['justify', AlignJustify, 'Justify']];
const LOOK_NAMES = { dots: 'Bullet points', ticks: 'Ticks', pros: 'Pros', cons: 'Cons', cards: 'Cards', rows: 'Boxed rows' };

function ListBar({ look, onPick }) {
  return (
    <div role="group" aria-label="List design" className="flex flex-wrap items-center gap-1 border-t border-slate-200 bg-indigo-50/60 px-3 py-1.5">
      <span className="mr-1 text-meta font-semibold text-slate-700">List design</span>
      {LIST_LOOKS.map((name) => (
        <button key={name} type="button" aria-pressed={look === name} onMouseDown={(e) => e.preventDefault()} onClick={() => onPick(name)}
          className={`h-8 rounded-lg px-2.5 text-ui font-semibold ${look === name ? 'bg-indigo-700 text-white' : 'text-indigo-700 hover:bg-indigo-100'}`}>{LOOK_NAMES[name]}</button>
      ))}
    </div>
  );
}

const TABLE_ACTIONS = [['Add row', 'addRowAfter'], ['Add column', 'addColumnAfter'], ['Delete row', 'deleteRow'], ['Delete column', 'deleteColumn'], ['Delete table', 'deleteTable']];

function TableBar({ run }) {
  return (
    <div role="group" aria-label="Table" className="flex flex-wrap items-center gap-1 border-t border-slate-200 bg-indigo-50/60 px-3 py-1.5">
      <span className="mr-1 text-meta font-semibold text-slate-700">Table</span>
      {TABLE_ACTIONS.map(([label, command]) => (
        <button key={command} type="button" onMouseDown={(e) => e.preventDefault()} onClick={run(command)}
          className={`h-8 rounded-lg px-2.5 text-ui font-semibold ${command.startsWith('delete') ? 'text-red-700 hover:bg-red-100' : 'text-indigo-700 hover:bg-indigo-100'}`}>{label}</button>
      ))}
    </div>
  );
}

/** Where the cursor is, for the design buttons: `box` of a paragraph (null: not in one), `list` look of a bullet list, `align` of a text (undefined: not in one). */
function designAt(state) {
  const { $from } = state.selection;
  const look = designKey.getState(state)?.blocks[$from.index(0)]?.look;
  const block = $from.depth ? $from.node(1).type.name : '';
  return { box: block === 'paragraph' ? (BOXES.includes(look) ? look : 'none') : null, list: block === 'bulletList' ? look : null, align: $from.parent.isTextblock ? $from.parent.attrs.align : undefined };
}

const DOUBLE_CLICK = 400; // ms

/** True from pressing the mouse in the text until the click, double click or drag is over. A press anywhere else ends it at once. */
function useClickingIn(ref) {
  const [clicking, setClicking] = useState(false);
  useEffect(() => {
    let timer;
    const down = (e) => { clearTimeout(timer); setClicking(ref.current.contains(e.target)); };
    const up = () => { clearTimeout(timer); timer = setTimeout(() => setClicking(false), DOUBLE_CLICK); };
    window.addEventListener('mousedown', down, true);
    window.addEventListener('mouseup', up, true);
    return () => { clearTimeout(timer); window.removeEventListener('mousedown', down, true); window.removeEventListener('mouseup', up, true); };
  }, [ref]);
  return clicking;
}

/** `content` is read once: give the component a new `key` to load another post. onChange gets the block tree after every edit. */
export default function BlogEditor({ content, onChange, onUploading }) {
  const [panel, setPanel] = useState(''); // '' | 'link' | 'video-link'
  const [uploads, setUploads] = useState(0);
  const [notice, setNotice] = useState('');
  const fileRef = useRef(null);
  const barRef = useRef(null);
  const textRef = useRef(null);
  const handlers = useRef({});

  const editor = useEditor({
    extensions: EXTENSIONS,
    content,
    onUpdate: ({ editor: e }) => handlers.current.onChange(e.getJSON()),
    editorProps: {
      attributes: { class: 'blog-prose', role: 'textbox', 'aria-multiline': 'true', 'aria-label': 'Post text' },
      transformPastedHTML: (html) => tidyPasted(html, () => setNotice('Images inside pasted text are not copied. Add them with the image button.')),
      handlePaste: (_view, event) => {
        const pictures = picturesIn(event.clipboardData);
        const html = event.clipboardData?.getData('text/html') || '';
        // Word also puts a picture of the copied text on the clipboard: when there are words, the words are what was meant.
        if (!pictures.length || new DOMParser().parseFromString(html, 'text/html').body.textContent.trim()) return false;
        handlers.current.addPictures(pictures);
        return true;
      },
      handleDrop: (view, event, _slice, moved) => {
        const pictures = picturesIn(event.dataTransfer);
        if (moved || !pictures.length) return false;
        event.preventDefault();
        const at = view.posAtCoords({ left: event.clientX, top: event.clientY });
        if (at) handlers.current.moveTo(at.pos);
        handlers.current.addPictures(pictures);
        return true;
      },
    },
  });

  // Below the paragraph the cursor is in, or in its place when it is empty. It is selected, so that it can be described at once.
  const insertBlock = (block) => {
    const { $from, $to, to } = editor.state.selection;
    const inEmptyLine = $from.depth === 1 && $from.parent.type.name === 'paragraph' && !$from.parent.content.size;
    const at = inEmptyLine ? $from.before(1) : $to.depth ? $to.after(1) : to;
    editor.chain().insertContentAt(inEmptyLine ? { from: at, to: $from.after(1) } : at, block)
      .command(({ tr }) => { tr.setSelection(NodeSelection.create(tr.doc, at)).scrollIntoView(); return true; }).run();
  };
  const addPictures = async (files) => {
    setNotice('');
    setUploads((n) => n + files.length);
    for (const file of files) {
      try {
        const { id, width, height } = await uploadBlogImage(file);
        if (editor.isDestroyed) return;
        insertBlock({ type: 'image', attrs: { imageId: id, alt: '', width, height } });
      } catch (e) {
        setNotice(e?.message || 'The image could not be uploaded. Please try again.');
      } finally {
        setUploads((n) => n - 1);
      }
    }
  };
  useEffect(() => { handlers.current = { onChange, addPictures, moveTo: (pos) => editor.commands.setTextSelection(pos) }; });
  useEffect(() => { onUploading?.(uploads > 0); }, [uploads, onUploading]);

  // A click in a list or a table opens one more line of buttons. The text is scrolled by the height of that line, so that it does not
  // move away under the mouse. (The browser's own correction for this is off, see .blog-editor-text: it would be done twice.)
  // Only a line that the new buttons would cover, the one with the cursor, comes down below them.
  useEffect(() => {
    let height = barRef.current.offsetHeight;
    const observer = new ResizeObserver(() => {
      const now = barRef.current?.offsetHeight ?? height;
      if (now === height) return;
      const area = textRef.current;
      area.scrollTop += now - height;
      if (now > height && !editor.isDestroyed) {
        const covered = area.getBoundingClientRect().top - editor.view.coordsAtPos(editor.state.selection.head).top;
        if (covered > 0 && covered <= now - height) area.scrollTop -= covered + 6;
      }
      height = now;
    });
    observer.observe(barRef.current);
    return () => observer.disconnect();
  }, [editor]);

  // The link bar belongs to the words it was opened for: it goes away when the cursor moves to other ones.
  useEffect(() => {
    if (panel !== 'link') return undefined;
    const close = () => setPanel('');
    editor.on('selectionUpdate', close);
    return () => editor.off('selectionUpdate', close);
  }, [editor, panel]);

  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      ...designAt(e.state), table: e.isActive('table'),
      level: e.isActive('heading') ? e.getAttributes('heading').level : null, text: e.isActive('paragraph') && !e.isActive('listItem') && !e.isActive('blockquote'),
      bold: e.isActive('bold'), italic: e.isActive('italic'), underline: e.isActive('underline'), strike: e.isActive('strike'), link: e.isActive('link'),
      ul: e.isActive('bulletList'), ol: e.isActive('orderedList'), quote: e.isActive('blockquote'),
      image: e.isActive('image') ? e.getAttributes('image').alt || '' : null, video: e.isActive('video') ? e.getAttributes('video').title || '' : null, undo: e.can().undo(), redo: e.can().redo(),
    }),
  });
  // The extra line of buttons opens and closes after the click: if the text moved during a double click, the second click would hit another word.
  const clicking = useClickingIn(textRef);
  const wanted = panel || (s.image !== null ? 'image' : s.video !== null ? 'video' : '');
  const next = { bar: wanted, list: wanted ? null : s.list, table: !wanted && s.table };
  const [line, setLine] = useState(next);
  if (!clicking && (line.bar !== next.bar || line.list !== next.list || line.table !== next.table)) setLine(next);
  const run = (command, ...args) => () => editor.chain().focus()[command](...args).run();
  const choose = (name, value) => editor.chain().focus().command(({ tr }) => { tr.setNodeAttribute(tr.selection.$from.before(1), name, value); return true; }).run();
  const toggleBox = (box) => () => choose('box', s.box === box ? 'none' : box);

  return (
    // Never higher than the screen: a long post scrolls inside the box, below the buttons.
    <div className="flex max-h-[max(420px,calc(100dvh-88px))] flex-col rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(18,18,28,0.04)] focus-within:border-indigo-300">
      <div ref={barRef} className="sticky top-[60px] z-20 shrink-0 rounded-t-2xl border-b border-slate-200 bg-white">
        <div role="toolbar" aria-label="Text formatting" className="flex flex-wrap items-center gap-0.5 px-2 py-1.5">
          <Tool icon={Pilcrow} label="Normal text" active={s.text} onClick={run('setParagraph')} />
          {LEVELS.map((level) => <Tool key={level} icon={HEADING_ICONS[level]} label={`Heading ${level}`} active={s.level === level} onClick={run('toggleHeading', { level })} />)}
          <Divider />
          <Tool icon={Bold} label="Bold" active={s.bold} onClick={run('toggleBold')} />
          <Tool icon={Italic} label="Italic" active={s.italic} onClick={run('toggleItalic')} />
          <Tool icon={Underline} label="Underline" active={s.underline} onClick={run('toggleUnderline')} />
          <Tool icon={Strikethrough} label="Strikethrough" active={s.strike} onClick={run('toggleStrike')} />
          <Tool icon={Link2} label="Link" active={s.link || panel === 'link'} onClick={() => setPanel((v) => (v === 'link' ? '' : 'link'))} />
          <Divider />
          {ALIGN_TOOLS.map(([value, icon, label]) => (
            <Tool key={label} icon={icon} label={label} active={s.align === value} disabled={s.align === undefined}
              onClick={() => editor.chain().focus().updateAttributes('paragraph', { align: value }).updateAttributes('heading', { align: value }).run()} />
          ))}
          <Divider />
          <Tool icon={List} label="Bullet list" active={s.ul} onClick={run('toggleBulletList')} />
          <Tool icon={ListOrdered} label="Numbered list" active={s.ol} onClick={run('toggleOrderedList')} />
          <Tool icon={Quote} label="Quote" active={s.quote} onClick={run('toggleBlockquote')} />
          <Tool icon={Lightbulb} label="Highlight box" active={s.box === 'info'} disabled={!s.box} onClick={toggleBox('info')} />
          <Tool icon={TriangleAlert} label="Warning box" active={s.box === 'warn'} disabled={!s.box} onClick={toggleBox('warn')} />
          <Tool icon={Table} label="Table" active={s.table} disabled={s.table} onClick={run('insertTable', { rows: 3, cols: 3, withHeaderRow: true })} />
          <Tool icon={Minus} label="Dividing line" onClick={run('setHorizontalRule')} />
          <Divider />
          <button type="button" onClick={() => fileRef.current.click()} className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-ui font-semibold text-indigo-700 hover:bg-indigo-50">
            {uploads > 0 ? <Loader2 className="h-[18px] w-[18px] animate-spin" aria-hidden="true" /> : <ImagePlus className="h-[18px] w-[18px]" aria-hidden="true" />}
            {uploads > 0 ? 'Uploading...' : 'Add image'}
          </button>
          <button type="button" onClick={() => setPanel((v) => (v === 'video-link' ? '' : 'video-link'))} aria-expanded={panel === 'video-link'} className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-ui font-semibold text-indigo-700 hover:bg-indigo-50">
            <Video className="h-[18px] w-[18px]" aria-hidden="true" />Add video
          </button>
          <span className="flex-1" />
          <Tool icon={Undo2} label="Undo" disabled={!s.undo} onClick={run('undo')} />
          <Tool icon={Redo2} label="Redo" disabled={!s.redo} onClick={run('redo')} />
          <input ref={fileRef} type="file" accept={IMAGE_TYPES.join(',')} multiple hidden aria-label="Choose images" onChange={(e) => { const files = [...e.target.files]; e.target.value = ''; if (files.length) addPictures(files); }} />
        </div>
        {line.bar === 'link' && <LinkBar editor={editor} onClose={() => setPanel('')} />}
        {line.bar === 'video-link' && <VideoBar editor={editor} onAdd={(video) => insertBlock({ type: 'video', attrs: { ...video, title: '' } })} onClose={() => setPanel('')} />}
        {line.bar === 'image' && <MediaBar editor={editor} kind="image" label="ALT tag" attr="alt" text={s.image ?? ''} />}
        {line.bar === 'video' && <MediaBar editor={editor} kind="video" label="What the video shows" attr="title" text={s.video ?? ''} />}
        {line.list && <ListBar look={line.list} onPick={(name) => choose('look', name)} />}
        {line.table && <TableBar run={run} />}
        {notice && (
          <p role="alert" className="flex items-center gap-3 border-t border-amber-200 bg-amber-50 px-4 py-2 text-ui text-slate-800">
            <span className="flex-1">{notice}</span>
            <button type="button" onClick={() => setNotice('')} className="font-semibold text-indigo-700">OK</button>
          </p>
        )}
      </div>
      <div ref={textRef} className="blog-editor-text min-h-0 overflow-y-auto rounded-b-2xl"><EditorContent editor={editor} /></div>
    </div>
  );
}
