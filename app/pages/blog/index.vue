<script setup lang="ts">
import { blogPosts } from '~/data/blogPosts'

const siteUrl = useRuntimeConfig().public.siteUrl

useSeoMeta({
  title: 'Blog — Sh1r00',
  description: 'Notes on web performance, SEO and shipping small sites that actually work — measured, not asserted.',
  ogTitle: 'Blog — Sh1r00',
  ogDescription: 'Notes on web performance, SEO and shipping small sites that actually work.',
  ogUrl: `${siteUrl}/blog`,
})

useHead({
  link: [{ rel: 'canonical', href: `${siteUrl}/blog` }],
})

// Newest first. Dates are literal strings so the order cannot drift with the build clock.
const posts = [...blogPosts].sort((a, b) => b.date.localeCompare(a.date))
</script>

<template>
  <div class="blog">
    <header class="blog-hero">
      <nav class="crumbs" aria-label="Breadcrumb">
        <ol>
          <li><NuxtLink to="/">Home</NuxtLink></li>
          <li aria-hidden="true">/</li>
          <li><span aria-current="page">Blog</span></li>
        </ol>
      </nav>
      <p class="blog-kicker">BLOG</p>
      <h1 class="blog-title">Notes worth stealing</h1>
      <p class="blog-subtitle">
        Short, specific pieces on making websites fast, findable and honest. Every number comes from
        a site I measured myself — most of them mine, which is why the mistakes are in here too.
      </p>
    </header>

    <div class="blog-grid">
      <NuxtLink v-for="post in posts" :key="post.slug" :to="`/blog/${post.slug}`" class="blog-card">
        <div class="blog-card-meta">
          <time :datetime="post.date">{{ post.date }}</time>
          <span>{{ post.readingMinutes }} min read</span>
        </div>
        <h2>{{ post.title }}</h2>
        <p>{{ post.description }}</p>
        <span class="blog-card-link">Read it ↗</span>
      </NuxtLink>
    </div>
  </div>
</template>

<style scoped>
.blog { max-width: 62rem; margin: 0 auto; padding: 7rem 1.25rem 5rem; }
.blog-hero { margin-bottom: 3rem; }
.crumbs ol { display: flex; flex-wrap: wrap; gap: 0.45rem; list-style: none; padding: 0; margin: 0 0 1.5rem; font-size: 0.8rem; color: var(--md-sys-color-on-surface-variant); }
.crumbs a { color: var(--md-sys-color-primary); text-decoration: none; }
.crumbs a:hover { text-decoration: underline; }
.blog-kicker { font-size: 0.72rem; letter-spacing: 0.14em; color: var(--md-sys-color-primary); margin: 0 0 0.75rem; }
.blog-title { font-family: Georgia, "Times New Roman", serif; font-size: clamp(2.2rem, 5vw, 3.4rem); line-height: 1.05; letter-spacing: -0.03em; color: var(--md-sys-color-on-surface); margin: 0 0 1rem; }
.blog-subtitle { color: var(--md-sys-color-on-surface); line-height: 1.7; max-width: 60ch; margin: 0; }
.blog-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 20rem), 1fr)); gap: 1.1rem; }
.blog-card {
  display: flex; flex-direction: column; gap: 0.6rem; padding: 1.35rem 1.25rem;
  border: 1px solid var(--md-sys-color-outline-variant); border-radius: 1.1rem;
  background: var(--md-sys-color-surface-container-low); text-decoration: none;
  transition: border-color 0.2s ease, transform 0.2s ease;
}
.blog-card:hover { border-color: var(--md-sys-color-primary); transform: translateY(-2px); }
.blog-card-meta { display: flex; gap: 0.75rem; font-size: 0.72rem; color: var(--md-sys-color-on-surface-variant); }
.blog-card h2 { font-size: 1.12rem; line-height: 1.3; color: var(--md-sys-color-on-surface); margin: 0; }
.blog-card p { font-size: 0.9rem; line-height: 1.6; color: var(--md-sys-color-on-surface-variant); margin: 0; }
.blog-card-link { margin-top: auto; font-size: 0.82rem; font-weight: 650; color: var(--md-sys-color-primary); }
</style>
