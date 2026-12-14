package com.players.spec

import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive

/**
 * O que a tela mostra, calculado só da spec. Espelho de packages/spec/src/view.ts.
 * Casos: spec/conformance/ui.json.
 */
sealed class ViewOverlay(val id: String) {
    data class Logo(val src: String) : ViewOverlay("logo")
    data class AgeRating(val rating: String, val color: String, val text: String, val label: String) : ViewOverlay("ageRating")
    data class AdLabel(val text: String) : ViewOverlay("adLabel")
    data object Spinner : ViewOverlay("spinner")
    data class Error(val text: String, val code: String?) : ViewOverlay("error")

    fun toJson(): JsonObject = JsonObject(
        mapOf("id" to JsonPrimitive(id)) + when (this) {
            is Logo -> mapOf("src" to JsonPrimitive(src))
            is AgeRating -> mapOf(
                "rating" to JsonPrimitive(rating),
                "color" to JsonPrimitive(color),
                "text" to JsonPrimitive(text),
                "label" to JsonPrimitive(label),
            )
            is AdLabel -> mapOf("text" to JsonPrimitive(text))
            Spinner -> emptyMap()
            is Error -> mapOf("text" to JsonPrimitive(text), "code" to (code?.let(::JsonPrimitive) ?: JsonNull))
        },
    )
}

sealed class ViewControl(val id: String) {
    data class Track(
        val controlId: String,
        val label: String,
        val focused: Boolean,
        val progress: Double,
        val current: String,
        val duration: String,
    ) : ViewControl(controlId)

    data class LiveBadge(val controlId: String, val text: String) : ViewControl(controlId)

    data class Button(val controlId: String, val icon: String, val label: String, val focused: Boolean) :
        ViewControl(controlId)

    fun toJson(): JsonObject = JsonObject(
        when (this) {
            is Track -> mapOf(
                "id" to JsonPrimitive(id),
                "kind" to JsonPrimitive("seekbar"),
                "variant" to JsonPrimitive("track"),
                "label" to JsonPrimitive(label),
                "focused" to JsonPrimitive(focused),
                "progress" to JsonPrimitive(progress),
                "current" to JsonPrimitive(current),
                "duration" to JsonPrimitive(duration),
            )
            is LiveBadge -> mapOf(
                "id" to JsonPrimitive(id),
                "kind" to JsonPrimitive("seekbar"),
                "variant" to JsonPrimitive("liveBadge"),
                "text" to JsonPrimitive(text),
            )
            is Button -> mapOf(
                "id" to JsonPrimitive(id),
                "kind" to JsonPrimitive("button"),
                "icon" to JsonPrimitive(icon),
                "label" to JsonPrimitive(label),
                "focused" to JsonPrimitive(focused),
            )
        },
    )
}

/** `controls == null`: controles escondidos. Uma lista por linha de spec/layout.json#rows. */
data class View(val overlays: List<ViewOverlay>, val controls: List<List<ViewControl>>?) {
    fun toJson(): JsonObject = JsonObject(
        mapOf(
            "overlays" to JsonArray(overlays.map { it.toJson() }),
            "controls" to (controls?.let { rows -> JsonArray(rows.map { row -> JsonArray(row.map { it.toJson() }) }) } ?: JsonNull),
        ),
    )
}

class Views(private val spec: Spec, private val input: Input = Input(spec)) {
    /** `content`: config de conteúdo já validada (ageRating etc.), ou null. */
    fun build(ui: UiState, content: JsonObject?): View {
        val ctx = input.context(ui)
        val strings = spec.strings(ui.config["locale"]?.asString ?: "pt-BR")
        val overlays = mutableListOf<ViewOverlay>()
        for (element in spec.overlays) {
            val overlay = element.jsonObject
            if (!Rules.evaluate(overlay["visible"], ctx)) continue
            when (overlay["id"]!!.jsonPrimitive.content) {
                "logo" -> overlays += ViewOverlay.Logo(ui.config.at("theme.logoUrl")?.asString ?: "")
                "ageRating" -> ageRating(overlay, content, strings)?.let { overlays += it }
                "adLabel" -> overlays += ViewOverlay.AdLabel(strings["ad"] ?: "")
                "spinner" -> overlays += ViewOverlay.Spinner
                "error" -> overlays += ViewOverlay.Error(strings["error"] ?: "", ui.snapshot["errorCode"]?.asString)
            }
        }
        val visibility = spec.layout["controlsVisibility"]!!.jsonObject
        val show = ui.controlsVisible && !Rules.evaluate(visibility["hiddenWhen"], ctx)
        return View(overlays, if (show) controls(ui, ctx, strings) else null)
    }

    private fun ageRating(overlay: JsonObject, content: JsonObject?, strings: Map<String, String>): ViewOverlay? {
        val rating = content?.get("ageRating")?.takeIf { it != JsonNull }?.jsonObject ?: return null
        val value = rating["rating"]!!.jsonPrimitive.content
        val entry = spec.ageRatings[rating["system"]?.asString ?: "BR"]?.jsonObject?.get(value)?.jsonObject
        val label = entry?.let {
            format(strings[it["label"]?.asString] ?: "", mapOf("age" to (it["age"]?.jsonPrimitive?.content ?: "")))
        } ?: ""
        val separator = overlay["descriptorsSeparator"]?.asString ?: ", "
        val descriptors = rating["descriptors"]?.jsonArray?.joinToString(separator) { it.jsonPrimitive.content } ?: ""
        val fallback = if (overlay["textWhenNoDescriptors"]?.asString == "label") label else ""
        return ViewOverlay.AgeRating(value, entry?.get("color")?.asString ?: "", descriptors.ifEmpty { fallback }, label)
    }

    private fun controls(ui: UiState, ctx: JsonObject, strings: Map<String, String>): List<List<ViewControl>> {
        val current = ui.snapshot["currentTime"].asDouble ?: 0.0
        val duration = ui.snapshot["duration"].asDouble ?: 0.0
        return spec.rows.map { row ->
            row.mapNotNull { id ->
                val control = spec.control(id) ?: return@mapNotNull null
                if (!Rules.evaluate(control["visible"], ctx)) return@mapNotNull null
                val label = strings[stringOf(Rules.choose(control["label"], ctx))] ?: id
                val focused = ui.focused == id
                if (control["kind"]?.asString == "seekbar") {
                    if (Rules.choose(control["variant"], ctx).asString == "liveBadge") {
                        return@mapNotNull ViewControl.LiveBadge(id, strings["live"] ?: "")
                    }
                    val progress = if (duration > 0 && duration.isFinite()) (current / duration).coerceIn(0.0, 1.0) else 0.0
                    return@mapNotNull ViewControl.Track(id, label, focused, progress, formatTime(current), formatTime(duration))
                }
                if (!Rules.evaluate(control["enabled"], ctx)) return@mapNotNull null
                ViewControl.Button(id, stringOf(Rules.choose(control["icon"], ctx)), label, focused)
            }
        }
    }

    private fun stringOf(element: JsonElement?): String = (element as? JsonPrimitive)?.content ?: "null"
}
