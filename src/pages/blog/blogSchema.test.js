import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ABOUT_SITE, postSchemas } from './blogSchema.js';
import { pageHtml, postHtml } from '../../../scripts/route-heads.mjs';

const index = fs.readFileSync(new URL('../../../index.html', import.meta.url), 'utf8');
const blocks = (html) => [...html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));

test('Organization and WebSite say the same as index.html', () => {
  const [{ '@context': context, '@graph': graph }] = blocks(index);
  assert.deepEqual(ABOUT_SITE, graph.filter((part) => part['@type'] !== 'SoftwareApplication').map((part) => ({ '@context': context, ...part })));
});

test('the source of the blog pages holds their schema in <head>, without SoftwareApplication', () => {
  const inHead = (html) => blocks(html.slice(0, html.indexOf('</head>')));
  const types = (route) => inHead(pageHtml(index, route)).map((b) => b['@type']);
  assert.deepEqual(types('/blog'), ['Organization', 'WebSite', 'BreadcrumbList']);
  const schema = postSchemas({ heading: 'A post', description: 'Words', slug: 'a-post' }, [], new Date());
  assert.deepEqual(inHead(postHtml(index, { slug: 'a-post', meta_title: 'A post', description: 'Words', schema })), [...ABOUT_SITE, ...schema]);
  assert.deepEqual(schema.map((b) => b['@type']), ['BlogPosting', 'BreadcrumbList']);
  assert.deepEqual(types('/pricing'), []); // as before
});
