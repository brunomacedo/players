package com.players.spec

import kotlinx.serialization.json.jsonObject
import kotlin.test.Test
import kotlin.test.assertEquals

class CssColorTest {
    @Test
    fun formatos() {
        assertEquals(0xFFE50914, CssColor.parse("#E50914"))
        assertEquals(0xFFFFFFFF, CssColor.parse("#fff"))
        assertEquals(0xBF000000, CssColor.parse("rgba(0,0,0,0.75)"))
        assertEquals(0x4DFFFFFF, CssColor.parse("rgba(255, 255, 255, 0.3)"))
    }

    @Test
    fun todasAsCoresDaSpecSaoLidas() {
        val spec = Spec.fromResources()
        spec.theme["colors"]!!.jsonObject.values.forEach { CssColor.parse(it.asString!!) }
        spec.ageRatings.values.flatMap { it.jsonObject.values }.forEach {
            CssColor.parse(it.jsonObject["color"].asString!!)
        }
    }
}
