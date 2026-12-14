package com.players.spec

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive

/**
 * Os arquivos da spec (pasta /spec do monorepo), carregados como JSON.
 * Nenhum valor de regra deve ser escrito no SDK Android: leia daqui.
 */
class Spec(
    val configSchema: JsonObject,
    val stateMachine: JsonObject,
    val input: JsonObject,
    val layout: JsonObject,
    val theme: JsonObject,
    val ageRatings: JsonObject,
    val keys: JsonObject,
    val engine: JsonObject,
    val icons: JsonObject,
    val strings: Map<String, Map<String, String>>,
) {
    val initialSnapshot: JsonObject get() = stateMachine["initial"]!!.jsonObject
    val rows: List<List<String>>
        get() = layout["rows"]!!.jsonArray.map { row -> row.jsonArray.map { it.jsonPrimitive.content } }
    val initialFocus: String get() = layout["initialFocus"]!!.jsonPrimitive.content
    fun control(id: String): JsonObject? = layout["controls"]?.jsonObject?.get(id)?.jsonObject
    val overlays: JsonArray get() = layout["overlays"]!!.jsonArray

    /** Textos do idioma; cai para o idioma base e depois para pt-BR. */
    fun strings(locale: String): Map<String, String> =
        strings[locale] ?: strings[locale.substringBefore('-')] ?: strings.getValue("pt-BR")

    companion object {
        val LOCALES = listOf("pt-BR", "en")

        /** `read("layout.json")` devolve o conteúdo do arquivo. */
        fun load(read: (String) -> String): Spec {
            fun obj(path: String) = Json.parseToJsonElement(read(path)).jsonObject
            return Spec(
                configSchema = obj("config.schema.json"),
                stateMachine = obj("state-machine.json"),
                input = obj("input.json"),
                layout = obj("layout.json"),
                theme = obj("theme.json"),
                ageRatings = obj("age-ratings.json"),
                keys = obj("keys.json"),
                engine = obj("engine.json"),
                icons = obj("icons.json"),
                strings = LOCALES.associateWith { locale ->
                    obj("strings/$locale.json").mapValues { it.value.jsonPrimitive.content }
                },
            )
        }

        /** Spec embutida no jar/AAR (recurso "players-spec/"). */
        fun fromResources(): Spec = load { path ->
            val stream = Spec::class.java.classLoader.getResourceAsStream("players-spec/$path")
                ?: error("Spec não encontrada no classpath: players-spec/$path")
            stream.bufferedReader().use { it.readText() }
        }
    }
}

/** Troca `{nome}` pelos valores informados. */
fun format(template: String, values: Map<String, Any>): String =
    Regex("\\{(\\w+)\\}").replace(template) { m -> values[m.groupValues[1]]?.toString() ?: m.value }
