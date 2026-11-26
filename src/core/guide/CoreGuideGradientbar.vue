<script setup>
defineOptions({ inheritAttrs: false })
import { computed } from 'vue'
import { obj_merge } from '#src/js/utils.js'
import ElementTile from '../../elements/ElementTile.vue'
import ElementText from '#src/elements/ElementText.vue'
import ElementMarkdown from '#src/elements/ElementMarkdown.vue'

const { sources, theme, bins, ...props } = defineProps({
    sources: { type: Array, default: () => [] },
    theme: { type: Object, default: () => ({}) },
    bins: { type: Number, default: 30 },
    breaks: [Array, Function],
    labels: [Array, Function],
    titles: [Array, Function],
})

const scales = computed(() => sources.map(source => source.scale))

const appearance = computed(() => obj_merge(
    ...sources.flatMap(source => Object.values(source.appearance ?? {}))
))

const limits = computed(() => {
    let max = scales.value
        .map(s => s.limits?.max)
        .filter(v => v != null)
        .reduce((a, b) => Math.min(a, b), Infinity)
    let min = scales.value
        .map(s => s.limits?.min)
        .filter(v => v != null)
        .reduce((a, b) => Math.max(a, b), -Infinity)
    return { min, max }
})

const guide_breaks = computed(() => {
    let { breaks, labels, titles } = props
    if (typeof breaks === 'function') {
        breaks = breaks({ ...limits.value, scales: scales.value, sources, })
    }
    if (!Array.isArray(breaks)) breaks = []

    if (typeof labels === 'function') labels = breaks.map(labels)
    if (!Array.isArray(labels)) {
        labels = []
    } else if (labels.length !== breaks.length) {
        console.warn('[vvplot] Length of labels must be the same as breaks.')
        labels = []
    }

    if (typeof titles === 'function') titles = breaks.map(titles)
    if (!Array.isArray(titles)) {
        titles = []
    } else if (titles.length !== breaks.length) {
        console.warn('[vvplot] Length of titles must be the same as breaks.')
        titles = []
    }

    let { min, max } = limits.value
    return breaks.map((value, i) => {
        let label = labels[i] ?? String(value)
        let title = titles[i] ?? label
        return {
            position: (value - min) / (max - min),
            label,
            title,
        }
    })
})

const gradient_values = computed(() => {
    let { min, max } = limits.value
    let step = (max - min) / (bins - 1)
    let cuts = Array.from({ length: bins }, (_, i) => min + i * step)
    let scaled = scales.value.map(s => s(cuts))
    return cuts.map((v, i) => Object.fromEntries(
        scales.value.map((s, j) => [
            { 'color': 'fill' }[s.aesthetics] ?? s.aesthetics,
            scaled[j][i],
        ])
    ))
})
const padding = 5
const w = computed(() => theme.key_size + padding * 2)
const h = computed(() => theme.bin_size)
const text_bind = computed(() => {
    return {
        'font-size': theme.label_size || 0,
        color: theme.label_color,
        'anchor-x': 0
    }
})
</script>
<template>
    <ElementTile v-for="v, i in gradient_values" :width="theme.key_size" :height="h * 1.05" :x="w / 2"
        :y="10 + (bins - i - 0.5) * h" :alpha="appearance.alpha" v-bind="v" />
    <g v-for="{ position, label, title }, i in guide_breaks">
        <line :x1="w - padding" :x2="w - padding + 3" :y1="10 + (1 - position) * h * bins"
            :y2="10 + (1 - position) * h * bins" stroke="black" />
        <ElementMarkdown :x="w" :y="10 + (1 - position) * h * bins" v-bind="text_bind" :text="label" :title="title"
            v-if="theme.label_type == 'markdown'" />
        <ElementText :x="w" :y="10 + (1 - position) * h * bins" v-bind="text_bind" :text="label" :title="title"
            v-else />
    </g>
</template>
