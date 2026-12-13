<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { spells, normalizeName, type CatalogSpell } from '../domain/runes/catalog'

import { classifySpell } from '../domain/runes/applications'
import { ELEMENT_LABEL } from '../domain/runes/config'
import { catalogRecipes } from '../domain/runes/discoveries'
import { geometries, rings } from '../domain/runes/formula'
const props = defineProps<{ ready: boolean; busy: boolean; found: string[] }>()
const emit = defineEmits<{ preview: [CatalogSpell] }>()
const category = ref('')
const range = ref('')
const application = ref('')
const byId = new Map(spells.map(spell => [spell.id, spell]))
const profiles = new Map(catalogRecipes.map(recipe => [
  recipe.id, classifySpell(byId.get(recipe.id)!, recipe.geometry),
]))
const applications = [...new Set([...profiles.values()].flatMap(profile => profile.applications))].sort()
const query = ref('')
const categories = [...new Set(spells.map(spell => spell.category))]
const choices = computed(() => {
  const term = normalizeName(query.value.trim())
  return spells.filter(spell => props.found.includes(spell.id) && (!category.value || category.value === spell.category)
    && (!range.value || profiles.get(spell.id)?.ranges.some(item => item === range.value))
    && (!application.value || profiles.get(spell.id)?.applications.includes(application.value))
    && normalizeName([spell.name, spell.id, spell.family, spell.composition].join(' ')).includes(term))
})
const id = ref(choices.value[0]?.id)
const selected = computed(() => choices.value.find(spell => spell.id === id.value))
const profile = computed(() => selected.value && profiles.get(selected.value.id))
const recipe = computed(() => catalogRecipes.find(r => r.id === selected.value?.id))
watch(choices, list => { if (!list.some(spell => spell.id === id.value)) id.value = list[0]?.id })
</script>

<template>
  <section class="catalog">
    <h2>Poderes descobertos</h2>
    <small v-if="!found.length">Conjure uma fórmula inédita no editor para registrar o primeiro poder.</small>
    <div class="filters">
      <label>Categoria<select v-model="category"><option value="">Todas</option><option v-for="item in categories" :key="item">{{ item }}</option></select></label>
      <label>Busca<input type="search" v-model="query" placeholder="Nome, família ou ID"></label>
      <label>Alcance<select v-model="range"><option value="">Todos</option><option v-for="item in ['Curto', 'Médio', 'Longo']" :key="item">{{ item }}</option></select></label>
      <label>Aplicação<select v-model="application"><option value="">Todas</option><option v-for="item in applications" :key="item">{{ item }}</option></select></label>
    </div>
    <label>Poder · {{ choices.length }} de {{ found.length }}
      <select v-model="id" :disabled="!choices.length">
        <option v-if="!choices.length" :value="undefined">Nenhum poder encontrado</option>
        <option v-for="spell in choices" :value="spell.id" :key="spell.id">{{ spell.name }} · {{ spell.family }} · {{ spell.id }}</option>
      </select>
    </label>
    <small v-if="selected">{{ selected.composition }}</small>
    <small v-if="profile">{{ profile.ranges.length ? 'Alcance de ataque · ' + profile.ranges.join(' / ') : 'Sem ataque direto' }} · {{ profile.applications.join(' · ') }}</small>
    <small v-if="recipe">{{ recipe.elements.map(e=>ELEMENT_LABEL[e]).join(' + ') }} · {{ geometries[recipe.geometry][0] }} · {{ recipe.rings.map(r => rings[r]).join(' → ') || 'Sem anéis' }}</small>
    <button class="primary" :disabled="busy || !ready || !selected" @click="selected && emit('preview', selected)">Conjurar no treino · sem MP</button>
  </section>
</template>
<style scoped>
.catalog { margin-top: 1.4rem; display: grid; gap: .55rem; }
.catalog h2 { font-size: 1.45rem; margin: 0; }
.filters { display: grid; grid-template-columns: 2fr 3fr; gap: .6rem; }
.catalog label, .catalog select, .catalog input { min-width: 0; width: 100%; }
.catalog small { color: var(--gold); }
.catalog button { justify-self: start; }
</style>
