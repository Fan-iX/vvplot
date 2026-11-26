<script setup>
import { ref } from 'vue'

import iris from '../data/iris.json'
import CO2 from '../data/CO2.json'
import UCBAdmissions from '../data/UCBAdmissions.json'
import letters_txt from '../data/sentences.txt?raw'
const letters = letters_txt.toLowerCase().replace(/[^a-z]/g, "").split("")
const vBind = { CO2, iris, UCBAdmissions, letters }
const templates = ref({})
</script>
<template>
    <article>
        <section>
            <h2>Plot legend</h2>
            <p>
                The <code>&lt;VVLegend&gt;</code> and <code>&lt;VVGuide&gt;</code> components are used to declare
                plot legend and guide items. The legend is automatically generated based on the scales used in the plot.
            </p>
            <p>
                <code>&lt;VVLegend&gt;</code> is the container for the legend items, while <code>&lt;VVGuide&gt;</code>
                holds declarations for a single legend guide. It shall be placed inside the
                <code>&lt;VVLegend&gt;</code> component. If no <code>&lt;VVGuide&gt;</code> children are given,
                all resolved guides are rendered automatically.
            </p>
            <hr>
            <pre-highlight lang="html">{{templates[1] = `<VVPlot :data="CO2" :width="600" :height="400">
    <VVGeomPoint :x="d => d.conc" :y="d => d.uptake"
        :color="d => d.Type" :shape="d => d.Treatment" />
    <VVGeomLine :x="d => d.conc" :y="d => d.uptake"
        :color="d => d.Type" :group="d => d.Plant" />
    <VVLegend teleport="#legend-1" />
</VVPlot>
<div id="legend-1" class="p-1 border"></div>` }}</pre-highlight>
            <div class="flex flex-row items-start">
                <component :is="{ template: templates[1], props: Object.keys(vBind) }" v-bind="vBind" />
            </div>
            <hr>
            <p>
                The type of the legend guide is determined by the <code>guide</code> attribute of the scale.
                The <code>key</code> property of the scale is used to link the guide to the corresponding scale.
            </p>
            <p>
                Two different legend guide types are supported:
            </p>
            <ul>
                <li><code>legendkey</code>: A list of key-value pairs, where the key is the legend title and the value
                    is the list of items in the legend.</li>
                <li><code>gradientbar</code>: A continuous gradient bar that represents the range of values for a
                    continuous aesthetic. This is the default for
                    continuous <code>color</code>, <code>fill</code> and <code>alpha</code> aesthetics.</li>
            </ul>
            <hr>
            <pre-highlight lang="html">{{templates[2] = `<VVPlot :data="UCBAdmissions" :width="600" :height="400">
    <VVGeomTile :x="d => d.Gender + '_' + d.Admit" :y="d => d.Dept" :alpha="d => d.Freq"
        :fill="d => d.Admit" :width="0.8" :height="0.8"
        :scales="{ fill: vvscale.color.manual({
            values: ['lightgreen', 'lightcoral'],
            key: 'admission',
            title: 'Admission',
            guide: 'legendkey'
        }) }" />
    <VVGeomText :x="d => d.Gender + '_' + d.Admit" :y="d => d.Dept" :label="d => d.Freq" />
    <VVLegend teleport="#legend-2" :theme="{ spacing: 20 }" />
</VVPlot>
<div id="legend-2"></div>` }}</pre-highlight>
            <div class="flex flex-row">
                <component :is="{ template: templates[2], props: Object.keys(vBind) }" v-bind="vBind" />
            </div>
            <hr>
            <p>
                Aesthetics mapping to the same categorical levels can be merged into a single guide entry.
            </p>
            <p>
                To split legends for different aesthetics with the same categorical levels,
                you can set different <code>key</code> properties for the scaling functions.
            </p>
            <p>
                The <code>title</code> property of <code>&lt;VVGuide&gt;</code>, or he first available
                <code>title</code> property of the scaling function will be used as the title label of the legend guide.
                If none is set, the string representation of the aesthetic function will be used.
            </p>
            <p>
                The legend can be placed inside the plot SVG with the help of the <code>position-x</code>,
                <code>position-y</code> and <code>anchor-x</code>, <code>anchor-y</code> props on the
                <code>&lt;VVLegend&gt;</code> component, or teleported to another DOM element with the
                <code>teleport</code> prop.
            </p>
            <hr>
            <pre-highlight lang="html">{{templates[3] = `<VVPlot :data="iris" :width="600" :height="400" :scales="{
        color: vvscale.color.default({ key: 'color', title: 'Color and Fill' }),
        fill: vvscale.fill.default({ key: 'color', alpha: 0.2 }),
        shape: vvscale.shape.default({ key: 'shape' })
    }">
    <VVGeomEllipse :x="d => d.Petal_Width" :y="d => d.Sepal_Length"
        :color="d => d.Species" :fill="d => d.Species" />
    <VVGeomPoint :x="d => d.Petal_Width" :y="d => d.Sepal_Length" :color="d => d.Species"
        :shape="d => d.Species" />
    <VVLegend :position-x="10" position-y="top" anchor-x="left">
        <VVGuide key="color" />
    </VVLegend>
    <VVLegend teleport="#legend-3">
        <VVGuide key="shape" :theme="{ key_size: 14 }" title="Shape" />
    </VVLegend>
</VVPlot>
<div id="legend-3"></div>` }}</pre-highlight>
            <div class="flex flex-row">
                <component :is="{ template: templates[3], props: Object.keys(vBind) }" v-bind="vBind" />
            </div>
            <hr>
            <p>
                Values of the same legend key appearance will be merged into a single legend entry, with labels joined
                by a semicolon.
            </p>
            <hr>
            <pre-highlight lang="html">{{templates[4] = `<VVPlot :data="letters" :width="600" :height="400">
    <VVAxisY :min="0" :expand-mult="0" />
    <VVGeomBar :x="d => d" :fill="Object.assign(d => d, { title: 'Alphabet' })"
        :scales="{ fill: vvscale.fill.custom((v) => ['blue', 'gold'][v % 2]) }" />
    <VVLegend position-x="center" position-y="top" />
</VVPlot>` }}</pre-highlight>
            <component :is="{ template: templates[4], props: Object.keys(vBind) }" v-bind="vBind" />
        </section>
    </article>

</template>
