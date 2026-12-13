<script setup lang="ts">
import { ref } from 'vue'
import { actions, labels, keyLabel, storageKey, type Action } from './arenaControls'
const controls=defineModel<Record<Action,string>>({required:true})
const binding=ref<Action>()
const bindingMessage=ref('')
function assign(action: Action, code: string) {
  if (code === 'Escape') { binding.value = undefined; return }
  if (code === 'Tab') return
  if (actions.some(a => a !== action && controls.value[a] === code)) {
    bindingMessage.value = 'Esse comando já está em uso. Escolha outro.'
    return
  }
  controls.value[action] = code
  try { localStorage.setItem(storageKey, JSON.stringify(controls.value)) } catch { /* session only */ }
  binding.value = undefined
  bindingMessage.value = ''
}
</script>
<template><details class="panel controls-panel"><summary>Controles da arena</summary>
      <p>Para trocar um comando, clique nele e pressione uma tecla ou botão do mouse. Esc cancela.</p>
      <div class="control-grid">
        <button v-for="a in actions" :key="a" class="ghost"
          @click="e => { if (e.detail === 0) binding = a }" @blur="binding = undefined"
          @keydown="e => { if (binding === a && e.code !== 'Tab') { e.preventDefault(); assign(a, e.code) } }"
          @pointerdown.prevent="e => { (e.currentTarget as HTMLButtonElement).focus(); if (binding === a) assign(a, 'Mouse' + e.button); else { binding = a; bindingMessage = '' } }"
          @contextmenu.prevent @mouseup.prevent>{{ labels[a] }} · {{ binding === a ? 'Pressione o comando…' : keyLabel(controls[a]) }}</button>
      </div>
      <p role="status">{{ bindingMessage }}</p>
</details></template>