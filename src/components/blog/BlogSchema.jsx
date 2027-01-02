import useWithoutHeadTags from '../../hooks/useWithoutHeadTags';
import { ABOUT_SITE } from '../../pages/blog/blogSchema';
import HeadJsonLd from '../seo/HeadJsonLd';

/** The structured data of a blog page: the site's own block from index.html makes room for the ones a blog page needs. */
export default function BlogSchema({ schemas }) {
  useWithoutHeadTags('script[type="application/ld+json"]:not([data-page-ld])');
  return [...ABOUT_SITE, ...schemas].map((schema) => <HeadJsonLd key={schema['@type']} schema={schema} />);
}
