package com.players.spec

import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive

/** Estado da UI necessário para as regras de entrada e de layout. */
data class UiState(
    val snapshot: JsonObject,
    val config: JsonObject,
    val controlsVisible: Boolean,
    val focused: String?,
)

/** Executa spec/input.json e o `activate` dos controles de spec/layout.json. */
class Input(private val spec: Spec, private val machine: Machine = Machine(spec)) {
    fun context(ui: UiState, key: String? = null): JsonObject =
        machine.context(ui.snapshot, ui.config).with(
            "key" to (key?.let(::JsonPrimitive) ?: JsonNull),
            "controlsVisible" to JsonPrimitive(ui.controlsVisible),
            "focused" to (ui.focused?.let(::JsonPrimitive) ?: JsonNull),
        )

    /** Primeira regra que casa, com `activateFocused` expandido. */
    fun decide(key: String, ui: UiState): List<JsonObject> {
        val ctx = context(ui, key)
        val rule = spec.input["rules"]!!.jsonArray.map { it.jsonObject }
            .firstOrNull { Rules.evaluate(it["when"], ctx) } ?: return emptyList()
        return rule["do"]!!.jsonArray.flatMap { element ->
            val command = element.jsonObject
            if (command["type"]?.jsonPrimitive?.content == "activateFocused") {
                ui.focused?.let { activate(it, ctx) } ?: emptyList()
            } else {
                listOf(resolveCommand(command, ctx))
            }
        }
    }

    /** Comandos do OK/clique num controle. */
    fun activate(id: String, ctx: JsonObject): List<JsonObject> =
        spec.control(id)?.get("activate")?.jsonArray?.map { resolveCommand(it.jsonObject, ctx) }
            ?: emptyList()

    private fun resolveCommand(command: JsonObject, ctx: JsonObject) =
        JsonObject(command.mapValues { (_, v) -> Rules.resolve(v, ctx) ?: JsonNull })
}
