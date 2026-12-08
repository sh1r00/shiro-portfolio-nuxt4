<script setup lang="ts">
import catalogue from '~/data/agentSkills.json'

const { t } = useI18n()

const items = catalogue.items
const soon = catalogue.marketplaceUrl === '#'
const href = catalogue.marketplaceUrl
</script>

<template>
  <section id="agent-skills" class="agent-skills-section py-20 md:py-28">
    <div class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
      <div class="agent-skills-heading">
        <p class="section-eyebrow">{{ t('agentSkills.eyebrow') }}</p>
        <h2>{{ t('agentSkills.title') }}</h2>
        <p class="agent-skills-sub">{{ t('agentSkills.subtitle') }}</p>
      </div>

      <MExpandableGrid :items="items" :featured-count="1" size="lg" key-field="slug">
        <template #featured="{ item }">
          <MAgentSkillCard :item="item" :href="href" :soon="soon" :featured="true" :email="catalogue.inquiryEmail" />
        </template>
        <template #item="{ item }">
          <MAgentSkillCard :item="item" :href="href" :soon="soon" :email="catalogue.inquiryEmail" />
        </template>
      </MExpandableGrid>

      <div class="agent-skills-foot">
        <p class="agent-skills-note">{{ t('agentSkills.note') }}</p>
        <AButton to="/agent-skills" variant="outlined" size="md">{{ t('agentSkills.all') }}</AButton>
      </div>
    </div>
  </section>
</template>

<style scoped>
.agent-skills-section {
  background: var(--md-sys-color-surface-container-low);
}

.agent-skills-heading {
  max-width: 46rem;
  margin-bottom: 2.5rem;
}

.agent-skills-heading h2 {
  margin-top: 0.5rem;
  color: var(--md-sys-color-on-surface);
  font-family: Georgia, 'Times New Roman', serif;
  font-size: clamp(1.9rem, 4vw, 2.9rem);
  font-weight: 700;
  letter-spacing: -0.035em;
  line-height: 1.1;
}

.agent-skills-sub {
  margin-top: 0.9rem;
  color: var(--md-sys-color-on-surface-variant);
  font-size: 1rem;
  line-height: 1.65;
}

.agent-skills-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  margin-top: 2rem;
}

.agent-skills-note {
  max-width: 34rem;
  color: var(--md-sys-color-on-surface-variant);
  font-size: 0.8rem;
  line-height: 1.6;
}
</style>
