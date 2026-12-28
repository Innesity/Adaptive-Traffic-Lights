package ro.smioti.intersectie

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import kotlinx.coroutines.delay
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

// Aceleași culori ca interfața web.
private val Background = Color(0xFF0B1420)
private val CardColor = Color(0xFF111F2E)
private val CardBorder = Color(0xFF1E3245)
private val Road = Color(0xFF253546)
private val TextMain = Color(0xFFDFEAF5)
private val TextMuted = Color(0xFF8EA5BD)
private val Accent = Color(0xFF5BE0BE)
private val LampRed = Color(0xFFFF6B6B)
private val LampYellow = Color(0xFFFFD166)
private val LampGreen = Color(0xFF5BE0BE)
private val LampOff = Color(0xFF2B3846)
private val Danger = Color(0xFFFF6B6B)
private val Warning = Color(0xFFFFD166)

private val Directions = listOf("N", "S", "E", "W")
private val DirectionNames = mapOf("N" to "Nord", "S" to "Sud", "E" to "Est", "W" to "Vest")
private val PhaseNames = mapOf(
    "NS_GREEN" to "VERDE N–S", "NS_YELLOW" to "GALBEN N–S",
    "EW_GREEN" to "VERDE E–V", "EW_YELLOW" to "GALBEN E–V",
    "ALL_RED_NS" to "ROȘU TOTAL", "ALL_RED_EW" to "ROȘU TOTAL",
    "FLASH" to "AVARIE · GALBEN INTERMITENT",
)

@Composable
fun IntersectionApp(vm: TrafficViewModel) {
    val colors = darkColorScheme(
        primary = Accent, onPrimary = Background,
        background = Background, onBackground = TextMain,
        surface = CardColor, onSurface = TextMain, onSurfaceVariant = TextMuted,
        outline = CardBorder, error = Danger,
    )
    MaterialTheme(colorScheme = colors) {
        val snackbar = remember { SnackbarHostState() }
        var showSettings by rememberSaveable { mutableStateOf(false) }

        LaunchedEffect(vm.message) {
            vm.message?.let {
                snackbar.showSnackbar(it)
                vm.message = null
            }
        }

        Scaffold(
            containerColor = Background,
            snackbarHost = { SnackbarHost(snackbar) },
        ) { padding ->
            Column(
                Modifier
                    .fillMaxSize()
                    .padding(padding)
                    .verticalScroll(rememberScrollState())
                    .padding(horizontal = 16.dp, vertical = 12.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp),
            ) {
                Header(vm, onSettings = { showSettings = true })
                val s = vm.state
                if (s == null) {
                    ConnectionCard(vm, onSettings = { showSettings = true })
                } else {
                    if (!vm.connected) DisconnectedBanner(vm.connectionError)
                    IntersectionCard(s)
                    QueuesCard(s)
                    ManualCard(s, vm)
                    ModeCard(s, vm)
                }
                Text(
                    "Server: ${vm.serverUrl}",
                    color = TextMuted, fontSize = 12.sp,
                    modifier = Modifier.padding(top = 4.dp, bottom = 8.dp),
                )
            }
        }

        if (showSettings) {
            AddressDialog(
                current = vm.address,
                onDismiss = { showSettings = false },
                onSave = { vm.changeAddress(it); showSettings = false },
            )
        }
    }
}

@Composable
private fun Header(vm: TrafficViewModel, onSettings: () -> Unit) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        Column(Modifier.weight(1f)) {
            Text("SMIOTI / PROIECT 04", color = Accent, fontSize = 11.sp, letterSpacing = 2.sp)
            Text("Intersecție adaptivă", fontSize = 24.sp, fontWeight = FontWeight.Bold)
            Spacer(Modifier.height(6.dp))
            StatusChip(vm)
        }
        IconButton(onClick = onSettings) {
            Icon(Icons.Filled.Settings, contentDescription = "Adresa serverului", tint = TextMuted)
        }
    }
}

@Composable
private fun StatusChip(vm: TrafficViewModel) {
    val s = vm.state
    val (text, color) = when {
        !vm.connected -> "DECONECTAT" to Danger
        s == null -> "SE CONECTEAZĂ…" to TextMuted
        s.fault != null -> "PROTECȚIE · ROȘU TOTAL" to Danger
        s.manual != "auto" -> "● CONTROL MANUAL" to Warning
        s.mode == "simulation" -> "● SIMULARE LIVE" to Accent
        else -> "● SENZORI LIVE" to Accent
    }
    Text(
        text, color = color, fontSize = 12.sp, fontWeight = FontWeight.SemiBold,
        modifier = Modifier
            .background(color.copy(alpha = 0.14f), RoundedCornerShape(50))
            .padding(horizontal = 12.dp, vertical = 6.dp),
    )
}

@Composable
private fun Card(title: String, content: @Composable () -> Unit) {
    Surface(
        color = CardColor,
        shape = RoundedCornerShape(16.dp),
        modifier = Modifier
            .fillMaxWidth()
            .border(1.dp, CardBorder, RoundedCornerShape(16.dp)),
    ) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Text(title, fontSize = 17.sp, fontWeight = FontWeight.SemiBold)
            content()
        }
    }
}

@Composable
private fun ConnectionCard(vm: TrafficViewModel, onSettings: () -> Unit) {
    Card("Conectare la server") {
        Text(
            if (vm.connectionError == null) "Mă conectez la ${vm.serverUrl}…"
            else "Nu mă pot conecta la ${vm.serverUrl}.\n(${vm.connectionError})",
            color = TextMuted,
        )
        Text(
            "• Pornește serverul pe PC (porneste.command).\n" +
                "• Telefonul și PC-ul trebuie să fie în aceeași rețea Wi-Fi; adresa este IP-ul PC-ului, de exemplu 192.168.1.20:1880.\n" +
                "• Prin cablul USB merge și 127.0.0.1:1880, după comanda „adb reverse tcp:1880 tcp:1880” pe PC.",
            color = TextMuted, fontSize = 13.sp,
        )
        Button(onClick = onSettings) { Text("Schimbă adresa") }
    }
}

@Composable
private fun DisconnectedBanner(error: String?) {
    Text(
        "Legătura cu serverul s-a întrerupt" + (error?.let { " ($it)" } ?: "") + ". Valorile de mai jos sunt vechi.",
        color = Danger, fontSize = 13.sp,
        modifier = Modifier
            .fillMaxWidth()
            .background(Danger.copy(alpha = 0.12f), RoundedCornerShape(12.dp))
            .padding(12.dp),
    )
}

// ---------- Intersecția ----------

@Composable
private fun IntersectionCard(s: TrafficState) {
    Card("Intersecție în timp real") {
        Box(
            Modifier
                .fillMaxWidth()
                .height(300.dp),
        ) {
            Canvas(Modifier.fillMaxSize()) {
                val road = size.minDimension * 0.34f
                drawRect(Road, topLeft = Offset((size.width - road) / 2, 0f), size = androidx.compose.ui.geometry.Size(road, size.height))
                drawRect(Road, topLeft = Offset(0f, (size.height - road) / 2), size = androidx.compose.ui.geometry.Size(size.width, road))
            }
            SignalHead("N", s.lights["N"], Modifier.align(Alignment.TopCenter).padding(top = 6.dp), horizontal = true)
            SignalHead("S", s.lights["S"], Modifier.align(Alignment.BottomCenter).padding(bottom = 6.dp), horizontal = true)
            SignalHead("W", s.lights["W"], Modifier.align(Alignment.CenterStart).padding(start = 6.dp), horizontal = false)
            SignalHead("E", s.lights["E"], Modifier.align(Alignment.CenterEnd).padding(end = 6.dp), horizontal = false)
            // Semafoarele de pietoni: Vest + Est (verde cu Nord–Sud), Nord + Sud (verde cu Est–Vest).
            // Așezate în colțuri, ca în interfața web, ca să nu acopere semafoarele de mașini.
            s.pedestrians["N"]?.let { PedestrianHead("Pietoni N", it, s.pedestriansBlink, Modifier.align(Alignment.TopStart).padding(start = 6.dp, top = 6.dp)) }
            s.pedestrians["W"]?.let { PedestrianHead("Pietoni V", it, s.pedestriansBlink, Modifier.align(Alignment.BottomStart).padding(start = 6.dp, bottom = 52.dp)) }
            s.pedestrians["E"]?.let { PedestrianHead("Pietoni E", it, s.pedestriansBlink, Modifier.align(Alignment.BottomEnd).padding(end = 6.dp, bottom = 52.dp)) }
            s.pedestrians["S"]?.let { PedestrianHead("Pietoni S", it, s.pedestriansBlink, Modifier.align(Alignment.BottomStart).padding(start = 6.dp, bottom = 6.dp)) }

            Column(Modifier.align(Alignment.Center), horizontalAlignment = Alignment.CenterHorizontally) {
                val (big, label) = when {
                    s.fault != null -> "!" to s.fault
                    s.held -> "M" to "menținut manual"
                    else -> s.remaining.toString() to "secunde rămase"
                }
                Text(PhaseNames[s.phase] ?: s.phase, color = TextMuted, fontSize = 12.sp)
                Text(big, fontSize = 44.sp, fontWeight = FontWeight.Bold)
                Text(label, color = TextMuted, fontSize = 12.sp)
            }
        }
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Metric("Verde N–S", "${s.greenNS} s", Modifier.weight(1f))
            Metric("Verde E–V", "${s.greenEW} s", Modifier.weight(1f))
            Metric("Cicluri", s.cycle.toString(), Modifier.weight(1f))
        }
    }
}

@Composable
private fun SignalHead(dir: String, light: String?, modifier: Modifier, horizontal: Boolean) {
    val lamps = @Composable {
        Lamp(LampRed, light == "red")
        Lamp(LampYellow, light == "yellow")
        Lamp(LampGreen, light == "green")
    }
    Column(
        modifier
            .background(Color(0xFF0E1924), RoundedCornerShape(10.dp))
            .padding(horizontal = 8.dp, vertical = 6.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Text(DirectionNames[dir] ?: dir, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
        Spacer(Modifier.height(4.dp))
        if (horizontal) {
            Row(horizontalArrangement = Arrangement.spacedBy(5.dp)) { lamps() }
        } else {
            Column(verticalArrangement = Arrangement.spacedBy(5.dp)) { lamps() }
        }
    }
}

/** Semafor de pietoni: doar roșu și verde; "off" = ambele stinse (avarie). [blink] = verdele clipește. */
@Composable
private fun PedestrianHead(label: String, state: String, blink: Boolean, modifier: Modifier) {
    Row(
        modifier
            .background(Color(0xFF0E1924), RoundedCornerShape(10.dp))
            .padding(horizontal = 8.dp, vertical = 6.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(5.dp),
    ) {
        Text(label, color = TextMuted, fontSize = 10.sp)
        Lamp(LampRed, state == "red")
        Lamp(LampGreen, state == "green" && (!blink || blinkOn()))
    }
}

/** Alternează la fiecare 0,5 s, ca pe machetă. */
@Composable
private fun blinkOn(): Boolean {
    var on by remember { mutableStateOf(true) }
    LaunchedEffect(Unit) {
        while (true) {
            delay(500)
            on = !on
        }
    }
    return on
}

@Composable
private fun Lamp(color: Color, on: Boolean) {
    Box(
        Modifier
            .size(14.dp)
            .background(if (on) color else LampOff, CircleShape),
    )
}

@Composable
private fun Metric(label: String, value: String, modifier: Modifier) {
    Column(
        modifier
            .background(Color(0xFF0E1924), RoundedCornerShape(12.dp))
            .padding(10.dp),
    ) {
        Text(label, color = TextMuted, fontSize = 11.sp)
        Text(value, fontSize = 18.sp, fontWeight = FontWeight.Bold)
    }
}

// ---------- Cozi și grafic ----------

@Composable
private fun QueuesCard(s: TrafficState) {
    val hardware = s.mode == "hardware"
    Card(if (hardware) "Senzori" else "Lungimea coloanelor") {
        for (d in Directions) {
            val q = s.queues[d] ?: 0
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(DirectionNames[d] ?: d, modifier = Modifier.width(52.dp))
                if (hardware) {
                    val car = q > 0
                    Text(
                        if (car) "Mașină" else "Liber",
                        color = if (car) Background else TextMuted,
                        fontSize = 13.sp, fontWeight = FontWeight.SemiBold,
                        modifier = Modifier
                            .background(if (car) Accent else LampOff, RoundedCornerShape(50))
                            .padding(horizontal = 12.dp, vertical = 4.dp),
                    )
                } else {
                    Box(
                        Modifier
                            .weight(1f)
                            .height(8.dp)
                            .background(LampOff, RoundedCornerShape(50)),
                    ) {
                        Box(
                            Modifier
                                .fillMaxWidth((q / 30f).coerceIn(0f, 1f))
                                .height(8.dp)
                                .background(Accent, RoundedCornerShape(50)),
                        )
                    }
                    Text(
                        "$q auto / ${s.lengths[d] ?: 0} m",
                        fontSize = 12.sp,
                        modifier = Modifier.padding(start = 10.dp).width(92.dp),
                    )
                }
            }
        }
        HistoryChart(s.history)
        Text("Total mașini · ultimele 5 minute", color = TextMuted, fontSize = 12.sp)
    }
}

@Composable
private fun HistoryChart(history: List<HistoryPoint>) {
    Canvas(
        Modifier
            .fillMaxWidth()
            .height(90.dp),
    ) {
        val grid = Color(0xFF1E3245)
        for (i in 0..2) {
            val y = size.height * i / 2f
            drawLine(grid, Offset(0f, y), Offset(size.width, y), strokeWidth = 1f)
        }
        if (history.size < 2) return@Canvas
        val totals = history.map { it.total }
        val max = maxOf(10, totals.max()).toFloat()
        val path = Path()
        totals.forEachIndexed { i, v ->
            // Ca în interfața web: 60 de puncte (5 min) pe toată lățimea.
            val x = size.width * i / 59f
            val y = size.height * (0.95f - v / max * 0.9f)
            if (i == 0) path.moveTo(x, y) else path.lineTo(x, y)
        }
        drawPath(path, Accent, style = Stroke(width = 2.dp.toPx(), cap = StrokeCap.Round, join = StrokeJoin.Round))
    }
}

// ---------- Comenzi ----------

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun ManualCard(s: TrafficState, vm: TrafficViewModel) {
    Card("Control manual semafoare") {
        Text(
            "Forțează starea semafoarelor. Schimbările trec mereu prin galben și roșu total; un defect de senzori are prioritate și impune roșu total.",
            color = TextMuted, fontSize = 13.sp,
        )
        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            ChoiceButton("Automat", s.manual == "auto", !vm.busy) { vm.manual("auto") }
            ChoiceButton("Roșu total", s.manual == "allRed", !vm.busy) { vm.manual("allRed") }
            ChoiceButton("Avarie", s.manual == "flash", !vm.busy) { vm.manual("flash") }
            ChoiceButton("Verde N–S", s.manual == "NS", !vm.busy) { vm.manual("NS") }
            ChoiceButton("Verde E–V", s.manual == "EW", !vm.busy) { vm.manual("EW") }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun ModeCard(s: TrafficState, vm: TrafficViewModel) {
    Card("Mod de funcționare") {
        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            ChoiceButton("Simulare", s.mode == "simulation", !vm.busy) { vm.mode("simulation") }
            ChoiceButton("Senzori Arduino", s.mode == "hardware", !vm.busy) { vm.mode("hardware") }
        }
        if (s.mode == "simulation") {
            Text("Laborator de trafic: schimbă aglomerația și observă durata următoarei faze verzi.", color = TextMuted, fontSize = 13.sp)
            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                ChoiceButton("Aglomerat N–S", false, !vm.busy) { vm.scenario(20, 16, 3, 2) }
                ChoiceButton("Aglomerat E–V", false, !vm.busy) { vm.scenario(3, 2, 20, 16) }
                ChoiceButton("Echilibrat", false, !vm.busy) { vm.scenario(8, 8, 8, 8) }
            }
        } else {
            Text(
                "Cu senzorii Arduino: dacă e mașină doar pe direcția cu roșu, verdele se închide imediat; altfel fiecare verde durează „verdele minim”.",
                color = TextMuted, fontSize = 13.sp,
            )
        }

        var minText by rememberSaveable { mutableStateOf("") }
        var maxText by rememberSaveable { mutableStateOf("") }
        LaunchedEffect(Unit) {
            if (minText.isEmpty()) minText = s.minGreen.toString()
            if (maxText.isEmpty()) maxText = s.maxGreen.toString()
        }
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            OutlinedTextField(
                value = minText, onValueChange = { minText = it.filter(Char::isDigit).take(2) },
                label = { Text("Verde minim (s)") }, singleLine = true,
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                modifier = Modifier.weight(1f),
            )
            OutlinedTextField(
                value = maxText, onValueChange = { maxText = it.filter(Char::isDigit).take(2) },
                label = { Text("Verde maxim (s)") }, singleLine = true,
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                modifier = Modifier.weight(1f),
            )
        }
        val min = minText.toIntOrNull()
        val max = maxText.toIntOrNull()
        Button(
            onClick = { if (min != null && max != null) vm.config(min, max) },
            enabled = !vm.busy && min != null && max != null,
        ) { Text("Salvează") }
        Text("Verde minim 5–60 s, verde maxim 5–90 s, iar maximul nu poate fi sub minim.", color = TextMuted, fontSize = 12.sp)
    }
}

@Composable
private fun ChoiceButton(text: String, selected: Boolean, enabled: Boolean, onClick: () -> Unit) {
    if (selected) {
        Button(onClick = onClick, enabled = enabled) { Text(text) }
    } else {
        OutlinedButton(
            onClick = onClick, enabled = enabled,
            colors = ButtonDefaults.outlinedButtonColors(contentColor = TextMain),
        ) { Text(text) }
    }
}

@Composable
private fun AddressDialog(current: String, onDismiss: () -> Unit, onSave: (String) -> Unit) {
    var text by rememberSaveable { mutableStateOf(current) }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Adresa serverului") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(
                    "IP-ul PC-ului pe care rulează serverul și portul 1880, de exemplu 192.168.1.20:1880. Telefonul trebuie să fie în aceeași rețea Wi-Fi.",
                    fontSize = 13.sp, color = TextMuted,
                )
                OutlinedTextField(
                    value = text, onValueChange = { text = it }, singleLine = true,
                    label = { Text("IP:port") },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Uri),
                )
            }
        },
        confirmButton = { TextButton(onClick = { onSave(text) }) { Text("Salvează") } },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Renunță") } },
    )
}
