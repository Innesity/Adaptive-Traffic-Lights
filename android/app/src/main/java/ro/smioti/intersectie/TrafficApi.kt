package ro.smioti.intersectie

import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

/** Un punct din istoric (salvat de server la fiecare 5 s): mașini pe fiecare direcție. */
data class HistoryPoint(val n: Int, val s: Int, val e: Int, val w: Int) {
    val total get() = n + s + e + w
}

/** Starea intersecției, exact ce trimite serverul pe GET /api/state. */
data class TrafficState(
    val mode: String,                 // "simulation" sau "hardware"
    val manual: String,               // "auto", "allRed", "flash", "NS", "EW"
    val held: Boolean,                // faza manuală este menținută
    val phase: String,                // NS_GREEN, NS_YELLOW, ALL_RED_EW, EW_GREEN, EW_YELLOW, ALL_RED_NS, FLASH
    val remaining: Int,
    val queues: Map<String, Int>,     // N, S, E, W
    val lengths: Map<String, Int>,    // metri
    val lights: Map<String, String>,  // red, yellow, green, off
    val pedestrians: Map<String, String>,  // semafoare de pietoni (de ex. "W"): red, green, off
    val pedestriansBlink: Boolean,    // verdele pietonilor clipește (cât mașinile au galben)
    val minGreen: Int,
    val maxGreen: Int,
    val greenNS: Int,
    val greenEW: Int,
    val cycle: Int,
    val fault: String?,
    val history: List<HistoryPoint>,
)

class ApiException(message: String) : Exception(message)

/** Legătura cu serverul Node-RED de pe PC: GET /api/state și POST /api/control. */
class TrafficApi(address: String) {
    val baseUrl: String = normalize(address)

    fun state(): TrafficState = parse(JSONObject(request("GET", "/api/state", null)))

    fun command(body: JSONObject): TrafficState =
        parse(JSONObject(request("POST", "/api/control", body.toString())))

    private fun request(method: String, path: String, body: String?): String {
        val connection = URL(baseUrl + path).openConnection() as HttpURLConnection
        connection.requestMethod = method
        connection.connectTimeout = 3000
        connection.readTimeout = 3000
        try {
            if (body != null) {
                connection.doOutput = true
                connection.setRequestProperty("Content-Type", "application/json")
                connection.outputStream.use { it.write(body.toByteArray(Charsets.UTF_8)) }
            }
            val code = connection.responseCode
            val stream = if (code in 200..299) connection.inputStream else connection.errorStream
            val text = stream?.bufferedReader(Charsets.UTF_8)?.use { it.readText() } ?: ""
            if (code !in 200..299) {
                val error = runCatching { JSONObject(text).getString("error") }.getOrNull()
                throw ApiException(error ?: "Serverul a răspuns cu HTTP $code")
            }
            return text
        } finally {
            connection.disconnect()
        }
    }

    private fun parse(j: JSONObject): TrafficState {
        val dirs = listOf("N", "S", "E", "W")
        fun ints(o: JSONObject) = dirs.associateWith { o.optInt(it, 0) }
        val config = j.getJSONObject("config")
        val history = j.optJSONArray("history")
        return TrafficState(
            mode = j.getString("mode"),
            manual = j.optString("manual", "auto"),
            held = j.optBoolean("held", false),
            phase = j.getString("phase"),
            remaining = j.optInt("remaining", 0),
            queues = ints(j.getJSONObject("queues")),
            lengths = ints(j.getJSONObject("lengths")),
            lights = j.getJSONObject("lights").let { o -> dirs.associateWith { o.optString(it, "red") } },
            pedestrians = j.optJSONObject("pedestrians")?.let { o ->
                o.keys().asSequence().associateWith { o.optString(it, "red") }
            } ?: emptyMap(),
            pedestriansBlink = j.optBoolean("pedestriansBlink", false),
            minGreen = config.optInt("minGreen", 8),
            maxGreen = config.optInt("maxGreen", 30),
            greenNS = j.optInt("greenNS", 0),
            greenEW = j.optInt("greenEW", 0),
            cycle = j.optInt("cycle", 0),
            fault = if (j.isNull("fault")) null else j.optString("fault"),
            history = if (history == null) emptyList() else List(history.length()) { i ->
                val h = history.getJSONObject(i)
                HistoryPoint(h.optInt("N"), h.optInt("S"), h.optInt("E"), h.optInt("W"))
            },
        )
    }

    companion object {
        /** "192.168.1.20:1880" → "http://192.168.1.20:1880" */
        fun normalize(address: String): String {
            var s = address.trim().trimEnd('/')
            if (!s.startsWith("http://") && !s.startsWith("https://")) s = "http://$s"
            return s
        }
    }
}
