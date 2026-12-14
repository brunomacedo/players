package com.players.player

import android.content.Context
import android.net.Uri
import android.util.Base64
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.MimeTypes
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.drm.DefaultDrmSessionManager
import androidx.media3.exoplayer.drm.DrmSessionManager
import androidx.media3.exoplayer.drm.FrameworkMediaDrm
import androidx.media3.exoplayer.drm.LocalMediaDrmCallback
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory
import com.players.spec.asString
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import java.util.UUID

/** Engine nativa: Media3/ExoPlayer (decodificação em hardware, Widevine L1 quando o aparelho tem). */
class Media3Engine(private val context: Context) : Engine {
    override val name = "media3"
    override val formats = listOf("hls", "dash", "mp4")
    // FairPlay não existe no Android.
    override val keySystems = listOf("widevine", "playready", "clearkey")

    val exoPlayer: ExoPlayer = ExoPlayer.Builder(context).build()
    private var emit: (JsonObject) -> Unit = {}
    private var readySent = false
    private var volume = 1.0
    private var muted = false

    init {
        exoPlayer.addListener(object : Player.Listener {
            override fun onPlaybackStateChanged(state: Int) {
                when (state) {
                    Player.STATE_BUFFERING -> event("buffering")
                    Player.STATE_READY -> if (!readySent) {
                        readySent = true
                        val duration = exoPlayer.duration.takeIf { it != C.TIME_UNSET }?.div(1000.0) ?: 0.0
                        event("ready", "duration" to JsonPrimitive(duration), "live" to JsonPrimitive(exoPlayer.isCurrentMediaItemLive))
                    } else if (!exoPlayer.isPlaying) {
                        event("paused")
                    }
                    Player.STATE_ENDED -> event("ended")
                }
            }

            override fun onIsPlayingChanged(isPlaying: Boolean) {
                if (isPlaying) event("playing") else if (exoPlayer.playbackState == Player.STATE_READY) event("paused")
            }

            override fun onPlayerError(error: PlaybackException) {
                event("error", "code" to JsonPrimitive(errorCode(error)))
            }
        })
    }

    override fun deviceKeySystems(): List<String> = keySystems.filter { ks ->
        runCatching { FrameworkMediaDrm.isCryptoSchemeSupported(UUID.fromString(KEY_SYSTEM_UUIDS.getValue(ks))) }.getOrDefault(false)
    }

    override fun setListener(listener: (JsonObject) -> Unit) {
        emit = listener
    }

    override fun load(content: JsonObject) {
        readySent = false
        event("loading")
        val drm = content["drm"]?.takeIf { it != JsonNull }?.jsonObject
        val clearKeys = drm?.get("clearkey")?.jsonObject?.get("keys")?.jsonObject
        val factory = DefaultMediaSourceFactory(context)
        // ClearKey (testes): chaves locais, sem servidor de licença.
        if (clearKeys != null) factory.setDrmSessionManagerProvider { clearKeyManager(clearKeys) }
        exoPlayer.setMediaSource(factory.createMediaSource(mediaItem(content, drm)))
        exoPlayer.prepare()
        content["startTime"]?.jsonPrimitive?.content?.toDoubleOrNull()?.let { seekTo(it) }
    }

    override fun play() = exoPlayer.play()
    override fun pause() = exoPlayer.pause()
    override fun seekTo(seconds: Double) = exoPlayer.seekTo((seconds * 1000).toLong())
    override fun setVolume(volume: Double) {
        this.volume = volume
        applyVolume()
    }
    override fun setMuted(muted: Boolean) {
        this.muted = muted
        applyVolume()
    }
    override fun currentTime() = exoPlayer.currentPosition / 1000.0
    override fun release() = exoPlayer.release()

    private fun applyVolume() {
        exoPlayer.volume = if (muted) 0f else volume.toFloat()
        event("volume", "volume" to JsonPrimitive(volume), "muted" to JsonPrimitive(muted))
    }

    private fun event(type: String, vararg fields: Pair<String, JsonPrimitive>) =
        emit(JsonObject(mapOf("type" to JsonPrimitive(type)) + fields))

    /** Config de conteúdo da spec -> MediaItem (formato e DRM com servidor de licença). */
    private fun mediaItem(content: JsonObject, drm: JsonObject?): MediaItem {
        val builder = MediaItem.Builder().setUri(Uri.parse(content["url"]!!.jsonPrimitive.content))
        when (content["format"]?.asString) {
            "hls" -> builder.setMimeType(MimeTypes.APPLICATION_M3U8)
            "dash" -> builder.setMimeType(MimeTypes.APPLICATION_MPD)
            "mp4" -> builder.setMimeType(MimeTypes.VIDEO_MP4)
        }
        val (keySystem, server) = drm?.entries?.firstOrNull() ?: return builder.build()
        if (keySystem == "widevine" || keySystem == "playready") {
            val license = server.jsonObject
            val headers = license["headers"]?.jsonObject?.mapValues { it.value.jsonPrimitive.content } ?: emptyMap()
            builder.setDrmConfiguration(
                MediaItem.DrmConfiguration.Builder(UUID.fromString(KEY_SYSTEM_UUIDS.getValue(keySystem)))
                    .setLicenseUri(license["licenseUrl"]!!.jsonPrimitive.content)
                    .setLicenseRequestHeaders(headers)
                    .build(),
            )
        }
        return builder.build()
    }

    private fun clearKeyManager(keys: JsonObject): DrmSessionManager {
        fun b64(hex: String) = Base64.encodeToString(
            hex.chunked(2).map { it.toInt(16).toByte() }.toByteArray(),
            Base64.URL_SAFE or Base64.NO_PADDING or Base64.NO_WRAP,
        )
        val jwk = JsonObject(
            mapOf(
                "keys" to JsonArray(
                    keys.map { (kid, key) ->
                        JsonObject(
                            mapOf(
                                "kty" to JsonPrimitive("oct"),
                                "kid" to JsonPrimitive(b64(kid)),
                                "k" to JsonPrimitive(b64(key.jsonPrimitive.content)),
                            ),
                        )
                    },
                ),
                "type" to JsonPrimitive("temporary"),
            ),
        )
        return DefaultDrmSessionManager.Builder()
            .setUuidAndExoMediaDrmProvider(C.CLEARKEY_UUID, FrameworkMediaDrm.DEFAULT_PROVIDER)
            .build(LocalMediaDrmCallback(jwk.toString().toByteArray()))
    }

    private fun errorCode(error: PlaybackException): String = when (error.errorCode) {
        in 2000..2999 -> "NETWORK"
        in 3000..3999 -> "FORMAT_NOT_SUPPORTED"
        in 4000..4999 -> "DECODE"
        in 6000..6999 -> "DRM"
        else -> "UNKNOWN"
    }

    companion object {
        /** Mesmos UUIDs de spec/engine.json#drm.keySystems (o teste de contrato confere). */
        val KEY_SYSTEM_UUIDS = mapOf(
            "widevine" to C.WIDEVINE_UUID.toString(),
            "playready" to C.PLAYREADY_UUID.toString(),
            "clearkey" to C.CLEARKEY_UUID.toString(),
        )
    }
}
