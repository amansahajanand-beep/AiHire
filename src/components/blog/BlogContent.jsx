import { createContext, Fragment, useContext } from 'react';
import { Link } from 'react-router-dom';
import { blogImageUrl } from '../../api/blog';
import { blockClass, dress, outline, videoSrc } from '../../utils/blogContent';

/* Draws a post's blocks as normal page elements (styled by .blog-prose in index.css, which the editor uses too). A block type that is
   not listed here is skipped; no HTML from a post is ever put on the page. */

/* `rel` is "nofollow" when that was chosen for the link, and otherwise empty. (Browsers keep a page opened with target="_blank" away from
   this one by themselves.) */
function PostLink({ href, rel, children }) {
  if (href.startsWith('/')) return <Link to={href} rel={rel}>{children}</Link>;
  return <a href={href} rel={rel} target={/^https?:/i.test(href) ? '_blank' : undefined}>{children}</a>;
}

const MARKS = {
  bold: (c) => <strong>{c}</strong>,
  italic: (c) => <em>{c}</em>,
  underline: (c) => <u>{c}</u>,
  strike: (c) => <s>{c}</s>,
  link: (c, attrs) => <PostLink href={attrs.href} rel={attrs.rel}>{c}</PostLink>,
};

const Names = createContext({}); // the pictures' names, { id: name }

function PostImage({ image: { imageId, alt, width, height } }) {
  const names = useContext(Names);
  return <img src={blogImageUrl(imageId, names[imageId])} alt={alt || ''} width={width || undefined} height={height || undefined} loading="lazy" decoding="async" />;
}

const children = (node) => (node.content || []).map((child, i) => <Block key={i} node={child} />);

function Row({ node, head }) {
  return (
    <tr>
      {(node.content || []).map((cell, i) => {
        const Cell = cell.type === 'tableHeader' ? 'th' : 'td';
        return <Cell key={i} scope={Cell === 'th' ? (head ? 'col' : 'row') : undefined} colSpan={cell.attrs?.colspan} rowSpan={cell.attrs?.rowspan}>{children(cell)}</Cell>;
      })}
    </tr>
  );
}

function PostTable({ node }) {
  const rows = node.content || [];
  const head = rows[0]?.content?.every((cell) => cell.type === 'tableHeader') ? rows[0] : null;
  return (
    <div className="tableWrapper">
      <table className="lp-table">
        {head && <thead><Row node={head} head /></thead>}
        <tbody>{rows.slice(head ? 1 : 0).map((row, i) => <Row key={i} node={row} />)}</tbody>
      </table>
    </div>
  );
}

function PostVideo({ video }) {
  const { provider, title, portrait } = video;
  const className = `blog-video${portrait ? ' blog-video-tall' : ''}`;
  if (provider === 'file') return <video className={className} src={videoSrc(video)} aria-label={title || undefined} controls playsInline preload="metadata" />;
  // YouTube refuses to play (error 153) when it is not told which site the player is on.
  return <iframe className={className} src={videoSrc(video)} title={title || 'Video'} loading="lazy" allow="fullscreen; picture-in-picture; encrypted-media" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />;
}

function Block({ node, id, design }) {
  const className = blockClass(design);
  switch (node.type) {
    case 'text':
      return (node.marks || []).reduce((text, mark) => MARKS[mark.type]?.(text, mark.attrs) ?? text, <Fragment>{node.text}</Fragment>);
    case 'hardBreak': return <br />;
    case 'horizontalRule': return <hr />;
    case 'paragraph': return node.content?.length ? <p className={className} data-align={node.attrs?.align}>{children(node)}</p> : null;
    case 'heading': {
      const Tag = `h${node.attrs.level}`;
      return node.content?.length ? <Tag id={id} className={className} data-align={node.attrs.align}>{children(node)}</Tag> : null;
    }
    case 'bulletList': return <ul className={className}>{children(node)}</ul>;
    case 'orderedList': return <ol start={node.attrs?.start || 1} className={className}>{children(node)}</ol>;
    case 'listItem': return <li>{children(node)}</li>;
    case 'blockquote': return <blockquote>{children(node)}</blockquote>;
    case 'table': return <PostTable node={node} />;
    case 'video': return <PostVideo video={node.attrs} />;
    case 'image': return <PostImage image={node.attrs} />;
    default: return null;
  }
}

/** The post, or only its blocks `from` up to (not including) `to`, so that the page can put something in between. `names`: of its pictures, see blogImageUrl. */
export default function BlogContent({ doc, names, from = 0, to, className = '' }) {
  const ids = new Map(outline(doc).map(({ index, id }) => [index, id]));
  const designs = dress(doc);
  return (
    <Names value={names || {}}>
      <div className={`blog-prose ${className}`}>
        {(doc?.content || []).slice(from, to).map((node, i) => <Block key={from + i} node={node} id={ids.get(from + i)} design={designs[from + i]} />)}
      </div>
    </Names>
  );
}
