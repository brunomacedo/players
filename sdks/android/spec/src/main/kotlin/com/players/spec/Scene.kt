package com.players.spec

import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.jsonObject

/** Sombra de texto, em pixels de referência. */
data class SceneShadow(val color: String, val blur: Double, val y: Double)

/**
 * Item da lista de desenho. Espelho de packages/spec/src/scene.ts: coordenadas em pixels de
 * referência (altura 1080); o renderizador multiplica pela escala e só desenha.
 * Casos: spec/conformance/scene.json.
 */
data class SceneItem(
    val id: String,
    val kind: String,
    val x: Double,
    val y: Double,
    /** null = largura do texto + 2 * padX; `x` é o ponto de `anchor`. */
    val w: Double?,
    val h: Double,
    val color: String? = null,
    val background: String? = null,
    val radius: Double? = null,
    val opacity: Double? = null,
    val scale: Double? = null,
    val text: String? = null,
    val fontSize: Double? = null,
    val bold: Boolean? = null,
    val align: String? = null,
    val anchor: String? = null,
    val padX: Double? = null,
    val shadow: SceneShadow? = null,
    val src: String? = null,
    val icon: String? = null,
    val iconSize: Double? = null,
    val track: String? = null,
    val stroke: Double? = null,
    val periodMs: Double? = null,
    val target: String? = null,
    val seek: Boolean? = null,
    val focused: Boolean? = null,
    val label: String? = null,
) {
    /** Mesmo formato do JSON de scene.json: campos ausentes ficam fora; `w` sempre presente. */
    fun toJson(): JsonObject {
        val map = linkedMapOf<String, JsonElement>(
            "id" to JsonPrimitive(id),
            "kind" to JsonPrimitive(kind),
            "x" to JsonPrimitive(x),
            "y" to JsonPrimitive(y),
            "w" to (w?.let(::JsonPrimitive) ?: JsonNull),
            "h" to JsonPrimitive(h),
        )
        fun put(key: String, value: Any?) {
            when (value) {
                null -> Unit
                is String -> map[key] = JsonPrimitive(value)
                is Number -> map[key] = JsonPrimitive(value)
                is Boolean -> map[key] = JsonPrimitive(value)
                is SceneShadow -> map[key] = JsonObject(
                    mapOf("color" to JsonPrimitive(value.color), "blur" to JsonPrimitive(value.blur), "y" to JsonPrimitive(value.y)),
                )
            }
        }
        put("color", color); put("background", background); put("radius", radius); put("opacity", opacity)
        put("scale", scale); put("text", text); put("fontSize", fontSize); put("bold", bold); put("align", align)
        put("anchor", anchor); put("padX", padX); put("shadow", shadow); put("src", src); put("icon", icon)
        put("iconSize", iconSize); put("track", track); put("stroke", stroke); put("periodMs", periodMs)
        put("target", target); put("seek", seek); put("focused", focused); put("label", label)
        return JsonObject(map)
    }

    companion object {
        /** Todos os tipos. O renderizador Compose precisa desenhar cada um (gate de paridade). */
        val KINDS = listOf("gradient", "image", "rect", "text", "button", "spinner")
    }
}

class Scenes(private val spec: Spec) {
    private val theme = spec.theme

    private fun size(name: String): Double =
        theme.at("sizes.$name").asDouble ?: error("spec/theme.json: tamanho \"$name\" não existe")

    private fun color(name: String): String? = theme.at("colors.$name")?.asString

    /** `width`: largura do player em pixels de referência (larguraReal / escala). */
    fun build(view: View, config: JsonObject, width: Double? = null): List<SceneItem> =
        Builder(view, config, width ?: theme.at("reference.width").asDouble!!).build()

    private inner class Builder(val view: View, config: JsonObject, val w: Double) {
        val h = theme.at("reference.height").asDouble!!
        val primary = config.at("theme.primaryColor")?.asString ?: "#E50914"
        val textColor = config.at("theme.textColor")?.asString ?: "#FFFFFF"
        val shadow = SceneShadow(color("textShadow") ?: "rgba(0,0,0,0.8)", size("textShadowBlur"), size("textShadowOffsetY"))

        fun build(): List<SceneItem> {
            val items = mutableListOf<SceneItem>()
            if (view.controls != null) {
                val gh = size("gradientHeight")
                items += SceneItem("gradient", "gradient", 0.0, h - gh, w, gh, color = color("overlayGradientFrom"))
            }
            for (overlay in view.overlays) items += overlay(overlay)
            view.controls?.let { items += controls(it) }
            return items
        }

        fun overlay(overlay: ViewOverlay): List<SceneItem> {
            val edgeX = size("edgeX")
            val edgeY = size("edgeY")
            return when (overlay) {
                is ViewOverlay.Logo -> {
                    val lw = size("logoMaxWidth")
                    listOf(
                        SceneItem(
                            "logo", "image", w - edgeX - lw, edgeY, lw, size("logoMaxHeight"),
                            src = overlay.src, align = "right", opacity = theme.at("opacity.logo").asDouble,
                        ),
                    )
                }
                is ViewOverlay.AgeRating -> {
                    val badge = size("badgeSize")
                    val line = size("lineHeightBody")
                    val textX = edgeX + badge + size("buttonGap")
                    listOf(
                        SceneItem("ageRating.badge", "rect", edgeX, edgeY, badge, badge, color = overlay.color, radius = size("badgeRadius")),
                        SceneItem(
                            "ageRating.rating", "text", edgeX, edgeY, badge, badge,
                            text = overlay.rating, fontSize = size("badgeFont"), bold = true, align = "center",
                            color = color("badgeText"), label = overlay.label,
                        ),
                        SceneItem(
                            "ageRating.text", "text", textX, edgeY + (badge - line) / 2,
                            w - textX - edgeX - size("logoMaxWidth") - size("buttonGap"), line,
                            text = overlay.text, fontSize = size("fontBody"), align = "left", color = textColor, shadow = shadow,
                        ),
                    )
                }
                is ViewOverlay.AdLabel -> listOf(label("adLabel", overlay.text, edgeX, edgeY, "left", color("labelBackground")))
                ViewOverlay.Spinner -> {
                    val d = size("spinnerSize")
                    listOf(
                        SceneItem(
                            "spinner", "spinner", w / 2 - d / 2, h / 2 - d / 2, d, d,
                            color = primary, track = color("spinnerTrack"), stroke = size("spinnerStroke"),
                            periodMs = theme.at("durationsMs.spinnerTurn").asDouble,
                        ),
                    )
                }
                is ViewOverlay.Error -> {
                    val body = size("lineHeightBody")
                    val small = size("lineHeightSmall")
                    val gap = size("errorCodeGap")
                    val total = body + if (overlay.code != null) gap + small else 0.0
                    val x = size("errorMarginX")
                    val top = h / 2 - total / 2
                    buildList {
                        add(
                            SceneItem(
                                "error.text", "text", x, top, w - 2 * x, body,
                                text = overlay.text, fontSize = size("fontBody"), align = "center", color = textColor, shadow = shadow,
                            ),
                        )
                        if (overlay.code != null) {
                            add(
                                SceneItem(
                                    "error.code", "text", x, top + body + gap, w - 2 * x, small,
                                    text = overlay.code, fontSize = size("fontSmall"), align = "center", color = textColor,
                                    opacity = theme.at("opacity.errorCode").asDouble, shadow = shadow,
                                ),
                            )
                        }
                    }
                }
            }
        }

        fun label(id: String, text: String, x: Double, y: Double, anchor: String, background: String?, bold: Boolean = false) =
            SceneItem(
                id, "text", x, y, null, size("lineHeightSmall") + 2 * size("labelPaddingY"),
                text = text, fontSize = size("fontSmall"), bold = bold, align = "center", anchor = anchor,
                padX = size("labelPaddingX"), background = background, radius = size("badgeRadius"), color = textColor,
            )

        fun rowHeight(control: ViewControl): Double = when (control) {
            is ViewControl.Button -> size("buttonSize")
            is ViewControl.LiveBadge -> size("lineHeightSmall") + 2 * size("labelPaddingY")
            is ViewControl.Track -> maxOf(size("lineHeightBody"), size("seekbarFocusedHeight") + 2 * size("seekbarFocusRing"))
        }

        fun controls(rows: List<List<ViewControl>>): List<SceneItem> {
            val out = ArrayDeque<List<SceneItem>>()
            var bottom = h - size("edgeY")
            for (row in rows.reversed()) {
                if (row.isEmpty()) continue
                val rh = row.maxOf(::rowHeight)
                out.addFirst(row(row, bottom - rh, rh))
                bottom -= rh + size("seekbarGap")
            }
            return out.flatten()
        }

        fun row(row: List<ViewControl>, y: Double, rh: Double): List<SceneItem> {
            val edgeX = size("edgeX")
            val slot = size("buttonSize") + 2 * size("buttonGap")
            val timeW = size("timeWidth")
            val trackFixed = 2 * timeW
            val hasTrack = row.any { it is ViewControl.Track }
            require(row.none { it is ViewControl.LiveBadge } || row.size == 1) {
                "spec/layout.json: o selo AO VIVO precisa ficar sozinho na linha"
            }
            val buttons = row.count { it is ViewControl.Button }
            val trackW = (w - 2 * edgeX) - buttons * slot - trackFixed
            var x = if (hasTrack) edgeX else w / 2 - buttons * slot / 2
            val items = mutableListOf<SceneItem>()
            for (control in row) {
                when (control) {
                    is ViewControl.Button -> {
                        val d = size("buttonSize")
                        items += SceneItem(
                            control.id, "button", x + size("buttonGap"), y + (rh - d) / 2, d, d,
                            icon = control.icon, iconSize = size("iconSize"), color = textColor,
                            background = if (control.focused) primary else color("buttonIdle"),
                            scale = if (control.focused) size("focusScale") else 1.0,
                            target = control.id, focused = control.focused, label = control.label,
                        )
                        x += slot
                    }
                    is ViewControl.LiveBadge ->
                        items += label(control.id, control.text, w / 2, y + (rh - rowHeight(control)) / 2, "center", primary, bold = true)
                    is ViewControl.Track -> {
                        val line = size("lineHeightBody")
                        fun time(id: String, text: String, tx: Double) = SceneItem(
                            id, "text", tx, y + (rh - line) / 2, timeW, line,
                            text = text, fontSize = size("fontBody"), align = "center", color = textColor,
                        )
                        val th = if (control.focused) size("seekbarFocusedHeight") else size("seekbarHeight")
                        val tx = x + timeW
                        val ty = y + (rh - th) / 2
                        items += time("${control.id}.current", control.current, x)
                        if (control.focused) {
                            val ring = size("seekbarFocusRing")
                            items += SceneItem(
                                "${control.id}.ring", "rect", tx - ring, ty - ring, trackW + 2 * ring, th + 2 * ring,
                                color = textColor, stroke = ring, radius = th / 2 + ring,
                            )
                        }
                        items += SceneItem(
                            "${control.id}.track", "rect", tx, ty, trackW, th,
                            color = color("seekbarTrack"), radius = th / 2,
                            target = control.id, seek = true, focused = control.focused, label = control.label,
                        )
                        items += SceneItem("${control.id}.fill", "rect", tx, ty, trackW * control.progress, th, color = primary, radius = th / 2)
                        items += time("${control.id}.duration", control.duration, tx + trackW)
                        x += trackW + trackFixed
                    }
                }
            }
            return items
        }
    }
}

/** Ícones de spec/icons.json: paths SVG num quadro `viewBox` x `viewBox`. */
class Icons(spec: Spec) {
    val viewBox: Double = spec.icons["viewBox"].asDouble ?: 24.0
    val paths: Map<String, String> = spec.icons["paths"]!!.jsonObject.mapValues { it.value.asString ?: "" }
}
