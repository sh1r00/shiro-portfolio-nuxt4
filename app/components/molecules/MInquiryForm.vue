<script setup lang="ts">
// Enquiry form — composes a mailto and hands it to the user's mail app.
// No backend, nothing stored, nothing to leak: the message leaves from their own client, which is
// also why it works before any payments or CRM exist.
const props = defineProps<{ email: string }>()

const { t } = useI18n()

const form = reactive({ name: '', email: '', goal: '', budget: '' })
const touched = ref(false)
const valid = computed(() => form.name.trim().length > 1 && form.goal.trim().length > 9)

const mailto = computed(() => {
  const subject = encodeURIComponent(`Project enquiry — ${form.name.trim() || 'new project'}`)
  const body = encodeURIComponent(
    [
      `Name: ${form.name.trim()}`,
      `Email: ${form.email.trim() || 'not stated'}`,
      `Budget: ${form.budget.trim() || 'not stated'}`,
      '',
      'What I need:',
      form.goal.trim(),
    ].join('\n'),
  )
  return `mailto:${props.email}?subject=${subject}&body=${body}`
})

function submit() {
  touched.value = true
  if (!valid.value) return
  window.location.href = mailto.value
}
</script>

<template>
  <form class="inquiry" novalidate @submit.prevent="submit">
    <h2 class="inquiry-title">{{ $t('agentSkills.inquiry.title') }}</h2>
    <p class="inquiry-sub">{{ $t('agentSkills.inquiry.subtitle') }}</p>

    <div class="inquiry-grid">
      <AInput v-model="form.name" :label="$t('agentSkills.inquiry.name')" :placeholder="$t('agentSkills.inquiry.namePlaceholder')" />
      <AInput v-model="form.email" type="email" :label="$t('agentSkills.inquiry.email')" placeholder="you@company.com" />
    </div>

    <label class="inquiry-label" for="inquiry-goal">{{ $t('agentSkills.inquiry.goal') }}</label>
    <textarea
      id="inquiry-goal"
      v-model="form.goal"
      class="inquiry-textarea"
      rows="4"
      :placeholder="$t('agentSkills.inquiry.goalPlaceholder')"
      :aria-invalid="touched && !valid"
    />

    <AInput v-model="form.budget" :label="$t('agentSkills.inquiry.budget')" :placeholder="$t('agentSkills.inquiry.budgetPlaceholder')" />

    <p v-if="touched && !valid" class="inquiry-error" role="alert">{{ $t('agentSkills.inquiry.invalid') }}</p>

    <div class="inquiry-actions">
      <!-- data-mailto makes the composed target inspectable: the body only exists once typed, so
           a test has to read it from the DOM rather than from the page source. -->
      <button type="submit" class="inquiry-submit" :data-mailto="mailto">{{ $t('agentSkills.inquiry.submit') }}</button>
      <span class="inquiry-hint">{{ $t('agentSkills.inquiry.hint') }}</span>
    </div>
  </form>
</template>

<style scoped>
.inquiry {
  max-width: 38rem;
  padding: 1.75rem 1.5rem;
  border: 1px solid var(--md-sys-color-outline-variant);
  border-radius: 1.25rem;
  background: var(--md-sys-color-surface-container-low);
}

.inquiry-title {
  color: var(--md-sys-color-on-surface);
  font-size: 1.25rem;
  font-weight: 700;
}

.inquiry-sub {
  margin: 0.5rem 0 1.25rem;
  color: var(--md-sys-color-on-surface-variant);
  font-size: 0.9rem;
  line-height: 1.6;
}

.inquiry-grid {
  display: grid;
  gap: 1rem;
  grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
}

.inquiry-label {
  display: block;
  margin: 1rem 0 0.35rem;
  color: var(--md-sys-color-on-surface);
  font-size: 0.85rem;
  font-weight: 650;
}

.inquiry-textarea {
  width: 100%;
  padding: 0.7rem 0.8rem;
  border: 1px solid var(--md-sys-color-outline);
  border-radius: 0.6rem;
  background: var(--md-sys-color-surface);
  color: var(--md-sys-color-on-surface);
  font: inherit;
  font-size: 0.9rem;
  line-height: 1.55;
  resize: vertical;
}

.inquiry-textarea:focus-visible {
  outline: 2px solid var(--md-sys-color-primary);
  outline-offset: 2px;
}

.inquiry-error {
  margin-top: 0.6rem;
  color: var(--md-sys-color-error);
  font-size: 0.82rem;
}

.inquiry-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.9rem;
  margin-top: 1.25rem;
}

.inquiry-submit {
  padding: 0.65rem 1.4rem;
  border: 0;
  border-radius: 999px;
  background: var(--md-sys-color-primary);
  color: var(--md-sys-color-on-primary);
  font-size: 0.9rem;
  font-weight: 700;
  cursor: pointer;
}

.inquiry-submit:hover {
  opacity: 0.9;
}

.inquiry-submit:focus-visible {
  outline: 2px solid var(--md-sys-color-primary);
  outline-offset: 2px;
}

.inquiry-hint {
  color: var(--md-sys-color-on-surface-variant);
  font-size: 0.75rem;
}
</style>
