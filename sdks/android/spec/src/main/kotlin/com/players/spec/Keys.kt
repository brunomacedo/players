package com.players.spec

import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive

/** Tecla física do Android ("KEYCODE_DPAD_UP") -> tecla lógica, por spec/keys.json#android. */
class Keys(private val spec: Spec) {
    private val android = spec.keys["android"]!!.jsonObject["byKeyCode"]!!.jsonObject
        .mapValues { it.value.jsonPrimitive.content }

    fun fromAndroid(keyCodeName: String): String? = android[keyCodeName]
}
