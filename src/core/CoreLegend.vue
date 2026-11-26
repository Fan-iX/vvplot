<script setup>
import { computed, nextTick, ref, useTemplateRef, shallowReactive, watch } from 'vue'
import { exportSVG, serializeSVG } from './utils.js'
import CoreGuide from './guide/CoreGuide.vue'

const { guideGroups, theme, guides, direction, anchorX, anchorY } = defineProps({
    guideGroups: { type: Array, default: () => [] },
    theme: { type: Object, default: () => ({}) },
    guides: Object,
    direction: String,
    anchorX: [Number, String], anchorY: [Number, String],
})

const groups = computed(() => {
    if (!guides?.length) return guideGroups
    let gmap = new Map(guideGroups.map(group => [group.key, group]))
    return guides.filter(({ key }) => key != null && gmap.has(key))
        .map(({ key, theme: $$theme, title: $$title, ...guide }) => {
            let { theme: $theme, title: $title, ...etc } = gmap.get(key)
            return { theme: $$theme ?? $theme, title: $$title ?? $title, ...etc, ...guide, }
        })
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

const transform = computed(() => {
    if (anchorX == null && anchorY == null) return null
    let alnX = { left: 0, center: 0.5, right: 1 }[anchorX] ?? +(anchorX ?? 0.5),
        alnY = { bottom: 0, center: 0.5, top: 1 }[anchorY] ?? +(anchorY ?? 0.5)
    let dx = layout.value.width * -alnX,
        dy = layout.value.height * (alnY - 1)
    return `translate(${dx}, ${dy})`
})

const svgRef = useTemplateRef('svg')
defineExpose({ svg: svgRef })
</script>
<template>
    <svg v-if="groups.length" ref="svg" :width="layout.width" :height="layout.height" overflow="visible"
        :transform="transform">
        <CoreGuide v-for="(guide, i) in groups" :ref="el => guideRefs[i] = el" :transform="layout.transforms[i]"
            v-bind:="guide" />
    </svg>
</template>
