package com.players.player

import com.players.spec.ConfigParser
import com.players.spec.Drm
import com.players.spec.Machine
import com.players.spec.Spec
import com.players.spec.asBoolean
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.doubleOrNull
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive

/**
 * Core do SDK Android (equivalente ao createPlayerCore do SDK web): executa a máquina de
 * estados da spec, os timers que ela pede e repassa comandos à engine.
 */
class PlayerController(
    val spec: Spec,
    configInput: JsonElement?,
    private val engine: Engine,
    /** Chave de spec/engine.json#drm.preference. */
    private val platform: String = "android",
) {
    private val parser = ConfigParser(spec)
    private val drm = Drm(spec)
    private val machine = Machine(spec)
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
    private val timers = mutableMapOf<String, Job>()

    val config: JsonObject = parser.parsePlayerConfig(configInput)
    private val _snapshot = MutableStateFlow(spec.initialSnapshot)
    val snapshot: StateFlow<JsonObject> = _snapshot
    var content: JsonObject? = null
        private set
    private val eventListeners = mutableListOf<(JsonObject) -> Unit>()

    /** Todo evento que entra na máquina de estados (engine, timers, plugins). Útil para analytics e testes. */
    fun addEventListener(listener: (JsonObject) -> Unit) {
        eventListeners += listener
    }

    init {
        engine.setListener(::dispatch)
        // Posição atual a cada 500 ms (a spec recebe como evento "time").
        scope.launch {
            while (isActive) {
                delay(500)
                if (isActivelyPlaying()) {
                    val duration = _snapshot.value["duration"]?.jsonPrimitive?.doubleOrNull ?: 0.0
                    dispatch(event("time", "currentTime" to JsonPrimitive(engine.currentTime()), "duration" to JsonPrimitive(duration)))
                }
            }
        }
    }

    fun load(contentInput: JsonElement) {
        val parsed = parser.parseContentConfig(contentInput)
        content = parsed
        val ageRating = parsed["ageRating"]?.takeIf { it != JsonNull }?.jsonObject
        dispatch(
            event(
                "load",
                "contentLive" to (parsed["live"] ?: JsonNull),
                "hasAgeRating" to JsonPrimitive(ageRating != null),
                "ageRatingSeconds" to (ageRating?.get("displaySeconds") ?: JsonPrimitive(0)),
            ),
        )
        val resolved = resolveDrm(parsed) ?: return
        engine.load(resolved)
        if (config["autoplay"].asBoolean) engine.play()
    }

    /**
     * Deixa em `drm` só o sistema escolhido pela spec (preferência da plataforma, configurado,
     * suportado pela engine e pelo aparelho). Sem opção possível: erro DRM e nada carrega.
     */
    private fun resolveDrm(content: JsonObject): JsonObject? {
        val configured = drm.configured(content)
        if (configured.isEmpty()) return content
        val supported = engine.deviceKeySystems().filter { it in engine.keySystems }
        val chosen = drm.select(platform, configured, supported)
        if (chosen == null) {
            dispatch(event("error", "code" to JsonPrimitive("DRM")))
            return null
        }
        val block = content["drm"]!!.jsonObject
        return JsonObject(content + ("drm" to JsonObject(mapOf(chosen to block[chosen]!!))))
    }

    fun play() = engine.play()
    fun pause() = engine.pause()
    fun seek(seconds: Double) {
        val duration = _snapshot.value["duration"]?.jsonPrimitive?.doubleOrNull ?: 0.0
        engine.seekTo(seconds.coerceIn(0.0, if (duration > 0) duration else Double.MAX_VALUE))
    }
    fun setVolume(volume: Double) = engine.setVolume(volume.coerceIn(0.0, 1.0))
    fun setMuted(muted: Boolean) = engine.setMuted(muted)
    fun togglePlay() {
        if (isActivelyPlaying()) return engine.pause()
        if (_snapshot.value["state"]?.jsonPrimitive?.content == "ended") engine.seekTo(0.0)
        engine.play()
    }

    fun seekBy(seconds: Double) {
        val current = _snapshot.value["currentTime"]?.jsonPrimitive?.doubleOrNull ?: 0.0
        seek(current + seconds)
    }

    /** Usado por plugins de anúncio: "adBreakStart" / "adBreakEnd". */
    fun dispatch(event: JsonObject) {
        eventListeners.forEach { it(event) }
        val result = machine.apply(_snapshot.value, event, config)
        _snapshot.value = result.snapshot
        for (effect in result.effects) {
            val timer = effect["timer"]!!.jsonPrimitive.content
            timers.remove(timer)?.cancel()
            if (effect["type"]!!.jsonPrimitive.content == "startTimer") {
                val seconds = effect["seconds"]!!.jsonPrimitive.doubleOrNull ?: 0.0
                timers[timer] = scope.launch {
                    delay((seconds * 1000).toLong())
                    timers.remove(timer)
                    dispatch(event("timer.$timer"))
                }
            }
        }
    }

    fun isActivelyPlaying() = machine.derived(_snapshot.value, config, "activelyPlaying")

    fun release() {
        scope.cancel()
        engine.release()
    }

    private fun event(type: String, vararg fields: Pair<String, JsonElement>) =
        JsonObject(mapOf("type" to JsonPrimitive(type)) + fields)
}
