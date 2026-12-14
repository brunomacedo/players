package com.players.spec

import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive

data class MachineResult(val snapshot: JsonObject, val effects: List<JsonObject>)

/** Executa spec/state-machine.json. Funções puras. */
class Machine(private val spec: Spec) {
    private val derived: JsonObject get() = spec.stateMachine["derived"]!!.jsonObject

    /** Snapshot + derivados + config + evento: o contexto das condições. */
    fun context(snapshot: JsonObject, config: JsonObject, event: JsonObject? = null): JsonObject {
        val base = buildMap {
            putAll(snapshot)
            put("config", config)
            if (event != null) put("event", event)
        }
        var ctx = JsonObject(base)
        for ((name, condition) in derived) {
            ctx = ctx.with(name to JsonPrimitive(Rules.evaluate(condition, ctx)))
        }
        return ctx
    }

    fun derived(snapshot: JsonObject, config: JsonObject, name: String): Boolean =
        context(snapshot, config)[name].asBoolean

    /** Aplica um evento (`{ "type": ..., ... }`). Retorna o mesmo snapshot se nada mudou. */
    fun apply(snapshot: JsonObject, event: JsonObject, config: JsonObject): MachineResult {
        val type = event["type"]!!.jsonPrimitive.content
        val steps = spec.stateMachine["events"]!!.jsonObject[type]?.jsonArray ?: JsonArray(emptyList())
        var next = snapshot
        val effects = mutableListOf<JsonObject>()

        for (stepElement in steps) {
            val step = stepElement.jsonObject
            val ctx = context(next, config, event)
            if (step["when"] != null && !Rules.evaluate(step["when"], ctx)) continue
            step["reset"]?.let { reset ->
                val keep = reset.jsonObject["keep"]!!.jsonArray.map { it.jsonPrimitive.content }
                next = JsonObject(spec.initialSnapshot + keep.associateWith { next[it]!! })
            }
            step["set"]?.let { next = JsonObject(next + it.jsonObject) }
            step["assign"]?.let { assign ->
                next = JsonObject(
                    next + assign.jsonObject.mapValues { (_, ref) ->
                        Rules.resolve(ref, ctx) ?: kotlinx.serialization.json.JsonNull
                    },
                )
            }
            step["effects"]?.jsonArray?.forEach { effect ->
                effects += JsonObject(effect.jsonObject.mapValues { (_, v) -> Rules.resolve(v, ctx)!! })
            }
        }
        return MachineResult(if (jsonEquals(next, snapshot)) snapshot else next, effects)
    }
}
