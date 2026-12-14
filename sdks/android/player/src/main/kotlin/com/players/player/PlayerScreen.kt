package com.players.player

import android.view.KeyEvent
import androidx.compose.foundation.background
import androidx.compose.foundation.focusable
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.viewinterop.AndroidView
import androidx.media3.ui.PlayerView
import com.players.spec.FocusGrid
import com.players.spec.Input
import com.players.spec.Keys
import com.players.spec.Rules
import com.players.spec.Scenes
import com.players.spec.UiState
import com.players.spec.Views
import com.players.spec.asDouble
import com.players.spec.asString
import com.players.spec.at
import kotlinx.coroutines.delay
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive

/**
 * Player nativo (Compose). O que aparece vem de Views (spec/layout.json), onde e como vem de
 * Scenes (spec/theme.json) e as teclas de Input (spec/keys.json + spec/input.json): as mesmas
 * funções do SDK web, testadas pelos mesmos casos de spec/conformance. Esta tela só guarda
 * estado de UI, executa comandos e desenha a cena (PlayerScene).
 */
@Composable
fun PlayerScreen(controller: PlayerController, engine: Media3Engine, onExit: () -> Unit) {
    val spec = controller.spec
    val config = controller.config
    val input = remember { Input(spec) }
    val keys = remember { Keys(spec) }
    val views = remember { Views(spec, input) }
    val scenes = remember { Scenes(spec) }
    val snapshot by controller.snapshot.collectAsState()
    var controlsVisible by remember { mutableStateOf(true) }
    var interaction by remember { mutableIntStateOf(0) }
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
    val showControls = JsonObject(mapOf("type" to JsonPrimitive("showControls")))

    val focusRequester = remember { FocusRequester() }
    LaunchedEffect(Unit) { focusRequester.requestFocus() }

    BoxWithConstraints(
        Modifier
            .fillMaxSize()
            .background(cssColor(config.at("theme.backgroundColor").asString))
            .focusRequester(focusRequester)
            .focusable()
            .onPreviewKeyEvent { event ->
                if (event.type != KeyEventType.KeyDown) return@onPreviewKeyEvent false
                val name = KeyEvent.keyCodeToString(event.nativeKeyEvent.keyCode)
                val key = keys.fromAndroid(name) ?: return@onPreviewKeyEvent false
                run(input.decide(key, UiState(controller.snapshot.value, config, controlsVisible, grid.current)))
                true
            }
            // Toque na área livre só revela os controles (como o clique no SDK web).
            .pointerInput(Unit) { detectTapGestures { run(listOf(showControls)) } },
    ) {
        val density = LocalDensity.current
        val heightPx = with(density) { maxHeight.toPx() }
        val widthPx = with(density) { maxWidth.toPx() }
        val scale = heightPx / (spec.theme.at("reference.height").asDouble ?: 1080.0).toFloat()

        AndroidView(
            factory = { PlayerView(it).apply { useController = false; player = engine.exoPlayer } },
            modifier = Modifier.fillMaxSize(),
        )

        val view = views.build(ui, controller.content)
        val items = scenes.build(view, config, (widthPx / scale).toDouble())
        PlayerScene(
            items = items,
            scale = scale,
            spec = spec,
            modifier = Modifier.fillMaxSize(),
            onActivate = { id ->
                if (grid.focus(id)) focused = id
                run(listOf(showControls) + input.activate(id, ctx))
            },
            onSeek = { fraction ->
                run(listOf(showControls))
                val duration = snapshot["duration"].asDouble ?: 0.0
                if (duration > 0) controller.seek(fraction * duration)
            },
        )
    }
}
