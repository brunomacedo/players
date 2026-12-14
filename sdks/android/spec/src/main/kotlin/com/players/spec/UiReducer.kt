package com.players.spec

import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive

/** Estado da UI do player (controles e foco). Veja spec/README.md#estado-da-ui. */
data class UiReducerState(
    val controlsVisible: Boolean,
    val focused: String?,
    /** Último valor de `layout.controlsVisibility.forceVisibleWhen` (para detectar a transição). */
    val forceVisible: Boolean,
)

data class UiResult(val state: UiReducerState, val effects: List<JsonObject>)

/**
 * Igual ao initUi/reduceUi do SDK web (packages/spec/src/ui-reducer.ts), coberto por
 * spec/conformance/ui-reducer.json. Eventos e efeitos são JSON no mesmo formato da web:
 * eventos `key`, `activate`, `focus`, `reveal`, `seekTo`, `timer`, `sync`; efeitos
 * `startTimer`/`cancelTimer` (timer "hideControls") e comandos do player em segundos.
 */
class UiReducer(private val spec: Spec, private val input: Input = Input(spec)) {
    private val visibility = spec.layout["controlsVisibility"]!!.jsonObject

    fun init(snapshot: JsonObject, config: JsonObject): UiResult {
        val start = UiReducerState(true, spec.initialFocus, false)
        val ctx = context(start, snapshot, config)
        val forceVisible = Rules.evaluate(visibility["forceVisibleWhen"], ctx)
        val state = start.copy(forceVisible = forceVisible, focused = grid(start.focused, ctx).current)
        return UiResult(state, if (forceVisible) emptyList() else listOf(hideTimer(ctx)))
    }

    fun reduce(state: UiReducerState, event: JsonObject, snapshot: JsonObject, config: JsonObject): UiResult {
        var next = state
        val effects = mutableListOf<JsonObject>()
        fun ctx() = context(next, snapshot, config)
        fun forced() = Rules.evaluate(visibility["forceVisibleWhen"], ctx())

        fun run(commands: List<JsonObject>) {
            for (command in commands) {
                when (val type = command["type"]!!.jsonPrimitive.content) {
                    "showControls" -> {
                        next = next.copy(controlsVisible = true)
                        if (!forced()) effects += hideTimer(ctx())
                    }
                    "hideControls" -> {
                        next = next.copy(controlsVisible = false)
                        effects += effect("cancelTimer", "timer" to JsonPrimitive(HIDE))
                    }
                    "moveFocus" -> {
                        val grid = grid(next.focused, ctx())
                        grid.move(command["direction"]!!.jsonPrimitive.content)
                        next = next.copy(focused = grid.current)
                    }
                    "seekBy" -> effects += effect(
                        "seekBy",
                        "seconds" to JsonPrimitive((command["steps"].asDouble ?: 0.0) * (config["seekStepSeconds"].asDouble ?: 0.0)),
                    )
                    else -> effects += effect(type)
                }
            }
        }
        val showControls = effect("showControls")

        when (event["type"]!!.jsonPrimitive.content) {
            "key" -> run(input.decide(event["key"]!!.jsonPrimitive.content, UiState(snapshot, config, next.controlsVisible, next.focused)))
            "activate" -> {
                val id = event["id"]!!.jsonPrimitive.content
                val enabled = isEnabled(id, ctx())
                if (enabled) next = next.copy(focused = id)
                run(listOf(showControls) + if (enabled) input.activate(id, ctx()) else emptyList())
            }
            "focus" -> {
                val id = event["id"]!!.jsonPrimitive.content
                if (isEnabled(id, ctx())) next = next.copy(focused = id)
            }
            "reveal" -> run(listOf(showControls))
            "seekTo" -> {
                run(listOf(showControls))
                val duration = snapshot["duration"].asDouble ?: 0.0
                if (duration > 0) effects += effect("seek", "seconds" to JsonPrimitive(event["fraction"].asDouble!! * duration))
            }
            "timer" -> if (!forced()) next = next.copy(controlsVisible = false)
            "sync" -> Unit
        }

        // Depois de todo evento: foco num controle habilitado e transição de "sempre visível".
        next = next.copy(focused = grid(next.focused, ctx()).current)
        val forceVisible = forced()
        if (forceVisible && !next.forceVisible) {
            next = next.copy(controlsVisible = true)
            effects += effect("cancelTimer", "timer" to JsonPrimitive(HIDE))
        } else if (!forceVisible && next.forceVisible) {
            effects += hideTimer(ctx())
        }
        return UiResult(next.copy(forceVisible = forceVisible), effects)
    }

    private fun context(state: UiReducerState, snapshot: JsonObject, config: JsonObject) =
        input.context(UiState(snapshot, config, state.controlsVisible, state.focused))

    private fun isEnabled(id: String, ctx: JsonObject): Boolean {
        val control = spec.control(id) ?: return false
        return Rules.evaluate(control["visible"], ctx) && Rules.evaluate(control["enabled"], ctx)
    }

    private fun grid(focused: String?, ctx: JsonObject) = FocusGrid(spec.rows, { isEnabled(it, ctx) }, focused)

    private fun hideTimer(ctx: JsonObject) = effect(
        "startTimer",
        "timer" to JsonPrimitive(HIDE),
        "seconds" to JsonPrimitive(Rules.choose(visibility["autoHideAfterSeconds"], ctx).asDouble ?: 0.0),
    )

    private fun effect(type: String, vararg fields: Pair<String, JsonElement>) =
        JsonObject(mapOf("type" to JsonPrimitive(type)) + fields)

    private companion object {
        const val HIDE = "hideControls"
    }
}
