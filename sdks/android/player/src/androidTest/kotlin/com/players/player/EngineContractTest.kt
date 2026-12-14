package com.players.player

import androidx.test.platform.app.InstrumentationRegistry
import com.players.spec.Rules
import com.players.spec.Spec
import com.players.spec.asString
import com.players.spec.jsonEquals
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.doubleOrNull
import kotlinx.serialization.json.int
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.junit.runners.Parameterized
import java.util.Collections
import java.util.UUID

/**
 * Contrato de engine (spec/conformance/engine.json) com a Media3Engine num aparelho/emulador.
 * Mesmos casos do SDK web (apps/web/e2e/contract.e2e.mjs). Mídia: spec/fixtures (assets).
 */
@RunWith(Parameterized::class)
class EngineContractTest(private val caseName: String) {
    companion object {
        private val file by lazy {
            val assets = InstrumentationRegistry.getInstrumentation().context.assets
            Json.parseToJsonElement(assets.open("conformance/engine.json").bufferedReader().use { it.readText() }).jsonObject
        }

        @JvmStatic
        @Parameterized.Parameters(name = "{0}")
        fun cases(): List<String> = file["cases"]!!.jsonArray.map { it.jsonObject["name"]!!.jsonPrimitive.content }
    }

    private val instrumentation = InstrumentationRegistry.getInstrumentation()
    private val context = instrumentation.targetContext
    private val spec = Spec.fromResources()
    private val timeoutMs = file["timeoutSeconds"]!!.jsonPrimitive.int * 1000L

    @Test
    fun uuidsDeDrmIguaisASpec() {
        for ((ks, uuid) in Media3Engine.KEY_SYSTEM_UUIDS) {
            assertEquals(ks, UUID.fromString(com.players.spec.Drm(spec).uuid(ks)).toString(), uuid)
        }
    }

    /** Media3 declara todos os formatos e o ClearKey: nenhum caso é pulado no Android. */
    @Test
    fun contrato() {
        val c = file["cases"]!!.jsonArray.map { it.jsonObject }.first { it["name"]!!.jsonPrimitive.content == caseName }
        val result = runCase(c)
        assertTrue("$caseName: $result", result == "passou")
    }

    private fun onMain(block: () -> Unit) = instrumentation.runOnMainSync(block)

    private fun waitFor(what: String, test: () -> Boolean) {
        val start = System.currentTimeMillis()
        while (!test()) {
            if (System.currentTimeMillis() - start > timeoutMs) error("timeout esperando $what; snapshot ${lastSnapshot()}")
            Thread.sleep(50)
        }
    }

    private var lastSnapshot: () -> String = { "" }

    private fun runCase(c: JsonObject): String {
        val content = file["contents"]!!.jsonObject[c["content"]!!.jsonPrimitive.content]!!.jsonObject
        lateinit var engine: Media3Engine
        lateinit var controller: PlayerController
        val events = Collections.synchronizedList(mutableListOf<JsonObject>())
        onMain {
            engine = Media3Engine(context)
            controller = PlayerController(spec, Json.parseToJsonElement("""{ "autoplay": false }"""), engine)
            controller.addEventListener { events += it }
        }
        lastSnapshot = {
            val s = controller.snapshot.value
            "state=${s["state"]} errorCode=${s["errorCode"]} t=${s["currentTime"]} eventos=${synchronized(events) { events.map { it["type"]?.jsonPrimitive?.content }.takeLast(12) }}"
        }
        try {
            for (step in c["steps"]!!.jsonArray.map { it.jsonObject }) {
                step["waitForEvent"]?.let { cond ->
                    waitFor("evento $cond") { synchronized(events) { events.any { Rules.evaluate(cond, it) } } }
                }
                step["waitForState"]?.let { cond ->
                    waitFor("estado $cond") { Rules.evaluate(cond, controller.snapshot.value) }
                }
                when (step["do"].asString) {
                    "load" -> onMain {
                        val input = JsonObject(
                            content.filterKeys { it in listOf("format", "drm") } +
                                ("url" to JsonPrimitive("asset:///" + "fixtures/" + content["fixture"]!!.jsonPrimitive.content)),
                        )
                        controller.load(input)
                    }
                    "play" -> onMain { controller.play() }
                    "pause" -> onMain { controller.pause() }
                    "seek" -> onMain { controller.seek(step["seconds"]!!.jsonPrimitive.doubleOrNull!!) }
                    "setVolume" -> onMain { controller.setVolume(step["value"]!!.jsonPrimitive.doubleOrNull!!) }
                    "setMuted" -> onMain { controller.setMuted(step["value"]!!.jsonPrimitive.content.toBoolean()) }
                }
            }
            val snapshot = controller.snapshot.value
            for ((key, expected) in c["expect"]!!.jsonObject["snapshot"]!!.jsonObject) {
                val actual = snapshot[key] ?: JsonNull
                if (!jsonEquals(expected, actual)) return "falhou: $key esperado $expected, obtido $actual"
            }
            return "passou"
        } finally {
            onMain { controller.release() }
        }
    }
}
