export { serializeSVG, exportSVG } from '#src/core/utils.js'

class AsisString extends String {
    static #cache = new Map()
    constructor(str) {
        const x = String(str)
        if (new.target.#cache.has(x)) {
            return new.target.#cache.get(x)
        }
        super(x)
        new.target.#cache.set(x, this)
    }
}
class AsisNumber extends Number {
    static #cache = new Map()
    constructor(num) {
        const n = Number(num)
        if (new.target.#cache.has(n)) {
            return new.target.#cache.get(n)
        }
        super(n)
        new.target.#cache.set(n, this)
    }
}
export class Asis {
    static #cache = new Map()
    constructor(value) {
        if (typeof value === 'string' || value instanceof String) {
            return new AsisString(value)
        }
        if (typeof value === 'number' || value instanceof Number) {
            return new AsisNumber(value)
        }
        throw new Error("Unsupported type")
    }
    static [Symbol.hasInstance](obj) {
        return obj instanceof AsisString || obj instanceof AsisNumber
    }
}

export class EnumElement {
    constructor(label, value, level) {
        this.label = label
        this.value = value
        this.level = level
    }
    toString() {
        return this.label
    }
    valueOf() {
        return this.value
    }
    toJSON() {
        return this.label
    }
}

export class EnumLevel extends Array {
    /**
     * return:
     *   x if x is a EnumLevel
     *   new EnumLevel from distinct values of x, ordered by natural order, if x is iterable
     *   new EnumLevel from keys of x, orderd by coresponing values, if x is an object
     * @param {*} x
     * @param {function} [sortkey]
     * @returns {EnumLevel}
     */
    static from(x) {
        if (x instanceof this) return x
        if (x[Symbol.iterator]) {
            let lvl = unique(Array.from(x).filter(x => !(x instanceof Asis) && x != null).map(x => String(x))).sort((a, b) => compare(a, b, { numeric: true }))
            return new this(...lvl)
        } else if (typeof x === 'object') {
            let lvl = Object.keys(x).map(x => String(x)).sort((a, b) => compare(x[a], x[b]))
            return new this(...lvl)
        }
        throw new Error(`Invalid level values: ${x}`)
    }
    /**
     * Check if two EnumLevel are equal, i.e. they have the same labels in the same order
     * @param {string[]} level
     */
    static isEqual(a, b) {
        if (a instanceof this && b instanceof this) {
            return a.length === b.length && Array(a.length).fill().every((_, i) => a[i].label === b[i].label)
        }
    }
    /**
     * build a EnumLevel
     * @param {string[]} level
     */
    constructor(...level) {
        level = level.map((x, i) => new EnumElement(String(x), i))
        level.forEach(l => l.level = level)
        level.mapping = Object.fromEntries(level.map(fct => [fct, fct]))
        Object.setPrototypeOf(level, new.target.prototype)
        return level
    }
    /**
     * get the level instance by index or key
     * @param {(number|string)} idx 
     * @returns {EnumElement}
     */
    getItem(idx) {
        if (typeof idx === 'number' || idx instanceof Number) {
            return this[idx]
        } else {
            return this.mapping[idx]
        }
    }
    /**
     * convert an array to a GEnum array
     * @param {string[]} arr array to be converted, preferably a string array (items of other types will be converted to string)
     * @returns {EnumElement[]}
     */
    apply(arr) {
        let result = arr.map(x => x instanceof Asis ? x : this.mapping[x])
        result.level = this
        return result
    }
}

export function is_continuous(x) {
    return typeof x === 'number' || x instanceof Number || x instanceof Date
}
export function is_categorical(v) {
    return typeof v === 'string' ||
        typeof v === 'boolean' ||
        typeof v === 'symbol' ||
        typeof v === 'object' && v !== null && typeof v.valueOf() !== 'number' && typeof v.valueOf() !== 'bigint'
}

/**
 * Add two numeric values, with special handling of semantic values.
 *  - If `a` is `null` or `undefined`, return `a`.
 *  - If `a` is a `Date`, return a new `Date` with the time value of `a` plus `b`.
 *  - Otherwise, return the sum of `a` and `b`.
 * @param {number|Date|null|undefined} a The first value to add.
 * @param {number} b The second value to add.
 * @returns The sum of the two values.
 */
export function plus(a, b = 0) {
    if (b == 0 || a == null) return a
    if (a instanceof Date) return new a.constructor(+a + b)
    return +a + b
}

export const numutils = {
    min(arr, { na_rm = true, infinity_rm = true } = {}) {
        if (na_rm) arr = arr.filter(is_continuous)
        if (infinity_rm) arr = arr.filter(x => isFinite(x))
        return Array.from(arr).reduce((a, b) => a < b ? a : b, Infinity)
    },
    max(arr, { na_rm = true, infinity_rm = true } = {}) {
        if (na_rm) arr = arr.filter(is_continuous)
        if (infinity_rm) arr = arr.filter(x => isFinite(x))
        return Array.from(arr).reduce((a, b) => a > b ? a : b, -Infinity)
    },
    sum(arr, { na_rm = true, infinity_rm = true } = {}) {
        if (na_rm) arr = arr.filter(is_continuous)
        if (infinity_rm) arr = arr.filter(x => isFinite(x))
        return Array.from(arr).reduce((a, b) => a + b, 0)
    },
    diff(arr, { na_rm = true, infinity_rm = true } = {}) {
        if (na_rm) arr = arr.filter(is_continuous)
        if (infinity_rm) arr = arr.filter(x => isFinite(x))
        return Array.from(arr).slice(1).map((v, i) => v - arr[i])
    },
    mean(arr, { na_rm = true, infinity_rm = true } = {}) {
        if (na_rm) arr = arr.filter(is_continuous)
        if (infinity_rm) arr = arr.filter(x => isFinite(x))
        if (arr.length == 0) return NaN
        return Array.from(arr).reduce((a, v) => a + v, 0) / arr.length
    },
    sd(arr, { na_rm = true, infinity_rm = true } = {}) {
        if (na_rm) arr = arr.filter(is_continuous)
        if (infinity_rm) arr = arr.filter(x => isFinite(x))
        if (arr.length <= 1) return NaN
        let mean = Array.from(arr).reduce((a, v) => a + v, 0) / arr.length
        return Math.sqrt(Array.from(arr).reduce((a, v) => a + (v - mean) ** 2, 0) / (arr.length - 1))
    },
    quantile(arr, p, { na_rm = true, infinity_rm = true } = {}) {
        if (na_rm) arr = arr.filter(is_continuous)
        if (infinity_rm) arr = arr.filter(x => isFinite(x))
        if (arr.length == 0) return NaN
        arr = Array.from(arr).sort((a, b) => a - b)
        let idx = (arr.length - 1) * p,
            lo = Math.floor(idx), hi = Math.ceil(idx)
        if (lo == hi) return arr[lo]
        return arr[lo] * (hi - idx) + arr[hi] * (idx - lo)
    },
    extent(arr, { na_rm = true, infinity_rm = true } = {}) {
        if (na_rm) arr = arr.filter(is_continuous)
        if (infinity_rm) arr = arr.filter(x => isFinite(x))
        if (arr.length == 0) return new Array(2)
        let min = Array.from(arr).reduce((a, b) => a < b ? a : b, Infinity),
            max = Array.from(arr).reduce((a, b) => a > b ? a : b, -Infinity)
        return Object.assign([min, max], { min, max })
    }
}

export const vecutils = {
    coalesce(value, defaultValue) {
        if (Array.isArray(defaultValue)) {
            if (!Array.isArray(value) || value.length != defaultValue.length) throw new Error('Value and defaultValue must be arrays of the same length')
            return value.map((v, i) => v == null ? defaultValue[i] : v)
        }
        if (Array.isArray(value)) return value.map(v => v ?? defaultValue)
        return value ?? defaultValue
    },
    /* vectorized summation of numbers */
    sum(...values) {
        if (values.some(x => x == null)) return null
        if (values.some(x => !Array.isArray(x) && typeof x != 'number'))
            throw new Error('Arguments must be numbers or arrays')
        let nums = values.filter(x => !Array.isArray(x)).reduce((s, a) => +a + s, 0)
        values = values.filter(x => Array.isArray(x))
        if (values.length == 0)
            return [nums]
        let length = values[0].length
        if (values.some(v => v.length != length))
            throw new Error('Arrays must have the same length')
        return Array.from({ length }, (_, i) => values.reduce((s, a) => +(a[i] ?? undefined) + s, nums))
    },
    /* vectorized opposite of numbers */
    opposite(value) {
        if (value == null) return null
        if (!Array.isArray(value) && typeof value != 'number')
            throw new Error('Arguments must be numbers or arrays')
        if (Array.isArray(value))
            return value.map(v => v == null ? v : -v)
        return -value
    },
    /* vectorized concat of strings */
    concat(...values) {
        if (values.some(x => x == null)) return null
        let arrs = values.filter(x => Array.isArray(x))
        if (arrs.length == 0) return [values.join('')]
        if (values.some(v => v.length == 0))
            return []
        let length = arrs[0].length
        if (arrs.some(v => v.length != length))
            throw new Error('Arrays must have the same length')
        return Array.from({ length }, (_, i) => values.map(a => Array.isArray(a) ? a[i] : a).join(''))
    },
    /* vectorized function application */
    apply(func, ...values) {
        if (values.some(x => x == null)) return null
        let arrs = values.filter(x => Array.isArray(x))
        if (arrs.length == 0) return [func(...values)]
        if (values.some(v => v.length == 0))
            return []
        let length = arrs[0].length
        if (arrs.some(v => v.length != length))
            throw new Error('Arrays must have the same length')
        return Array.from({ length }, (_, i) => func(...values.map(a => Array.isArray(a) ? a[i] : a)))
    }
}

/**
 * (shallow) merge array of objects, from left to right
 * `undefined` will be ignored
 * `null` will reset the merge
 * @param {Array} arr
 * @returns {Object|null}
 */
export function obj_merge(...arr) {
    arr = arr.filter(x => x !== undefined)
    if (arr.length == 0) return undefined
    arr = arr.slice(arr.findIndex(x => x == null) + 1)
    if (arr.length == 0) return null
    return arr.reduce((a, c) => {
        for (let k in c) {
            if (c[k] !== undefined) a[k] = c[k]
        }
        return a
    }, {})
}

/**
 * concatenate strings, with special handling of `undefined` and `null`
 * - if any argument is `undefined`, return `undefined`
 * - else if any argument is `null`, return `null`
 * - else return concatenated string
 * @param  {...(string|undefined|null)} args
 * @returns {string|undefined|null}
 */
export function str_c(...args) {
    if (args.some(x => x === undefined)) return undefined
    if (args.some(x => x === null)) return null
    return args.join('')
}

/**
 * return unique values in an array
 * @param {Array} arr 
 * @param {function} [key] function to get the key of an item, default to identity function
 * @param {function} [priority] function to get the priority of an item when there are duplicate keys, default to keep the first one
 * @returns {Array}
 */
export function unique(arr, key = null, priority = null) {
    let map = new Map()
    for (let i in arr) {
        let k = key ? key(arr[i]) : arr[i]
        if (!map.has(k)) map.set(k, arr[i])
        else if (priority) map.set(k, priority(map.get(k), arr[i]))
    }
    return Array.from(map.values())
}

/**
 * natural comparation of two item
 * @param {*} a 
 * @param {*} b 
 * @returns {number}
 */
function compare(a, b, { numeric = false } = {}) {
    if (typeof a != 'number' || typeof b != 'number')
        return String(a).localeCompare(String(b), undefined, { numeric })
    return a - b
}

/**
 * turn out-of-bounds values to NaN
 * @param {number} value 
 * @param {Object} option 
 * @param {number} option.min lower bound
 * @param {number} option.max upper bound
 * @returns {number}
 */
export function oob_censor(value, { min, max }) {
    if (value < min || value > max) return NaN
    return value
}
/**
 * turn out-of-bounds values to bounds
 * @param {number} value 
 * @param {Object} option 
 * @param {number} option.min lower bound
 * @param {number} option.max upper bound
 * @returns {number}
 */
export function oob_squish_any(value, { min, max }) {
    if (value < min) return min
    if (value > max) return max
    return value
}
/**
 * turn infinite values to bounds
 * @param {number} value 
 * @param {Object} option 
 * @param {number} option.min lower bound
 * @param {number} option.max upper bound
 * @returns {number}
 */
export function oob_squish_infinite(value, { min, max }) {
    if (value == -Infinity) return min
    if (value == Infinity) return max
    return value
}

/**
 * test deep equality between two values
 * @param {*} a 
 * @param {*} b 
 * @param {function(*, *, number): boolean | undefined} [comparer] optional comparer function, will be applied before deep comparison, should return true/false or undefined (to continue deep comparison)
 * @param {number} [level=0] the current depth of the comparison
 * @returns {boolean}
 */
export function deepEqual(a, b, comparer, level = 0) {
    if (level > 25) throw new Error('deepEqual: maximum recursion depth exceeded')
    if (comparer != null && typeof comparer !== 'function')
        throw new Error('comparer must be a function')
    if (a === b) return true
    if (comparer != null) {
        let res = comparer(a, b, level)
        if (res === true || res === false || res instanceof Boolean) return Boolean(res)
    }
    if (typeof a !== 'object' || typeof b !== 'object' || a == null || b == null) return false
    let aKeys = Object.keys(a), bKeys = Object.keys(b)
    if (aKeys.length !== bKeys.length) return false
    for (let key of aKeys) {
        if (!deepEqual(a[key], b[key], comparer, level + 1)) return false
    }
    return true
}

/**
 * Create a shallow categorical representation for a list of object.
 * @param {object[]} array
 * @param {function} [comparer] optional comparer function, will be passed to `deepEqual` to decide equality.
 * @returns {number[]} result
 * @returns {Array[]} result.categories
 */
export function categorize(array, comparer) {
    if (!Array.isArray(array)) throw new Error('Argument must be an array')
    let categories = [], result = []
    for (let i = 0; i < array.length; i++) {
        let obj = array[i]
        let idx = categories.findIndex(cat => deepEqual(cat, obj, comparer))
        if (idx === -1) {
            categories.push(obj)
            idx = categories.length - 1
        }
        result.push(idx)
    }
    result.categories = categories
    return result
}


/**
 * Create a categorical representation for lists of data.
 * i.e. `categorize` for multiple arrays
 * @param  {...any} arrays
 * @returns {number[]} result
 * @returns {Array[]} result.categories
 */
export function interaction(...arrays) {
    if (arrays.length == 0) return null
    let length = arrays.filter(x => Array.isArray(x)).reduce((l, arr) => {
        if (Array.isArray(arr)) {
            if (l == null) return arr.length
            if (l != arr.length) throw new Error('Arrays must have the same length')
        }
        return l
    }, null) ?? 0
    let categories = [], result = []
    for (let i = 0; i < length; i++) {
        let arr = arrays.map(x => Array.isArray(x) ? x[i] : x)
        let idx = categories.findIndex(x => x.every((v, j) => v === arr[j]))
        if (idx === -1) {
            categories.push(arr)
            idx = categories.length - 1
        }
        result.push(idx)
    }
    result.categories = categories
    return result
}

/**
 * Create a categorical representation for lists of data.
 * i.e. `interaction` with key names
 * @param {Object} arrays
 * @returns {number[]} result
 * @returns {object[]} result.categories
 */
export function intraaction(arrays) {
    if (Object.keys(arrays).length == 0) return null
    let length = Object.values(arrays).filter(x => Array.isArray(x)).reduce((l, arr) => {
        if (Array.isArray(arr)) {
            if (l == null) return arr.length
            if (l != arr.length) throw new Error('Arrays must have the same length')
        }
        return l
    }, null) ?? 0
    let keys = Object.keys(arrays)
    let categories = [], result = []
    for (let i = 0; i < length; i++) {
        let arr = Object.fromEntries(keys.map(k => [k, Array.isArray(arrays[k]) ? arrays[k][i] : arrays[k]]))
        let idx = categories.findIndex(x => keys.every(k => x[k] === arr[k]))
        if (idx === -1) {
            categories.push(arr)
            idx = categories.length - 1
        }
        result.push(idx)
    }
    result.categories = categories
    return result
}

/**
 * Turn dict of arrays into array of dicts
 * @param {Object} arrays dict of arrays
 * @returns {object[]} array of dicts
 */
export function intrazip(arrays) {
    if (Object.keys(arrays).length == 0) return []
    let length = Object.values(arrays).filter(x => Array.isArray(x)).reduce((l, arr) => {
        if (Array.isArray(arr)) {
            if (l == null) return arr.length
            if (l != arr.length) throw new Error('Arrays must have the same length')
        }
        return l
    }, null) ?? 0
    return Array.from({ length }, (_, i) => Object.fromEntries(Object.keys(arrays).map(k => [k, Array.isArray(arrays[k]) ? arrays[k][i] : arrays[k]])))
}
