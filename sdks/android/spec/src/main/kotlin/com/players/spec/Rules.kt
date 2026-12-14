package com.players.spec

import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive

/**
 * Linguagem de condições e valores da spec. Veja spec/README.md.
 * O contexto é um JsonObject plano (snapshot, derivados, config, event, key...).
 */
object Rules {
    /** "$caminho" vira o valor do contexto; o resto é literal. */
    fun resolve(value: JsonElement?, ctx: JsonObject): JsonElement? {
        if (value is JsonPrimitive && value.isString && value.content.startsWith("$")) {
            return ctx.at(value.content.substring(1))
        }
        return value
    }

    /** Literal/referência, ou lista `[{ when, value }]` (vale o primeiro que casar). */
    fun choose(spec: JsonElement?, ctx: JsonObject): JsonElement? {
        if (spec !is JsonArray) return resolve(spec, ctx)
        for (option in spec) {
            val o = option as JsonObject
            if (o["when"] == null || evaluate(o["when"], ctx)) return resolve(o["value"], ctx)
        }
        return null
    }

    fun evaluate(condition: JsonElement?, ctx: JsonObject): Boolean = when (condition) {
        null -> true
        is JsonPrimitive -> condition.asBoolean
        is JsonObject -> condition.entries.all { (key, expected) -> entry(key, expected, ctx) }
        else -> error("Condição inválida na spec: $condition")
    }

    private fun entry(key: String, expected: JsonElement, ctx: JsonObject): Boolean = when (key) {
        "all" -> (expected as JsonArray).all { evaluate(it, ctx) }
        "any" -> (expected as JsonArray).any { evaluate(it, ctx) }
        "not" -> !evaluate(expected, ctx)
        else -> {
            val actual = ctx.at(key)
            if (expected is JsonObject) {
                expected.entries.all { (op, arg) -> compare(op, actual, arg) }
            } else {
                jsonEquals(actual ?: JsonNull, expected)
            }
        }
    }

    private fun compare(op: String, actual: JsonElement?, arg: JsonElement): Boolean = when (op) {
        "in" -> (arg as JsonArray).any { jsonEquals(actual, it) }
        "gt" -> actual.asDouble?.let { it > arg.asDouble!! } == true
        "lt" -> actual.asDouble?.let { it < arg.asDouble!! } == true
        "exists" -> (actual != null && actual != JsonNull) == arg.asBoolean
        else -> error("Operador desconhecido na spec: \"$op\"")
    }
}
