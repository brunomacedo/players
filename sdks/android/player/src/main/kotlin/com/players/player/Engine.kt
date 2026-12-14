package com.players.player

import kotlinx.serialization.json.JsonObject

/**
 * Contrato de engine do SDK Android (spec/engine.json; equivalente ao EngineAdapter do SDK web).
 * A engine só emite eventos da spec e executa comandos. Casos: spec/conformance/engine.json.
 */
interface Engine {
    val name: String
    /** Formatos de conteúdo que a engine toca (hls, dash, mp4). */
    val formats: List<String>
    /** Sistemas de DRM que a engine sabe usar (nomes de spec/engine.json#drm.keySystems). */
    val keySystems: List<String>
    /** Sistemas de DRM que ESTE aparelho suporta. */
    fun deviceKeySystems(): List<String>
    fun setListener(listener: (JsonObject) -> Unit)
    /** `content.drm` chega com no máximo UM sistema: o escolhido pelo PlayerController. */
    fun load(content: JsonObject)
    fun play()
    fun pause()
    fun seekTo(seconds: Double)
    fun setVolume(volume: Double)
    fun setMuted(muted: Boolean)
    fun currentTime(): Double
    fun release()
}
