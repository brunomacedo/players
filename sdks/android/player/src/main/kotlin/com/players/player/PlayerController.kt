package com.players.player

import com.players.spec.ConfigParser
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
) {
    private val parser = ConfigParser(spec)
    private val machine = Machine(spec)
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
    private val timers = mutableMapOf<String, Job>()

    val config: JsonObject = parser.parsePlayerConfig(configInput)
    private val _snapshot = MutableStateFlow(spec.initialSnapshot)
    val snapshot: StateFlow<JsonObject> = _snapshot
    var content: JsonObject? = null
        private set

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
        engine.load(parsed)
        if (config["autoplay"].asBoolean) engine.play()
    }

    fun play() = engine.play()
    fun pause() = engine.pause()
    fun togglePlay() {
        if (isActivelyPlaying()) return engine.pause()
        if (_snapshot.value["state"]?.jsonPrimitive?.content == "ended") engine.seekTo(0.0)
        engine.play()
    }

    fun seekBy(seconds: Double) {
        val s = _snapshot.value
        val duration = s["duration"]?.jsonPrimitive?.doubleOrNull ?: 0.0
        val current = s["currentTime"]?.jsonPrimitive?.doubleOrNull ?: 0.0
        val max = if (duration > 0) duration else Double.MAX_VALUE
        engine.seekTo((current + seconds).coerceIn(0.0, max))
    }

    /** Usado por plugins de anúncio: "adBreakStart" / "adBreakEnd". */
    fun dispatch(event: JsonObject) {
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
