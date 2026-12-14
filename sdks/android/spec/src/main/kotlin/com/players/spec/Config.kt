package com.players.spec

import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import java.net.URI

class ConfigException(val issues: List<String>) :
    IllegalArgumentException("Config inválida:\n" + issues.joinToString("\n") { "- $it" })

/**
 * Valida e aplica defaults lendo spec/config.schema.json diretamente (sem espelho manual).
 * Suporta o subconjunto de JSON Schema que a spec usa: type, properties, required, default,
 * enum, const, pattern, format uri, minimum, maximum, minLength, minProperties, items,
 * additionalProperties, propertyNames, $ref e allOf. Propriedades desconhecidas são descartadas.
 */
class ConfigParser(private val spec: Spec) {
    private val defs = spec.configSchema["\$defs"]!!.jsonObject

    fun parsePlayerConfig(input: JsonElement?): JsonObject = parse("playerConfig", input ?: JsonObject(emptyMap()))
    fun parseContentConfig(input: JsonElement?): JsonObject = parse("contentConfig", input)

    private fun parse(def: String, input: JsonElement?): JsonObject {
        val issues = mutableListOf<String>()
        val result = validate(defs[def]!!.jsonObject, input, "", issues)
        if (issues.isNotEmpty() || result !is JsonObject) {
            throw ConfigException(issues.ifEmpty { listOf("config ausente") })
        }
        return result
    }

    private fun resolveNode(node: JsonObject): JsonObject {
        var merged: Map<String, JsonElement> = node
        node["\$ref"]?.jsonPrimitive?.content?.let { ref ->
            merged = resolveNode(defs[ref.removePrefix("#/\$defs/")]!!.jsonObject) + (merged - "\$ref")
        }
        node["allOf"]?.jsonArray?.forEach { part ->
            val p = resolveNode(part.jsonObject)
            val props = (p["properties"]?.jsonObject ?: emptyMap()) + (merged["properties"]?.jsonObject ?: emptyMap())
            val required = (p["required"]?.jsonArray ?: emptyList()) + (merged["required"]?.jsonArray ?: emptyList())
            merged = p + merged + mapOf("properties" to JsonObject(props), "required" to JsonArray(required))
        }
        return JsonObject(merged - "allOf")
    }

    private fun validate(schema: JsonObject, value: JsonElement?, path: String, issues: MutableList<String>): JsonElement? {
        val node = resolveNode(schema)
        val where = path.ifEmpty { "(raiz)" }
        if (value == null || value == JsonNull) {
            val default = node["default"] ?: return null
            return validate(node, default, path, issues)
        }
        node["const"]?.let { if (!jsonEquals(it, value)) issues += "$where: deve ser $it" }
        node["enum"]?.let { options ->
            if (options.jsonArray.none { jsonEquals(it, value) }) issues += "$where: valor $value fora de $options"
        }
        return when (node["type"]?.jsonPrimitive?.content) {
            "object" -> validateObject(node, value, path, issues)
            "array" -> validateArray(node, value, path, issues)
            "string" -> value.also { validateString(node, it, where, issues) }
            "integer", "number" -> value.also { validateNumber(node, it, where, issues) }
            "boolean" -> value.also {
                if ((it as? JsonPrimitive)?.booleanOrNull == null) issues += "$where: deve ser booleano"
            }
            else -> value
        }
    }

    private fun validateObject(node: JsonObject, value: JsonElement, path: String, issues: MutableList<String>): JsonElement {
        if (value !is JsonObject) {
            issues += "${path.ifEmpty { "(raiz)" }}: deve ser um objeto"
            return value
        }
        val props = node["properties"]?.jsonObject
        val extra = node["additionalProperties"]?.let { it as? JsonObject }
        node["required"]?.jsonArray?.forEach { r ->
            val key = r.jsonPrimitive.content
            if (value[key] == null || value[key] == JsonNull) issues += "${path}$key: obrigatório"
        }
        node["minProperties"]?.jsonPrimitive?.content?.toInt()?.let { min ->
            if (value.size < min) issues += "${path.ifEmpty { "(raiz)" }}: precisa de ao menos $min campo(s)"
        }
        node["propertyNames"]?.jsonObject?.let { names ->
            value.keys.forEach { key -> validateString(resolveNode(names), JsonPrimitive(key), "$path$key (nome)", issues) }
        }
        if (props == null && extra == null) return value
        val out = linkedMapOf<String, JsonElement>()
        props?.forEach { (key, child) ->
            validate(child.jsonObject, value[key], "$path$key.", issues)?.let { out[key] = it }
        }
        if (extra != null) {
            value.filterKeys { props?.containsKey(it) != true }.forEach { (key, v) ->
                validate(extra, v, "$path$key.", issues)?.let { out[key] = it }
            }
        }
        return JsonObject(out)
    }

    private fun validateArray(node: JsonObject, value: JsonElement, path: String, issues: MutableList<String>): JsonElement {
        if (value !is JsonArray) {
            issues += "${path.ifEmpty { "(raiz)" }}: deve ser uma lista"
            return value
        }
        val items = node["items"]?.jsonObject ?: return value
        return JsonArray(value.mapIndexed { i, v -> validate(items, v, "$path$i.", issues) ?: JsonNull })
    }

    private fun validateString(node: JsonObject, value: JsonElement, where: String, issues: MutableList<String>) {
        val s = value.asString ?: return run { issues += "$where: deve ser texto" }
        node["minLength"]?.jsonPrimitive?.content?.toInt()?.let { if (s.length < it) issues += "$where: texto curto demais" }
        node["pattern"]?.jsonPrimitive?.content?.let { if (!Regex(it).containsMatchIn(s)) issues += "$where: formato inválido" }
        if (node["format"]?.jsonPrimitive?.content == "uri" && !isUri(s)) issues += "$where: URL inválida"
    }

    private fun validateNumber(node: JsonObject, value: JsonElement, where: String, issues: MutableList<String>) {
        val n = value.asDouble ?: return run { issues += "$where: deve ser número" }
        if (node["type"]?.jsonPrimitive?.content == "integer" && n % 1.0 != 0.0) issues += "$where: deve ser inteiro"
        node["minimum"]?.asDouble?.let { if (n < it) issues += "$where: mínimo $it" }
        node["maximum"]?.asDouble?.let { if (n > it) issues += "$where: máximo $it" }
    }

    private fun isUri(s: String): Boolean = runCatching { URI(s).let { it.isAbsolute && it.scheme != null } }.getOrDefault(false)
}
