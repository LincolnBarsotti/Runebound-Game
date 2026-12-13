<script setup lang="ts">
import { computed } from 'vue'
import { components, glyphSerial } from '../domain/runes/soul'
import { ELEMENT_COLOR } from '../domain/runes/config'
const props=defineProps<{ id:string }>()
const serial=computed(()=>glyphSerial(props.id))
const tones=computed(()=>components(props.id).map(e=>'#'+ELEMENT_COLOR[e].toString(16).padStart(6,'0')))
function point(i:number,n:number,r:number) { const a=i*Math.PI*2/n-Math.PI/2;return [48+Math.cos(a)*r,48+Math.sin(a)*r] }
const polygon=computed(()=>{const n=3+serial.value%6;return Array.from({length:n},(_,i)=>point(i,n,30).join(',')).join(' ')})
</script>
<template>
<svg viewBox="0 0 96 96" aria-hidden="true" class="glyph">
  <polygon :points="polygon" :fill="tones[0]" fill-opacity=".12" :stroke="tones[0]" stroke-width="2.5"/>
  <g v-for="(color,i) in tones" :key="color" :transform="'rotate('+i*360/tones.length+' 48 48)'">
    <path d="M48 48 L39 36 L48 19 L57 36 Z" :stroke="color" :fill="color" fill-opacity=".28"/>
  </g>
  <circle v-for="i in 9" :key="i" :cx="point(i,9,40)[0]" :cy="point(i,9,40)[1]" :r="serial & (1<<(i-1)) ? 2.8 : 1" :fill="tones[0]"/>
</svg>
</template>
<style scoped>.glyph{width:3rem;height:3rem;flex-shrink:0}</style>
