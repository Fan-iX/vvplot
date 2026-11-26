<script setup>
import { reactive, computed, useTemplateRef } from 'vue'
import { useResizeObserver } from '@vueuse/core'
import ElementText from '#src/elements/ElementText.vue'
import ElementMarkdown from '#src/elements/ElementMarkdown.vue'
const { type, sources, theme, title, ...props } = defineProps({
    type: { type: String, default: 'legendkey' },
    sources: Array, theme: Object, title: null,
    breaks: [Array, Function], labels: [Array, Function], titles: [Array, Function],
    bins: Number,
})
import CoreGuideGradientbar from './CoreGuideGradientbar.vue'
import CoreGuideLegendkey from './CoreGuideLegendkey.vue'
const guide = {
    legendkey: CoreGuideLegendkey,
    gradientbar: CoreGuideGradientbar,
}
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
            <component :is="guide[type]" :sources="sources" :theme="theme" v-bind="props" />
        </g>
    </g>
</template>
