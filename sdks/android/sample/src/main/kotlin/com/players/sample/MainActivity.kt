package com.players.sample

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import com.players.player.Media3Engine
import com.players.player.PlayerController
import com.players.player.PlayerScreen
import com.players.spec.Spec
import kotlinx.serialization.json.Json

/**
 * App de exemplo do SDK Android. Configs no mesmo formato JSON da web
 * (spec/config.schema.json): o cliente pode usar o mesmo arquivo nas duas plataformas.
 */
class MainActivity : ComponentActivity() {
    private lateinit var controller: PlayerController

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val engine = Media3Engine(this)
        controller = PlayerController(
            spec = Spec.fromResources(),
            configInput = Json.parseToJsonElement("""{ "engine": "media3", "theme": { "primaryColor": "#E50914" } }"""),
            engine = engine,
        )
        controller.load(
            Json.parseToJsonElement(
                """
                {
                  "url": "https://storage.googleapis.com/shaka-demo-assets/angel-one/dash.mpd",
                  "title": "Angel One (DASH)",
                  "ageRating": { "rating": "12", "descriptors": ["Violência", "Linguagem imprópria"] }
                }
                """,
            ),
        )
        setContent { PlayerScreen(controller, engine, onExit = ::finish) }
    }

    override fun onDestroy() {
        controller.release()
        super.onDestroy()
    }
}
