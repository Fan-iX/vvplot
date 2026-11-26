<script setup>
import { ref, computed, watch, useAttrs, useSlots, useTemplateRef, onMounted, reactive, provide, getCurrentInstance } from 'vue'
import { reactiveComputed, useResizeObserver, useDevicePixelRatio } from '@vueuse/core'
import { baseParse } from '@vue/compiler-core'
import { isSVGTag, camelize, capitalize } from '@vue/shared'
import { theme_base, theme_default, themeBuild, themeMerge, themePreprocess } from '../js/theme.js'
import { str_c, deepEqual } from '#src/js/utils.js'
import { serializeSVG, exportSVG, expandFragment } from '#src/core/utils.js'
import { getComponent } from '#src/core/registry/component.js'
import { createRangeStore } from '#src/core/range.js'
defineOptions({ inheritAttrs: false })

import VVAxis from './Axis.vue'
import VVAxisX from './AxisX.vue'
import VVAxisY from './AxisY.vue'
import VVAxisBreak from './AxisBreak.vue'
import VVAction from './Action.vue'
import VVSelection from './Selection.vue'
import VVGeom from './Geom.vue'
import VVLegend from './Legend.vue'
import VVGuide from './Guide.vue'
const components = { VVAxis, VVAxisX, VVAxisY, VVAxisBreak, VVAction, VVSelection, VVGeom, VVLegend, VVGuide }

import CorePlot from '#src/core/CorePlot.vue'

const opponents = {
    x: 'y', y: 'x', h: 'v', v: 'h',
    top: 'bottom', bottom: 'top', left: 'right', right: 'left'
}

function _isPropTruthy(v) {
    if (v == null) return v
    return v === "" || Boolean(v)
}

const emit = defineEmits(['resize', 'rangechange', 'select', 'update:range', 'update:rangePreview'])
const {
    data: $data, scales: $scales, aes: $aes,
    expandAdd: $expandAdd, expandMult: $expandMult, extend: $extend,
    levels: $levels, range: $range, minRange: $minRange, rangePreview: $rangePreview,
    axes: $axes, theme: $theme, action: $action, reverse: $reverse,
    render, flip, clip, resize, dpi,
} = defineProps({
    data: Array, scales: Object, aes: Object,
    expandAdd: Object, expandMult: Object, extend: Object,
    levels: Object, range: Object, minRange: Object, rangePreview: Object,
    axes: [Object, Array], theme: [Object, Array], action: [Object, Array], reverse: Object,
    render: String, flip: Boolean, clip: { type: Boolean, default: true }, resize: null,
    dpi: Number,
})
const selectionPreview = defineModel('selectionPreview', { default: () => ({}) })
const selectionPreviewTheme = defineModel('selectionPreviewTheme', { default: () => ({}) })
const transition = defineModel('transition')

const instance = getCurrentInstance()
const globalComponents = instance?.appContext.components ?? {}

function resolveType(tag) {
    let names = [tag, camelize(tag), capitalize(camelize(tag))]
    for (let name of names) {
        let type = components[name]
            ?? getComponent(name)
            ?? globalComponents[name]
        if (type != null) return type
    }
}

function resolveComponent(ast) {
    let type = resolveType(ast.tag)
    if (type == null) {
        console.warn(`[vvplot] Unknown component <${ast.tag}>`)
        return null
    }
    let result = {
        props: Object.fromEntries(ast.props.map(p => {
            try {
                if (p.type == 7) {
                    // contextual function not supported yet
                    return [p.arg.content, new Function("return " + p.exp.content)()]
                } else if (p.type == 6) {
                    return [p.name, p.value?.content ?? ""]
                }
            } catch (e) { }
        }).filter(x => x != null)),
        children: ast.children.map(c => () => [resolveComponent(c)]).filter(x => x != null),
        type,
    }
    return result
}
const $slots = useSlots()
const $attrs = useAttrs()

const vnodes = reactive({
    axis: {},
    layer: {},
    action: {},
    selection: {},
    legend: {},
    dom: {},
})
for (let key in $slots) {
    if (key.startsWith('overlay')) continue
    watch(() => $slots[key]?.(), s => {
        let comps = expandFragment(s).flatMap(c => {
            if (c.type?.template && c.type.$_type == null) {
                let comp = baseParse(c.type.template, { decodeEntities: true })
                return comp.children.map(x => resolveComponent(x))
            } else {
                return c
            }
        }).filter(x => x != null)
        let res = Object.groupBy(comps, c => c.type?.$_type ?? "dom")
        for (let type in vnodes) {
            if (res[type] == null) {
                delete vnodes[type][key]
            } else {
                vnodes[type][key] = res[type]
            }
        }
    }, { immediate: true })
}
const overlays = computed(() => Object.keys($slots).filter(k => k.startsWith('overlay')))
const vlayer = computed(() => Object.values(vnodes.layer).flat())
const vaxis = computed(() => Object.values(vnodes.axis).flat())
const vaction = computed(() => Object.values(vnodes.action).flat())
const vselection = computed(() => Object.values(vnodes.selection).flat())
const vlegend = computed(() => Object.values(vnodes.legend).flat())
const vdom = computed(() => Object.keys(vnodes.dom).flatMap(k => k == 'panel' ? [] : vnodes.dom[k]))
const vdom_svg = computed(() => vdom.value.filter(v => isSVGTag(v.type)))
const vdom_etc = computed(() => vdom.value.filter(v => !isSVGTag(v.type)))

const vBind = computed(() => {
    let plot = {}
    let wrapper = {}
    for (let key in $attrs) {
        if (key.startsWith('on')) {
            let arr = Array.isArray($attrs[key]) ? $attrs[key] : [$attrs[key]]
            plot[key] = arr.filter(f => typeof f === 'function')
            wrapper[key] = arr.filter(f => typeof f !== 'function')
        } else if (key.startsWith("svg-")) {
            plot[key.slice(4)] = $attrs[key]
        } else {
            wrapper[key] = $attrs[key]
        }
    }
    return { plot, wrapper }
})

const theme = computed(() => {
    let themes = [theme_base, theme_default].concat($theme ?? [])
    return themeBuild(themePreprocess(themeMerge(...themes), flip))
}, { deep: true })

const legends = computed(() => {
    return vlegend.value.map(c => {
        let { theme: $$theme = [], teleport, key, ...etc } = { key: c.key, ...c.type.$_props, ...c.props }
        let config = { positionX: "right", positionY: "top", anchorX: undefined, anchorY: undefined }
        let guides = Object.values(c.children ?? {})
            .filter(s => s instanceof Function)
            .flatMap(s => s())
            .filter(c => c.type?.$_type === 'guide')
            .map(c => ({ key: c.key, ...c.type.$_props, ...c.props }))
            .map(({ theme: $$theme = [], ...$etc }) => ({
                theme: Object.assign({}, ...[theme.value?.guide].concat($$theme)),
                ...$etc
            }))
        for (let key in etc) {
            let k = camelize(key)
            if (k in config) {
                config[k] = etc[key]
                continue
            }
        }
        return {
            key, guides, teleport,
            theme: Object.assign({}, ...[theme.value?.legend].concat($$theme)),
            ...config
        }
    })
})

const primaryAxis = reactiveComputed(() => {
    let allAxes = vaxis.value.map(c => ({ ...c.type.$_props, ...c.props }))
    let xAxes = allAxes.filter(c => c.coord === 'x')
    let yAxes = allAxes.filter(c => c.coord === 'y')
    return {
        x: xAxes.find(c => _isPropTruthy(c.primary)) ?? xAxes.find(c => c.primary == null && !_isPropTruthy(c.secondary)),
        y: yAxes.find(c => _isPropTruthy(c.primary)) ?? yAxes.find(c => c.primary == null && !_isPropTruthy(c.secondary))
    }
})

const actionBoundary = reactiveComputed(() => {
    let boundary = {}
    for (let ori of ['x', 'y']) {
        let bound = primaryAxis?.[ori]?.boundary
        boundary[ori] = {
            min: bound?.min ?? bound?.[0],
            max: bound?.max ?? bound?.[1]
        }
    }
    return boundary
})

/* schema:
    global data and data transformation of the plot.
    schema<data, aes, extendX, extendY>
*/
const schema = computed(() => {
    return {
        data: $data,
        aes: $aes,
        extendX: primaryAxis?.x?.extend ?? $extend?.x ?? 0,
        extendY: primaryAxis?.y?.extend ?? $extend?.y ?? 0
    }
})
/* layers
    data and data transformation of each layer.
    [ layer<geom, stat, renderer, data, aes, attrs, scales, vBind, extendX, extendY, showLegend> ]
*/
const layers = computed(() => {
    return vlayer.value.map(c => {
        let { geom, stat, renderer, aes, scales, data, key, ...etc } = { ...c.type.$_props, ...c.props }
        if (typeof geom === 'string') renderer ??= geom
        let argnames = c.type.$_argnames || []
        let optnames = c.type.$_optnames || []
        let $$aes = {}, args = {}, attrs = {}, opts = {}, vBind = {}
        let config = { extendX: 0, extendY: 0, showLegend: true }
        for (let key in etc) {
            let k = camelize(key)
            if (k in config) {
                config[k] = etc[key]
                continue
            }
            let isArg = argnames.includes(k), isOpt = optnames.includes(k)
            if (isArg || isOpt) {
                if (isArg) args[k] = etc[key]
                if (isOpt) opts[k] = etc[key]
            } else if (key.startsWith("^")) {
                attrs[k.slice(1)] = etc[key]
                delete $$aes[k.slice(1)]
            } else if (key.startsWith('on')) {
                vBind[k] = etc[key]
            } else if (typeof etc[key] === 'function') {
                if (["item-class", "item-style"].includes(key)) {
                    $$aes[key.slice(5)] = etc[key]
                } else {
                    $$aes[k] = etc[key]
                    delete attrs[k]
                }
            } else {
                if (['class', 'style', 'group-class', 'group-style', 'dpi', 'render'].includes(key)) {
                    vBind[k] = etc[key]
                } else if (["item-class", "item-style"].includes(key)) {
                    attrs[key.slice(5)] = etc[key]
                } else {
                    attrs[k] = etc[key]
                }
            }
        }
        aes = Array.isArray(aes) ? Array.from(aes) : [aes]
        if (Object.keys($$aes).length) aes.push($$aes)
        return {
            geom, stat, renderer, data, attrs, scales, args, opts, aes, vBind, ...config
        }
    })
})

const levels = computed(() => (({ x, y, ...etc }) => etc)($levels ?? {}))
const coordLevels = computed(() => {
    let levels = {}
    for (let ori of ['x', 'y']) {
        levels[ori] = primaryAxis?.[ori]?.levels ?? $levels?.[ori]
    }
    return levels
})

const coordRange = computed(() => {
    let result = {}
    for (let ori of ['x', 'y']) {
        let min = primaryAxis?.[ori]?.min ?? $range?.[ori + "min"]
        let max = primaryAxis?.[ori]?.max ?? $range?.[ori + "max"]
        result[ori + "min"] = isFinite(min) && !Number.isNaN(min) ? min : null
        result[ori + "max"] = isFinite(max) && !Number.isNaN(max) ? max : null
    }
    return result
})

const coordRangePreview = computed(() => {
    let result = {}
    for (let ori of ['x', 'y']) {
        let axis = primaryAxis?.[ori]
        for (let bound of ['min', 'max']) {
            let key = ori + bound
            let value = axis?.[bound + '-preview']
            if (value === undefined) {
                if ($rangePreview?.[key] === undefined) continue
                value = $rangePreview[key]
            }
            if (value == null) continue
            if (!isFinite(value) || Number.isNaN(value)) continue
            result[key] = value
        }
    }
    return result
})

const rangeUpdate = reactiveComputed(() => {
    return {
        xmin: primaryAxis?.x?.["onUpdate:min"],
        xmax: primaryAxis?.x?.["onUpdate:max"],
        ymin: primaryAxis?.y?.["onUpdate:min"],
        ymax: primaryAxis?.y?.["onUpdate:max"],
    }
})
const rangePreviewUpdate = reactiveComputed(() => {
    return {
        xmin: primaryAxis?.x?.["onUpdate:minPreview"],
        xmax: primaryAxis?.x?.["onUpdate:maxPreview"],
        ymin: primaryAxis?.y?.["onUpdate:minPreview"],
        ymax: primaryAxis?.y?.["onUpdate:maxPreview"],
    }
})

const rangeStore = createRangeStore({
    initialRange: coordRange.value,
    initialPreview: coordRangePreview.value,
    onRangeChange(newRange, oldRange) {
        for (let key in rangeUpdate) {
            rangeUpdate[key]?.(newRange[key])
        }
        emit('rangechange', newRange, oldRange)
        emit('update:range', newRange)
    },
    onPreviewChange(newRange) {
        for (let key in rangePreviewUpdate) {
            rangePreviewUpdate[key]?.(newRange[key])
        }
        emit('update:rangePreview', newRange)
    },
})

watch(coordRange, (newRange, oldRange) => {
    if (deepEqual(newRange, oldRange)) return
    rangeStore.setRange(newRange)
})
watch(coordRangePreview, (newRange, oldRange) => {
    if (deepEqual(newRange, oldRange)) return
    rangeStore.setPreview(newRange)
})

const $vvplot = {
    resetRange({ x = true, y = true, xmin = x, xmax = x, ymin = y, ymax = y } = {}) {
        let next = {}
        if (xmin) next.xmin = coordRange.value.xmin ?? null
        if (xmax) next.xmax = coordRange.value.xmax ?? null
        if (ymin) next.ymin = coordRange.value.ymin ?? null
        if (ymax) next.ymax = coordRange.value.ymax ?? null
        rangeStore.updateRange(next)
        return { ...rangeStore.range }
    },
    resetRangeX({ min = true, max = true } = {}) {
        let next = {}
        if (min) next.xmin = coordRange.value.xmin ?? null
        if (max) next.xmax = coordRange.value.xmax ?? null
        rangeStore.updateRange(next)
        return { ...rangeStore.range }
    },
    resetRangeY({ min = true, max = true } = {}) {
        let next = {}
        if (min) next.ymin = coordRange.value.ymin ?? null
        if (max) next.ymax = coordRange.value.ymax ?? null
        rangeStore.updateRange(next)
        return { ...rangeStore.range }
    }
}
provide('$vvplot', $vvplot)
provide('rangeStore', rangeStore)
provide('range', rangeStore.range)
provide('rangePreview', rangeStore.preview)

const minRange = computed(() => ({
    x: primaryAxis?.x?.["min-range"] ?? $minRange?.x ?? 0,
    y: primaryAxis?.y?.["min-range"] ?? $minRange?.y ?? 0,
}))
const expandAdd = computed(() => {
    let x = primaryAxis?.x?.['expand-add'] ?? $expandAdd?.x ?? 0,
        y = primaryAxis?.y?.['expand-add'] ?? $expandAdd?.y ?? 0
    if (Array.isArray(x)) x = { min: x[0], max: x[1] }
    else if (typeof x == 'number') x = { min: x, max: x }
    if (Array.isArray(y)) y = { min: y[0], max: y[1] }
    else if (typeof y == 'number') y = { min: y, max: y }
    return { x, y }
})
const expandMult = computed(() => {
    let x = primaryAxis?.x?.['expand-mult'] ?? $expandMult?.x ?? 0.05,
        y = primaryAxis?.y?.['expand-mult'] ?? $expandMult?.y ?? 0.05
    if (Array.isArray(x)) x = { min: x[0], max: x[1] }
    else if (typeof x == 'number') x = { min: x, max: x }
    if (Array.isArray(y)) y = { min: y[0], max: y[1] }
    else if (typeof y == 'number') y = { min: y, max: y }
    return { x, y }
})
const reverse = reactiveComputed(() => ({
    x: _isPropTruthy(primaryAxis?.x?.reverse) ?? $reverse?.x ?? false,
    y: _isPropTruthy(primaryAxis?.y?.reverse) ?? $reverse?.y ?? false,
}))

const buttonsMap = { left: 1, right: 2, middle: 4, X1: 8, X2: 16 }
const axes = computed(() => {
    let ori = flip ? { x: 'v', y: 'h' } : { x: 'h', y: 'v' }
    let allAxes = vaxis.value.map(c => ({ ...c.type.$_props, ...c.props, $_children: c.children ?? {} })).concat($axes ?? [])
    if (allAxes.every(ax => ax?.coord != 'x')) allAxes.push({ coord: 'x' })
    if (allAxes.every(ax => ax?.coord != 'y')) allAxes.push({ coord: 'y' })
    return allAxes.map(({
        coord, position, title, breaks, labels, titles,
        'minor-breaks': minorBreaks, 'show-grid': showGrid,
        theme: $$theme = [], extend, boundary, action: $$action,
        // preserved properties
        primary, secondary, 'expand-mult': em, 'expand-add': ea,
        levels, limits, min, max, 'onUpdate:min': oum, 'onUpdate:max': ouM,
        $_children = {}, ...etc
    }) => {
        let orientation = ori[coord]
        position = position ?? "start"
        if (position == "start") {
            position = { h: "bottom", v: "left" }[orientation]
            if (reverse[opponents[coord]]) position = opponents[position]
        } else if (position == "end") {
            position = { h: "top", v: "right" }[orientation]
            if (reverse[opponents[coord]]) position = opponents[position]
        }
        let breakSlot = $_children.breaks
        let action = Object.keys($_children)
            .filter(k => typeof $_children[k] == "function" && k != "breaks")
            .flatMap(k => expandFragment($_children[k]()))
            .map(c => ({ ...c.type.$_props, ...c.props }))
            .concat($$action ?? [])
            .flatMap(props => {
                let res = []
                for (let a of ["move", "nudge", "zoom", "rescale"]) {
                    let act = props[a]
                    if (act == null || act === false) continue
                    let eventName = 'on' + a.charAt(0).toUpperCase() + a.slice(1)
                    res.push({
                        action: a,
                        [orientation + "min"]: act.min ?? props.min ?? boundary?.min ?? boundary?.[0] ?? actionBoundary?.[coord]?.min,
                        [orientation + "max"]: act.max ?? props.max ?? boundary?.max ?? boundary?.[1] ?? actionBoundary?.[coord]?.max,
                        ["min-range-" + orientation]: act["min-range"] ?? props["min-range"],
                        ctrlKey: Boolean(act.ctrl ?? _isPropTruthy(props.ctrl)),
                        shiftKey: Boolean(act.shift ?? _isPropTruthy(props.shift)),
                        altKey: Boolean(act.alt ?? _isPropTruthy(props.alt)),
                        metaKey: Boolean(act.meta ?? _isPropTruthy(props.meta)),
                        buttons: act.buttons ?? buttonsMap[act.button] ?? props.buttons ?? buttonsMap[props.button] ?? 1,
                        emit: props[eventName]
                    })
                }
                return res
            })
        return {
            coord, orientation, position, title, breaks, labels, titles, minorBreaks, breakSlot,
            showGrid: _isPropTruthy(showGrid) ?? position !== "none",
            extend: extend ?? primaryAxis?.[coord]?.extend,
            theme: Object.assign({}, ...[theme.value?.axis?.[position] ?? theme.value?.axis?.[orientation]].concat($$theme)),
            action, ...etc,
        }
    }).filter(ax => ax != null)
})
const paddings = reactive({})
watch(axes, ax => {
    for (let p of ["left", "right", "top", "bottom"]) {
        paddings[p] = ax.some(a => a.position == p)
    }
}, { immediate: true })
const action = computed(() => {
    return vaction.value.map(c => ({ ...c.type.$_props, ...c.props })).concat($action ?? [])
        .flatMap(props => {
            let res = []
            for (let a of ["select", "move", "nudge", "zoom"]) {
                let act = props[a]
                if (act == null || act === false) continue
                let xy = act.x == null && act.y == null && props.x == null && props.y == null
                let eventName = 'on' + a.charAt(0).toUpperCase() + a.slice(1)
                res.push({
                    action: a,
                    x: xy || Boolean(act.x ?? _isPropTruthy(props.x)),
                    y: xy || Boolean(act.y ?? _isPropTruthy(props.y)),
                    xmin: act.xmin ?? props.xmin ?? actionBoundary?.x?.min,
                    xmax: act.xmax ?? props.xmax ?? actionBoundary?.x?.max,
                    ymin: act.ymin ?? props.ymin ?? actionBoundary?.y?.min,
                    ymax: act.ymax ?? props.ymax ?? actionBoundary?.y?.max,
                    "min-range-x": act["min-range-x"] ?? props["min-range-x"],
                    "min-range-y": act["min-range-y"] ?? props["min-range-y"],
                    ctrlKey: Boolean(act.ctrl ?? _isPropTruthy(props.ctrl)),
                    shiftKey: Boolean(act.shift ?? _isPropTruthy(props.shift)),
                    altKey: Boolean(act.alt ?? _isPropTruthy(props.alt)),
                    metaKey: Boolean(act.meta ?? _isPropTruthy(props.meta)),
                    buttons: act.buttons ?? buttonsMap[act.button] ?? props.buttons ?? buttonsMap[props.button] ?? 1,
                    emit: props[eventName]
                })
            }
            return res
        })
})
const selections = computed(() => {
    return vselection.value.map(c => ({ ...c.type.$_props, ...c.props }))
        .map(({
            once, move, dismissible, resize, x, y,
            xmin, xmax, ymin, ymax,
            ctrl, shift, alt, meta,
            button, buttons, modelValue, "onUpdate:modelValue": onUpdate,
            theme: $$theme = [], ...etc
        }) => {
            let xy = x == null && y == null
            if (_isPropTruthy(once)) {
                modelValue = reactive({})
                onUpdate = null
            } else if (onUpdate == null) {
                modelValue = reactive(modelValue ?? {})
                onUpdate = $event => {
                    for (let key in modelValue) delete modelValue[key]
                    Object.assign(modelValue, $event)
                }
            }
            return {
                move: Boolean(_isPropTruthy(move)),
                dismissible: dismissible == undefined ? undefined : dismissible !== false,
                resize: Boolean(_isPropTruthy(resize)),
                x: xy || Boolean(_isPropTruthy(x)),
                y: xy || Boolean(_isPropTruthy(y)),
                xmin: xmin ?? actionBoundary?.x?.min,
                xmax: xmax ?? actionBoundary?.x?.max,
                ymin: ymin ?? actionBoundary?.y?.min,
                ymax: ymax ?? actionBoundary?.y?.max,
                ctrlKey: Boolean(_isPropTruthy(ctrl)),
                shiftKey: Boolean(_isPropTruthy(shift)),
                altKey: Boolean(_isPropTruthy(alt)),
                metaKey: Boolean(_isPropTruthy(meta)),
                buttons: buttons ?? buttonsMap[button] ?? 1,
                modelValue, "onUpdate:modelValue": onUpdate,
                theme: Object.assign({}, ...[theme.value?.selection].concat($$theme)),
                onSelect: (d, e) => emit('select', d, e),
                ...etc
            }
        })
})
const { pixelRatio } = useDevicePixelRatio()
// size control
const wrapperRef = useTemplateRef('wrapper')
const plotRef = useTemplateRef('plot')
const width = defineModel('width')
const height = defineModel('height')
const visible = ref(null)
provide('vvplot-visible', visible)
onMounted(() => {
    watch(width, (v) => {
        wrapperRef.value.style.width = str_c(v, 'px') ?? null
    }, { immediate: true })
    watch(height, (v) => {
        wrapperRef.value.style.height = str_c(v, 'px') ?? null
    }, { immediate: true })
})
let oldSize = { width: 0, height: 0 }
useResizeObserver(plotRef, ([entry]) => {
    visible.value = entry.target.getClientRects().length > 0
    if (!visible.value) return
    let { width: w, height: h } = entry.contentRect
    if (Math.abs(width.value - w) < 0.5 && Math.abs(height.value - h) < 0.5) return
    if (wrapperRef.value.style.width) width.value = w
    if (wrapperRef.value.style.height) height.value = h
    if ((w > 0 || h > 0) && (oldSize.width > 0 || oldSize.height > 0))
        emit('resize', { width: w, height: h }, oldSize)
    oldSize = { width: w, height: h }
})
const panelStyle = computed(() => {
    return {
        position: 'absolute',
        pointerEvents: 'none',
        left: str_c(plotRef.value?.panel?.left, 'px'),
        top: str_c(plotRef.value?.panel?.top, 'px'),
        width: str_c(plotRef.value?.panel?.width, 'px'),
        height: str_c(plotRef.value?.panel?.height, 'px'),
    }
})

const wrapperStyle = computed(() => {
    let style = { position: 'relative', overflow: 'hidden', boxSizing: 'border-box' }
    if (resize === "both" || resize === true || resize === "") {
        Object.assign(style, { resize: "both" })
    } else if (resize === "horizontal" || resize === "x" && !flip || resize === "y" && flip) {
        Object.assign(style, { resize: "horizontal" })
    } else if (resize === "vertical" || resize === "y" && !flip || resize === "x" && flip) {
        Object.assign(style, { resize: "vertical" })
    }
    return style
})

defineExpose({
    get svg() { return plotRef.value.svg },
    serialize(options) { return serializeSVG(plotRef.value.svg, options) },
    async export(options) { return exportSVG(plotRef.value.svg, options) },
    serializeLegend(key, options) { return serializeSVG(plotRef.value.getLegendSvg(key), options) },
    async exportLegend(key, options) { return exportSVG(plotRef.value.getLegendSvg(key), options) },
    ...$vvplot,
})
</script>
<template>
    <div ref="wrapper" class="vvplot" :style="wrapperStyle" v-bind="vBind.wrapper">
        <CorePlot ref="plot" :paddings="paddings" :schema="schema" :layers="layers" :min-range="minRange"
            :expand-add="expandAdd" :expand-mult="expandMult" :reverse="reverse" :flip="flip"
            :coord-levels="coordLevels" :levels="levels" :scales="$scales" :axes="axes" :theme="theme"
            :selections="selections" v-model:transition="transition" v-bind="vBind.plot"
            v-model:selection-preview="selectionPreview" v-model:selection-preview-theme="selectionPreviewTheme"
            :action="action" :clip="clip" :render="render" :dpi="dpi ?? 96 * pixelRatio" :legends="legends"
            @select="(d, e) => emit('select', d, e)">
            <component v-for="c in vdom_svg" :is="c" />
            <template #[slot]="ctx" v-for="slot in overlays">
                <slot :name="slot" v-bind="ctx"></slot>
            </template>
        </CorePlot>
        <div class="vvplot-panel-container" :style="panelStyle">
            <div class="vvplot-panel" style="pointer-events:auto;display:contents;" v-if="vnodes.dom.panel?.length">
                <component v-for="c in vnodes.dom.panel" :is="c" />
            </div>
        </div>
        <component v-for="c in vdom_etc" :is="c" />
    </div>
</template>
