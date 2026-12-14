package com.players.spec

/**
 * Cores no formato da spec (CSS): "#RGB", "#RRGGBB", "rgb(r,g,b)" e "rgba(r,g,b,a)".
 * Devolve ARGB (0xAARRGGBB), igual ao que o navegador desenha.
 */
object CssColor {
    fun parse(value: String): Long {
        val s = value.trim()
        if (s.startsWith("#")) {
            val hex = s.substring(1)
            val full = when (hex.length) {
                3 -> hex.map { "$it$it" }.joinToString("")
                6 -> hex
                else -> error("Cor inválida: $value")
            }
            return 0xFF000000L or full.toLong(16)
        }
        val match = Regex("""^rgba?\(([^)]*)\)$""").find(s) ?: error("Cor inválida: $value")
        val parts = match.groupValues[1].split(',').map { it.trim().toDouble() }
        require(parts.size == 3 || parts.size == 4) { "Cor inválida: $value" }
        val alpha = Math.round((parts.getOrElse(3) { 1.0 }).coerceIn(0.0, 1.0) * 255).toLong()
        val (r, g, b) = parts.take(3).map { it.toLong().coerceIn(0, 255) }
        return (alpha shl 24) or (r shl 16) or (g shl 8) or b
    }
}
