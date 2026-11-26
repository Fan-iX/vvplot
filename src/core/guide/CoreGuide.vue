<script setup>
import { reactive, computed, useTemplateRef } from 'vue'
import { useResizeObserver } from '@vueuse/core'
import { obj_merge } from '#src/js/utils.js'
import ElementText from '#src/elements/ElementText.vue'
import ElementMarkdown from '#src/elements/ElementMarkdown.vue'
const { sources, title, breaks, type, theme } = defineProps({
    title: null, breaks: Array, sources: Array,
    type: { type: String, default: 'legendkey' },
    theme: Object,
})
import CoreGuideGradientbar from './CoreGuideGradientbar.vue'
import CoreGuideLegendkey from './CoreGuideLegendkey.vue'
const guide = {
    legendkey: CoreGuideLegendkey,
    gradientbar: CoreGuideGradientbar,
}
const scales = computed(() => sources.map(source => source.scale))
const title_bind = computed(() => {
    let size = theme.title_size || 0
    return {
        'font-size': size,
        color: theme.title_color,
        y: size * 1.2 / 2,
        'anchor-x': 0,
        text: title,
    }
})
const binds = computed(() => {
    if (type == 'legendkey') {
        return { sources }
    } else if (type == 'gradientbar') {
        let max = scales.value.map(s => s.limits?.max).filter(v => v != null).reduce((a, b) => Math.min(a, b), Infinity)
        let min = scales.value.map(s => s.limits?.min).filter(v => v != null).reduce((a, b) => Math.max(a, b), -Infinity)
        return {
            scales: scales.value,
            limits: { min, max },
            appearance: obj_merge(...sources.flatMap(source => Object.values(source.appearance)))
        }
    }
})
const size = reactive({ width: 0, height: 0 })
const gRef = useTemplateRef('g')
useResizeObserver(gRef, () => {
    let bbox = gRef.value?.getBBox?.()
    if (!bbox) return
    let { width, height } = bbox
    if (size.width !== width) size.width = width
    if (size.height !== height) size.height = height
})
defineExpose({ size })
</script>
<template>
    <g ref="g">
        <ElementMarkdown v-bind="title_bind" v-if="title && theme.title_type == 'markdown'" />
        <ElementText v-bind="title_bind" v-else-if="title" />
        <g :transform="title ? `translate(0, ${title_bind.y * 2})` : null">
            <component :is="guide[type]" v-bind="binds" :theme="theme" :breaks="breaks" />
        </g>
    </g>
</template>
