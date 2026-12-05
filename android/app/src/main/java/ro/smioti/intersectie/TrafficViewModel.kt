package ro.smioti.intersectie

import android.app.Application
import android.content.Context
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject

/** Ține starea ecranului: citește serverul o dată pe secundă și trimite comenzile. */
class TrafficViewModel(app: Application) : AndroidViewModel(app) {
    private val prefs = app.getSharedPreferences("setari", Context.MODE_PRIVATE)

    var address by mutableStateOf(prefs.getString(KEY_ADDRESS, DEFAULT_ADDRESS) ?: DEFAULT_ADDRESS)
        private set
    var state by mutableStateOf<TrafficState?>(null)
        private set
    var connected by mutableStateOf(false)
        private set
    var connectionError by mutableStateOf<String?>(null)
        private set
    var busy by mutableStateOf(false)
        private set
    /** Mesaj scurt afișat jos pe ecran după o comandă. */
    var message by mutableStateOf<String?>(null)

    private var api = TrafficApi(address)
    private var polling: Job? = null

    val serverUrl get() = api.baseUrl

    /** Pornește citirea periodică (cât timp aplicația e pe ecran). */
    fun startPolling() {
        if (polling?.isActive == true) return
        polling = viewModelScope.launch {
            while (isActive) {
                refresh()
                delay(1000)
            }
        }
    }

    fun stopPolling() {
        polling?.cancel()
        polling = null
    }

    private suspend fun refresh() {
        val current = api
        try {
            val s = withContext(Dispatchers.IO) { current.state() }
            if (current === api) {
                state = s
                connected = true
                connectionError = null
            }
        } catch (e: Exception) {
            if (current === api) {
                connected = false
                connectionError = e.message ?: e.javaClass.simpleName
            }
        }
    }

    fun changeAddress(newAddress: String) {
        val a = newAddress.trim().ifEmpty { DEFAULT_ADDRESS }
        address = a
        prefs.edit().putString(KEY_ADDRESS, a).apply()
        api = TrafficApi(a)
        state = null
        connected = false
        connectionError = null
        viewModelScope.launch { refresh() }
    }

    private fun send(body: JSONObject, ok: String) {
        val current = api
        viewModelScope.launch {
            busy = true
            try {
                state = withContext(Dispatchers.IO) { current.command(body) }
                connected = true
                message = ok
            } catch (e: Exception) {
                message = e.message ?: "Comanda nu a putut fi trimisă"
            } finally {
                busy = false
            }
        }
    }

    fun manual(target: String) = send(
        JSONObject().put("action", "manual").put("target", target),
        if (target == "auto") "Revenire la funcționarea automată." else "Comandă trimisă. Tranziția se face prin galben și roșu total.",
    )

    fun mode(mode: String) = send(
        JSONObject().put("action", "mode").put("mode", mode),
        if (mode == "hardware") "Mod „Senzori Arduino” activat." else "Mod „Simulare” activat.",
    )

    fun scenario(n: Int, s: Int, e: Int, w: Int) = send(
        JSONObject().put("action", "queues")
            .put("queues", JSONObject().put("N", n).put("S", s).put("E", e).put("W", w)),
        "Scenariu aplicat. Urmărește durata următoarei faze verzi.",
    )

    fun config(minGreen: Int, maxGreen: Int) = send(
        JSONObject().put("action", "config")
            .put("config", JSONObject().put("minGreen", minGreen).put("maxGreen", maxGreen)),
        "Salvat. Parametrii se aplică fazelor următoare.",
    )

    companion object {
        private const val KEY_ADDRESS = "adresa"
        /** Merge prin cablul USB cu „adb reverse tcp:1880 tcp:1880”; altfel se pune IP-ul PC-ului. */
        const val DEFAULT_ADDRESS = "127.0.0.1:1880"
    }
}
