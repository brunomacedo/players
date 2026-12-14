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
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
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
import com.players.spec.Input
import com.players.spec.Keys
import com.players.spec.Scenes
import com.players.spec.UiReducer
import com.players.spec.UiState
import com.players.spec.Views
import com.players.spec.asDouble
import com.players.spec.asString
import com.players.spec.at
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive

/**
 * Renderizador Android (Compose). Estado de controles e foco vem do UiReducer
 * (spec/README.md#estado-da-ui), o que aparece de Views e onde e como de Scenes: as mesmas
 * funções do SDK web, testadas pelos mesmos casos de spec/conformance. Esta tela só guarda o
 * estado, executa os efeitos (timer e comandos do player) e desenha a cena (PlayerScene).
 */
@Composable
fun PlayerScreen(controller: PlayerController, engine: Media3Engine, onExit: () -> Unit) {
    val spec = controller.spec
    val config = controller.config
    val input = remember { Input(spec) }
    val keys = remember { Keys(spec) }
    val views = remember { Views(spec, input) }
    val scenes = remember { Scenes(spec) }
    val reducer = remember { UiReducer(spec, input) }
    val snapshot by controller.snapshot.collectAsState()
    val scope = rememberCoroutineScope()
    val init = remember { reducer.init(controller.snapshot.value, config) }
    var ui by remember { mutableStateOf(init.state) }
    var hideJob by remember { mutableStateOf<Job?>(null) }

    lateinit var dispatch: (JsonObject) -> Unit
    fun execute(effects: List<JsonObject>) {
        for (effect in effects) {
            when (effect["type"]?.asString) {
                "startTimer" -> {
                    hideJob?.cancel()
                    val seconds = effect["seconds"].asDouble ?: 0.0
                    val timer = effect["timer"]!!
                    hideJob = scope.launch {
                        delay((seconds * 1000).toLong())
                        dispatch(JsonObject(mapOf("type" to JsonPrimitive("timer"), "timer" to timer)))
                    }
                }
                "cancelTimer" -> hideJob?.cancel()
                "togglePlay" -> controller.togglePlay()
                "play" -> controller.play()
                "pause" -> controller.pause()
                "seekBy" -> controller.seekBy(effect["seconds"].asDouble ?: 0.0)
                "seek" -> controller.seek(effect["seconds"].asDouble ?: 0.0)
                "exit" -> onExit()
            }
        }
    }
    dispatch = { event ->
        val result = reducer.reduce(ui, event, controller.snapshot.value, config)
        ui = result.state
        execute(result.effects)
    }
    fun uiEvent(type: String, vararg fields: Pair<String, String>) =
        JsonObject(mapOf("type" to JsonPrimitive(type)) + fields.map { (k, v) -> k to JsonPrimitive(v) })

    LaunchedEffect(Unit) { execute(init.effects) }
    // O snapshot mudou: a spec decide se os controles ficam fixos e se o foco ainda é válido.
    LaunchedEffect(snapshot) { dispatch(uiEvent("sync")) }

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
                dispatch(uiEvent("key", "key" to key))
                true
            }
            // Toque na área livre só revela os controles (como o clique no SDK web).
            .pointerInput(Unit) { detectTapGestures { dispatch(uiEvent("reveal")) } },
    ) {
        val density = LocalDensity.current
        val heightPx = with(density) { maxHeight.toPx() }
        val widthPx = with(density) { maxWidth.toPx() }
        val scale = heightPx / (spec.theme.at("reference.height").asDouble ?: 1080.0).toFloat()

        AndroidView(
            factory = { PlayerView(it).apply { useController = false; player = engine.exoPlayer } },
            modifier = Modifier.fillMaxSize(),
        )

        val view = views.build(UiState(snapshot, config, ui.controlsVisible, ui.focused), controller.content)
        val items = scenes.build(view, config, (widthPx / scale).toDouble())
        PlayerScene(
            items = items,
            scale = scale,
            spec = spec,
            modifier = Modifier.fillMaxSize(),
            onActivate = { id -> dispatch(uiEvent("activate", "id" to id)) },
            onSeek = { fraction ->
                dispatch(JsonObject(mapOf("type" to JsonPrimitive("seekTo"), "fraction" to JsonPrimitive(fraction))))
            },
        )
    }
}
