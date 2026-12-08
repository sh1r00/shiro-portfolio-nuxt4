<script setup lang="ts">
// Atom: text input. Labels are wired with for/id so the control is reachable by name, and the
// error is announced through aria-describedby rather than sitting next to an unlabelled box.
const props = withDefaults(defineProps<{
  modelValue: string
  label?: string
  placeholder?: string
  type?: 'text' | 'email' | 'tel' | 'url'
  error?: string
  required?: boolean
  id?: string
}>(), { type: 'text', required: false, error: '', label: undefined, placeholder: undefined, id: undefined })

defineEmits<{ 'update:modelValue': [value: string] }>()

const uid = useId()
const inputId = computed(() => props.id || `input-${uid}`)
const errorId = computed(() => `${inputId.value}-error`)
</script>

<template>
  <div>
    <label v-if="label" :for="inputId" class="mb-1 block text-sm font-medium text-[var(--md-sys-color-on-surface)]">
      {{ label }}
    </label>
    <input
      :id="inputId"
      :value="modelValue"
      :type="type"
      :placeholder="placeholder"
      :required="required"
      :aria-invalid="error ? 'true' : undefined"
      :aria-describedby="error ? errorId : undefined"
      class="w-full rounded-xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface)] px-4 py-2.5 text-[var(--md-sys-color-on-surface)] focus:outline-none focus:ring-2 focus:ring-[var(--md-sys-color-primary)]"
      @input="$emit('update:modelValue', ($event.target as HTMLInputElement).value)"
    >
    <p v-if="error" :id="errorId" role="alert" class="mt-1 text-sm text-[var(--md-sys-color-error)]">{{ error }}</p>
  </div>
</template>
