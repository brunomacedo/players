package com.players.spec

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import org.junit.jupiter.api.DynamicTest
import org.junit.jupiter.api.TestFactory
import java.io.File
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith
import kotlin.test.assertTrue
import kotlin.test.fail

/**
 * Roda os casos de spec/conformance (todos os .json) contra o SDK Android (Kotlin).
 * Mesmos arquivos do runner web (packages/player/src/conformance.test.ts).
 */
class ConformanceTest {
    private val specDir = File(System.getProperty("players.specDir"))
    private val spec = Spec.fromResources()
    private val machine = Machine(spec)
    private val input = Input(spec, machine)
    private val parser = ConfigParser(spec)
    private val uiReducer = UiReducer(spec, input)

    private fun read(name: String) = Json.parseToJsonElement(specDir.resolve("conformance/$name").readText()).jsonObject
    private fun cases(name: String) = read(name)["cases"]!!.jsonArray.map { it.jsonObject }
    private fun JsonObject.name() = this["name"]!!.jsonPrimitive.content

    @TestFactory
    fun reducer() = cases("reducer.json").map { c ->
        DynamicTest.dynamicTest(c.name()) {
            val config = parser.parsePlayerConfig(c["config"])
            var snapshot = JsonObject(spec.initialSnapshot + (c["given"]?.jsonObject ?: emptyMap()))
            val effects = mutableListOf<JsonElement>()
            for (event in c["events"]!!.jsonArray) {
                val result = machine.apply(snapshot, event.jsonObject, config)
                snapshot = result.snapshot
                effects += result.effects
            }
            val expect = c["expect"]!!.jsonObject
            expect["snapshot"]?.let { assertPartial(it, snapshot, "snapshot") }
            expect["effects"]?.let { assertJson(it, JsonArray(effects), "effects") }
        }
    }

    @TestFactory
    fun input(): List<DynamicTest> {
        val file = read("input.json")
        val base = file["base"]!!.jsonObject
        return file["cases"]!!.jsonArray.map { it.jsonObject }.map { c ->
            DynamicTest.dynamicTest(c.name()) {
                val given = c["given"]!!.jsonObject
                val snapshot = JsonObject(
                    spec.initialSnapshot + base["snapshot"]!!.jsonObject + (given["snapshot"]?.jsonObject ?: emptyMap()),
                )
                val ui = UiState(
                    snapshot = snapshot,
                    config = parser.parsePlayerConfig(given["config"]),
                    controlsVisible = (given["controlsVisible"] ?: base["controlsVisible"]).asBoolean,
                    focused = (if (given.containsKey("focused")) given["focused"] else base["focused"]).asString,
                )
                val commands = input.decide(given["key"]!!.jsonPrimitive.content, ui)
                assertJson(c["expect"]!!, JsonArray(commands), "commands")
            }
        }
    }

    @TestFactory
    fun uiReducer(): List<DynamicTest> {
        val file = read("ui-reducer.json")
        val base = file["base"]!!.jsonObject
        return file["cases"]!!.jsonArray.map { it.jsonObject }.map { c ->
            DynamicTest.dynamicTest(c.name()) {
                val given = c["given"]?.jsonObject ?: JsonObject(emptyMap())
                val config = parser.parsePlayerConfig(given["config"])
                var snapshot = JsonObject(
                    spec.initialSnapshot + base["snapshot"]!!.jsonObject + (given["snapshot"]?.jsonObject ?: emptyMap()),
                )
                val start = JsonObject(base["state"]!!.jsonObject + (given["state"]?.jsonObject ?: emptyMap()))
                var state = UiReducerState(start["controlsVisible"].asBoolean, start["focused"].asString, start["forceVisible"].asBoolean)
                val effects = mutableListOf<JsonElement>()
                if (given["init"].asBoolean) {
                    val result = uiReducer.init(snapshot, config)
                    state = result.state
                    effects += result.effects
                }
                for (step in c["steps"]!!.jsonArray.map { it.jsonObject }) {
                    snapshot = JsonObject(snapshot + (step["snapshot"]?.jsonObject ?: emptyMap()))
                    val result = uiReducer.reduce(state, step["event"]!!.jsonObject, snapshot, config)
                    state = result.state
                    effects += result.effects
                }
                val expect = c["expect"]!!.jsonObject
                val actual = JsonObject(
                    mapOf(
                        "controlsVisible" to JsonPrimitive(state.controlsVisible),
                        "focused" to (state.focused?.let(::JsonPrimitive) ?: JsonNull),
                        "forceVisible" to JsonPrimitive(state.forceVisible),
                    ),
                )
                expect["state"]?.let { assertPartial(it, actual, "state") }
                expect["effects"]?.let { assertJson(it, JsonArray(effects), "effects") }
            }
        }
    }

    @TestFactory
    fun focus() = cases("focus.json").map { c ->
        DynamicTest.dynamicTest(c.name()) {
            val enabled = c["enabled"]?.jsonArray?.map { it.jsonPrimitive.content }
            val grid = FocusGrid(spec.rows, { enabled == null || it in enabled }, c["start"]!!.jsonPrimitive.content)
            val results = c["moves"]!!.jsonArray.map { grid.move(it.jsonPrimitive.content) }
            assertEquals(c["expect"]!!.jsonArray.map { it.asString }, results)
            c["expectCurrent"]?.let { assertEquals(it.asString, grid.current) }
        }
    }

    @TestFactory
    fun keysAndroid() = read("keys.json")["android"]!!.jsonArray.map { it.jsonObject }.map { c ->
        val code = c["keyCode"]!!.jsonPrimitive.content
        DynamicTest.dynamicTest(code) {
            assertEquals(c["expect"].asString, Keys(spec).fromAndroid(code))
        }
    }

    @TestFactory
    fun config() = cases("config.json").map { c ->
        DynamicTest.dynamicTest(c.name()) {
            val parse: (JsonElement?) -> JsonObject =
                if (c["target"]!!.jsonPrimitive.content == "player") parser::parsePlayerConfig else parser::parseContentConfig
            if (!c["valid"].asBoolean) {
                assertFailsWith<ConfigException> { parse(c["input"]) }
            } else {
                assertPartial(c["expect"] ?: JsonObject(emptyMap()), parse(c["input"]), "config")
            }
        }
    }

    @TestFactory
    fun drm() = cases("drm.json").map { c ->
        DynamicTest.dynamicTest(c.name()) {
            val selected = Drm(spec).select(
                c["platform"]!!.jsonPrimitive.content,
                c["configured"]!!.jsonArray.map { it.jsonPrimitive.content },
                c["supported"]!!.jsonArray.map { it.jsonPrimitive.content },
            )
            assertEquals(c["expect"].asString, selected)
        }
    }

    private fun uiCase(name: String) = cases("ui.json").firstOrNull { it.name() == name }
        ?: fail("scene.json cita caso inexistente em ui.json: $name")

    private fun viewOf(c: JsonObject): Pair<View, JsonObject> {
        val config = parser.parsePlayerConfig(c["config"])
        val snapshot = JsonObject(spec.initialSnapshot + (c["snapshot"]?.jsonObject ?: emptyMap()))
        val content = c["content"]?.takeIf { it != JsonNull }?.jsonObject
        val ui = UiState(snapshot, config, c["controlsVisible"].asBoolean, c["focused"].asString)
        return Views(spec, input).build(ui, content) to config
    }

    @TestFactory
    fun ui() = cases("ui.json").map { c ->
        DynamicTest.dynamicTest(c.name()) {
            assertJson(c["expect"]!!, viewOf(c).first.toJson(), "view")
        }
    }

    @TestFactory
    fun scene() = cases("scene.json").map { c ->
        val name = c["ui"]!!.jsonPrimitive.content
        val width = c["width"].asDouble!!
        DynamicTest.dynamicTest("$name ($width)") {
            val (view, config) = viewOf(uiCase(name))
            val actual = Scenes(spec).build(view, config, width).map { it.toJson() }
            val expected = c["expect"]!!.jsonArray.map { it.jsonObject }
            assertEquals(expected.map { it["id"].asString }, actual.map { it["id"].asString }, "ids")
            val geometry = listOf("x", "y", "w", "h")
            for ((e, a) in expected.zip(actual)) {
                for (key in geometry) {
                    val ev = e[key].asDouble
                    val av = a[key].asDouble
                    if (ev == null || av == null) assertEquals(ev, av, "${e["id"]}.$key")
                    else assertTrue(kotlin.math.abs(ev - av) < 1e-6, "${e["id"]}.$key: esperado $ev, obtido $av")
                }
                assertJson(JsonObject(e - geometry), JsonObject(a - geometry), "item ${e["id"]}")
            }
        }
    }

    /** Todo tipo da lista de desenho tem caso; o renderizador Compose é conferido no emulador. */
    @org.junit.jupiter.api.Test
    fun tiposDaCenaCobertos() {
        val kinds = cases("scene.json").flatMap { c -> c["expect"]!!.jsonArray.map { it.jsonObject["kind"].asString } }.toSet()
        assertEquals(SceneItem.KINDS.toSet(), kinds)
    }

    @org.junit.jupiter.api.Test
    fun codigosDeErroDaSpec() {
        // A engine Media3 (módulo :player) só pode emitir estes códigos.
        assertEquals(
            listOf("NETWORK", "DRM", "DECODE", "FORMAT_NOT_SUPPORTED", "ENGINE_NOT_IMPLEMENTED", "UNKNOWN"),
            spec.engine["errorCodes"]!!.jsonArray.map { it.jsonPrimitive.content },
        )
    }

    /**
     * Arquivo novo em spec/conformance sem runner aqui = teste vermelho (nada passa sem ser testado).
     * engine.json precisa de mídia e decodificador de verdade: roda no emulador
     * (sdks/android/player/src/androidTest, job "android-contract" da CI).
     */
    @org.junit.jupiter.api.Test
    fun todosOsArquivosTemRunner() {
        val files = specDir.resolve("conformance").list()!!.sorted()
        assertEquals(
            listOf("config.json", "drm.json", "engine.json", "focus.json", "input.json", "keys.json", "reducer.json", "scene.json", "ui-reducer.json", "ui.json"),
            files,
        )
    }

    private fun assertJson(expected: JsonElement, actual: JsonElement, what: String) {
        assertTrue(jsonEquals(expected, actual), "$what\n  esperado: $expected\n  obtido:   $actual")
    }

    /** Como `toMatchObject` do Vitest: objetos são comparados só nas chaves esperadas. */
    private fun assertPartial(expected: JsonElement, actual: JsonElement?, path: String) {
        if (expected is JsonObject) {
            if (actual !is JsonObject) fail("$path: esperado objeto, obtido $actual")
            for ((k, v) in expected) assertPartial(v, actual[k] ?: JsonNull, "$path.$k")
        } else {
            assertJson(expected, actual ?: JsonNull, path)
        }
    }
}
