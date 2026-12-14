package com.players.spec

import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive

/** Regras de DRM de spec/engine.json#drm (mesmas do SDK web: packages/spec/src/drm.ts). */
class Drm(spec: Spec) {
    private val drm = spec.engine["drm"]!!.jsonObject
    private val preference = drm["preference"]!!.jsonObject

    /** Sistemas conhecidos, na ordem da spec. */
    val keySystems: List<String> = drm["keySystems"]!!.jsonObject.keys.toList()

    fun uuid(keySystem: String): String = drm["keySystems"]!!.jsonObject[keySystem]!!.jsonObject["uuid"]!!.jsonPrimitive.content

    /** Primeiro da preferência da plataforma que está configurado e é suportado; null = erro DRM. */
    fun select(platform: String, configured: Collection<String>, supported: Collection<String>): String? {
        val order = (preference[platform] ?: preference["web"])?.jsonArray?.map { it.jsonPrimitive.content } ?: emptyList()
        return order.firstOrNull { it in configured && it in supported }
    }

    /** Sistemas presentes em `content.drm`. */
    fun configured(content: JsonObject): List<String> {
        val block = content["drm"]?.takeIf { it != JsonNull }?.jsonObject ?: return emptyList()
        return keySystems.filter { block[it] != null && block[it] != JsonNull }
    }
}
