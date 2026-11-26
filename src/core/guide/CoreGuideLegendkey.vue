<script setup>
defineOptions({ inheritAttrs: false })
import { computed } from 'vue'
import * as glyphs from './glyph'
import { categorize, obj_merge } from '#src/js/utils.js'
import ElementText from '#src/elements/ElementText.vue'
import ElementMarkdown from '#src/elements/ElementMarkdown.vue'

const { sources, theme, ...props } = defineProps({
    sources: { type: Array, default: () => [] },
    theme: { type: Object, default: () => ({}) },
    bins: Number,
    breaks: [Array, Function],
    labels: [Array, Function],
    titles: [Array, Function],
})

const scales = computed(() => new Map(
    sources.map(({ scale, appearance }) => [scale, appearance ?? {}])
))

const appearances = computed(() => {
    let glyphs = Array.from(scales.value.values().flatMap(v => Object.keys(v)))
    let result = Object.groupBy(scales.value.values().flatMap(v => Object.values(v)), (_, i) => glyphs[i])
    for (let geom in result) result[geom] = obj_merge(...result[geom])
    return result
})

const limits = computed(() => {
    let max = Array.from(scales.value.keys())
        .map(s => s.limits?.max)
        .filter(v => v != null)
        .reduce((a, b) => Math.min(a, b), Infinity)
    let min = Array.from(scales.value.keys())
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

    let res = breaks.map(() => ({}))
    for (let [scale, glyphs] of scales.value) {
        let scaled = scale(breaks)
        for (let glyph in glyphs) {
            res.forEach(v => v[glyph] ??= {})
            for (let i = 0; i < scaled.length; i++) {
                res[i][glyph][scale.aesthetics] = scaled[i]
            }
        }
    }
    let cates = categorize(res)
    let labelTexts = breaks.map((value, i) =>
        labels[i] ?? String(value)
    )
    let titleTexts = breaks.map((value, i) =>
        titles[i] ?? labelTexts[i]
    )
    return Array.from(
        Map.groupBy(breaks.map((_, i) => i), (_, i) => cates.categories[cates[i]]),
        ([bind, indices]) => ({
            bind,
            label: indices.map(i => labelTexts[i]).join('; '),
            title: indices.map(i => titleTexts[i]).join('; '),
        })
    )
})

const padding = 5
const h = computed(() => theme.key_size + theme.key_spacing)
const w = computed(() => theme.key_size + padding * 2)
const text_bind = computed(() => {
    return {
        'font-size': theme.label_size || 0,
        color: theme.label_color,
        'anchor-x': 0
    }
})
</script>
<template>
    <g v-for="{ bind, label, title }, i in guide_breaks" :transform="`translate(0, ${i * h})`">
        <g :transform="`translate(${w / 2}, ${h / 2})`">
            <template v-for="appearance, glyph in appearances" :key="glyph">
                <component :is="glyphs[glyph]" v-if="glyphs[glyph]" :box-size="theme.key_size"
                    v-bind="{ ...appearance, ...bind[glyph] }" />
            </template>
        </g>
        <ElementMarkdown :x="w" :y="h / 2" v-bind="text_bind" :text="label" :title="title"
            v-if="theme.label_type == 'markdown'" />
        <ElementText :x="w" :y="h / 2" v-bind="text_bind" :text="label" :title="title" v-else />
    </g>
</template>
