package com.players.player

import android.view.KeyEvent
import androidx.compose.foundation.background
import androidx.compose.foundation.focusable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.media3.ui.PlayerView
import com.players.spec.FocusGrid
import com.players.spec.Input
import com.players.spec.Keys
import com.players.spec.Rules
import com.players.spec.UiState
import com.players.spec.asBoolean
import com.players.spec.asDouble
import com.players.spec.asString
import com.players.spec.at
import com.players.spec.format
import kotlinx.coroutines.delay
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive

/** Tamanhos de spec/theme.json (pixels de uma tela 1080p) escalados para a altura do player. */
private class Sizes(private val theme: JsonObject, private val unit: Dp) {
    operator fun get(name: String): Dp = unit * (theme.at("sizes.$name").asDouble ?: 0.0).toFloat()
    fun factor(name: String): Float = (theme.at("sizes.$name").asDouble ?: 1.0).toFloat()
    fun sp(name: String) = (this[name].value).sp
}

private fun parseColor(hex: String?): Color =
    hex?.let { Color(android.graphics.Color.parseColor(it)) } ?: Color.Unspecified

private val ICONS = mapOf("play" to "▶", "pause" to "❚❚", "rewind" to "↺", "forward" to "↻")

/**
 * UI nativa (Compose) desenhada a partir de spec/layout.json, spec/theme.json e
 * spec/strings. As teclas passam por spec/keys.json e spec/input.json, como no SDK web.
 */
@Composable
fun PlayerScreen(controller: PlayerController, engine: Media3Engine, onExit: () -> Unit) {
    val spec = controller.spec
    val config = controller.config
    val input = remember { Input(spec) }
    val keys = remember { Keys(spec) }
    val strings = remember { spec.strings(config["locale"]?.asString ?: "pt-BR") }
    val snapshot by controller.snapshot.collectAsState()
    var controlsVisible by remember { mutableStateOf(true) }
    var interaction by remember { mutableStateOf(0) }
    var focused by remember { mutableStateOf<String?>(spec.initialFocus) }

    val ui = UiState(snapshot, config, controlsVisible, focused)
    val ctx = input.context(ui)
    val grid = remember(ctx) {
        FocusGrid(spec.rows, { id ->
            val control = spec.control(id)
            control != null && Rules.evaluate(control["visible"], ctx) && Rules.evaluate(control["enabled"], ctx)
        }, focused)
    }
    LaunchedEffect(grid) { focused = grid.ensureValid() }

    val visibility = spec.layout["controlsVisibility"]!!.jsonObject
    val forceVisible = Rules.evaluate(visibility["forceVisibleWhen"], ctx)
    val hideAfter = Rules.resolve(visibility["autoHideAfterSeconds"], ctx).asDouble ?: 5.0
    LaunchedEffect(forceVisible, interaction) {
        if (forceVisible) {
            controlsVisible = true
        } else {
            delay((hideAfter * 1000).toLong())
            controlsVisible = false
        }
    }

    fun run(commands: List<JsonObject>) {
        for (command in commands) {
            when (command["type"]?.asString) {
                "showControls" -> { controlsVisible = true; interaction++ }
                "hideControls" -> controlsVisible = false
                "togglePlay" -> controller.togglePlay()
                "play" -> controller.play()
                "pause" -> controller.pause()
                "seekBy" -> controller.seekBy(
                    (command["steps"].asDouble ?: 0.0) * (config["seekStepSeconds"].asDouble ?: 10.0),
                )
                "moveFocus" -> { grid.move(command["direction"]!!.jsonPrimitive.content); focused = grid.current }
                "exit" -> onExit()
            }
        }
    }

    val focusRequester = remember { FocusRequester() }
    LaunchedEffect(Unit) { focusRequester.requestFocus() }

    BoxWithConstraints(
        Modifier
            .fillMaxSize()
            .background(parseColor(config.at("theme.backgroundColor").asString))
            .focusRequester(focusRequester)
            .focusable()
            .onPreviewKeyEvent { event ->
                if (event.type != KeyEventType.KeyDown) return@onPreviewKeyEvent false
                val name = KeyEvent.keyCodeToString(event.nativeKeyEvent.keyCode)
                val key = keys.fromAndroid(name) ?: return@onPreviewKeyEvent false
                run(input.decide(key, UiState(controller.snapshot.value, config, controlsVisible, grid.current)))
                true
            },
    ) {
        val sizes = Sizes(spec.theme, maxHeight / (spec.theme.at("reference.height").asDouble ?: 1080.0).toFloat())
        val primary = parseColor(config.at("theme.primaryColor").asString)
        val text = parseColor(config.at("theme.textColor").asString)
        val textStyle = TextStyle(color = text, fontSize = sizes.sp("fontBody"))
        val visibleOverlays = spec.overlays.map { it.jsonObject }
            .filter { Rules.evaluate(it["visible"], ctx) }
            .map { it["id"]!!.jsonPrimitive.content }
            .toSet()

        AndroidView(
            factory = { PlayerView(it).apply { useController = false; player = engine.exoPlayer } },
            modifier = Modifier.fillMaxSize(),
        )

        val edge = Modifier.padding(horizontal = sizes["edgeX"], vertical = sizes["edgeY"])
        if ("ageRating" in visibleOverlays) {
            AgeRatingBadge(controller.content, spec, strings, sizes, textStyle, edge.align(Alignment.TopStart))
        }
        if ("adLabel" in visibleOverlays) {
            BasicText(strings["ad"] ?: "", edge.align(Alignment.TopStart), style = textStyle)
        }
        if ("error" in visibleOverlays) {
            BasicText(
                "${strings["error"]}\n${snapshot["errorCode"]?.asString ?: ""}",
                Modifier.align(Alignment.Center),
                style = textStyle,
            )
        }
        if ("spinner" in visibleOverlays) {
            Box(Modifier.align(Alignment.Center).size(sizes["spinnerSize"]).clip(CircleShape).background(primary.copy(alpha = 0.4f)))
        }

        val hidden = Rules.evaluate(visibility["hiddenWhen"], ctx)
        if (controlsVisible && !hidden) {
            Column(
                Modifier
                    .align(Alignment.BottomCenter)
                    .fillMaxWidth()
                    .background(Brush.verticalGradient(listOf(Color.Transparent, Color.Black.copy(alpha = 0.75f))))
                    .then(edge),
                verticalArrangement = Arrangement.spacedBy(sizes["seekbarGap"]),
            ) {
                for (row in spec.rows) {
                    Row(
                        Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.Center,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        for (id in row) {
                            val control = spec.control(id) ?: continue
                            if (!Rules.evaluate(control["visible"], ctx)) continue
                            val isFocused = focused == id
                            if (control["kind"]?.asString == "seekbar") {
                                SeekBar(snapshot, control, ctx, strings, sizes, primary, text, isFocused, textStyle)
                            } else if (Rules.evaluate(control["enabled"], ctx)) {
                                val icon = Rules.choose(control["icon"], ctx).asString
                                Box(
                                    Modifier
                                        .padding(horizontal = sizes["buttonGap"])
                                        .scale(if (isFocused) sizes.factor("focusScale") else 1f)
                                        .size(sizes["buttonSize"])
                                        .clip(CircleShape)
                                        .background(if (isFocused) primary else Color.White.copy(alpha = 0.15f)),
                                    contentAlignment = Alignment.Center,
                                ) { BasicText(ICONS[icon] ?: "", style = textStyle) }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun AgeRatingBadge(
    content: JsonObject?,
    spec: com.players.spec.Spec,
    strings: Map<String, String>,
    sizes: Sizes,
    textStyle: TextStyle,
    modifier: Modifier,
) {
    val rating = content?.get("ageRating")?.takeIf { it != JsonNull }?.jsonObject ?: return
    val value = rating["rating"]!!.jsonPrimitive.content
    val entry = spec.ageRatings.at("${rating["system"]?.asString ?: "BR"}.$value")?.jsonObject
    val descriptors = rating["descriptors"]?.jsonArray?.joinToString(", ") { it.jsonPrimitive.content } ?: ""
    val label = entry?.get("label")?.asString?.let { strings[it] }
        ?.let { format(it, mapOf("age" to (entry["age"]?.jsonPrimitive?.content ?: ""))) }
    Row(modifier, verticalAlignment = Alignment.CenterVertically) {
        Box(
            Modifier
                .size(sizes["badgeSize"])
                .clip(RoundedCornerShape(sizes["badgeRadius"]))
                .background(parseColor(entry?.get("color")?.asString)),
            contentAlignment = Alignment.Center,
        ) {
            BasicText(value, style = textStyle.copy(color = Color.White, fontSize = sizes.sp("badgeFont"), fontWeight = FontWeight.Bold))
        }
        BasicText(
            descriptors.ifEmpty { label ?: "" },
            Modifier.padding(start = sizes["buttonGap"]),
            style = textStyle,
        )
    }
}

@Composable
private fun SeekBar(
    snapshot: JsonObject,
    control: JsonObject,
    ctx: JsonObject,
    strings: Map<String, String>,
    sizes: Sizes,
    primary: Color,
    text: Color,
    focused: Boolean,
    textStyle: TextStyle,
) {
    if (Rules.choose(control["variant"], ctx).asString == "liveBadge") {
        BasicText(
            strings["live"] ?: "",
            Modifier.clip(RoundedCornerShape(sizes["badgeRadius"])).background(primary).padding(horizontal = sizes["buttonGap"]),
            style = textStyle.copy(fontWeight = FontWeight.Bold),
        )
        return
    }
    val current = snapshot["currentTime"].asDouble ?: 0.0
    val duration = snapshot["duration"].asDouble ?: 0.0
    val progress = if (duration > 0) (current / duration).toFloat().coerceIn(0f, 1f) else 0f
    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
        BasicText(formatTime(current), Modifier.widthIn(min = sizes["timeWidth"]), style = textStyle)
        Box(
            Modifier
                .weight(1f)
                .height(if (focused) sizes["seekbarFocusedHeight"] else sizes["seekbarHeight"])
                .clip(RoundedCornerShape(50))
                .background(Color.White.copy(alpha = 0.3f)),
        ) {
            Box(Modifier.fillMaxWidth(progress).height(if (focused) sizes["seekbarFocusedHeight"] else sizes["seekbarHeight"]).background(primary))
            if (focused) Box(Modifier.matchParentSize().background(text.copy(alpha = 0.1f)))
        }
        BasicText(formatTime(duration), Modifier.widthIn(min = sizes["timeWidth"]), style = textStyle)
    }
}

/** 75 -> "1:15", 3725 -> "1:02:05" (mesmo formato do SDK web). */
fun formatTime(seconds: Double): String {
    if (seconds.isNaN() || seconds < 0 || seconds.isInfinite()) return "0:00"
    val total = seconds.toLong()
    val h = total / 3600
    val m = (total % 3600) / 60
    val s = total % 60
    return if (h > 0) "%d:%02d:%02d".format(h, m, s) else "%d:%02d".format(m, s)
}
