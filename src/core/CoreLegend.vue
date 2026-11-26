<script setup>
import { computed, nextTick, ref, useTemplateRef, shallowReactive, watch } from 'vue'
import { exportSVG, serializeSVG } from './utils.js'
import CoreGuide from './guide/CoreGuide.vue'

const { guideGroups, theme, guides, direction } = defineProps({
    guideGroups: { type: Array, default: () => [] },
    theme: { type: Object, default: () => ({}) },
    guides: Object,
    direction: String
})

const groups = computed(() => {
    if (!guides?.length) return guideGroups
    let gmap = new Map(guideGroups.map(group => [group.key, group]))
    return guides.filter(({ key }) => key != null && gmap.has(key))
        .map(({ key, theme }) => Object.assign({}, gmap.get(key), { theme }))
})

const spacing = computed(() => isFinite(theme.spacing) ? +theme.spacing : 0)
const guideRefs = shallowReactive([])

const layout = computed(() => {
    let x = 0, y = 0, width = 0, height = 0
    let transforms = []

    for (let guide of guideRefs ?? []) {
        let size = guide?.size ?? { width: 0, height: 0 }
        transforms.push(`translate(${x}, ${y})`)

        if (direction === 'horizontal') {
            x += size.width + spacing.value
            width = x - spacing.value
            height = Math.max(height, size.height)
        } else {
            y += size.height + spacing.value
            height = y - spacing.value
            width = Math.max(width, size.width)
        }
    }
    return { width, height, transforms }
})

const svgRef = useTemplateRef('svg')
defineExpose({
    serialize(options) {
        return serializeSVG(svgRef.value, options)
    },
    async export(options) {
        return exportSVG(svgRef.value, options)
    }
})
</script>
<template>
    <svg v-if="groups.length" ref="svg" :width="layout.width" :height="layout.height" overflow="visible">
        <CoreGuide v-for="guide, i in groups" :key="i" :ref="el => guideRefs[i] = el" :transform="layout.transforms[i]"
            v-bind:="guide" />
    </svg>
</template>
