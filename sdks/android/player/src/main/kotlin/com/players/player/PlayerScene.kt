package com.players.player

import android.graphics.BitmapFactory
import android.util.Base64
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.Shadow
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.PlatformTextStyle
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.ExperimentalTextApi
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Dp
import com.players.spec.CssColor
import com.players.spec.Icons
import com.players.spec.SceneItem
import com.players.spec.Spec
import com.players.spec.asDouble
import com.players.spec.asString
import com.players.spec.at
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.net.URL
import kotlin.math.roundToInt

/** Cor da spec (CSS) para Compose. */
fun cssColor(value: String?): Color = value?.let { Color(CssColor.parse(it).toInt()) } ?: Color.Transparent

/** Fonte da spec (spec/theme.json#fonts): os mesmos arquivos do SDK web, como assets do AAR. */
@OptIn(ExperimentalTextApi::class)
@Composable
fun rememberSpecFonts(spec: Spec): FontFamily {
    val assets = LocalContext.current.assets
    return remember(spec) {
        fun path(key: String) = spec.theme.at("fonts.$key")!!.asString!!.removePrefix("assets/")
        FontFamily(
            Font(path("regular"), assets, FontWeight.Normal),
            Font(path("bold"), assets, FontWeight.Bold),
        )
    }
}

/**
 * Desenha a lista de desenho da spec (com.players.spec.Scenes, espelho de
 * packages/spec/src/scene.ts). Nenhuma posição, tamanho ou cor é decidida aqui.
 *
 * @param scale pixels reais por pixel de referência (altura do player / 1080).
 * @param animate false nos testes (spinner parado, como no e2e web).
 */
@Composable
fun PlayerScene(
    items: List<SceneItem>,
    scale: Float,
    spec: Spec,
    modifier: Modifier = Modifier,
    animate: Boolean = true,
    onActivate: (String) -> Unit = {},
    onSeek: (Float) -> Unit = {},
) {
    val fonts = rememberSpecFonts(spec)
    val icons = remember(spec) { Icons(spec) }
    val focusMs = spec.theme.at("durationsMs.focus").asDouble?.toInt() ?: 150
    Layout(
        modifier = modifier,
        content = {
            for (item in items) {
                SceneItemView(item, scale, fonts, icons, focusMs, animate, onActivate, onSeek)
            }
        },
    ) { measurables, constraints ->
        val placeables = measurables.mapIndexed { index, measurable ->
            val item = items[index]
            val h = (item.h * scale).roundToInt()
            val w = item.w?.let { (it * scale).roundToInt() }
            measurable.measure(
                if (w != null) Constraints.fixed(w, h) else Constraints(maxWidth = constraints.maxWidth, minHeight = h, maxHeight = h),
            )
        }
        layout(constraints.maxWidth, constraints.maxHeight) {
            placeables.forEachIndexed { index, placeable ->
                val item = items[index]
                val anchor = if (item.w == null && item.anchor == "center") placeable.width / 2f else 0f
                placeable.place((item.x * scale - anchor).roundToInt(), (item.y * scale).roundToInt())
            }
        }
    }
}

@Composable
private fun SceneItemView(
    item: SceneItem,
    s: Float,
    fonts: FontFamily,
    icons: Icons,
    focusMs: Int,
    animate: Boolean,
    onActivate: (String) -> Unit,
    onSeek: (Float) -> Unit,
) {
    val density = LocalDensity.current
    fun dp(px: Double?): Dp = with(density) { ((px ?: 0.0) * s).toFloat().toDp() }
    val tag = Modifier.testTag("pl:${item.id}")
    val alpha = Modifier.graphicsLayer { this.alpha = (item.opacity ?: 1.0).toFloat() }
    when (item.kind) {
        "gradient" -> Box(
            tag.background(Brush.verticalGradient(listOf(Color.Transparent, cssColor(item.color)))),
        )
        "image" -> {
            val bitmap = rememberImage(item.src)
            Box(tag.then(alpha)) {
                bitmap?.let {
                    Image(it, null, Modifier.matchParentSize(), Alignment.CenterEnd, ContentScale.Fit)
                }
            }
        }
        "rect" -> {
            val shape = RoundedCornerShape(dp(item.radius))
            var modifier = tag
            modifier = if (item.stroke != null) {
                modifier.border(dp(item.stroke), cssColor(item.color), shape)
            } else {
                modifier.background(cssColor(item.color), shape)
            }
            val target = item.target
            if (target != null) {
                modifier = modifier.semantics { contentDescription = item.label ?: target }
                modifier = if (item.seek == true) {
                    modifier.pointerInput(target) {
                        detectTapGestures { offset -> onSeek(offset.x / size.width) }
                    }
                } else {
                    modifier.clickable { onActivate(target) }
                }
            }
            Box(modifier)
        }
        "text" -> {
            val style = TextStyle(
                color = cssColor(item.color),
                fontFamily = fonts,
                fontSize = with(density) { ((item.fontSize ?: 0.0) * s).toFloat().toSp() },
                fontWeight = if (item.bold == true) FontWeight.Bold else FontWeight.Normal,
                textAlign = when (item.align) {
                    "center" -> TextAlign.Center
                    "right" -> TextAlign.End
                    else -> TextAlign.Start
                },
                shadow = item.shadow?.let {
                    Shadow(cssColor(it.color), Offset(0f, (it.y * s).toFloat()), (it.blur * s).toFloat())
                },
                platformStyle = PlatformTextStyle(includeFontPadding = false),
            )
            var modifier = tag.then(alpha)
            if (item.background != null) modifier = modifier.background(cssColor(item.background), RoundedCornerShape(dp(item.radius)))
            item.label?.let { label -> modifier = modifier.semantics { contentDescription = label } }
            Box(
                modifier.padding(horizontal = dp(item.padX)),
                contentAlignment = when (item.align) {
                    "center" -> Alignment.Center
                    "right" -> Alignment.CenterEnd
                    else -> Alignment.CenterStart
                },
            ) {
                BasicText(item.text ?: "", style = style, maxLines = 1, softWrap = false, overflow = TextOverflow.Ellipsis)
            }
        }
        "button" -> {
            val target = item.target ?: item.id
            val scale by animateFloatAsState((item.scale ?: 1.0).toFloat(), tween(focusMs), label = "focus")
            val color = cssColor(item.color)
            val path = remember(item.icon) {
                PathParser().parsePathString(icons.paths[item.icon] ?: "").toPath()
            }
            Box(
                Modifier
                    .graphicsLayer { scaleX = scale; scaleY = scale }
                    .then(tag)
                    .background(cssColor(item.background), CircleShape)
                    .semantics { contentDescription = item.label ?: target }
                    .clickable { onActivate(target) },
                contentAlignment = Alignment.Center,
            ) {
                Canvas(Modifier.size(dp(item.iconSize))) {
                    val k = size.width / icons.viewBox.toFloat()
                    scale(k, k, pivot = Offset.Zero) { drawPath(path, color) }
                }
            }
        }
        "spinner" -> {
            val rotation = if (animate) {
                val transition = rememberInfiniteTransition(label = "spinner")
                val angle by transition.animateFloat(
                    0f, 360f,
                    infiniteRepeatable(tween((item.periodMs ?: 900.0).toInt(), easing = LinearEasing), RepeatMode.Restart),
                    label = "spinner",
                )
                angle
            } else {
                0f
            }
            val stroke = ((item.stroke ?: 0.0) * s).toFloat()
            Canvas(tag) {
                // Igual à borda CSS do web: anel inteiro na cor do trilho e um quarto (topo) na cor do tema.
                val inset = stroke / 2
                val arcSize = Size(size.width - stroke, size.height - stroke)
                drawArc(cssColor(item.track), 0f, 360f, false, Offset(inset, inset), arcSize, style = Stroke(stroke))
                drawArc(cssColor(item.color), -135f + rotation, 90f, false, Offset(inset, inset), arcSize, style = Stroke(stroke))
            }
        }
        else -> error("Tipo de item da cena sem renderizador no Android: ${item.kind}")
    }
}

/** Logo do cliente: http(s) ou data: (base64). PNG, JPEG ou WebP. */
@Composable
private fun rememberImage(src: String?): ImageBitmap? {
    val image by produceState<ImageBitmap?>(null, src) {
        value = withContext(Dispatchers.IO) {
            runCatching {
                val bytes = when {
                    src == null -> null
                    src.startsWith("data:") -> Base64.decode(src.substringAfter(","), Base64.DEFAULT)
                    else -> URL(src).openStream().use { it.readBytes() }
                }
                bytes?.let { BitmapFactory.decodeByteArray(it, 0, it.size)?.asImageBitmap() }
            }.getOrNull()
        }
    }
    return image
}
