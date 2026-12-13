<script setup lang="ts">
import { ref, computed } from 'vue'
import { labels, orders, resources, capacity } from '../domain/world/village'
import type { World } from '../domain/world/world'
import type { Tile } from '../domain/world/terrain'

const props = defineProps<{
  world: World
  here: Tile
  remaining: number
  deliveries: ReturnType<World['deliveries']>
}>()
const emit = defineEmits<{ close: []; notice: [message: string] }>()
const tab = ref<'market' | 'house'>('market')
const data = props.world.data
const v = data.village
const message = ref('')
const routes = computed(() => props.deliveries[tab.value])
function show(text: string) {
  message.value = text
  emit('notice', text)
}
function switchTab(target: 'market' | 'house') {
  tab.value = target
  message.value = ''
}
</script>
<template>
  <aside aria-label="Atividades da vila" @keydown.esc="emit('close')">
    <header>
      <button :aria-pressed="tab === 'market'" @click="switchTab('market')">Mercado</button>
      <button :aria-pressed="tab === 'house'" @click="switchTab('house')">Família</button>
      <button aria-label="Fechar painel" @click="emit('close')">×</button>
    </header>
    <h3>{{ tab === 'market' ? 'Banca de Iara' : data.family ? 'Família ' + data.family : 'Fundar família' }}</h3>
    <p v-if="tab === 'market'">Negocie perto da banca em −1, −1.</p>
    <p v-else-if="data.family">Lar em {{ data.home }} · {{ v.shifts }} turnos de trabalho</p>
    <p v-else>
      Construa uma torre e use Conquistar território nela. Construa uma casa na mesma região. Em Exploração,
      escolha Fundar família, digite o sobrenome e clique na casa com 3 alimentos.
    </p>
    <template v-if="tab === 'market' || data.family">
      <div class="time">
        <span>Próxima entrega</span><strong>{{ remaining }} s</strong>
      </div>
      <div class="progress"><i :style="{ width: ((60 - remaining) / 60) * 100 + '%' }"></i></div>
      <div class="supply" v-for="r in resources" :key="r">
        <span>{{ labels[r] }}</span>
        <strong>{{ (tab === 'market' ? v.market : v.pantry)[r] }}</strong>
        <span v-if="!routes[r]" class="missing">Sem rota</span>
        <span v-else-if="tab === 'house' && v.job !== r">Em pausa</span>
        <span v-else-if="(tab === 'market' ? v.market : v.pantry)[r] >= capacity">Cheio</span>
        <span v-else class="positive"
          >+{{ Math.min(routes[r]!.yield, capacity - (tab === 'market' ? v.market : v.pantry)[r]) }} por
          turno</span
        >
      </div>
      <template v-if="tab === 'market'">
        <div class="legend">Você entrega → Você recebe</div>
        <button class="offer" v-for="(o, i) in orders" :key="o.give + o.take" @click="show(world.trade(here, i))">
          {{ o.cost }} {{ labels[o.give] }} <span>→</span> {{ o.quantity }} {{ labels[o.take] }}
        </button>
      </template>
      <template v-else>
        <div class="legend">Produção da família</div>
        <div class="jobs">
          <button v-for="r in resources" :key="r" :aria-pressed="v.job === r" @click="show(world.assign(r))">
            {{ labels[r] }}
          </button>
        </div>
        <button class="offer" @click="show(world.collect(here))">Retirar no lar</button>
      </template>
      <p v-if="resources.some((r) => !routes[r])">
        Confira se há horta, árvore ou minério acessível em até 9 passos. Portões fechados e incêndios bloqueiam o
        caminho.
      </p>
      <p role="status" v-if="message">{{ message }}</p>
    </template>
  </aside>
</template>
<style scoped>
aside {
  position: absolute;
  right: 14px;
  top: 68px;
  bottom: auto;
  max-height: calc(100% - 80px);
  overflow: auto;
  width: min(322px, calc(100% - 28px));
  padding: 13px;
  background: #101c1bf7;
  border: 1px solid #ffffff33;
  box-shadow: 0 10px 36px #0004;
  border-radius: 7px;
  font-size: 14px;
  color: #f5efe2;
}
header,
.jobs,
.time,
.supply {
  display: flex;
  align-items: center;
  gap: 6px;
}
button {
  background: #ffffff08;
  border: 1px solid #ffffff24;
  padding: 8px 10px;
  border-radius: 4px;
  cursor: pointer;
  color: inherit;
}
button:hover {
  border-color: var(--gold);
}
button[aria-pressed='true'] {
  background: var(--gold);
  color: #1a1b16;
}
header button:last-child,
.time strong,
.supply span:last-child {
  margin-left: auto;
}
h3 {
  font:
    500 18px 'Unbounded',
    sans-serif;
  margin: 10px 0 4px;
}
p {
  margin: 6px 0 12px;
  color: #c4c9bf;
  line-height: 1.45;
  font-size: 13px;
}
.time,
.legend {
  font-size: 12px;
  color: var(--gold);
  margin: 12px 0 7px;
}
.progress {
  height: 3px;
  background: #ffffff20;
  margin-bottom: 8px;
}
.progress i {
  display: block;
  height: 100%;
  background: var(--gold);
  transition: width 0.35s;
}
.supply {
  padding: 5px 0;
  border-bottom: 1px solid #ffffff15;
}
.supply span:first-child {
  width: 70px;
}
.supply span:last-child {
  font-size: 12px;
}
.positive {
  color: #9cd7ad;
}
.missing {
  color: #f8a785;
}
.offer {
  display: block;
  width: 100%;
  margin-top: 4px;
  padding: 6px 10px;
  text-align: left;
}
.offer span {
  color: var(--gold);
  margin: 0 8px;
}
p[role='status'] {
  color: var(--gold);
  margin: 6px 0 0;
}
</style>
