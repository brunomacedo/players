package com.players.player

import kotlinx.serialization.json.JsonObject

/**
 * Contrato de engine do SDK Android (equivalente ao EngineAdapter do SDK web).
 * A engine só emite eventos da spec (spec/state-machine.json#events) e executa comandos.
 */
interface Engine {
    val name: String
    fun setListener(listener: (JsonObject) -> Unit)
    fun load(content: JsonObject)
    fun play()
    fun pause()
    fun seekTo(seconds: Double)
    fun currentTime(): Double
    fun release()
}
