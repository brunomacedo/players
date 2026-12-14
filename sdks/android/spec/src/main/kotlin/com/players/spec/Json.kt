package com.players.spec

import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.doubleOrNull

/** Igualdade JSON com números comparados pelo valor (0 == 0.0). `null` Kotlin conta como JSON null. */
fun jsonEquals(a: JsonElement?, b: JsonElement?): Boolean {
    val x = a ?: JsonNull
    val y = b ?: JsonNull
    if (x is JsonPrimitive && y is JsonPrimitive && !x.isString && !y.isString) {
        val dx = x.doubleOrNull
        val dy = y.doubleOrNull
        if (dx != null && dy != null) return dx == dy
    }
    return when {
        x is JsonObject && y is JsonObject ->
            x.keys == y.keys && x.keys.all { jsonEquals(x[it], y[it]) }
        x is JsonArray && y is JsonArray ->
            x.size == y.size && x.indices.all { jsonEquals(x[it], y[it]) }
        else -> x == y
    }
}

/** Lê um caminho com pontos ("config.modules.ads"). */
fun JsonElement.at(path: String): JsonElement? {
    var current: JsonElement? = this
    for (part in path.split('.')) {
        current = (current as? JsonObject)?.get(part) ?: return null
    }
    return current
}

val JsonElement?.asBoolean: Boolean get() = (this as? JsonPrimitive)?.booleanOrNull == true
val JsonElement?.asDouble: Double? get() = (this as? JsonPrimitive)?.takeIf { !it.isString }?.doubleOrNull
val JsonElement?.asString: String? get() = (this as? JsonPrimitive)?.takeIf { it.isString }?.content

fun JsonObject.with(vararg entries: Pair<String, JsonElement>): JsonObject =
    JsonObject(this + entries)
