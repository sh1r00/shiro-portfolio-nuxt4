<script setup lang="ts">
import { blogPosts, blogPostBySlug } from '~/data/blogPosts'
import { renderMarkdown } from '~/utils/renderMarkdown'

const route = useRoute()
const post = computed(() => blogPostBySlug(String(route.params.slug)))

// A real 404, not a 200 page that says "not found".
definePageMeta({
  validate: (r) => Boolean(blogPostBySlug(String(r.params.slug))),
})

const siteUrl = useRuntimeConfig().public.siteUrl
const html = computed(() => (post.value ? renderMarkdown(post.value.body) : ''))
const related = computed(() => (post.value ? blogPosts.filter(p => p.slug !== post.value!.slug).slice(0, 3) : []))

useSeoMeta({
  title: () => `${post.value?.title ?? 'Blog'} — Sh1r00`,
  description: () => post.value?.description ?? '',
  ogTitle: () => post.value?.title ?? '',
  ogDescription: () => post.value?.description ?? '',
  ogUrl: () => `${siteUrl}/blog/${post.value?.slug ?? ''}`,
  articlePublishedTime: () => post.value?.date,
})

useHead({
  link: [{ rel: 'canonical', href: () => `${siteUrl}/blog/${post.value?.slug ?? ''}` }],
})

useHead(() => ({
  script: [{
    type: 'application/ld+json',
    innerHTML: JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'BlogPosting',
      headline: post.value?.title,
      description: post.value?.description,
      datePublished: post.value?.date,
      url: `${siteUrl}/blog/${post.value?.slug ?? ''}`,
      author: { '@type': 'Person', name: 'Sh1r00' },
    }),
  }],
}))
</script>

<template>
  <article v-if="post" class="post" lang="en">
    <nav class="crumbs" aria-label="Breadcrumb">
      <ol>
        <li><NuxtLink to="/">Home</NuxtLink></li>
        <li aria-hidden="true">/</li>
        <li><NuxtLink to="/blog">Blog</NuxtLink></li>
        <li aria-hidden="true">/</li>
        <li><span aria-current="page">{{ post.title }}</span></li>
      </ol>
    </nav>

    <header class="post-hero">
      <div class="post-meta">
        <time :datetime="post.date">{{ post.date }}</time>
        <span>{{ post.readingMinutes }} min read</span>
        <span v-for="tag in post.tags" :key="tag" class="post-tag">{{ tag }}</span>
      </div>
      <h1>{{ post.title }}</h1>
      <p class="post-subtitle">{{ post.description }}</p>
    </header>

    <div class="post-body" v-html="html" />

    <footer class="post-foot">
      <p class="post-cta">
        Found this useful? I build small, fast sites that measure well —
        <a href="mailto:joedoe98210@gmail.com?subject=Website%20enquiry">say hello</a>.
      </p>
    </footer>

    <section v-if="related.length" class="post-related">
      <h2>More notes</h2>
      <ul>
        <li v-for="item in related" :key="item.slug">
          <NuxtLink :to="`/blog/${item.slug}`">{{ item.title }}</NuxtLink>
        </li>
      </ul>
    </section>
  </article>
</template>

<style scoped>
.post { max-width: 46rem; margin: 0 auto; padding: 7rem 1.25rem 5rem; }
.crumbs ol { display: flex; flex-wrap: wrap; gap: 0.45rem; list-style: none; padding: 0; margin: 0 0 1.75rem; font-size: 0.8rem; color: var(--md-sys-color-on-surface-variant); }
.crumbs a { color: var(--md-sys-color-primary); text-decoration: none; }
.crumbs a:hover { text-decoration: underline; }
.post-hero { margin-bottom: 2rem; }
.post-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem; font-size: 0.75rem; color: var(--md-sys-color-on-surface-variant); margin-bottom: 0.9rem; }
.post-tag { border: 1px solid var(--md-sys-color-outline-variant); border-radius: 999px; padding: 0.1rem 0.55rem; }
.post-hero h1 { font-family: Georgia, "Times New Roman", serif; font-size: clamp(1.9rem, 4.5vw, 2.9rem); line-height: 1.1; letter-spacing: -0.03em; color: var(--md-sys-color-on-surface); margin: 0 0 0.9rem; }
.post-subtitle { font-size: 1.05rem; line-height: 1.65; color: var(--md-sys-color-on-surface); margin: 0; }

/* v-html content is NOT given the scope attribute, so every rule needs :deep() — otherwise the
   styles silently do not apply and paragraphs collapse together. */
.post-body :deep(p) { color: var(--md-sys-color-on-surface); line-height: 1.8; font-size: 1.02rem; margin: 0 0 1.4rem; }
.post-body :deep(h2) { font-family: Georgia, "Times New Roman", serif; font-size: 1.45rem; line-height: 1.25; color: var(--md-sys-color-on-surface); margin: 2.4rem 0 0.9rem; }
.post-body :deep(h3) { font-size: 1.15rem; color: var(--md-sys-color-on-surface); margin: 1.9rem 0 0.7rem; }
.post-body :deep(ul), .post-body :deep(ol) { color: var(--md-sys-color-on-surface); line-height: 1.75; padding-left: 1.3rem; margin: 0 0 1.4rem; display: grid; gap: 0.5rem; }
.post-body :deep(strong) { color: var(--md-sys-color-on-surface); font-weight: 700; }
.post-body :deep(a) { color: var(--md-sys-color-primary); font-weight: 600; }
.post-body :deep(pre) {
  margin: 1.5rem 0; padding: 1rem 1.15rem; border-radius: 0.7rem;
  background: var(--md-sys-color-surface-container-high); overflow-x: auto;
  font-family: ui-monospace, 'SF Mono', Consolas, monospace; font-size: 0.82rem; line-height: 1.65;
  color: var(--md-sys-color-on-surface);
}
.post-body :deep(code) { font-family: ui-monospace, 'SF Mono', Consolas, monospace; font-size: 0.88em; background: var(--md-sys-color-surface-container-high); padding: 0.1em 0.35em; border-radius: 0.3em; }
.post-body :deep(pre code) { background: transparent; padding: 0; font-size: inherit; }

.post-foot { margin: 2.5rem 0 0; padding-top: 1.5rem; border-top: 1px solid var(--md-sys-color-outline-variant); }
.post-cta { color: var(--md-sys-color-on-surface-variant); line-height: 1.7; margin: 0; }
.post-cta a { color: var(--md-sys-color-primary); font-weight: 650; }
.post-related { margin-top: 2.5rem; }
.post-related h2 { font-size: 1rem; letter-spacing: 0.08em; text-transform: uppercase; color: var(--md-sys-color-on-surface-variant); margin: 0 0 0.9rem; }
.post-related ul { list-style: none; padding: 0; margin: 0; display: grid; gap: 0.6rem; }
.post-related a { color: var(--md-sys-color-primary); font-weight: 600; text-decoration: none; }
.post-related a:hover { text-decoration: underline; }
</style>
