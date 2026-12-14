package com.players.player

import android.graphics.Bitmap
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.size
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.captureToImage
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.test.platform.app.InstrumentationRegistry
import com.players.spec.ConfigParser
import com.players.spec.Scenes
import com.players.spec.SceneItem
import com.players.spec.Spec
import com.players.spec.UiState
import com.players.spec.Views
import com.players.spec.asBoolean
import com.players.spec.asString
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.junit.runners.Parameterized
import java.io.File
import kotlin.math.abs

/**
 * Gate de paridade do SDK Android: cada caso de spec/conformance/ui.json é desenhado pelo
 * PlayerScene (Compose) e cada item da lista de desenho precisa existir, na posição e no
 * tamanho da spec. Mesmo quadro (960x540 px) e tolerância do e2e web (apps/web/e2e/ui.e2e.mjs).
 * Os prints vão para /data/local/tmp/players-ui (a CI publica ao lado dos do web).
 */
@RunWith(Parameterized::class)
class UiParityTest(private val index: Int, private val caseName: String) {
    companion object {
        private const val W = 960
        private const val H = 540
        private const val TOLERANCE = 1.5f

        private fun read(path: String): JsonObject {
            val assets = InstrumentationRegistry.getInstrumentation().context.assets
            return Json.parseToJsonElement(assets.open(path).bufferedReader().use { it.readText() }).jsonObject
        }

        private val uiCases by lazy { read("conformance/ui.json")["cases"]!!.jsonArray.map { it.jsonObject } }
        private val background by lazy { read("conformance/scene.json")["galleryBackground"].asString!! }

        @JvmStatic
        @Parameterized.Parameters(name = "{0}: {1}")
        fun cases(): List<Array<Any>> = uiCases.mapIndexed { i, c -> arrayOf(i, c["name"]!!.jsonPrimitive.content) }
    }

    @get:Rule
    val rule = createComposeRule()

    private val spec = Spec.fromResources()

    private fun sceneOf(c: JsonObject): List<SceneItem> {
        val config = ConfigParser(spec).parsePlayerConfig(c["config"])
        val snapshot = JsonObject(spec.initialSnapshot + (c["snapshot"]?.jsonObject ?: emptyMap()))
        val content = c["content"]?.takeIf { it != JsonNull }?.jsonObject
        val view = Views(spec).build(UiState(snapshot, config, c["controlsVisible"].asBoolean, c["focused"].asString), content)
        val scale = H / 1080.0
        return Scenes(spec).build(view, config, W / scale)
    }

    @Test
    fun desenhaAListaDeDesenhoDaSpec() {
        val items = sceneOf(uiCases[index])
        val scale = H / 1080f
        rule.mainClock.autoAdvance = false
        rule.setContent {
            val density = LocalDensity.current
            Box(
                Modifier
                    .size(with(density) { W.toDp() }, with(density) { H.toDp() })
                    .background(cssColor(background))
                    .testTag("frame"),
            ) {
                PlayerScene(items, scale, spec, Modifier.fillMaxSize(), animate = false)
            }
        }
        // Anima o foco (escala) até o fim e espera o logo (data:) decodificar.
        rule.mainClock.advanceTimeBy(1000)
        rule.waitForIdle()
        Thread.sleep(300)
        rule.mainClock.advanceTimeBy(100)
        rule.waitForIdle()

        val frame = rule.onNodeWithTag("frame").fetchSemanticsNode().boundsInRoot
        val tagged = rule.onAllNodes(
            SemanticsMatcher("pl:*") { it.config.getOrNull(SemanticsProperties.TestTag)?.startsWith("pl:") == true },
            useUnmergedTree = true,
        ).fetchSemanticsNodes().map { it.config[SemanticsProperties.TestTag].removePrefix("pl:") }
        assertEquals("cada item da cena tem exatamente um nó", items.map { it.id }.sorted(), tagged.sorted())

        for (item in items) {
            val node = rule.onNodeWithTag("pl:${item.id}", useUnmergedTree = true).fetchSemanticsNode()
            // Nó de largura 0 (ex.: progresso em 0%) tem boundsInRoot vazio: usa a posição do layout.
            val r = if (node.size.width == 0 || node.size.height == 0) {
                Rect(node.positionInRoot, Size(node.size.width.toFloat(), node.size.height.toFloat()))
            } else {
                node.boundsInRoot
            }
            val got = floatArrayOf(r.left - frame.left, r.top - frame.top, r.width, r.height)
            val s = (item.scale ?: 1.0).toFloat()
            val h = item.h.toFloat() * scale * s
            val y = item.y.toFloat() * scale - item.h.toFloat() * scale * (s - 1) / 2
            fun near(actual: Float, expected: Float, what: String) =
                assertTrue("${item.id}.$what: esperado $expected, obtido $actual", abs(actual - expected) <= TOLERANCE)
            near(got[1], y, "y")
            near(got[3], h, "h")
            val w = item.w
            if (w == null) {
                val anchorX = if (item.anchor == "center") got[0] + got[2] / 2 else got[0]
                near(anchorX, item.x.toFloat() * scale, "x(anchor)")
                assertTrue("${item.id}: rótulo sem texto", got[2] > 2 * (item.padX ?: 0.0).toFloat() * scale)
            } else {
                val ww = w.toFloat() * scale * s
                near(got[0], item.x.toFloat() * scale - w.toFloat() * scale * (s - 1) / 2, "x")
                near(got[2], ww, "w")
            }
        }
        val print = rule.onNodeWithTag("frame").captureToImage().asAndroidBitmap()
        // Quadro cortado pela tela = print inútil para comparar com o web.
        assertEquals("tamanho do print (a tela do aparelho precisa caber 960x540)", W to H, print.width to print.height)
        savePrint(print)
    }

    /**
     * O AGP passa `additionalTestOutputDir` e copia o que estiver lá para
     * player/build/outputs/connected_android_test_additional_output (antes de desinstalar o teste).
     */
    private fun savePrint(bitmap: Bitmap) {
        val instrumentation = InstrumentationRegistry.getInstrumentation()
        val dir = InstrumentationRegistry.getArguments().getString("additionalTestOutputDir")?.let(::File)
            ?: instrumentation.targetContext.getExternalFilesDir(null)
            ?: return
        dir.mkdirs()
        val file = File(dir, "ui-%02d.png".format(index))
        file.outputStream().use { bitmap.compress(Bitmap.CompressFormat.PNG, 100, it) }
        android.util.Log.i("PlayersUi", "print salvo em ${file.absolutePath}")
    }
}
