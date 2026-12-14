package com.players.spec

import kotlin.math.roundToInt

/**
 * Grade de foco de spec/layout.json#rows. Algoritmo descrito em spec/README.md
 * e coberto por spec/conformance/focus.json.
 */
class FocusGrid(
    private val rows: List<List<String>>,
    private val isEnabled: (String) -> Boolean = { true },
    initial: String? = null,
) {
    var current: String? = null
        private set

    init {
        if (initial != null) focus(initial)
        ensureValid()
    }

    private fun enabledRow(r: Int) = rows.getOrNull(r).orEmpty().filter(isEnabled)

    private fun positionOf(id: String): Pair<Int, Int>? {
        for (r in rows.indices) {
            val c = enabledRow(r).indexOf(id)
            if (c >= 0) return r to c
        }
        return null
    }

    fun focus(id: String): Boolean {
        if (positionOf(id) == null) return false
        current = id
        return true
    }

    /** Move o foco ("up", "down", "left", "right"). Retorna o novo id ou null se não moveu. */
    fun move(direction: String): String? {
        val pos = current?.let(::positionOf) ?: return ensureValid()
        val (r, c) = pos
        val row = enabledRow(r)
        if (direction == "left" || direction == "right") {
            val next = row.getOrNull(c + if (direction == "right") 1 else -1) ?: return null
            current = next
            return next
        }
        val step = if (direction == "down") 1 else -1
        var target = r + step
        while (target in rows.indices) {
            val targetRow = enabledRow(target)
            if (targetRow.isNotEmpty()) {
                val ratio = if (row.size > 1) c.toDouble() / (row.size - 1) else 0.5
                current = targetRow[roundHalfUp(ratio * (targetRow.size - 1))]
                return current
            }
            target += step
        }
        return null
    }

    fun ensureValid(): String? {
        if (current?.let(::positionOf) != null) return current
        current = rows.flatten().firstOrNull(isEnabled)
        return current
    }

    // Mesmo arredondamento do Math.round do JavaScript (0.5 sobe).
    private fun roundHalfUp(x: Double): Int = kotlin.math.floor(x + 0.5).roundToInt()
}
