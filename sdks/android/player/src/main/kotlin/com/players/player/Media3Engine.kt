package com.players.player

import android.content.Context
import android.net.Uri
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.MimeTypes
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.exoplayer.ExoPlayer
import com.players.spec.asString
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive

/** Engine nativa: Media3/ExoPlayer (decodificação em hardware, Widevine L1 quando o aparelho tem). */
class Media3Engine(context: Context) : Engine {
    override val name = "media3"
    val exoPlayer: ExoPlayer = ExoPlayer.Builder(context).build()
    private var emit: (JsonObject) -> Unit = {}
    private var readySent = false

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

    override fun setListener(listener: (JsonObject) -> Unit) {
        emit = listener
    }

    override fun load(content: JsonObject) {
        readySent = false
        event("loading")
        exoPlayer.setMediaItem(mediaItem(content))
        exoPlayer.prepare()
        content["startTime"]?.jsonPrimitive?.content?.toDoubleOrNull()?.let { seekTo(it) }
    }

    override fun play() = exoPlayer.play()
    override fun pause() = exoPlayer.pause()
    override fun seekTo(seconds: Double) = exoPlayer.seekTo((seconds * 1000).toLong())
    override fun currentTime() = exoPlayer.currentPosition / 1000.0
    override fun release() = exoPlayer.release()

    private fun event(type: String, vararg fields: Pair<String, JsonPrimitive>) =
        emit(JsonObject(mapOf("type" to JsonPrimitive(type)) + fields))

    /** Config de conteúdo da spec -> MediaItem (formato e DRM). FairPlay não existe no Android. */
    private fun mediaItem(content: JsonObject): MediaItem {
        val builder = MediaItem.Builder().setUri(Uri.parse(content["url"]!!.jsonPrimitive.content))
        when (content["format"]?.asString) {
            "hls" -> builder.setMimeType(MimeTypes.APPLICATION_M3U8)
            "dash" -> builder.setMimeType(MimeTypes.APPLICATION_MPD)
            "mp4" -> builder.setMimeType(MimeTypes.VIDEO_MP4)
        }
        val drm = content["drm"]?.takeIf { it != JsonNull }?.jsonObject
        val (uuid, server) = when {
            drm?.get("widevine") != null -> C.WIDEVINE_UUID to drm["widevine"]!!.jsonObject
            drm?.get("playready") != null -> C.PLAYREADY_UUID to drm["playready"]!!.jsonObject
            else -> null to null
        }
        if (uuid != null && server != null) {
            val headers = server["headers"]?.jsonObject?.mapValues { it.value.jsonPrimitive.content } ?: emptyMap()
            builder.setDrmConfiguration(
                MediaItem.DrmConfiguration.Builder(uuid)
                    .setLicenseUri(server["licenseUrl"]!!.jsonPrimitive.content)
                    .setLicenseRequestHeaders(headers)
                    .build(),
            )
        }
        return builder.build()
    }

    private fun errorCode(error: PlaybackException): String = when (error.errorCode) {
        in 2000..2999 -> "NETWORK"
        in 3000..3999 -> "FORMAT_NOT_SUPPORTED"
        in 4000..4999 -> "DECODE"
        in 6000..6999 -> "DRM"
        else -> "UNKNOWN"
    }
}
