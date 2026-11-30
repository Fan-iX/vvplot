<script setup>
import { computed, h } from 'vue'
import { oob_squish_any, plus } from '#src/js/utils.js'
import { dropNull } from '#src/core/utils.js'
const model = defineModel({ default: () => ({}) })
const { mapping, layout, theme, flip, activeTransform, transition, ...config } = defineProps({
    mapping: Object,
    layout: Object,
    theme: Object,
    flip: Boolean,
    move: Boolean, resize: Boolean, dismissible: Boolean,
    xmin: Number, xmax: Number, ymin: Number, ymax: Number, x: Boolean, y: Boolean,
    minRangeX: Number, minRangeY: Number,
    ctrlKey: Boolean, shiftKey: Boolean, altKey: Boolean, metaKey: Boolean,
    buttons: Number,
    activeTransform: Object, transition: String,
})

function normalize({ xmin, xmax, ymin, ymax, xreverse = false, yreverse = false } = {}) {
    if ([xmin, xmax, ymin, ymax].every(v => v == null)) return null
    if (xmin != null && xmax != null && xmin > xmax) [xmin, xmax, xreverse] = [xmax, xmin, !xreverse]
    if (ymin != null && ymax != null && ymin > ymax) [ymin, ymax, yreverse] = [ymax, ymin, !yreverse]
    let coord = { xreverse, yreverse }
    if (xmin != null && isFinite(xmin)) coord.xmin = xmin
    if (xmax != null && isFinite(xmax)) coord.xmax = xmax
    if (ymin != null && isFinite(ymin)) coord.ymin = ymin
    if (ymax != null && isFinite(ymax)) coord.ymax = ymax
    return coord
}

const position = computed(() => {
    if (model.value == null || model.value.hidden) return null
    let coord = normalize(model.value)
    if (coord == null) return null
    let { hmin, hmax, vmin, vmax } = mapping.coord2pos(coord, { limited: true }),
        pos = mapping.coord2pos(coord)
    return { hmin, hmax, vmin, vmax, pos }
})

const transform = computed(() => {
    if (!position.value) return null
    let { translateH, translateV, scaleH, scaleV } = activeTransform
    let { hmin, hmax, vmin, vmax, pos } = position.value
    let width = hmax - hmin, height = vmax - vmin
    let tslH = layout.left, tslV = layout.top, sclH = 1, sclV = 1
    if (pos.hmin != null && pos.hmax != null) {
        tslH += translateH
        sclH = scaleH
    } else if (pos.hmin != null) {
        let delta = translateH + hmin * (scaleH - 1)
        sclH = 1 - delta / width
        tslH += delta * (1 + hmin / width)
    } else if (pos.hmax != null) {
        let delta = translateH + hmax * (scaleH - 1)
        sclH = 1 + delta / width
        tslH += delta * (1 - hmax / width)
    }
    if (pos.vmin != null && pos.vmax != null) {
        tslV += activeTransform.translateV
        sclV = activeTransform.scaleV
    } else if (pos.vmin != null) {
        let delta = translateV + vmin * (scaleV - 1)
        sclV = 1 - delta / height
        tslV += delta * (1 + vmin / height)
    } else if (pos.vmax != null) {
        let delta = translateV + vmax * (scaleV - 1)
        sclV = 1 + delta / height
        tslV += delta * (1 - vmax / height)
    }
    let transform = []
    if (tslH != 0 || tslV != 0)
        transform.push(`translate(${tslH}, ${tslV})`)
    if (sclH != 1 || sclV != 1)
        transform.push(`scale(${sclH}, ${sclV})`)
    return transform.join(' ') || null
})

const rectBind = computed(() => {
    if (!position.value) return null
    let { hmin, hmax, vmin, vmax, pos } = position.value
    let linewidth = theme?.line_width ?? 1
    if (pos.hmin == null) hmin -= linewidth / 2
    if (pos.hmax == null) hmax += linewidth / 2
    if (pos.vmin == null) vmin -= linewidth / 2
    if (pos.vmax == null) vmax += linewidth / 2
    let width = Math.max(0, hmax - hmin), height = Math.max(0, vmax - vmin)
    return {
        x: hmin, y: vmin, width, height,
        fill: theme?.background ?? "transparent",
        'fill-opacity': theme?.opacity,
        stroke: theme?.line_color ?? "none",
        'stroke-width': theme?.line_width,
        'stroke-opacity': theme?.opacity,
        transform: transform.value,
        style: { transition, 'pointer-events': 'none' },
    }
})

const interactiveBind = computed(() => {
    if (!position.value) return null
    let size = 10
    let { hmin, hmax, vmin, vmax, pos } = position.value
    let width = Math.max(0, hmax - hmin), height = Math.max(0, vmax - vmin)
    let binds = {}
    if (config.move) binds.tblr = {
        x: hmin, y: vmin, width, height,
        fill: "transparent",
        style: "cursor:move;"
    }
    if (config.resize) {
        if (pos.hmin != null)
            binds.l = { x: hmin - size / 2, y: vmin, width: size, height, style: "cursor:ew-resize;" }
        if (pos.hmax != null)
            binds.r = { x: hmax - size / 2, y: vmin, width: size, height, style: "cursor:ew-resize;" }
        if (pos.vmin != null)
            binds.t = { x: hmin, y: vmin - size / 2, width, height: size, style: "cursor:ns-resize;" }
        if (pos.vmax != null)
            binds.b = { x: hmin, y: vmax - size / 2, width, height: size, style: "cursor:ns-resize;" }
        if (pos.hmin != null && pos.vmin != null)
            binds.tl = { x: hmin - size / 2, y: vmin - size / 2, width: size, height: size, style: "cursor:nwse-resize;" }
        if (pos.hmax != null && pos.vmin != null)
            binds.tr = { x: hmax - size / 2, y: vmin - size / 2, width: size, height: size, style: "cursor:nesw-resize;" }
        if (pos.hmin != null && pos.vmax != null)
            binds.bl = { x: hmin - size / 2, y: vmax - size / 2, width: size, height: size, style: "cursor:nesw-resize;" }
        if (pos.hmax != null && pos.vmax != null)
            binds.br = { x: hmax - size / 2, y: vmax - size / 2, width: size, height: size, style: "cursor:nwse-resize;" }
    }
    let tslH = layout.left, tslV = layout.top
    if (tslH || tslV) {
        for (let k in binds) {
            binds[k].transform = `translate(${tslH}, ${tslV})`
        }
    }
    return binds
})

const emit = defineEmits(['select', 'selecting', 'selectend', 'click', 'contextmenu'])
function selPointerdown(e, dir) {
    if (!dir) return
    if (!["buttons", "ctrlKey", "shiftKey", "altKey", "metaKey"].every(k => config[k] == e[k])) return
    e.stopPropagation()
    e.preventDefault()
    e.target.setPointerCapture(e.pointerId)
    let { xreverse: $xreverse, yreverse: $yreverse, ...coord0 } = normalize(model.value)
    let { l: h0, t: v0 } = mapping.getCoord?.(e) ?? {}
    let pos0 = mapping.coord2pos(coord0)
    let { h: coordL, v: coordT } = mapping.pos2coord({ h: pos0.hmin, v: pos0.vmin }),
        { h: coordR, v: coordB } = mapping.pos2coord({ h: pos0.hmax, v: pos0.vmax })

    let { hmin: hmin0, hmax: hmax0, vmin: vmin0, vmax: vmax0 } = pos0
    let pointerMoved = false
    let xboundary = { min: config.xmin, max: config.xmax },
        yboundary = { min: config.ymin, max: config.ymax },
        [mrh = 0, mry = 0] = flip ? [config.minRangeY, config.minRangeX] : [config.minRangeX, config.minRangeY]
    let boundary = mapping.coord2pos(config)
    let xmin, xmax, ymin, ymax, xreverse = false, yreverse = false
    e.target.onpointermove = (ev) => {
        pointerMoved = true
        let { l: h, t: v } = mapping.getCoord?.(ev) ?? {}
        let movementH = (h - h0) || 0, movementV = (v - v0) || 0
        if (dir.includes('l') && dir.includes('r')) {
            let dh = oob_squish_any(movementH, { min: boundary.hmin - hmin0, max: boundary.hmax - hmax0 })
            let coord = mapping.pos2coord({ hmin: plus(hmin0, dh), hmax: plus(hmax0, dh) })
            coordL = coord.hmin
            coordR = coord.hmax
        } else if (dir.includes('l')) {
            coordL = mapping.pos2coord({ h: hmin0 + movementH }).h
            coordL = oob_squish_any(coordL, coordL > coordR ? { min: plus(coordR, mrh) } : { max: plus(coordR, -mrh) })
            xreverse = hmin0 + movementH > hmax0
        } else if (dir.includes('r')) {
            coordR = mapping.pos2coord({ h: hmax0 + movementH }).h
            coordR = oob_squish_any(coordR, coordR > coordL ? { min: plus(coordL, mrh) } : { max: plus(coordL, -mrh) })
            xreverse = hmax0 + movementH < hmin0
        }
        if (dir.includes('t') && dir.includes('b')) {
            let dv = oob_squish_any(movementV, { min: boundary.vmin - vmin0, max: boundary.vmax - vmax0 })
            let coord = mapping.pos2coord({ vmin: plus(vmin0, dv), vmax: plus(vmax0, dv) })
            coordT = coord.vmin
            coordB = coord.vmax
        } else if (dir.includes('t')) {
            coordT = mapping.pos2coord({ v: vmin0 + movementV }).v
            coordT = oob_squish_any(coordT, coordT > coordB ? { min: plus(coordB, mry) } : { max: plus(coordB, -mry) })
            yreverse = vmin0 + movementV > vmax0
        } else if (dir.includes('b')) {
            coordB = mapping.pos2coord({ v: vmax0 + movementV }).v
            coordB = oob_squish_any(coordB, coordB > coordT ? { min: plus(coordT, mry) } : { max: plus(coordT, -mry) })
            yreverse = vmax0 + movementV < vmin0
        }
        xmin = oob_squish_any(flip ? coordT : coordL, xboundary)
        xmax = oob_squish_any(flip ? coordB : coordR, xboundary)
        ymin = oob_squish_any(flip ? coordL : coordT, yboundary)
        ymax = oob_squish_any(flip ? coordR : coordB, yboundary)
        if (xmin > xmax) [xmin, xmax] = [xmax, xmin]
        if (ymin > ymax) [ymin, ymax] = [ymax, ymin]
        emit('selecting', { xmin, xmax, ymin, ymax }, theme)
    }
    e.target.addEventListener('pointerup', function (ev) {
        ev.currentTarget.onpointermove = null
        if (config.buttons & 1) {
            ev.currentTarget.onclick = (event) => {
                event.currentTarget.onclick = null
                emit("click", event)
            }
        }
        if (config.buttons & 2) {
            ev.currentTarget.oncontextmenu = (event) => {
                event.currentTarget.onclick = null
                emit("contextmenu", event)
            }
        }
        if (!pointerMoved) return
        let res = {
            xmin, xmax, xreverse: Boolean(xreverse ^ $xreverse),
            ymin, ymax, yreverse: Boolean(yreverse ^ $yreverse)
        },
            event = new PointerEvent("select", e)
        model.value = dropNull(res)
        emit('selectend')
        emit('select', dropNull(res), event)
    }, { once: true })
}
</script>
<template>
    <g v-if="rectBind">
        <rect v-bind="rectBind" />
        <rect v-for="bind, k in interactiveBind" fill="transparent" v-bind="bind"
            @pointerdown="selPointerdown($event, k)" class="vvplot-interactive" />
    </g>
</template>
