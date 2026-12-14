package com.players.spec

/** 75 -> "1:15", 3725 -> "1:02:05". Mesmo formato do SDK web (packages/spec/src/format.ts). */
fun formatTime(seconds: Double): String {
    if (seconds.isNaN() || seconds < 0 || seconds.isInfinite()) return "0:00"
    val total = seconds.toLong()
    val h = total / 3600
    val m = (total % 3600) / 60
    val s = total % 60
    return if (h > 0) "%d:%02d:%02d".format(h, m, s) else "%d:%02d".format(m, s)
}
